import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "./client";
import { MOCK_BASE_URL } from "./constants";
import { setupMockServer } from "./mocks/node";
import { meQuery, queryKeys } from "./queries";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

describe("query options", () => {
  it('meQuery reads GET /me under ["me"]', async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const options = meQuery(api);
    expect(options.queryKey).toEqual(["me"]);
    expect(queryKeys.me).toEqual(["me"]);
    const me = await new QueryClient().fetchQuery(options);
    expect(me).toMatchObject({ handle: "Selam_42", preferences: { locale: "am" } });
    expect(mock.log.map((entry) => entry.op)).toEqual(["GET /me"]);
  });
});
