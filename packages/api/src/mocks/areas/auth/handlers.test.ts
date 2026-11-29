// The phone sign-up on the mock (F33; F36): the mock has one user, and a sign-up makes it the new account, as the server's
// new account reads — so the acceptance journey's Home after A4 is a first visit, not the sample user's.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { REQUESTS } from "./requests";
import { MOCK_OTP_CODE } from "./store";
import { FIXTURE_IDS } from "../sample";
import { DEMO_CREDIT_SANTIM } from "../wallet/fixtures";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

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
