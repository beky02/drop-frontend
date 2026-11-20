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
      body: { locale: "en" },
    });
    expect(codeOf(write)).toEqual([401, "UNAUTHENTICATED"]);
    // The server never acted: nothing changed, and the 401 is logged with the request's key.
    expect(mock.db.me.preferences.locale).toBe("am");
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

    expect(codeOf(await refresh(first.refreshToken))).toEqual([401, "UNAUTHENTICATED"]);
    // Reuse means theft (B04): the newest refresh token and every access token issued so far stop working.
    expect(codeOf(await refresh(second.refreshToken))).toEqual([401, "UNAUTHENTICATED"]);
    token = second.accessToken;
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

describe("the mock user's preset and changes", () => {
  it("a preset applies on first use and again after reset(); changes are reported", async () => {
    const onUserChange = vi.fn();
    const mockApi = createMockApi({
      user: { consentVersion: null, preferences: { locale: "en" } },
      onUserChange,
    });
    expect(mockApi.db.me.consentVersion).toBeNull();
    expect(mockApi.db.me.preferences).toMatchObject({ locale: "en", showMaskedPhone: false });

    mockApi.db.me.preferences.locale = "am";
    mockApi.reset();
    expect(mockApi.db.me.preferences.locale).toBe("en");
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
          body: { locale: "en" },
        }),
      );
      await unwrap(
        client.POST("/me/consent", {
          params: { header: idempotencyHeader(newIdempotencyKey()) },
          body: { version: "2026-11-19", isAdult: true },
        }),
      );
      expect(changes).toEqual([
        { consentVersion: "2026-11-19", preferences: expect.objectContaining({ locale: "en" }) },
        { consentVersion: "2026-11-19", preferences: expect.objectContaining({ locale: "en" }) },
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
