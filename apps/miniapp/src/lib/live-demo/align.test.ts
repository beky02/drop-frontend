import { MOCK_BASE_URL, createApiClient, idempotencyHeader, newIdempotencyKey } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import type { DropMessage, You } from "@drop/live";
import { DEMO_ROOMS, demoEvent, demoRoom, type DemoRoomName } from "@drop/live/testing";
import { describe, expect, it } from "vitest";
import { alignMock } from "./align";

const DROP = FIXTURE_IDS.galaxy;

/** The mock aligned to a demo room, and a client on it (the mock's own handlers, nothing intercepted). */
function aligned(name: DemoRoomName) {
  const mock = createMockApi();
  const nowMs = Date.now();
  const room = demoRoom(name, { dropId: DROP, nowMs });
  alignMock(mock.db, DROP, room.messages, new Date(nowMs));
  const api = createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => "mock-access-1",
    fetch: mock.fetch,
  });
  // The lobby room (0.13.0) has no `you`: the user isn't in the drop.
  const you = room.messages.find((message): message is You => message.type === "you") ?? null;
  const bid = async () => {
    const mine = await api.GET("/drops/{dropId}/me", { params: { path: { dropId: DROP } } });
    const { data, error, response } = await api.POST("/drops/{dropId}/bids", {
      params: { path: { dropId: DROP }, header: idempotencyHeader(newIdempotencyKey()) },
      body: { expectedBidNumber: mine.data?.nextBidNumber ?? 1, useFreeToken: false },
    });
    return { status: response.status, data, code: error?.code ?? null, error };
  };
  return {
    mock,
    room,
    you,
    api,
    bid,
    apply: (m: DropMessage[]) => alignMock(mock.db, DROP, m, new Date()),
  };
}

/** What each room's server answers to a tap (the mock's own rules; it doesn't check spend limits). */
const ANSWERS: Record<DemoRoomName, { status: number; code?: string; bidNumber?: number }> = {
  leading: { status: 409, code: "ALREADY_LEADING" },
  "not-yet": { status: 201, bidNumber: 1 },
  outbid: { status: 201, bidNumber: 5 },
  final: { status: 201, bidNumber: 5 },
  ended: { status: 201, bidNumber: 5 }, // the room sends nothing at 0:00 (F06b); the mock has no clock rule
  topup: { status: 409, code: "INSUFFICIENT_FUNDS" },
  "topup-final": { status: 409, code: "INSUFFICIENT_FUNDS" },
  "all-used": { status: 409, code: "NO_BIDS_LEFT" },
  daily: { status: 201, bidNumber: 5 },
  monthly: { status: 201, bidNumber: 5 },
  "near-limit": { status: 201, bidNumber: 5 },
  lobby: { status: 409, code: "NOT_REGISTERED" },
  paused: { status: 409, code: "NOT_LIVE" },
};

describe("F06e — the browser mock kept in step with the demo room (plan D1)", () => {
  it.each(DEMO_ROOMS)("%s: the mock's REST state is the room's you", async (name) => {
    const { api, you } = aligned(name);
    const mine = await api.GET("/drops/{dropId}/me", { params: { path: { dropId: DROP } } });
    if (you === null) {
      expect(mine.data).toMatchObject({ isRegistered: false, bidsUsed: 0, nextBidNumber: null });
      return;
    }
    expect(mine.data).toEqual({
      isRegistered: you.isRegistered,
      entryPaidSantim: you.isRegistered ? you.entryPaidSantim : 0,
      bidsUsed: you.isRegistered ? you.bidsUsed : 0,
      maxBids: you.maxBids, // 0.13.13: the ladder's length, joined or not
      spentSantim: you.isRegistered ? you.spentSantim : 0,
      nextBidNumber: you.isRegistered ? you.nextBidNumber : null,
      nextFeeSantim: you.isRegistered ? you.nextFeeSantim : null,
      isLeader: you.isRegistered && you.isLeader,
      // B23b's receipts (F31a: the mock sends the user's bids for the bid log's "(you)"; `you` carries none).
      ...(you.isRegistered ? { bids: expect.any(Array) } : {}),
    });
    const wallet = await api.GET("/wallet");
    expect(wallet.data).toMatchObject({ balanceSantim: you.balanceSantim });
    const me = await api.GET("/me");
    expect(me.data?.limits).toMatchObject({
      todaySpentSantim: you.todaySpentSantim,
      dailyLimitSantim: you.dailyLimitSantim,
      monthSpentSantim: you.monthSpentSantim,
      monthlyLimitSantim: you.monthlyLimitSantim,
    });
    expect(me.data?.breakUntil).toBe(you.breakUntil);
  });

  it.each(DEMO_ROOMS)("%s: a bid is answered as the room's server would", async (name) => {
    const { bid, room, you } = aligned(name);
    const answer = await bid();
    const expected = ANSWERS[name];
    expect({ status: answer.status, code: answer.code ?? undefined }).toEqual({
      status: expected.status,
      code: expected.code,
    });
    if (answer.status === 201) {
      // The next bid in the room, at the room's fee for it.
      expect(answer.data).toMatchObject({
        seq: room.seq + 1,
        bidNumber: expected.bidNumber,
        feeSantim: you?.nextFeeSantim,
        paidWith: "BALANCE",
      });
    }
    if (answer.code === "INSUFFICIENT_FUNDS") {
      expect(answer.error).toMatchObject({
        shortfallSantim: you!.nextFeeSantim! - you!.balanceSantim,
      });
    }
  });

  it("events move the mock with the room: someone's bid, the user's accepted bid, the end", async () => {
    const outbid = aligned("outbid");
    const { room } = outbid;
    const at = { dropId: DROP, nowMs: Date.now(), startedAtMs: room.startedAtMs };

    // Meron_19 already leads: Abel_77 bids. The user's next bid follows it.
    outbid.apply(demoEvent("bid", { ...at, seq: room.seq, bidder: "Abel_77" }) as DropMessage[]);
    expect(outbid.mock.db.leaders[DROP]).toBe("Abel_77");
    expect((await outbid.bid()).data).toMatchObject({ seq: room.seq + 2, bidNumber: 5 });

    // From outbid: the user's bid, then the server's `accepted` (bid + you) — the mock agrees it leads.
    const accepted = aligned("outbid");
    expect((await accepted.bid()).data).toMatchObject({ seq: room.seq + 1 });
    accepted.apply(demoEvent("accepted", { ...at, seq: room.seq }) as DropMessage[]);
    expect(accepted.mock.db.leaders[DROP]).toBe("Selam_42");
    expect(accepted.mock.db.bids[DROP]!.at(-1)).toMatchObject({
      seq: room.seq + 1,
      handle: "Selam_42",
    });
    expect(accepted.mock.db.myDrops[DROP]).toMatchObject({ bidsUsed: 5, spentSantim: 3800 });
    expect((await accepted.bid()).code).toBe("ALREADY_LEADING");

    // A bid the room never heard of (the user's 201, not pushed) gives way to the room's next bid.
    const unheard = aligned("outbid");
    await unheard.bid();
    unheard.apply(demoEvent("bid", { ...at, seq: room.seq }) as DropMessage[]);
    expect(unheard.mock.db.bids[DROP]!.filter((row) => row.seq === room.seq + 1)).toEqual([
      expect.objectContaining({ handle: "Meron_19" }),
    ]);

    const closed = aligned("leading");
    closed.apply(demoEvent("closed", { ...at, seq: closed.room.seq }) as DropMessage[]);
    // CLOSED is reserved (contract DropStatus): a winner → AWARDED, none → NO_WINNER.
    expect(closed.mock.db.drops[DROP]).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Meron_19",
    });
    expect((await closed.bid()).code).toBe("NOT_LIVE");
    // F06h: the close leaves the result D1/D2 read (the room's user is registered, someone else won).
    const result = await closed.api.GET("/drops/{dropId}/result", {
      params: { path: { dropId: DROP } },
    });
    expect(result.data).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Meron_19",
      mine: { won: false },
    });

    const noWinner = aligned("outbid");
    const [ending] = demoEvent("closed", { ...at, seq: room.seq }) as DropMessage[];
    noWinner.apply([{ ...ending!, winnerHandle: null } as DropMessage]);
    expect(noWinner.mock.db.drops[DROP]).toMatchObject({ status: "NO_WINNER", winnerHandle: null });

    const cancelled = aligned("outbid");
    cancelled.apply(demoEvent("cancelled", { ...at, seq: room.seq }) as DropMessage[]);
    expect(cancelled.mock.db.drops[DROP]!.status).toBe("CANCELLED");
  });

  it("a drop the mock doesn't have is refused, not invented", () => {
    const mock = createMockApi();
    expect(() =>
      alignMock(mock.db, "d0000000-0000-4000-8000-00000000dead", [], new Date()),
    ).toThrow(/no drop/);
  });
});
