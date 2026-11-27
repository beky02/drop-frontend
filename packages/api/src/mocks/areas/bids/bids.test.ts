// F23b (contract 0.13.9, B19b): the bid log mock reads oldest first with `afterSeq` (as before) or newest first with
// `order=desc` and `beforeSeq` (exclusive), and refuses the mixes the contract names with 422 VALIDATION and
// `errors[].loc` naming the parameter.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { MOCK_BASE_URL, FIXTURE_IDS } from "../../index";
import { setupMockServer } from "../../node";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { lost } = FIXTURE_IDS; // an ended drop: its log is public

async function bids(query: string) {
  const response = await fetch(`${MOCK_BASE_URL}/drops/${lost}/bids?${query}`);
  return { status: response.status, body: await response.json() };
}
const seqs = (body: { items: { seq: number }[] }) => body.items.map((bid) => bid.seq);

describe("the bid log mock's order (0.13.9)", () => {
  it("oldest first by default, after `afterSeq`", async () => {
    const all = seqs((await bids("limit=500")).body);
    expect(all.length).toBeGreaterThan(3);
    expect(all).toEqual([...all].sort((a, b) => a - b));
    const after = seqs((await bids(`afterSeq=${all[1]}&limit=2`)).body);
    expect(after).toEqual(all.slice(2, 4));
  });

  it("newest first with order=desc, paged on with `beforeSeq` (exclusive)", async () => {
    const all = seqs((await bids("limit=500")).body);
    const newest = seqs((await bids("order=desc&limit=2")).body);
    expect(newest).toEqual(all.slice(-2).reverse());
    const next = seqs((await bids(`order=desc&beforeSeq=${newest.at(-1)}&limit=2`)).body);
    expect(next).toEqual(all.slice(-4, -2).reverse());
    // A page shorter than `limit` reached the first bid.
    const first = seqs((await bids(`order=desc&beforeSeq=${all[1]}&limit=5`)).body);
    expect(first).toEqual([all[0]]);
  });

  it.each([
    ["afterSeq with order=desc", "order=desc&afterSeq=0", "afterSeq"],
    ["beforeSeq without order=desc", "beforeSeq=5", "beforeSeq"],
    ["beforeSeq with order=asc", "order=asc&beforeSeq=5", "beforeSeq"],
    ["beforeSeq below 1", "order=desc&beforeSeq=0", "beforeSeq"],
    ["order not asc or desc", "order=newest", "order"],
    ["afterSeq below 0", "afterSeq=-1", "afterSeq"],
    ["limit above 500", "limit=501", "limit"],
    ["limit below 1", "limit=0", "limit"],
    ["a limit that isn't an integer", "limit=2.5", "limit"],
  ])("422 VALIDATION for %s, naming the parameter", async (_case, query, parameter) => {
    const { status, body } = await bids(query);
    expect(status).toBe(422);
    expect(body.code).toBe("VALIDATION");
    expect(body.errors).toEqual([expect.objectContaining({ loc: ["query", parameter] })]);
  });
});
