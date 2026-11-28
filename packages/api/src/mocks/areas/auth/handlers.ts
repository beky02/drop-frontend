import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, isSignedIn, problemBody, problemResponse, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { MIN, SEC } from "../sample";
import { consentRequiredOf } from "../me/fixtures";
import { otherHandles } from "../me/store";
import { handleReason, heldByAnother } from "./store";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

export function createHandlers({ ctx, http, db, at }: HandlerKit) {
  const session = (): S["Session"] => {
    const n = ++db().counters.session;
    return {
      accessToken: `mock-access-${n}`,
      refreshToken: `mock-refresh-${n}`,
      expiresIn: 900,
      consentRequired: consentRequiredOf(db().me),
    };
  };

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
        if (!issued || Number(issued[1]) < 1 || Number(issued[1]) > counters.session) {
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Unknown refresh token." }),
              PROBLEM_INIT,
            );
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
        return info.response(200).json(session());
      }),
    ),

    // 0.13.0, the phone login (B16): the same 202 whether or not the number has an account.
    "POST /auth/otp/request": http.post("/auth/otp/request", (info) =>
      serve(ctx, "POST /auth/otp/request", info, () =>
        info.response(202).json({
          expiresAt: at(5 * MIN),
          resendAvailableAt: at(60 * SEC),
          channel: "sms",
        }),
      ),
    ),

    // Any 6-digit code signs the mock user in (F33 adds the wrong-code, expiry and lockout paths).
    "POST /auth/otp/verify": http.post("/auth/otp/verify", (info) =>
      serve(ctx, "POST /auth/otp/verify", info, () =>
        info.response(200).json({ result: "SIGNED_IN", session: session() }),
      ),
    ),

    "POST /auth/signup": http.post("/auth/signup", (info) =>
      serve(ctx, "POST /auth/signup", info, () => info.response(201).json(session())),
    ),

    "POST /auth/logout": http.post("/auth/logout", (info) =>
      serve(ctx, "POST /auth/logout", info, () => info.response(204).empty()),
    ),
    // 0.13.4 (B16c): the rule's reason first (store.ts `handleReason`, as the rename's), else TAKEN when another account holds it
    // ignoring case or, with a session, it is exactly your own handle (a case-only change of yours is free); a free
    // handle isn't held. F33 adds the Signup-Token's 401s.
    "GET /handles/check": http.get("/handles/check", (info) =>
      serve(ctx, "GET /handles/check", info, () => {
        const handle = new URL(info.request.url).searchParams.get("handle") ?? "";
        if (handle.length < 1 || handle.length > 64) return problemResponse(422, "VALIDATION");
        const state = db();
        const reason = handleReason(handle, state.config.handle);
        const taken =
          (isSignedIn(info.request) && handle === state.me.handle) ||
          heldByAnother(handle, state.me.handle, otherHandles(state));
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
        info.response(200).json({ handles: ["Selam_43", "Selam_7", "SelamDrops"] }),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
