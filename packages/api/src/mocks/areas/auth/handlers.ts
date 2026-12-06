import type { HttpHandler } from "msw";
import type { components, paths } from "../../../schema";
import {
  PROBLEM_INIT,
  isSignedIn,
  problemBody,
  problemResponse,
  serve,
  type MintingWrite,
} from "../../respond";
import type { StoredAnswer } from "../../store";
import type { HandlerKit } from "../kit";
import { OWN_PHONE } from "../sample";
import { consentRequiredOf } from "../me/fixtures";
import { otherHandles } from "../me/store";
import { createDemoAccount } from "../wallet/fixtures";
import {
  MOCK_OTP_CODE,
  OTP_CHECKS,
  REPLAY_WINDOW_MS,
  handleReason,
  heldByAnother,
  mockPhone,
} from "./store";
import type { OPERATIONS } from "./operations";

/** drop-backend's lost-answer retry window (0.13.37, B16g: `REFRESH_RETRY_WINDOW_S`, 30 s). */
export const REFRESH_RETRY_WINDOW_MS = 30_000;

type S = components["schemas"];
type SignupBody = paths["/auth/signup"]["post"]["requestBody"]["content"]["application/json"];

/**
 * The mock has one user: a sign-up makes it the new account (F36, the acceptance journey), as the server's new phone
 * account reads (contract `POST /auth/signup`): the chosen nickname, the language and SMS choice it sent, no KYC name,
 * its own number's masks; the demo money where `GET /config` `money.demo` allows it (one ETB 1,000 `TEST_CREDIT`,
 * `createDemoAccount`), else a balance of 0 and an empty history ("in production a new account starts at 0", F12d C5);
 * and nothing else — nothing joined, won or claimed, no notices, no vote, no result of anyone else's drop "for the caller". The
 * user's id stays the sample's (the mock's one user; nothing reads it across accounts).
 */
function newAccount(state: ReturnType<HandlerKit["db"]>, body: SignupBody, at: HandlerKit["at"]) {
  const phone = state.auth.otp?.phone;
  const demo = createDemoAccount({ at });
  for (const id of Object.keys(state.myDrops)) delete state.myDrops[id];
  for (const id of Object.keys(state.claims)) delete state.claims[id];
  for (const result of Object.values(state.results))
    Object.assign(result, { mine: null, refundedSantim: null });
  state.notifications.length = 0;
  // 0.13.44: no vote yet (the poll's totals stay: they are everyone's).
  state.pollVotes = {};
  const credited = state.config.money.demo;
  state.wallet = credited ? demo.wallet : { ...demo.wallet, balanceSantim: 0 };
  state.ledger = credited ? demo.ledger : [];
  const sample = demo.me(state.me);
  state.me = {
    ...sample,
    handle: body.handle,
    displayName: null,
    // The masks' shapes as the sample's (me/fixtures.ts), from this number: its first digit (9 or 7) and last digits.
    ...(phone
      ? {
          phoneMaskedOwn: `+251 ${phone[4]}•• ••• ${phone.slice(-3)}`,
          phoneMasked: `+251 ${phone[4]}•• ••• •${phone.slice(-2)}`,
        }
      : {}),
    consentVersion: body.consentVersion,
    consentRequired: false,
    // 0.13.26: made by phone (sign-up), never renamed (a rename allowed now); no prize (the claims are cleared above).
    verification: "SMS",
    handleChangeableAt: at(0),
    preferences: {
      ...sample.preferences,
      locale: body.locale,
      smsReminders: body.smsReminders,
      homeChecklistHidden: false,
    },
    unreadNotifications: 0,
  };
}

export function createHandlers({ ctx, http, db, at, now }: HandlerKit) {
  /** 422 VALIDATION with `reason` PHONE_INVALID: a `phone` that isn't an Ethiopian mobile (the contract). */
  const phoneInvalid = () =>
    Response.json(problemBody(422, "VALIDATION", { reason: "PHONE_INVALID" }), {
      status: 422,
      headers: PROBLEM_INIT.headers,
    });
  /** A sign-up token this mock handed out and that isn't used yet, in the `Signup-Token` header (F33). */
  const signupTokenOk = (request: Request) =>
    db().auth.signupTokens.includes(request.headers.get("Signup-Token") ?? "");
  /** OTP_LOCKED with `lockedUntil` and `Retry-After` while `phone` is locked, else null. */
  const locked_ = (phone: string): Response | null => {
    const until = db().auth.lockedUntilMs[phone];
    const left = until === undefined ? 0 : until - now().getTime();
    if (left <= 0) return null;
    return Response.json(
      problemBody(429, "OTP_LOCKED", { lockedUntil: new Date(until!).toISOString() }),
      {
        status: 429,
        headers: { ...PROBLEM_INIT.headers, "Retry-After": String(Math.ceil(left / 1000)) },
      },
    );
  };
  /** A refresh's new pair, its rotation recorded by the token it used (0.13.37, B16g). */
  const rotate = (used: string): S["Session"] => {
    const next = session();
    const { auth } = db();
    const retried = auth.refreshRotations[used]?.retried ?? false;
    auth.refreshRotations[used] = { atMs: now().getTime(), issued: next.refreshToken, retried };
    return next;
  };
  /** With `loseRefreshAnswers` left, this refresh's answer is lost after the server used the token (F68). */
  const loseThisAnswer = (): boolean => {
    const { auth } = db();
    if (auth.loseRefreshAnswers <= 0) return false;
    auth.loseRefreshAnswers -= 1;
    return true;
  };
  const session = (): S["Session"] => {
    const n = ++db().counters.session;
    return {
      accessToken: `mock-access-${n}`,
      refreshToken: `mock-refresh-${n}`,
      expiresIn: 900,
      consentRequired: consentRequiredOf(db().me),
    };
  };
  /** The number of a session this mock handed out (`mock-access-<n>`), while it still works; else null. */
  const liveSession = (accessToken: string): number | null => {
    const n = Number(/^mock-access-(\d+)$/.exec(accessToken)?.[1] ?? NaN);
    const { accessTokensValidFrom, revokedSessions } = db().auth;
    return Number.isInteger(n) && n >= accessTokensValidFrom && !revokedSessions.includes(n)
      ? n
      : null;
  };
  const passed = (stored: StoredAnswer, windowMs: number) =>
    now().getTime() - stored.atMs > windowMs;

  /**
   * Verify (0.13.25): every request is one of the number's checks, whatever it answers (a 503 too, never a wrong try);
   * the 7th in 10 minutes is 429 RATE_LIMITED until the oldest is 10 minutes old. A repeat with the first's key, phone
   * and code within 2 minutes never re-sends a secret: SIGNED_IN mints a fresh session and revokes the held one (while
   * it works), PROFILE_REQUIRED a new sign-up token voiding the first (while unused); otherwise 400 CODE_EXPIRED.
   */
  const verifyRepeats: MintingWrite = {
    check: (body) => {
      const phone = mockPhone(String((body as { phone?: unknown } | null)?.phone ?? ""));
      if (!phone) return null;
      const { auth } = db();
      const nowMs = now().getTime();
      const recent = (auth.checks[phone] ?? []).filter((at) => nowMs - at < OTP_CHECKS.windowMs);
      auth.checks[phone] = recent;
      if (recent.length >= OTP_CHECKS.max) {
        const waitS = Math.ceil((recent[0]! + OTP_CHECKS.windowMs - nowMs) / 1000);
        return problemResponse(429, "RATE_LIMITED", undefined, { "Retry-After": String(waitS) });
      }
      recent.push(nowMs);
      return null;
    },
    replay: (stored) => {
      const expired = () => problemResponse(400, "CODE_EXPIRED");
      if (passed(stored, REPLAY_WINDOW_MS.verify)) return expired();
      const { auth, counters } = db();
      const first = JSON.parse(stored.body) as S["OtpVerifyResult"];
      if (first.result === "SIGNED_IN") {
        const held = liveSession(first.session.accessToken);
        if (held === null) return expired();
        auth.revokedSessions.push(held);
        return Response.json({ result: "SIGNED_IN", session: session() });
      }
      if (!auth.signupTokens.includes(first.signupToken)) return expired();
      const signupToken = `mock-signup-${++counters.signup}`;
      auth.signupTokens = [
        ...auth.signupTokens.filter((t) => t !== first.signupToken),
        signupToken,
      ];
      return Response.json({
        result: "PROFILE_REQUIRED",
        signupToken,
        signupExpiresAt: at(15 * 60 * 1000),
      });
    },
  };

  /**
   * Sign-up (0.13.25): a repeat with the first's key, token and body within 15 minutes is 201 with a fresh session, the
   * held one revoked (while it works); otherwise 400 SIGNUP_TOKEN_INVALID. A refused sign-up (409, 422) stored nothing.
   */
  const signupRepeats: MintingWrite = {
    replay: (stored) => {
      const invalid = () => problemResponse(400, "SIGNUP_TOKEN_INVALID");
      if (passed(stored, REPLAY_WINDOW_MS.signup)) return invalid();
      const held = liveSession((JSON.parse(stored.body) as S["Session"]).accessToken);
      if (held === null) return invalid();
      db().auth.revokedSessions.push(held);
      return Response.json({ ...session(), consentRequired: false }, { status: 201 });
    },
  };

  ctx.repeats.set("POST /auth/otp/verify", verifyRepeats);
  ctx.repeats.set("POST /auth/signup", signupRepeats);

  return {
    "POST /auth/telebirr": http.post("/auth/telebirr", (info) =>
      serve(ctx, "POST /auth/telebirr", info, () => info.response(200).json(session())),
    ),

    // Rotation with reuse detection (drop-backend B04 AC 5): only a refresh token this mock issued works, once. Reusing
    // one means it was stolen, so every refresh and access token issued so far stops working.
    "POST /auth/refresh": http.post("/auth/refresh", (info) =>
      serve(ctx, "POST /auth/refresh", info, async () => {
        const { refreshToken } = await info.request.json();
        const { auth, counters } = db();
        const issued = /^mock-refresh-(\d+)$/.exec(refreshToken);
        // A kept token from an earlier page load (F63; the browser mock only): this page's sessions start past it, and
        // its own rules (single use, reuse) apply from here. An earlier page's used or revoked tokens aren't known to
        // this one: a client resending an old copy after a reload isn't caught here (session.test.ts is; review C5).
        if (issued && ctx.earlierPages && Number(issued[1]) > counters.session) {
          counters.session = Number(issued[1]);
        }
        if (!issued || Number(issued[1]) < 1 || Number(issued[1]) > counters.session) {
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Unknown refresh token." }),
              PROBLEM_INIT,
            );
        }
        // Revoked by a verify's or sign-up's replay (0.13.25): refused, and no reuse alarm (nothing was stolen).
        if (auth.revokedSessions.includes(Number(issued[1]))) {
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "This session was revoked." }),
              PROBLEM_INIT,
            );
        }
        // 0.13.37 (B16g): the one lost-answer retry, within the window of its rotation, while the token it issued is
        // unused and no retry was taken: a fresh pair, the first issued token replaced (presenting it later is reuse).
        const rotation = auth.refreshRotations[refreshToken];
        if (
          auth.usedRefreshTokens.includes(refreshToken) &&
          rotation &&
          !rotation.retried &&
          now().getTime() - rotation.atMs <= REFRESH_RETRY_WINDOW_MS &&
          !auth.usedRefreshTokens.includes(rotation.issued)
        ) {
          rotation.retried = true;
          auth.usedRefreshTokens.push(rotation.issued);
          const next = rotate(refreshToken);
          return loseThisAnswer() ? Response.error() : info.response(200).json(next);
        }
        if (auth.usedRefreshTokens.includes(refreshToken)) {
          for (let n = 1; n <= counters.session; n += 1) {
            if (!auth.usedRefreshTokens.includes(`mock-refresh-${n}`)) {
              auth.usedRefreshTokens.push(`mock-refresh-${n}`);
            }
          }
          auth.accessTokensValidFrom = counters.session + 1;
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Refresh token reused: signed out." }),
              PROBLEM_INIT,
            );
        }
        auth.usedRefreshTokens.push(refreshToken);
        const next = rotate(refreshToken);
        return loseThisAnswer() ? Response.error() : info.response(200).json(next);
      }),
    ),

    // 0.13.0, the phone login (B16): the same 202 whether or not the number has an account; a new code voids the last
    // one and resets its tries. A locked number answers OTP_LOCKED (F33).
    "POST /auth/otp/request": http.post("/auth/otp/request", (info) =>
      serve(ctx, "POST /auth/otp/request", info, async () => {
        const body = await info.request.json();
        const phone = mockPhone(body.phone);
        if (!phone) return phoneInvalid();
        const { auth, config } = db();
        const locked = locked_(phone);
        if (locked) return locked;
        // A repeat inside the resend wait: the same 202, nothing sent, the live code kept (the contract).
        const live = auth.otp;
        if (live && live.phone === phone && !live.used && now().getTime() < live.resendAtMs) {
          return info.response(202).json({
            expiresAt: new Date(live.expiresAtMs).toISOString(),
            resendAvailableAt: new Date(live.resendAtMs).toISOString(),
            channel: "sms",
          });
        }
        auth.otp = {
          phone,
          expiresAtMs: now().getTime() + config.otp.ttlS * 1000,
          resendAtMs: now().getTime() + config.otp.resendAfterS * 1000,
          triesLeft: config.otp.maxTries,
          used: false,
        };
        return info.response(202).json({
          expiresAt: at(config.otp.ttlS * 1000),
          resendAvailableAt: at(config.otp.resendAfterS * 1000),
          channel: "sms",
        });
      }),
    ),

    // F33: MOCK_OTP_CODE is right; another code is a wrong try (the last locks the number for `otp.lockoutS`); no live
    // code, a used one or one past its time is CODE_EXPIRED. The sample user's number signs in; any other number gets a
    // sign-up token. Its checks and repeats: `verifyRepeats` (0.13.25).
    "POST /auth/otp/verify": http.post("/auth/otp/verify", (info) =>
      serve(ctx, "POST /auth/otp/verify", info, async () => {
        const body = await info.request.json();
        const phone = mockPhone(body.phone);
        if (!phone) return phoneInvalid();
        const { auth, config, counters } = db();
        const locked = locked_(phone);
        if (locked) return locked;
        const otp = auth.otp;
        if (!otp || otp.phone !== phone || otp.used || now().getTime() >= otp.expiresAtMs) {
          return problemResponse(400, "CODE_EXPIRED");
        }
        if (body.code !== MOCK_OTP_CODE) {
          otp.triesLeft -= 1;
          if (otp.triesLeft > 0) {
            return info
              .response(400)
              .json(problemBody(400, "INVALID_CODE", { triesLeft: otp.triesLeft }), PROBLEM_INIT);
          }
          auth.otp = null;
          auth.lockedUntilMs[phone] = now().getTime() + config.otp.lockoutS * 1000;
          return locked_(phone)!;
        }
        otp.used = true;
        if (phone === OWN_PHONE)
          return info.response(200).json({ result: "SIGNED_IN", session: session() });
        const signupToken = `mock-signup-${++counters.signup}`;
        auth.signupTokens.push(signupToken);
        return info
          .response(200)
          .json({ result: "PROFILE_REQUIRED", signupToken, signupExpiresAt: at(15 * 60 * 1000) });
      }),
    ),

    // F33: an unused sign-up token of this mock, the handle rule and its holders, and the current consent version. Its
    // repeats: `signupRepeats` (0.13.25).
    "POST /auth/signup": http.post("/auth/signup", (info) =>
      serve(ctx, "POST /auth/signup", info, async () => {
        const body = await info.request.json();
        const state = db();
        if (!state.auth.signupTokens.includes(body.signupToken)) {
          return problemResponse(400, "SIGNUP_TOKEN_INVALID");
        }
        const reason = handleReason(body.handle, state.config.handle);
        if (reason) {
          return info
            .response(422)
            .json(problemBody(422, "HANDLE_INVALID", { reason }), PROBLEM_INIT);
        }
        if (heldByAnother(body.handle, "", [state.me.handle, ...otherHandles(state)])) {
          return problemResponse(409, "HANDLE_TAKEN");
        }
        if (body.consentVersion !== state.config.consent.currentVersion) {
          return problemResponse(422, "VALIDATION");
        }
        state.auth.signupTokens = state.auth.signupTokens.filter((t) => t !== body.signupToken);
        newAccount(state, body, at);
        // The consent is recorded with the account (the contract): this session needs none.
        return info.response(201).json({ ...session(), consentRequired: false });
      }),
    ),

    "POST /auth/logout": http.post("/auth/logout", (info) =>
      serve(ctx, "POST /auth/logout", info, () => info.response(204).empty()),
    ),
    // 0.13.4 (B16c): the rule's reason first (store.ts `handleReason`, as the rename's), else TAKEN when another account holds it
    // ignoring case or, with a session, it is exactly your own handle (a case-only change of yours is free); a free
    // handle isn't held. F33 adds the Signup-Token's 401s.
    "GET /handles/check": http.get("/handles/check", (info) =>
      serve(ctx, "GET /handles/check", info, () => {
        if (!isSignedIn(info.request) && !signupTokenOk(info.request)) {
          return problemResponse(401, "UNAUTHENTICATED");
        }
        const handle = new URL(info.request.url).searchParams.get("handle") ?? "";
        if (handle.length < 1 || handle.length > 64) return problemResponse(422, "VALIDATION");
        const state = db();
        const reason = handleReason(handle, state.config.handle);
        // With a session it is the user's own rename; during sign-up (F33) the sample user is another account too.
        const taken = isSignedIn(info.request)
          ? handle === state.me.handle ||
            heldByAnother(handle, state.me.handle, otherHandles(state))
          : heldByAnother(handle, "", [state.me.handle, ...otherHandles(state)]);
        return info
          .response(200)
          .json(
            reason
              ? { available: false, reason }
              : taken
                ? { available: false, reason: "TAKEN" }
                : { available: true, reason: null },
          );
      }),
    ),

    "GET /handles/suggest": http.get("/handles/suggest", (info) =>
      serve(ctx, "GET /handles/suggest", info, () =>
        !isSignedIn(info.request) && !signupTokenOk(info.request)
          ? problemResponse(401, "UNAUTHENTICATED")
          : // The contract's shape: a Latin word, `_` and 2–4 digits.
            info.response(200).json({ handles: ["Selam_43", "Falcon_42", "Abeba_207"] }),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
