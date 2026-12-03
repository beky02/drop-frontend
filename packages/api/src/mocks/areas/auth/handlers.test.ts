// The phone sign-up on the mock (F33; F36): the mock has one user, and a sign-up makes it the new account, as the server's
// new account reads — so the acceptance journey's Home after A4 is a first visit, not the sample user's.
// Its retries, by contract 0.13.25 (B16, B21h part A): `POST /auth/otp/verify` and `POST /auth/signup` answer a same-key
// repeat while the first runs with 503 INTERNAL + Retry-After at once; a repeat after a first that succeeded mints a
// fresh session or sign-up token and voids the one held; a 503'd verify is one of the number's checks (the 429), never a
// wrong try.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey, type IdempotencyKey } from "../../../idempotency";
import { MOCK_BASE_URL, OWN_PHONE } from "../../index";
import { setupMockServer } from "../../node";
import { FIXTURE_IDS } from "../sample";
import { DEMO_CREDIT_SANTIM } from "../wallet/fixtures";
import { REQUESTS } from "./requests";
import { MOCK_OTP_CODE } from "./store";

const START_MS = Date.parse("2026-11-29T10:00:00.000Z");
const clock = { ms: START_MS };
const mock = setupMockServer({ now: () => new Date(clock.ms) });
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  clock.ms = START_MS;
});
afterAll(() => mock.close());

/** A number the sample has no account for: its right code gets a sign-up token. */
const NEW_NUMBER = "+251911234567";
const anon = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
const as = (accessToken: string) =>
  createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => accessToken });

const ask = (phone: string) =>
  anon.POST("/auth/otp/request", { body: { phone, channel: "sms", locale: "en" } });
const verify = (key: IdempotencyKey, phone: string, code = MOCK_OTP_CODE) =>
  anon.POST("/auth/otp/verify", {
    params: { header: idempotencyHeader(key) },
    body: { phone, code },
  });
const signUp = (key: IdempotencyKey, signupToken: string, handle = "Abebe_7") =>
  anon.POST("/auth/signup", {
    params: { header: idempotencyHeader(key) },
    body: {
      signupToken,
      handle,
      locale: "en",
      smsReminders: true,
      isAdult: true,
      consentVersion: mock.db.config.consent.currentVersion,
    },
  });
/** A new number's sign-up token, from a code asked for and verified. */
async function signupToken(): Promise<string> {
  await ask(NEW_NUMBER);
  const { data } = await verify(newIdempotencyKey(), NEW_NUMBER);
  if (data?.result !== "PROFILE_REQUIRED") throw new Error("no sign-up token");
  return data.signupToken;
}
const refresh = (refreshToken: string) => anon.POST("/auth/refresh", { body: { refreshToken } });
const statuses = (answers: { response: Response }[]) =>
  answers.map((a) => a.response.status).sort();
const busyOf = (answers: { response: Response; error?: unknown }[]) =>
  answers.find((a) => a.response.status === 503)!;

describe("POST /auth/otp/verify's retries (mock, 0.13.25)", () => {
  it("a same-key repeat while the first runs: 503 INTERNAL with Retry-After at once; the first signs in", async () => {
    await ask(OWN_PHONE);
    const key = newIdempotencyKey();
    const both = await Promise.all([verify(key, OWN_PHONE), verify(key, OWN_PHONE)]);
    expect(statuses(both)).toEqual([200, 503]);
    const busy = busyOf(both);
    expect(busy.error).toMatchObject({ status: 503, code: "INTERNAL" });
    expect(Number(busy.response.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });

  it("the same key after SIGNED_IN: a fresh session, and the one held is revoked (its access and refresh refused)", async () => {
    await ask(OWN_PHONE);
    const key = newIdempotencyKey();
    const first = await verify(key, OWN_PHONE);
    const again = await verify(key, OWN_PHONE);
    if (first.data?.result !== "SIGNED_IN" || again.data?.result !== "SIGNED_IN")
      throw new Error("not signed in");
    const [held, fresh] = [first.data.session, again.data.session];
    expect(fresh.accessToken).not.toBe(held.accessToken);
    expect(fresh.refreshToken).not.toBe(held.refreshToken);
    expect((await as(held.accessToken).GET("/me")).response.status).toBe(401);
    expect((await refresh(held.refreshToken)).response.status).toBe(401);
    // Only the held one: the fresh session works, and its refresh too.
    expect((await as(fresh.accessToken).GET("/me")).response.status).toBe(200);
    expect((await refresh(fresh.refreshToken)).response.status).toBe(200);
  });

  it("the same key after PROFILE_REQUIRED: a new sign-up token, and the first is void", async () => {
    await ask(NEW_NUMBER);
    const key = newIdempotencyKey();
    const first = await verify(key, NEW_NUMBER);
    const again = await verify(key, NEW_NUMBER);
    if (first.data?.result !== "PROFILE_REQUIRED" || again.data?.result !== "PROFILE_REQUIRED")
      throw new Error("no sign-up token");
    expect(again.data.signupToken).not.toBe(first.data.signupToken);
    const voided = await signUp(newIdempotencyKey(), first.data.signupToken);
    expect(voided.error).toMatchObject({ status: 400, code: "SIGNUP_TOKEN_INVALID" });
    expect((await signUp(newIdempotencyKey(), again.data.signupToken)).response.status).toBe(201);
  });

  it("a replay that may no longer mint: 400 CODE_EXPIRED (past 2 minutes; its sign-up token already used)", async () => {
    await ask(OWN_PHONE);
    const late = newIdempotencyKey();
    expect((await verify(late, OWN_PHONE)).response.status).toBe(200);
    clock.ms += 2 * 60_000 + 1;
    expect((await verify(late, OWN_PHONE)).error).toMatchObject({
      status: 400,
      code: "CODE_EXPIRED",
    });

    await ask(NEW_NUMBER);
    const used = newIdempotencyKey();
    const first = await verify(used, NEW_NUMBER);
    if (first.data?.result !== "PROFILE_REQUIRED") throw new Error("no sign-up token");
    expect((await signUp(newIdempotencyKey(), first.data.signupToken)).response.status).toBe(201);
    expect((await verify(used, NEW_NUMBER)).error).toMatchObject({
      status: 400,
      code: "CODE_EXPIRED",
    });
  });

  it("a 503'd verify is one of the number's 6 checks in 10 minutes, never a wrong try", async () => {
    await ask(OWN_PHONE);
    // Checks 1–3: a wrong code, then a wrong code sent twice at once (one answered, one busy).
    expect((await verify(newIdempotencyKey(), OWN_PHONE, "000000")).error).toMatchObject({
      code: "INVALID_CODE",
      triesLeft: 2,
    });
    const twice = newIdempotencyKey();
    const both = await Promise.all([
      verify(twice, OWN_PHONE, "000001"),
      verify(twice, OWN_PHONE, "000001"),
    ]);
    expect(statuses(both)).toEqual([400, 503]);
    // The busy one was no wrong try: one left, not locked.
    expect(both.find((a) => a.response.status === 400)!.error).toMatchObject({ triesLeft: 1 });
    expect(mock.db.auth.otp?.triesLeft).toBe(1);
    // Checks 4–6, whatever they answer (the right code, then the used one twice).
    expect((await verify(newIdempotencyKey(), OWN_PHONE)).response.status).toBe(200);
    for (let n = 0; n < 2; n += 1)
      expect((await verify(newIdempotencyKey(), OWN_PHONE)).error).toMatchObject({
        code: "CODE_EXPIRED",
      });
    // The 7th: refused until the first check is 10 minutes old.
    clock.ms += 4 * 60_000;
    const limited = await verify(newIdempotencyKey(), OWN_PHONE);
    expect(limited.error).toMatchObject({ status: 429, code: "RATE_LIMITED" });
    expect(limited.response.headers.get("Retry-After")).toBe(String(6 * 60));
    // Another number isn't limited by this one's checks.
    await ask(NEW_NUMBER);
    expect((await verify(newIdempotencyKey(), NEW_NUMBER)).response.status).toBe(200);
    clock.ms += 6 * 60_000;
    expect((await verify(newIdempotencyKey(), OWN_PHONE)).error).toMatchObject({
      code: "CODE_EXPIRED",
    });
  });
});

describe("POST /auth/signup's retries (mock, 0.13.25)", () => {
  it("a same-key repeat while the first runs: 503 INTERNAL with Retry-After at once; the first signs up", async () => {
    const token = await signupToken();
    const key = newIdempotencyKey();
    const both = await Promise.all([signUp(key, token), signUp(key, token)]);
    expect(statuses(both)).toEqual([201, 503]);
    const busy = busyOf(both);
    expect(busy.error).toMatchObject({ status: 503, code: "INTERNAL" });
    expect(Number(busy.response.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });

  it("the same key after 201: a fresh session and the held one revoked; past 15 minutes 400 SIGNUP_TOKEN_INVALID", async () => {
    const token = await signupToken();
    const key = newIdempotencyKey();
    const first = await signUp(key, token);
    const again = await signUp(key, token);
    expect(again.response.status).toBe(201);
    const [held, fresh] = [first.data!, again.data!];
    expect(fresh.accessToken).not.toBe(held.accessToken);
    expect((await as(held.accessToken).GET("/me")).response.status).toBe(401);
    expect((await refresh(held.refreshToken)).response.status).toBe(401);
    expect((await as(fresh.accessToken).GET("/me")).response.status).toBe(200);
    clock.ms += 15 * 60_000 + 1;
    expect((await signUp(key, token)).error).toMatchObject({
      status: 400,
      code: "SIGNUP_TOKEN_INVALID",
    });
  });

  it("refused 409 or 422: the token stays usable, and the same key with a new body is judged afresh", async () => {
    const token = await signupToken();
    const key = newIdempotencyKey();
    expect((await signUp(key, token, mock.db.me.handle)).error).toMatchObject({
      status: 409,
      code: "HANDLE_TAKEN",
    });
    expect((await signUp(key, token, "ab")).error).toMatchObject({
      status: 422,
      code: "HANDLE_INVALID",
    });
    expect((await signUp(key, token)).response.status).toBe(201);
  });

  it("a token another key used: 400 SIGNUP_TOKEN_INVALID", async () => {
    const token = await signupToken();
    expect((await signUp(newIdempotencyKey(), token)).response.status).toBe(201);
    expect((await signUp(newIdempotencyKey(), token)).error).toMatchObject({
      status: 400,
      code: "SIGNUP_TOKEN_INVALID",
    });
  });
});

describe("POST /auth/signup (mock)", () => {
  it("makes the new account: its nickname and mask, nothing joined or won, no prize, Home's first visit", async () => {
    const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    const signedUp = await REQUESTS["POST /auth/signup"](anonymous);
    expect((signedUp as { response: Response }).response.status).toBe(201);
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const { data: me } = await api.GET("/me");
    expect(me).toMatchObject({
      handle: "Abebe_7",
      phoneMaskedOwn: "+251 9•• ••• 567",
      phoneMasked: "+251 9•• ••• •67",
      stats: { dropsJoined: 0, wins: 0, monthWins: 0 },
      onboarding: { dropJoined: false, checklistHidden: false },
      pendingClaim: null,
      entryFeeAcknowledged: false,
    });
    expect(me).toMatchObject({ displayName: null, unreadNotifications: 0 });
    expect(me!.preferences).toMatchObject({ locale: "en", smsReminders: true });
    const { data: active } = await api.GET("/me/drops", { params: { query: { tab: "active" } } });
    expect(active!.items).toEqual([]);
  });

  it("the new account's money is the demo credit alone; no notice, prize or result of the sample user's", async () => {
    const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    await REQUESTS["POST /auth/signup"](anonymous);
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const { data: wallet } = await api.GET("/wallet");
    expect(wallet!.balanceSantim).toBe(DEMO_CREDIT_SANTIM);
    const { data: ledger } = await api.GET("/wallet/ledger");
    expect(ledger!.items.map((row) => [row.type, row.amountSantim])).toEqual([
      ["TEST_CREDIT", DEMO_CREDIT_SANTIM],
    ]);
    const { data: inbox } = await api.GET("/me/notifications");
    expect(inbox).toMatchObject({ items: [], unreadCount: 0 });
    const claim = await api.GET("/awards/{dropId}", {
      params: { path: { dropId: FIXTURE_IDS.won } },
    });
    expect(claim.response.status).toBe(403);
    const { data: result } = await api.GET("/drops/{dropId}/result", {
      params: { path: { dropId: FIXTURE_IDS.won } },
    });
    expect(result!.mine).toBeNull();
  });

  it("with money.demo off (production) the new account starts at 0: no credit, an empty history (F12d C5)", async () => {
    mock.db.config.money.demo = false;
    const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    await REQUESTS["POST /auth/signup"](anonymous);
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const { data: wallet } = await api.GET("/wallet");
    expect(wallet!.balanceSantim).toBe(0);
    const { data: ledger } = await api.GET("/wallet/ledger");
    expect(ledger!.items).toEqual([]);
  });

  it("a 7… number's masks start with 7 (the contract's pattern, any first digit)", async () => {
    const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    const phone = "712345678";
    await anonymous.POST("/auth/otp/request", { body: { phone, channel: "sms", locale: "en" } });
    const { data } = await anonymous.POST("/auth/otp/verify", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { phone, code: MOCK_OTP_CODE },
    });
    const signupToken = data && "signupToken" in data ? data.signupToken : "none";
    const { response } = await anonymous.POST("/auth/signup", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: {
        signupToken,
        handle: "Abebe_7",
        locale: "en",
        smsReminders: true,
        isAdult: true,
        consentVersion: "2026-11-19",
      },
    });
    expect(response.status).toBe(201);
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const { data: me } = await api.GET("/me");
    expect(me).toMatchObject({
      phoneMaskedOwn: "+251 7•• ••• 678",
      phoneMasked: "+251 7•• ••• •78",
    });
  });
});

describe("the lost-answer refresh retry (0.13.37, B16g; F68)", () => {
  const signIn = async () => {
    const { data } = await anon.POST("/auth/telebirr", {
      body: { authCode: "test-+251912345142" },
    });
    return data!;
  };
  const status = async (refreshToken: string) => (await refresh(refreshToken)).response.status;

  it("a used token again within 30 s, its issued token unused: a fresh pair; the replaced token is then reuse", async () => {
    const first = await signIn();
    const lost = (await refresh(first.refreshToken)).data!; // the answer the client never heard
    clock.ms += 20_000;
    const retried = await refresh(first.refreshToken);
    expect(retried.response.status).toBe(200);
    expect(retried.data!.refreshToken).not.toBe(lost.refreshToken);
    expect(await status(lost.refreshToken)).toBe(401); // replaced: presenting it is reuse
    expect(await status(retried.data!.refreshToken)).toBe(401); // and reuse revoked the session
  });

  it("once per rotation: a second retry is reuse (401)", async () => {
    const first = await signIn();
    await refresh(first.refreshToken);
    expect(await status(first.refreshToken)).toBe(200);
    expect(await status(first.refreshToken)).toBe(401);
  });

  it("after the window, or after the issued token was used: reuse (401)", async () => {
    const late = await signIn();
    await refresh(late.refreshToken);
    clock.ms += 31_000;
    expect(await status(late.refreshToken)).toBe(401);

    const used = await signIn();
    const next = (await refresh(used.refreshToken)).data!;
    expect(await status(next.refreshToken)).toBe(200); // the issued token used
    expect(await status(used.refreshToken)).toBe(401);
  });

  it("loseRefreshAnswers: the server rotates, the answer is lost (a network error), and the one retry answers", async () => {
    const first = await signIn();
    mock.db.auth.loseRefreshAnswers = 1;
    await expect(refresh(first.refreshToken)).rejects.toThrow();
    expect(mock.db.auth.usedRefreshTokens).toContain(first.refreshToken); // the server used it
    expect(await status(first.refreshToken)).toBe(200);
  });
});
