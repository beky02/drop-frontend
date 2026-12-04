// The mock's sessions (F02b, plan decision 12): expired mock tokens answer 401 on user operations (outside the
// contract, contract request 001), refresh tokens rotate with reuse detection (drop-backend B04 AC 5), and the
// user's own consent and preferences can be preset and are reported when they change.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import { idempotencyHeader, newIdempotencyKey } from "../idempotency";
import { toProblem, unwrap } from "../problem";
import { MOCK_BASE_URL, createMockApi } from "./index";
import { setupMockServer } from "./node";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

let token: string | null = null;
const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => token });

const signIn = async () => {
  const session = await unwrap(
    api.POST("/auth/telebirr", { body: { authCode: "test-+251912345142" } }),
  );
  token = session.accessToken;
  return session;
};
const refresh = (refreshToken: string) => api.POST("/auth/refresh", { body: { refreshToken } });
const codeOf = (result: { error?: unknown; response: Response }) =>
  [result.response.status, toProblem(result.error, result.response).code] as const;

describe("mock sessions", () => {
  it("an expired mock access token answers 401 UNAUTHENTICATED on a user operation (contract request 001)", async () => {
    await signIn();
    mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;

    expect(codeOf(await api.GET("/me"))).toEqual([401, "UNAUTHENTICATED"]);
    const write = await api.PATCH("/me/preferences", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: { locale: "am" },
    });
    expect(codeOf(write)).toEqual([401, "UNAUTHENTICATED"]);
    // The server never acted: nothing changed, and the 401 is logged with the request's key.
    expect(mock.db.me.preferences.locale).toBe("en");
    expect(mock.log.at(-1)).toMatchObject({ op: "PATCH /me/preferences", status: 401 });
  });

  it("a token issued after the expiry, any non-mock token and no token still pass", async () => {
    await signIn();
    mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
    await signIn();
    expect((await api.GET("/me")).response.status).toBe(200);
    token = "mock-access-token-for-tests";
    expect((await api.GET("/me")).response.status).toBe(200);
    token = null;
    expect(
      (await api.GET("/drops", { params: { query: { status: "live" } } })).response.status,
    ).toBe(200);
  });

  it("the auth operations never answer 401 for an expired access token", async () => {
    const first = await signIn();
    mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
    expect((await refresh(first.refreshToken)).response.status).toBe(200);
    expect((await api.POST("/auth/telebirr", { body: { authCode: "x" } })).response.status).toBe(
      200,
    );
  });

  it("a refresh token works once; reusing it answers 401 and revokes the whole session family", async () => {
    const first = await signIn();
    const second = await unwrap(refresh(first.refreshToken));
    expect(second.accessToken).not.toBe(first.accessToken);
    // The token its rotation issued is used, so the first one again isn't 0.13.37's one lost-answer retry.
    const third = await unwrap(refresh(second.refreshToken));

    expect(codeOf(await refresh(first.refreshToken))).toEqual([401, "UNAUTHENTICATED"]);
    // Reuse means theft (B04): the newest refresh token and every access token issued so far stop working.
    expect(codeOf(await refresh(third.refreshToken))).toEqual([401, "UNAUTHENTICATED"]);
    token = third.accessToken;
    expect(codeOf(await api.GET("/me"))).toEqual([401, "UNAUTHENTICATED"]);
  });

  it("a refresh token the mock never issued answers 401 (a wrong or empty token fails, as on the server)", async () => {
    await signIn();
    for (const refreshToken of ["mock-refresh-0", "mock-refresh-9", "", "someone-elses-token"]) {
      expect(codeOf(await refresh(refreshToken)), refreshToken).toEqual([401, "UNAUTHENTICATED"]);
    }
  });

  it("the log never keeps a token or a code", async () => {
    const first = await signIn();
    await refresh(first.refreshToken);
    expect(JSON.stringify(mock.log)).not.toMatch(/mock-access-|mock-refresh-|test-\+251/);
  });
});

describe("consent (contract 0.2.0)", () => {
  const consent = (version: string) =>
    api.POST("/me/consent", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: { version, isAdult: true },
    });

  it("consentRequired follows consentVersion ≠ currentConsentVersion, in the session and in /me", async () => {
    mock.db.me.consentVersion = null; // a first-time user
    const session = await signIn();
    expect(session.consentRequired).toBe(true);
    const before = await unwrap(api.GET("/me"));
    expect(before).toMatchObject({ consentRequired: true, currentConsentVersion: "2026-11-19" });

    await unwrap(consent(before.currentConsentVersion));
    const after = await unwrap(api.GET("/me"));
    expect(after).toMatchObject({ consentVersion: "2026-11-19", consentRequired: false });
    expect((await signIn()).consentRequired).toBe(false);
  });

  it("consent to any other version is refused with 422 VALIDATION and changes nothing", async () => {
    mock.db.me.consentVersion = null;
    await signIn();
    expect(codeOf(await consent("2025-01-01"))).toEqual([422, "VALIDATION"]);
    expect(await unwrap(api.GET("/me"))).toMatchObject({
      consentVersion: null,
      consentRequired: true,
    });
  });

  it("the sample user has accepted the current rules", async () => {
    await signIn();
    expect(await unwrap(api.GET("/me"))).toMatchObject({
      consentVersion: "2026-11-19",
      currentConsentVersion: "2026-11-19",
      consentRequired: false,
    });
  });
});

describe("the mock user's preset and changes", () => {
  it("a preset applies on first use and again after reset(); changes are reported", async () => {
    const onUserChange = vi.fn();
    const mockApi = createMockApi({
      user: { consentVersion: null, preferences: { locale: "am" } },
      onUserChange,
    });
    expect(mockApi.db.me.consentVersion).toBeNull();
    expect(mockApi.db.me.preferences).toMatchObject({ locale: "am", showMaskedPhone: false });

    mockApi.db.me.preferences.locale = "en";
    mockApi.reset();
    expect(mockApi.db.me.preferences.locale).toBe("am");
    expect(onUserChange).not.toHaveBeenCalled();
  });

  it("consent and preference changes reach onUserChange with only the user's own record", async () => {
    const changes: unknown[] = [];
    const local = setupMockServer({
      baseUrl: "https://user-change.drop.test/v1",
      onUserChange: (user) => changes.push(structuredClone(user)),
    });
    local.listen();
    try {
      const client = createApiClient({ baseUrl: local.baseUrl, getToken: () => "t" });
      await unwrap(
        client.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(newIdempotencyKey()) },
          body: { locale: "am" },
        }),
      );
      await unwrap(
        client.POST("/me/consent", {
          params: { header: idempotencyHeader(newIdempotencyKey()) },
          body: { version: "2026-11-19", isAdult: true },
        }),
      );
      expect(changes).toEqual([
        { consentVersion: "2026-11-19", preferences: expect.objectContaining({ locale: "am" }) },
        { consentVersion: "2026-11-19", preferences: expect.objectContaining({ locale: "am" }) },
      ]);
      expect(Object.keys(changes[0] as object)).toEqual(["consentVersion", "preferences"]);
    } finally {
      local.close();
    }
  });

  it("refuses a preset field that isn't the user's consent or a preference", () => {
    expect(() => createMockApi({ user: { balanceSantim: 1 } as never }).db).toThrow(
      /consentVersion, preferences/,
    );
    expect(() => createMockApi({ user: { preferences: { locale: "fr" } } as never }).db).toThrow(
      /locale/,
    );
  });
});
