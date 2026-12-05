import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "./client";
import { MOCK_BASE_URL } from "./constants";
import { setupMockServer } from "./mocks/node";
import { dropCode } from "./mocks/areas/drops/fixtures";
import { FIXTURE_IDS } from "./mocks/fixtures";
import {
  BID_LOG_PAGE,
  awardQuery,
  bidPagesQuery,
  checkHandleQuery,
  configQuery,
  dailyRootQuery,
  dropByCodeQuery,
  dropMeQuery,
  dropQuery,
  dropStaleTime,
  dropsQuery,
  isUserScopedKey,
  latestBidsQuery,
  ledgerPagesQuery,
  meBellRefetch,
  meQuery,
  myDropsPagesQuery,
  myDropsQuery,
  notificationsPagesQuery,
  queryKeys,
  resultQuery,
  resultStaleTime,
  walletQuery,
  winnersPagesQuery,
  winnersQuery,
} from "./queries";
import { DEFAULT_STALE_MS, queryClientConfig } from "./query-client";
import { onSharedServerTime, resetSharedServerTime, type ServerTimeSample } from "./server-time";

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
    expect(me).toMatchObject({ handle: "Selam_42", preferences: { locale: "en" } });
    expect(mock.log.map((entry) => entry.op)).toEqual(["GET /me"]);
  });

  it("dropsQuery reads one tab of GET /drops without a token, under a public key (0.13.35, B31: a shared answer; F64)", async () => {
    // A session that has a token: the public read still goes without it.
    const signedIn = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(dropsQuery(signedIn, "upcoming").queryKey).toEqual(["drops", "upcoming", false]);
    expect(queryKeys.drops("results")).toEqual(["drops", "results", false]);
    // Every tab under one prefix: a join invalidates ["drops"].
    expect(queryKeys.drops("live").slice(0, 1)).toEqual(queryKeys.allDrops);

    const client = new QueryClient();
    const upcoming = await client.fetchQuery(dropsQuery(signedIn, "upcoming"));
    expect(upcoming.items.map((drop) => drop.product.name)).toEqual(['LG 55" TV']);
    expect(upcoming.items[0]).not.toHaveProperty("isRegistered"); // "joined" comes from /me/drops
    const live = await client.fetchQuery(dropsQuery(signedIn, "live"));
    expect(live.items.map((drop) => drop.product.name)).toEqual(["Galaxy A17"]);
    expect(mock.log.map((entry) => [entry.op, entry.query.status, entry.authenticated])).toEqual([
      ["GET /drops", "upcoming", false],
      ["GET /drops", "live", false],
    ]);
  });

  it("the lists stay fresh for 60 s (a quick app switch or Back doesn't refetch three tabs on 3G); the wallet for 5 min (F57b)", () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(dropsQuery(api, "live").staleTime).toBe(60_000);
    expect(walletQuery(api).staleTime).toBe(5 * 60_000);
  });

  // F66b item 9: a drop's start and status change (a postpone, a start, an end), so it isn't static for 10 min any more.
  it("dropQuery's lifetime is dropStaleTime's (F66b review Q5)", () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(dropQuery(api, FIXTURE_IDS.lgTv).staleTime).toBe(dropStaleTime);
  });

  it.each(["SCHEDULED", "LIVE", "PAUSED", "CLOSED", undefined] as const)(
    "a drop that isn't final (%s) stays fresh for 60 s, as the lists (F66b item 9; CLOSED is reserved, review C2)",
    (status) => {
      expect(dropStaleTime({ state: { data: status ? { status } : undefined } })).toBe(60_000);
    },
  );

  it.each(["AWARDED", "NO_WINNER", "FULFILLED", "FORFEITED", "CANCELLED", "POSTPONED"] as const)(
    "a final drop (%s) is read once per session: fresh forever (F66b item 9; F75 R8, AWARDED too)",
    (status) => {
      expect(dropStaleTime({ state: { data: { status } } })).toBe(Infinity);
    },
  );

  it('walletQuery reads GET /wallet under ["wallet"]', async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(walletQuery(api).queryKey).toEqual(["wallet"]);
    expect(queryKeys.wallet).toEqual(["wallet"]);
    const wallet = await new QueryClient().fetchQuery(walletQuery(api));
    expect(wallet).toMatchObject({ balanceSantim: 8500, freeTokens: 0 });
  });

  it("dropQuery reads GET /drops/{dropId} without a token, under a public key and the drop's prefix (B31; F64)", async () => {
    const signedIn = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const id = FIXTURE_IDS.lgTv;
    expect(dropQuery(signedIn, id).queryKey).toEqual(["drop", id, false]);
    // A join invalidates the drop: one prefix per drop.
    expect(queryKeys.drop(id).slice(0, 2)).toEqual(queryKeys.dropAll(id));

    const detail = await new QueryClient().fetchQuery(dropQuery(signedIn, id));
    expect(detail).toMatchObject({
      product: { name: 'LG 55" TV' },
      entryFeeSantim: 1000,
      maxSpendSantim: 16800,
    });
    expect(detail).not.toHaveProperty("isRegistered"); // "joined" comes from the drop's /me
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["GET /drops/{dropId}", false],
    ]);
  });

  it("dropMeQuery reads GET /drops/{dropId}/me under the drop's prefix, so a join of the drop refreshes it too", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const id = FIXTURE_IDS.galaxy;
    expect(dropMeQuery(api, id).queryKey).toEqual(["drop", id, "me"]);
    expect(queryKeys.dropMe(id).slice(0, 2)).toEqual(queryKeys.dropAll(id));
    // Never the same key as the detail's, whatever the session.
    expect(queryKeys.dropMe(id)).not.toEqual(queryKeys.drop(id));
    const me = await new QueryClient().fetchQuery(dropMeQuery(api, id));
    expect(me).toMatchObject({ isRegistered: true, bidsUsed: 4, isLeader: false });
    expect(mock.log.map((entry) => entry.op)).toEqual(["GET /drops/{dropId}/me"]);
  });
});

describe("resultQuery (F08a)", () => {
  it("reads GET /drops/{dropId}/result, keyed by the id and whether a session sent it, its lifetime resultStaleTime's (F75 R8)", async () => {
    const signedIn = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const id = FIXTURE_IDS.lost;
    expect(resultQuery(signedIn, id, true).queryKey).toEqual(["result", id, true]);
    expect(queryKeys.result(id, false)).toEqual(["result", id, false]);
    expect(resultQuery(signedIn, id, true).staleTime).toBe(resultStaleTime);
    const result = await new QueryClient().fetchQuery(resultQuery(signedIn, id, true));
    expect(result).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Abel_77",
      totalBids: 412,
      mine: { won: false, bidsUsed: 1, spentSantim: 2200 },
    });
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["GET /drops/{dropId}/result", true],
    ]);
  });

  it("a drop that isn't over has no result yet: null, not an error (409 INVALID_STATE, 0.12.0)", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const result = await new QueryClient().fetchQuery(resultQuery(api, FIXTURE_IDS.galaxy, true));
    expect(result).toBeNull();
    await expect(
      new QueryClient().fetchQuery(resultQuery(api, "d0000000-0000-4000-8000-00000000dead", true)),
    ).rejects.toMatchObject({ problem: { code: "NOT_FOUND" } });
  });

  it("the spectator's read sends no token and gets no caller's part (mine, refundedSantim: \"for the caller\")", async () => {
    // A session that has a token, as after a sign-in that landed while a spectator's read was waiting to retry.
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const client = new QueryClient();
    mock.db.results[FIXTURE_IDS.cancelled]!.refundedSantim = 1500;
    const watcher = await client.fetchQuery(resultQuery(api, FIXTURE_IDS.cancelled, false));
    const user = await client.fetchQuery(resultQuery(api, FIXTURE_IDS.cancelled, true));
    expect([watcher!.refundedSantim, watcher!.mine ?? null]).toEqual([null, null]);
    expect(user!.refundedSantim).toBe(1500);
    const won = await client.fetchQuery(resultQuery(api, FIXTURE_IDS.won, false));
    expect(won!.mine ?? null).toBeNull();
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["GET /drops/{dropId}/result", false],
      ["GET /drops/{dropId}/result", true],
      ["GET /drops/{dropId}/result", false],
    ]);
  });
});

describe("spectator reads (F02e)", () => {
  it("the five public reads never send a token, whatever the session; only a result that shows the caller's part does (B31; F64 AC 2)", async () => {
    // A session that has a token.
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const client = new QueryClient();
    const id = FIXTURE_IDS.lgTv;
    await client.fetchQuery(dropsQuery(api, "live"));
    await client.fetchQuery(dropQuery(api, id));
    await client.fetchQuery(dropByCodeQuery(api, dropCode(id)));
    await client.fetchQuery(winnersQuery(api));
    await client.fetchQuery(resultQuery(api, FIXTURE_IDS.lost, false));
    await client.fetchQuery(resultQuery(api, FIXTURE_IDS.lost, true)); // the result screen's own outcome
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["GET /drops", false],
      ["GET /drops/{dropId}", false],
      ["GET /drops/by-code/{code}", false],
      ["GET /winners", false],
      ["GET /drops/{dropId}/result", false],
      ["GET /drops/{dropId}/result", true],
    ]);
  });

  it("the shared answers themselves keep no clock: the public reads keep no X-Server-Time, though it was sent (B31; F64 AC 2)", async () => {
    const stamped: string[] = [];
    const api = createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => null,
      fetch: async (request) => {
        const response = await globalThis.fetch(request);
        if (response.headers.get("X-Server-Time")) stamped.push(new URL(request.url).pathname);
        return response;
      },
    });
    const client = new QueryClient();
    const id = FIXTURE_IDS.lgTv;
    const answers = [
      await client.fetchQuery(dropsQuery(api, "live")),
      await client.fetchQuery(dropQuery(api, id)),
      await client.fetchQuery(dropByCodeQuery(api, dropCode(id))),
      await client.fetchQuery(winnersQuery(api)),
      await client.fetchQuery(resultQuery(api, FIXTURE_IDS.lost, false)),
    ];
    expect(stamped).toHaveLength(5); // the server's clock was there to take
    for (const answer of answers) expect(answer).not.toHaveProperty("readAtServerMs");
  });

  it("a guest's clock: only the token-less lists' and winners' X-Server-Time is sampled, never /config's or another read's (0.13.41; F83 AC 2)", async () => {
    resetSharedServerTime();
    const SKEW = 2 * 3_600_000;
    const api = createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "mock-access-token-for-tests",
      fetch: async (request) => {
        const answer = await globalThis.fetch(request);
        // The server's clock two hours ahead on the lists and winners, a day ahead anywhere else.
        const path = new URL(request.url).pathname;
        const skew = /\/(drops|winners)$/.test(path) ? SKEW : 86_400_000;
        const headers = new Headers(answer.headers);
        headers.set("X-Server-Time", String(Date.now() + skew));
        return new Response(answer.body, { status: answer.status, headers });
      },
    });
    const seen: ServerTimeSample[] = [];
    const stop = onSharedServerTime((sample) => seen.push(sample));
    const client = new QueryClient();
    await client.fetchQuery(configQuery(api));
    await client.fetchQuery(dropQuery(api, FIXTURE_IDS.lgTv));
    await client.fetchQuery(meQuery(api));
    expect(seen).toEqual([]);
    await client.fetchQuery(dropsQuery(api, "upcoming"));
    await client.fetchQuery(winnersQuery(api));
    expect(seen).toHaveLength(2);
    for (const sample of seen) {
      expect(sample.receivedAtMs).toBeGreaterThanOrEqual(sample.sentAtMs);
      // The server's clock read at the answer: two hours ahead of this device's, within the round trip.
      expect(sample.serverMs - sample.receivedAtMs).toBeGreaterThan(SKEW - 1_000);
      expect(sample.serverMs - sample.sentAtMs).toBeLessThan(SKEW + 1_000);
    }
    // A late listener gets the kept samples first.
    const late: ServerTimeSample[] = [];
    onSharedServerTime((sample) => late.push(sample))();
    expect(late).toEqual(seen);
    stop();
    resetSharedServerTime();
  });
});

describe("awardQuery (F09)", () => {
  it('reads GET /awards/{dropId} under ["award", id], the winner\'s claim', async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const id = FIXTURE_IDS.won;
    expect(awardQuery(api, id).queryKey).toEqual(["award", id]);
    expect(queryKeys.award(id)).toEqual(["award", id]);
    const claim = await new QueryClient().fetchQuery(awardQuery(api, id));
    expect(claim).toMatchObject({
      dropId: id,
      status: "UNCLAIMED",
      recipientName: null, // a phone account types it (F30e)
    });
    expect(mock.log.map((entry) => [entry.op, entry.path, entry.authenticated])).toEqual([
      ["GET /awards/{dropId}", `/awards/${id}`, true],
    ]);
  });
});

describe("fairness reads (F10b): public, never with a token", () => {
  const signedIn = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });

  it("bidPagesQuery (F31a) pages GET /drops/{dropId}/bids newest first by 50, the next before the oldest shown", async () => {
    const options = bidPagesQuery(signedIn, FIXTURE_IDS.lost, false);
    expect(options.queryKey).toEqual(["bidPages", FIXTURE_IDS.lost, false]);
    expect(BID_LOG_PAGE).toBe(50);
    // Page on as useInfiniteQuery does: each page's param from the page before.
    const pages: Awaited<ReturnType<NonNullable<typeof options.queryFn>>>[] = [];
    const params: (number | undefined)[] = [];
    let param: number | undefined = options.initialPageParam;
    for (let read = 0; read < 3; read += 1) {
      const page = await options.queryFn!({ pageParam: param } as never);
      pages.push(page);
      params.push(param);
      param = options.getNextPageParam(page, pages, param, params) ?? undefined;
    }
    // D2 has 412 bids: 412…363, then 362…313, then 312…263; never a seq twice.
    expect(pages[0]!.items.map((bid) => bid.seq)).toEqual(
      Array.from({ length: 50 }, (_, i) => 412 - i),
    );
    const seqs = pages.flatMap((page) => page.items.map((bid) => bid.seq));
    expect(new Set(seqs).size).toBe(150);
    expect(params).toEqual([undefined, 363, 313]);
    const reads = mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/bids");
    expect(
      reads.map((entry) => [
        entry.query.order,
        entry.query.beforeSeq,
        entry.query.limit,
        entry.authenticated,
      ]),
    ).toEqual([
      ["desc", undefined, "50", false],
      ["desc", "363", "50", false],
      ["desc", "313", "50", false],
    ]);
  });

  it("bidPagesQuery signed in sends the token (a running drop's log is its players'); a short page ends the log", async () => {
    const options = bidPagesQuery(signedIn, FIXTURE_IDS.lost, true);
    expect(options.queryKey).toEqual(["bidPages", FIXTURE_IDS.lost, true]);
    await options.queryFn!({ pageParam: undefined } as never);
    const read = mock.log.find((entry) => entry.op === "GET /drops/{dropId}/bids")!;
    expect(read.authenticated).toBe(true);
    const page = (seqs: number[]) => ({ items: seqs.map((seq) => ({ seq })) }) as never;
    const short = page([12, 11, 10]);
    expect(options.getNextPageParam(short, [short], undefined, [undefined])).toBeUndefined();
  });

  it("dailyRootQuery reads a day's root without a token; a day not published yet is null, not an error", async () => {
    const options = dailyRootQuery(signedIn, "2026-11-17");
    expect(options.queryKey).toEqual(["dailyRoot", "2026-11-17", false]);
    const client = new QueryClient();
    const root = await client.fetchQuery(options);
    expect(root?.date).toBe("2026-11-17");
    expect(await client.fetchQuery(dailyRootQuery(signedIn, "2999-01-01"))).toBeNull();
    expect(
      mock.log
        .filter((entry) => entry.op === "GET /public/hash/daily/{date}")
        .map((entry) => [entry.status, entry.authenticated]),
    ).toEqual([
      [200, false],
      [404, false],
    ]);
  });

  it("a published root never changes, so it stays fresh; a day not published yet is asked again", () => {
    const options = dailyRootQuery(signedIn, "2026-11-17");
    const stale = options.staleTime as (query: { state: { data: unknown } }) => number;
    expect(stale({ state: { data: { rootHash: "x" } } })).toBe(Infinity);
    expect(stale({ state: { data: null } })).toBe(0);
  });
});

describe("isUserScopedKey (F02d): what a hand-over to another identity removes from the cache", () => {
  const id = FIXTURE_IDS.lgTv;
  /** Every queryKeys entry: the keys it makes, and whether each holds one user's data. */
  const table: Record<keyof typeof queryKeys, [key: readonly unknown[], userScoped: boolean][]> = {
    me: [[queryKeys.me, true]],
    wallet: [[queryKeys.wallet, true]],
    // The history (F34a): the user's own entries, and the root for invalidation.
    ledger: [[queryKeys.ledger("BID", "DRP-7K2Q9"), true]],
    ledgerRoot: [[queryKeys.ledgerRoot, true]],
    // Public (F25): sent without a token, kept across identities.
    config: [[queryKeys.config, false]],
    // Prefixes, for invalidation only (no query is stored under them): unknown, so the user's.
    allDrops: [[queryKeys.allDrops, true]],
    dropAll: [[queryKeys.dropAll(id), true]],
    drops: [
      [queryKeys.drops("live"), false],
      [queryKeys.drops("results"), false],
    ],
    drop: [[queryKeys.drop(id), false]],
    byCode: [[queryKeys.byCode("DR-7K2Q9"), false]],
    dropMe: [[queryKeys.dropMe(id), true]],
    // The user's own drops (F26a).
    myDrops: [[queryKeys.myDrops("active"), true]],
    myDropsPages: [[queryKeys.myDropsPages("finished"), true]],
    // Both tabs, for invalidation (F57).
    myDropsRoot: [[queryKeys.myDropsRoot, true]],
    // The inbox (F32a): the user's own notices, and its root for invalidation.
    notifications: [[queryKeys.notifications("unread"), true]],
    notificationsRoot: [[queryKeys.notificationsRoot, true]],
    // The rename's check (F30c): your own exact handle answers TAKEN, so the answer is yours.
    handleCheck: [[queryKeys.handleCheck("Lidya_7"), true]],
    // `mine` and `refundedSantim` are the caller's: only the spectator's answer is nobody's.
    result: [
      [queryKeys.result(id, true), true],
      [queryKeys.result(id, false), false],
    ],
    // The winner's claim: their name and contact phone.
    award: [[queryKeys.award(id), true]],
    // G5's log (F31a): the signed-in answer is the user's (a running drop's log is its players'), else nobody's.
    bidPages: [
      [queryKeys.bidPages(id, true), true],
      [queryKeys.bidPages(id, false), false],
    ],
    // One drop's log either way, for invalidation (F57): unknown, so the user's.
    bidPagesAll: [[queryKeys.bidPagesAll(id), true]],
    latestBids: [[queryKeys.latestBids(id, 3), false]],
    // The winners list is public (F26a): nobody's.
    winners: [[queryKeys.winners(), false]],
    winnersPages: [[queryKeys.winnersPages("phone"), false]],
    dailyRoot: [[queryKeys.dailyRoot("2026-11-17"), false]],
  };

  it("every queryKeys entry is classified: the user's unless answered without a token", () => {
    expect(Object.keys(table).sort()).toEqual(Object.keys(queryKeys).sort());
    for (const [name, rows] of Object.entries(table)) {
      for (const [key, userScoped] of rows) {
        expect({ name, key, userScoped: isUserScopedKey(key) }).toEqual({ name, key, userScoped });
      }
    }
  });

  it("a key it doesn't know counts as the user's: a hand-over removes it", () => {
    expect(isUserScopedKey(["ledger", 1])).toBe(true);
    expect(isUserScopedKey(["drops", "live"])).toBe(true);
  });
});

describe("each read's lifetime, in its own options (F57 AC 1, F57b: the plans' refresh policy)", () => {
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
  const id = FIXTURE_IDS.lgTv;
  const S = 1_000;

  it("a read without its own counts as fresh for 10 s (the shared default)", () => {
    expect(DEFAULT_STALE_MS).toBe(10 * S);
    expect(queryClientConfig().defaultOptions?.queries?.staleTime).toBe(DEFAULT_STALE_MS);
  });

  it.each([
    ["GET /config (F75b: once per app open)", configQuery(api).staleTime, Infinity],
    ["GET /me (screens; F75b: once a session)", meQuery(api).staleTime, Infinity],
    ["GET /me/drops (Home's strip, Me)", myDropsQuery(api, "active").staleTime, 2 * 60 * S],
    ["GET /me/drops (My drops' pages)", myDropsPagesQuery(api, "finished").staleTime, 2 * 60 * S],
    ["GET /me/notifications", notificationsPagesQuery(api, "all").staleTime, 2 * 60 * S],
    ["GET /wallet (outside drops)", walletQuery(api).staleTime, 5 * 60 * S],
    ["GET /wallet/ledger", ledgerPagesQuery(api).staleTime, 5 * 60 * S],
    ["GET /drops", dropsQuery(api, "upcoming").staleTime, 60 * S],
    [
      "GET /drops/{id} (not final; a final drop: forever)",
      dropStaleTime({ state: { data: { status: "SCHEDULED" } } }),
      60 * S,
    ],
    ["GET /drops/{id}/me", dropMeQuery(api, id).staleTime, 10 * S],
    [
      "GET /drops/{id}/result (the winner's AWARDED, or not over; else forever, F75 R8)",
      resultStaleTime({ state: { data: null } }),
      30 * S,
    ],
    ["GET /drops/by-code/{code}", dropByCodeQuery(api, "DR-7K2Q9").staleTime, Infinity],
    ["GET /drops/{id}/bids (the log)", bidPagesQuery(api, id, true).staleTime, 10 * S],
    ["GET /drops/{id}/bids (the result's latest)", latestBidsQuery(api, id).staleTime, Infinity],
    ["GET /winners (Home)", winnersQuery(api).staleTime, 10 * 60 * S],
    ["GET /winners (G3's pages)", winnersPagesQuery(api, "").staleTime, 10 * 60 * S],
    ["GET /awards/{id}", awardQuery(api, id).staleTime, 2 * 60 * S],
    ["GET /handles/check", checkHandleQuery(api, "Lidya_7").staleTime, 30 * S],
  ])("%s", (_read, staleTime, expected) => {
    expect(staleTime).toBe(expected);
  });

  it("the bell (the shell's /me reader): read on a return past 10 s, never on an interval (0.13.35, B31); its header mounting again reads only a /me marked stale", () => {
    // The return's read is the shell's own, after a random wait (F75b): not TanStack's focus refetch.
    expect(meBellRefetch).toEqual({
      staleTime: 10 * S,
      refetchOnWindowFocus: false,
      refetchOnMount: expect.any(Function),
    });
    expect(meBellRefetch).not.toHaveProperty("refetchInterval");
    expect(meBellRefetch.refetchOnMount({ state: { isInvalidated: false } })).toBe(false);
    expect(meBellRefetch.refetchOnMount({ state: { isInvalidated: true } })).toBe(true);
  });

  it("/me is never read on a return by a screen's reader (F75b): the bell's jittered read is the return's", () => {
    expect(meQuery(api).refetchOnWindowFocus).toBe(false);
    expect(meQuery(api).staleTime).toBe(Infinity);
  });

  it("/config is never read on a return by itself, nor on an interval (the owner, 3 Dec 2026), nor by a mount once read (F75b: once per app open)", () => {
    expect(configQuery(api).refetchOnWindowFocus).toBe(false);
    expect(configQuery(api).staleTime).toBe(Infinity);
    expect((configQuery(api) as { refetchInterval?: unknown }).refetchInterval).toBeUndefined();
  });

  it('no read refetches on a return however fresh (no "always")', () => {
    for (const options of [
      myDropsQuery(api, "active"),
      myDropsPagesQuery(api, "active"),
      meQuery(api),
      walletQuery(api),
    ]) {
      expect((options as { refetchOnWindowFocus?: unknown }).refetchOnWindowFocus).not.toBe(
        "always",
      );
    }
  });

  it("the ledger's keys sit under the wallet's: a money write that invalidates the wallet marks the ledger too", () => {
    expect(queryKeys.ledger(null, null).slice(0, 1)).toEqual(queryKeys.wallet);
    expect(queryKeys.ledgerRoot.slice(0, 1)).toEqual(queryKeys.wallet);
  });
});
