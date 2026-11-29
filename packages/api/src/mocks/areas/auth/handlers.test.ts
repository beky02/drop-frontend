// The phone sign-up on the mock (F33; F36): the mock has one user, and a sign-up makes it the new account, as the server's
// new account reads — so the acceptance journey's Home after A4 is a first visit, not the sample user's.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { REQUESTS } from "./requests";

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
      stats: { dropsJoined: 0, wins: 0, monthWins: 0 },
      onboarding: { dropJoined: false, checklistHidden: false },
      pendingClaim: null,
      entryFeeAcknowledged: false,
    });
    const { data: active } = await api.GET("/me/drops", { params: { query: { tab: "active" } } });
    expect(active!.items).toEqual([]);
  });
});
