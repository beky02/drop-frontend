// F23b (contract 0.13.9, B19b): the bid log mock reads oldest first with `afterSeq` (as before) or newest first with
// `order=desc` and `beforeSeq` (exclusive), and refuses the mixes the contract names with 422 VALIDATION and
// `errors[].loc` naming the parameter. The deadline an accepted bid moves comes from core-ts (F25b).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { MOCK_BASE_URL, FIXTURE_IDS, createMockApi } from "../../index";
import { deadlineAfterBid } from "./store";
import { setupMockServer } from "../../node";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { unwrap } from "../../../problem";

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

describe("deadlineAfterBid through core-ts newDeadline (F25b, live-clock L4)", () => {
  const NOW = Date.parse("2026-11-29T10:00:00.000Z");
  const galaxy = () => structuredClone(createMockApi().db.drops[FIXTURE_IDS.galaxy]!);
  const at = (drop: ReturnType<typeof galaxy>, elapsedS: number, leftS: number) => ({
    ...drop,
    startAt: new Date(NOW - elapsedS * 1000).toISOString(),
    deadlineAt: new Date(NOW + leftS * 1000).toISOString(),
  });

  it("past 3,600 s a bid resets to LAST's 0:10; in FINAL to 0:30; never earlier than the deadline", () => {
    const drop = galaxy();
    expect(drop.phases.at(-1)).toMatchObject({ fromS: 3600, resetS: 10, kind: "LAST" });
    expect(deadlineAfterBid(at(drop, 3605, 5), new Date(NOW))).toBe(
      new Date(NOW + 10_000).toISOString(),
    );
    expect(deadlineAfterBid(at(drop, 2800, 5), new Date(NOW))).toBe(
      new Date(NOW + 30_000).toISOString(),
    );
    expect(deadlineAfterBid(at(drop, 3605, 40), new Date(NOW))).toBe(
      new Date(NOW + 40_000).toISOString(),
    );
  });

  it("a deadline already passed counts as now (the mock doesn't refuse a late bid itself): the reset from now", () => {
    expect(deadlineAfterBid(at(galaxy(), 3605, -3), new Date(NOW))).toBe(
      new Date(NOW + 10_000).toISOString(),
    );
  });
});

// F51 (0.13.31, B23b): `MyDropState.bids` are the caller's receipts as their 201s gave them (request 017).
describe("the player's own receipts on GET /drops/{id}/me", () => {
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-token" });
  const { galaxy } = FIXTURE_IDS; // live, and the sample user is in it
  const me = (dropId = galaxy) =>
    unwrap(api.GET("/drops/{dropId}/me", { params: { path: { dropId } } }));

  it("the 201's receipt is /me's own: the same bidId, seq, bidNumber, fee and time; every fee at least 1", async () => {
    const before = await me();
    const placed = await unwrap(
      api.POST("/drops/{dropId}/bids", {
        params: { path: { dropId: galaxy }, header: idempotencyHeader(newIdempotencyKey()) },
        body: { expectedBidNumber: before.nextBidNumber!, useFreeToken: false },
      }),
    );
    const after = await me();
    expect(after.bids.at(-1)).toEqual({
      bidId: placed.bidId,
      seq: placed.seq,
      bidNumber: placed.bidNumber,
      feeSantim: placed.feeSantim,
      paidWith: placed.paidWith,
      acceptedAt: placed.acceptedAt,
    });
    expect(after.bids).toHaveLength(after.bidsUsed);
    expect(after.bids.every((receipt) => receipt.feeSantim >= 1)).toBe(true);
    expect(new Set(after.bids.map((receipt) => receipt.bidId)).size).toBe(after.bids.length);
  });

  it("a cancelled drop: no receipts (its refund ended the registration's bids; the wallet keeps each reference)", async () => {
    mock.db.drops[galaxy]!.status = "CANCELLED";
    expect((await me()).bids).toEqual([]);
  });
});
