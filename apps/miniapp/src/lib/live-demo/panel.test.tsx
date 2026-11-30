// F06e: the demo panel's wiring — what it sends to the fake live server (scope, order, bodies) and what it does to the
// browser mock — with a real mock state (createMockApi) behind a stand-in `window.__dropMocks` and a recorded fetch.
import { FIXTURE_IDS, LOCAL_LIVE_PORT, createMockApi, type LoggedRequest } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import type { DropMessage } from "@drop/live";
import { demoRoom } from "@drop/live/testing";
import { createSchemaValidator } from "@drop/live/validate";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { BID_CODES, DEMO_BREAK_MS } from "./demo";
import { DEMO_MARKER, LiveDemoPanel } from "./panel";

vi.mock("../api", () => ({ apiReady: () => Promise.resolve() }));

const DROP = FIXTURE_IDS.galaxy;
const NOW = Date.parse("2026-11-23T10:00:00Z");

type Sent = { scope?: string; do: string; messages?: { type: string; seq: number }[] } & Record<
  string,
  unknown
>;
let sent: Sent[];
const checkServer = createSchemaValidator("ServerMessage");
let refuse: number | "network" | null;
/** The mock as the fake server's first `reset` found it (the panel aligns the mock first). */
let atFirstReset: { resets: number; bidsUsed: number | undefined } | null;
let mocks: Omit<MockControls, "use" | "clearScenarios"> & {
  use: Mock<MockControls["use"]>;
  clearScenarios: Mock<MockControls["clearScenarios"]>;
};
let resets: number;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  sent = [];
  refuse = null;
  atFirstReset = null;
  resets = 0;
  const api = createMockApi();
  mocks = {
    ready: true,
    get db() {
      return api.db;
    },
    log: api.log,
    unhandled: [],
    liveScope: "t1",
    use: vi.fn<MockControls["use"]>(),
    clearScenarios: vi.fn<MockControls["clearScenarios"]>(),
    reset: () => {
      resets += 1;
      api.reset();
    },
  };
  window.__dropMocks = mocks;
  window.history.replaceState({}, "", `/drop/live/?code=${createMockApi().db.drops[DROP]!.code}`); // by its code (F41)
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe(`http://127.0.0.1:${LOCAL_LIVE_PORT}/control`);
      if (refuse === "network") throw new TypeError("Failed to fetch");
      const body = JSON.parse(String(init.body)) as Sent;
      if (body.do === "reset" && !atFirstReset) {
        atFirstReset = { resets, bidsUsed: mocks.db.myDrops[DROP]?.bidsUsed };
      }
      sent.push(body);
      return refuse ? new Response("nope", { status: refuse }) : Response.json({ ok: true });
    }),
  );
});
afterEach(() => {
  delete window.__dropMocks;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** The live room's panel (`room`), or Home's (F06h: "Run a drop" only). */
function renderPanel(room = true) {
  const client = new QueryClient();
  const invalidated = vi.spyOn(client, "invalidateQueries");
  const { unmount } = render(
    <QueryClientProvider client={client}>
      <LiveDemoPanel room={room} />
    </QueryClientProvider>,
  );
  return { invalidated, unmount };
}

const pill = () => screen.getByRole("button", { name: "Live room demo (mock mode)" });
async function choose(name: string) {
  if (!screen.queryByRole("dialog")) fireEvent.click(pill());
  const button = within(screen.getByRole("dialog")).getByRole("button", { name });
  await act(async () => fireEvent.click(button));
}

describe("F06e — the live room's demo panel", () => {
  it("collapsed: one tab on the right edge (16 × 64 px, the side gutter) with the marker; open: every room, event and answer", () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <LiveDemoPanel room />
      </QueryClientProvider>,
    );
    expect(container.querySelector(`[data-drop-demo="${DEMO_MARKER}"]`)).not.toBeNull();
    // F06h plan G3: in the 16 px gutter, never over the room's content.
    expect(pill().style).toMatchObject({ right: "0px", width: "16px", height: "64px" });
    // No Tailwind class: the folder is kept out of Tailwind's scan (the live build's CSS has nothing of it).
    expect(container.querySelector("[class]")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(pill());
    const dialog = screen.getByRole("dialog", { name: "Live room demo" });
    // 4 simulated-drop controls (F06g; Postpone, F25b) + 13 rooms and Last call (F28b) + 7 events + (placed + 12 codes +
    // 4) answers + Close.
    expect(within(dialog).getAllByRole("button")).toHaveLength(
      4 + 14 + 7 + 1 + BID_CODES.length + 4 + 1,
    );
    expect(within(dialog).getByRole("button", { name: "last-call" })).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Still checking (429, 6 s)" }),
    ).toBeInTheDocument();
    // Escape closes it, and focus goes back to the pill.
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(pill());
  });

  it("a room: the mock reset and aligned to it first, then the fake server reset and its reply, in the page's scope", async () => {
    const { invalidated } = renderPanel();
    mocks.db.myDrops[DROP]!.bidsUsed = 9; // something the reset must undo
    await choose("outbid");
    // The mock was reset and aligned before the fake server's reset (its REST reads after the reconnect agree).
    expect(atFirstReset).toEqual({ resets: 1, bidsUsed: 4 });
    expect(resets).toBe(1);
    const room = demoRoom("outbid", { dropId: DROP, nowMs: NOW });
    expect(sent.map((s) => s.do)).toEqual(["reset", "reply"]);
    expect(sent.every((s) => s.scope === "t1")).toBe(true);
    // The room's messages, its snapshot's phases with the contract's kinds (B26: the V2 room names phases by kind).
    const KINDS = ["WARMUP", "HEATING", "HOT", "FINAL", "LAST"]; // the fake drop's five phases (F25b)
    const messages = room.messages.map((message) =>
      message.type === "snapshot"
        ? { ...message, phases: message.phases.map((p, i) => ({ ...p, kind: KINDS[i] })) }
        : message,
    );
    expect(sent[1]).toEqual({ scope: "t1", do: "reply", dropId: DROP, messages });
    expect(mocks.db.myDrops[DROP]).toMatchObject({ bidsUsed: 4 });
    expect(mocks.db.leaders[DROP]).toBe("Meron_19");
    expect(mocks.db.bids[DROP]!.at(-1)!.seq).toBe(311);
    expect(invalidated).toHaveBeenCalled();
    // Closed, so the room shows; the pill says nothing more, the panel says what happened.
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(pill());
    expect(screen.getByRole("status")).toHaveTextContent("Room → outbid");
    expect(screen.getByRole("dialog")).toHaveTextContent("Room: outbid · seq 311");
  });

  it("Last call (F28b): the final room with a fifth phase, LAST at 0:10, valid by the contract", async () => {
    renderPanel();
    await choose("last-call");
    const reply = sent.find((s) => s.do === "reply")!;
    const snapshot = (reply.messages as DropMessage[]).find((m) => m.type === "snapshot")!;
    if (snapshot.type !== "snapshot") throw new Error("no snapshot");
    expect(snapshot.phases.map((phase) => phase.kind)).toEqual([
      "WARMUP",
      "HEATING",
      "HOT",
      "FINAL",
      "LAST",
    ]);
    expect(snapshot).toMatchObject({ phaseIndex: 4, resetS: 10, nextPhaseAt: null });
    expect(Date.parse(snapshot.deadlineAt!) - Date.parse(snapshot.serverTime)).toBe(10_000);
    for (const message of reply.messages as DropMessage[]) {
      expect(checkServer(message), message.type).toBeNull();
    }
    // The mock's REST drop says the same (one server).
    expect(mocks.db.drops[DROP]!.phases.at(-1)).toMatchObject({ kind: "LAST", resetS: 10 });
    // The board's outbid Last call: the snapshot agrees with the user's `you` (review D1).
    const you = (reply.messages as DropMessage[]).find((m) => m.type === "you");
    expect(you).toMatchObject({ isLeader: false });
    expect(snapshot.leaderHandle).toBe("Meron_19");
    expect(snapshot.recentBids.at(-1)!.handle).toBe("Meron_19");
  });

  it("Last call's events stay in it: a bid keeps LAST and 0:10; no phase.soon after the last phase (review C1)", async () => {
    renderPanel();
    await choose("last-call");
    sent = [];
    await choose("Someone bids");
    const bid = (sent[0]!.messages as DropMessage[]).find((m) => m.type === "bid")!;
    if (bid.type !== "bid") throw new Error("no bid");
    expect(bid).toMatchObject({ phaseIndex: 4, resetS: 10 });
    expect(Date.parse(bid.deadlineAt!) - NOW).toBe(10_000);
    expect(checkServer(bid)).toBeNull();
    sent = [];
    await choose("Final phase in 1:00");
    expect(sent).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent(/last phase/);
  });

  it("events wait for a room, then carry its seq: a bid is the next one, the rest the room's", async () => {
    renderPanel();
    fireEvent.click(pill());
    expect(screen.getByRole("button", { name: "Someone bids" })).toBeDisabled();
    await choose("outbid");
    sent = [];
    await choose("Someone bids"); // Meron_19 leads, so Abel_77 bids
    await choose("Accepted (your bid 5)");
    await choose("Final phase in 1:00");
    await choose("Closed");
    expect(sent.map((s) => [s.do, s.messages?.map((m) => `${m.type} ${m.seq}`)])).toEqual([
      ["push", ["bid 312"]],
      ["push", ["bid 313", "you 313"]],
      ["push", ["phase.soon 313"]],
      ["push", ["closed 313"]],
    ]);
    expect(sent[0]).toMatchObject({ messages: [{ bid: { handle: "Abel_77" } }] });
    // …and the mock moved with the room.
    expect(mocks.db.drops[DROP]).toMatchObject({ status: "AWARDED", bidCount: 313 });
    expect(mocks.db.myDrops[DROP]).toMatchObject({ bidsUsed: 5 });
  });

  it("silence: the fake server goes quiet and the mock goes back to the chosen room (it comes back on reconnect)", async () => {
    renderPanel();
    await choose("leading");
    await choose("Someone bids");
    expect(mocks.db.leaders[DROP]).toBe("Meron_19");
    sent = [];
    await choose("Silence (C10)");
    // The room again, above the pushed bid (313), as the next sub's reply; then the quiet socket.
    expect(sent.map((s) => [s.do, s.messages?.map((m) => `${m.type} ${m.seq}`)])).toEqual([
      ["reply", ["snapshot 314", "you 314"]],
      ["silence", undefined],
    ]);
    expect(resets).toBe(2);
    expect(mocks.db.leaders[DROP]).toBe("Selam_42");
    expect(mocks.db.bids[DROP]!.at(-1)!.seq).toBe(314);
    fireEvent.click(pill());
    expect(screen.getByRole("dialog")).toHaveTextContent("Room: leading · seq 314");
  });

  it("a room never goes back in seq: the client would ignore its you (drop-state.ts)", async () => {
    renderPanel();
    await choose("leading"); // 312
    await choose("not-yet"); // 311 in the stories
    const reply = sent.at(-1)!;
    expect(reply.messages!.map((m) => `${m.type} ${m.seq}`)).toEqual(["snapshot 313", "you 313"]);
    expect(mocks.db.bids[DROP]!.at(-1)!.seq).toBe(313);
  });

  it("each answer arms its scenario for one bid only; a room clears it", async () => {
    renderPanel();
    const armed = async (name: string) => {
      mocks.use.mockClear();
      mocks.clearScenarios.mockClear();
      await choose(name);
      expect(mocks.clearScenarios).toHaveBeenCalledTimes(1);
      return mocks.use.mock.calls;
    };
    expect(await armed("Placed (default)")).toEqual([]);
    expect(await armed("TOO_LATE")).toEqual([["bid:TOO_LATE", { once: true }]]);
    expect(await armed("FLAG_OFF")).toEqual([["bid:FLAG_OFF", { once: true }]]);
    expect(await armed("No answer (twice)")).toEqual([
      ["bid:NETWORK", { once: true }],
      ["bid:NETWORK", { once: true }],
    ]);
    expect(await armed("Lost answer")).toEqual([["bid:LOST", { once: true }]]);
    expect(await armed("Slow (429, 3 s)")).toEqual([
      ["bid:RATE_LIMITED", { once: true, retryAfterS: 3 }],
    ]);
    // F28b: held past the mock's ceiling + 1 s (4 s), so the room says "Still checking" before the resend's 201.
    expect(await armed("Still checking (429, 6 s)")).toEqual([
      ["bid:RATE_LIMITED", { once: true, retryAfterS: 6 }],
    ]);
    const breakUntil = new Date(NOW + DEMO_BREAK_MS).toISOString();
    expect(await armed("ON_BREAK")).toEqual([["bid:ON_BREAK", { once: true, breakUntil }]]);
    expect(await armed("EXCLUDED")).toEqual([["bid:EXCLUDED", { once: true }]]);
    expect(mocks.db.me.excludedUntil).toBe(breakUntil);
    // Another answer takes the exclusion back; so does a room (the mock's reset).
    await armed("Placed (default)");
    expect(mocks.db.me.excludedUntil).toBeNull();
    await armed("EXCLUDED");
    await choose("outbid");
    expect(mocks.db.me.excludedUntil).toBeNull();
    fireEvent.click(pill());
    expect(screen.getByRole("dialog")).toHaveTextContent("next bid: Placed (default)");
    // Every code has its button.
    for (const code of BID_CODES) expect(screen.getByRole("button", { name: code })).toBeEnabled();
  });

  it("after a bid, the armed answer reads as used: the next bid is placed", async () => {
    renderPanel();
    await choose("outbid");
    await choose("TOO_LATE");
    fireEvent.click(pill());
    expect(screen.getByRole("dialog")).toHaveTextContent("next bid: TOO_LATE");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    (mocks.log as LoggedRequest[]).push({ op: "POST /drops/{dropId}/bids" } as LoggedRequest);
    await act(async () => fireEvent.click(pill()));
    expect(screen.getByRole("dialog")).toHaveTextContent("next bid: placed (TOO_LATE used)");
  });

  it("silence keeps the armed answer: the room comes back with it", async () => {
    renderPanel();
    await choose("outbid");
    await choose("No answer (twice)");
    mocks.use.mockClear();
    await choose("Silence (C10)");
    expect(mocks.use.mock.calls).toEqual([
      ["bid:NETWORK", { once: true }],
      ["bid:NETWORK", { once: true }],
    ]);
    fireEvent.click(pill());
    expect(screen.getByRole("dialog")).toHaveTextContent("next bid: No answer (twice)");
  });

  it("ON_BREAK: the server's /me says so too, until another answer", async () => {
    renderPanel();
    await choose("outbid");
    await choose("ON_BREAK");
    expect(mocks.db.me.breakUntil).toBe(new Date(NOW + DEMO_BREAK_MS).toISOString());
    await choose("Placed (default)");
    expect(mocks.db.me.breakUntil).toBeNull();
  });

  it("someone's bid waits until a placed bid of the user's reached the room (D5: push Accepted first)", async () => {
    renderPanel();
    await choose("outbid");
    (mocks.log as LoggedRequest[]).push({
      op: "POST /drops/{dropId}/bids",
      status: 201,
    } as LoggedRequest);
    sent = [];
    await choose("Someone bids");
    expect(sent).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent(/push Accepted first/);
    await choose("Accepted (your bid 5)");
    await choose("Someone bids");
    expect(sent.map((s) => s.messages?.map((m) => `${m.type} ${m.seq}`))).toEqual([
      ["bid 312", "you 312"],
      ["bid 313"],
    ]);
  });

  it("a refusal from the fake server shows, the panel stays open, and the room stays as it was", async () => {
    renderPanel();
    await choose("outbid");
    refuse = 403;
    await choose("leading");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Room not changed: fake live server: reset → 403 nope",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("Room: outbid · seq 311");
    expect(mocks.db.leaders[DROP]).toBe("Meron_19"); // the mock back as outbid's server
    expect(mocks.db.myDrops[DROP]).toMatchObject({ bidsUsed: 4 });
  });

  it("a fake server that doesn't answer is named, with how to start it", async () => {
    renderPanel();
    refuse = "network";
    await choose("outbid");
    expect(screen.getByRole("status")).toHaveTextContent(
      new RegExp(`127\\.0\\.0\\.1:${LOCAL_LIVE_PORT} didn't answer.*pnpm fake-live`),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("Room: as it opened");
  });

  it("a page whose ?code= the mock doesn't have says so and sends nothing", async () => {
    window.history.replaceState({}, "", "/drop/live/?code=DR-ZZZZZ");
    renderPanel();
    await choose("outbid");
    expect(sent).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent("No drop in the mock for this ?code=.");
  });
});

describe("F06g — the simulated drop from the panel", () => {
  const status = () => screen.getByRole("dialog").querySelector("[data-sim-status]");

  it("Fast drop: the mock reset to a fresh scheduled drop, then the fake server reset and its reply; Stop ends it", async () => {
    renderPanel();
    mocks.db.myDrops[DROP]!.bidsUsed = 9; // something the start must undo
    await choose("Fast drop (~2 min)");
    expect(screen.queryByRole("dialog")).toBeNull(); // closed, so the room can be played
    expect(resets).toBe(1);
    // F06h: scheduled, the user not in it yet (they join through A4).
    expect(atFirstReset).toEqual({ resets: 1, bidsUsed: undefined });
    expect(sent.map((s) => s.do)).toEqual(["reset", "reply"]);
    expect(sent.every((s) => s.scope === "t1")).toBe(true);
    // 0.13.0 (B21): not joined and SCHEDULED, so the reply is empty (lifecycle messages only).
    expect(sent[1]!.messages).toEqual([]);
    expect(mocks.db.drops[DROP]!.status).toBe("SCHEDULED");

    fireEvent.click(pill());
    expect(status()).toHaveTextContent(
      /^Simulated drop scheduled \(fast\) · Galaxy A17 under Upcoming · starts at \d\d:\d\d:\d\d$/,
    );
    await choose("Stop");
    expect(screen.getByRole("status")).toHaveTextContent("Simulated drop stopped");
    expect(status()).toBeNull();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Stop" })).toBeDisabled();
  });

  it("a demo room stops the simulated drop: one server at a time", async () => {
    renderPanel();
    await choose("Fast drop (~2 min)");
    await choose("outbid");
    fireEvent.click(pill());
    expect(status()).toBeNull();
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Stop" })).toBeDisabled();
  });

  it("a demo room after a simulated drop starts above its seqs: the room applies its you (review L1)", async () => {
    renderPanel();
    // The sim's drop starts above the fixture's feed; its own reply to a user who hasn't joined is empty (0.13.0).
    const simSeq = Math.max(
      mocks.db.drops[DROP]!.bidCount ?? 0,
      ...(mocks.db.bids[DROP] ?? []).map((row) => row.seq),
    );
    await choose("Fast drop (~2 min)");
    await choose("Stop");
    sent = [];
    await choose("outbid");
    const reply = sent.find((s) => s.do === "reply")!.messages!;
    expect(reply.find((m) => m.type === "you")!.seq).toBeGreaterThanOrEqual(simSeq);
  });
});

describe("F06h — the panel on Home and the simulated drop across screens", () => {
  const status = () => screen.getByRole("dialog").querySelector("[data-sim-status]");
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    window.sessionStorage.clear();
  });

  it("on Home: only Run a drop; Fast drop schedules the Galaxy A17 and turns the reload alignment on", async () => {
    renderPanel(false);
    fireEvent.click(pill());
    const dialog = screen.getByRole("dialog", { name: "Live room demo" });
    // Fast, Real-time, Postpone (F25b), Stop + Close: no room, event or answer outside the room.
    expect(within(dialog).getAllByRole("button")).toHaveLength(5);
    await choose("Fast drop (~2 min)");
    expect(mocks.db.drops[DROP]).toMatchObject({ status: "SCHEDULED" });
    expect(mocks.db.myDrops[DROP]).toBeUndefined();
    expect(sent.map((s) => s.do)).toEqual(["reset", "reply"]);
    expect(window.sessionStorage.getItem("drop.mocks.sim")).toBe("on");
    fireEvent.click(pill());
    expect(status()).toHaveTextContent("Simulated drop scheduled (fast)");
    // Postpone (F25b): still scheduled, a new start, the first kept; the room is told.
    const first = mocks.db.drops[DROP]!.startAt;
    await choose("Postpone");
    expect(mocks.db.drops[DROP]).toMatchObject({
      status: "SCHEDULED",
      postponedFromStartAt: first,
    });
    expect(mocks.db.drops[DROP]!.startAt).not.toBe(first);
    expect(sent.at(-1)).toMatchObject({ do: "push", messages: [{ type: "postponed" }] });
    await choose("Stop");
    expect(status()).toBeNull();
  });

  it("the app's queries go stale when the drop changes stage — not on each bid — on whichever screen the user is", async () => {
    vi.useFakeTimers({ now: NOW });
    const { invalidated, unmount } = renderPanel(false);
    await choose("Fast drop (~2 min)");
    const scheduled = invalidated.mock.calls.length;
    expect(scheduled).toBeGreaterThan(0);
    await act(() => vi.advanceTimersByTimeAsync(45_100)); // the start
    expect(mocks.db.drops[DROP]!.status).toBe("LIVE");
    expect(invalidated).toHaveBeenCalledTimes(scheduled + 1);
    await act(() => vi.advanceTimersByTimeAsync(30_000)); // bots bid
    expect(mocks.db.bids[DROP]!.length).toBeGreaterThan(0);
    expect(invalidated).toHaveBeenCalledTimes(scheduled + 1);
    unmount(); // the user went on to another screen
    await act(() => vi.advanceTimersByTimeAsync(300_000)); // the bots fade out: the close
    expect(mocks.db.drops[DROP]!.status).toMatch(/^(AWARDED|NO_WINNER)$/);
    expect(invalidated).toHaveBeenCalledTimes(scheduled + 2);
  });
});
