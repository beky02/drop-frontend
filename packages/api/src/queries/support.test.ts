// The support area's write (F34c): `POST /support/cases` with its key and body, and the server's 201.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { newIdempotencyKey } from "../idempotency";
import { FIXTURE_IDS } from "../mocks/fixtures";
import { setupMockServer } from "../mocks/node";
import { postSupportCase } from "./support";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

describe("postSupportCase (I5, F34c)", () => {
  it("sends its key and the body, and answers the server's case", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const key = newIdempotencyKey();
    const body = {
      category: "BID",
      dropId: FIXTURE_IDS.galaxy,
      message: "My bid didn't show up.",
    } as const;
    const answer = await postSupportCase(api, { key, body });
    expect(answer.caseId).toMatch(/^[0-9a-f-]{36}$/);
    const [sent] = mock.log.filter((entry) => entry.op === "POST /support/cases");
    expect(sent).toMatchObject({ idempotencyKey: key, body, status: 201 });
  });

  it("the same key again is the stored case", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const key = newIdempotencyKey();
    const body = { category: "OTHER", message: "Hello" } as const;
    const first = await postSupportCase(api, { key, body });
    const again = await postSupportCase(api, { key, body });
    expect(again).toEqual(first);
  });
});
