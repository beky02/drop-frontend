// The live room (F06a) on the app's real wiring: the session, the QueryClient, the live store and its refetch after
// snapshots, F05a's in-memory fake live server and the shared mock API. Fake timers drive the socket, the ticker and
// the 3 s rules.
import { dropMeQuery, queryKeys } from "@drop/api";
import { FIXTURE_IDS, createMockApi, dropCode } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { LIVE_TIMING } from "@drop/live";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "@drop/ui";
import { YOU_WAIT_MS } from "../../lib/live";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useDevicePrefs } from "../../state/device-prefs";
import { useToasts } from "../../state/toasts";
import { renderLiveRoom, serve } from "../../test/live-room";
import { CLOSE_SPREAD_MS } from "./room-screen";
// The room loads phase 2's top-up sheet lazily: loaded here first, so the tap's import resolves at once (F73).
import "./room-topup-sheet";
import { createMockTelebirr } from "@drop/telebirr/mock";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/live/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.search(),
}));
const reload = vi.hoisted(() => vi.fn());
vi.mock("../../lib/reload", () => ({ reloadPage: reload }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const DROP = FIXTURE_IDS.galaxy;
/** The 0:52 room of the stories: 2,200 s in (phase 3, "Hot"), bid 3412 by Selam_42 (the user), 3411 by Meron_19. */
const AT = 2200;

let fake: FakeLive;
let story: LiveStory;
const vibrate = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  navigation.replace.mockReset();
  navigation.setUrl(`/drop/live/?code=${dropCode(DROP)}`);
  vibrate.mockReset();
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
});
afterEach(() => {
  vi.useRealTimers();
});

function world(serverOffsetMs = 0) {
  fake = createFakeLive({ serverOffsetMs });
  story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - AT * 1000 });
}
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** A string with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
const bar = () =>
  screen.getByRole("button", {
    name: /bid|leading|top up|limit|reconnect|ended|paused|checking|balance/i,
  });
/** The leader block's line for this user (V2: `data-tone`). */
const statusLine = () => document.querySelector("[data-tone]");
const digits = () => document.querySelector("[data-digits]")?.textContent ?? null;
/** The room's always-mounted polite region under the app bar (reconnecting, paused, ended, the phase banner). */
const notices = () => document.querySelector('main [role="status"][aria-live="polite"]');

async function open(options: Parameters<typeof renderLiveRoom>[1] = {}) {
  const mock = options.mock ?? createMockApi({ liveUrl: FAKE_LIVE_URL });
  const room = await renderLiveRoom(fake, { ...options, mock });
  await run(50); // ticket, socket, sub, the reply, the first pong
  return room;
}

describe("the live room from the server's state (F06a)", () => {
  it("C5: outbid by Meron_19, Bid back · ETB 10, next and then, spent of the max, the last three bids", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ]);
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Live drop");
    expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
    expect(text(bar())).toBe("Bid back · ETB 10");
    expect(
      screen.getByText("Then ETB 15", {
        normalizer: (s) => s.replaceAll(" ", " "),
      }),
    ).toBeInTheDocument();
    expect(document.body.textContent?.replaceAll(" ", " ")).toContain(
      "6 of 10 bids left · spent ETB 28 of 168",
    );
    const feed = screen.getByRole("list");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("1,284 in this drop")).toBeInTheDocument();
  });

  it.each([
    // The newest row (the last: Meron_19's 3411) without a mask; the snapshot's own leader mask set.
    ["the snapshot's mask, not the row's", "+251 9•• ••• •19", null, "+251 9•• ••• •19"],
    // The leader opted out: null on the snapshot is "Verified · number hidden", whatever a row still says.
    ["null: number hidden, not the row's", null, "+251 9•• ••• •19", "Verified · number hidden"],
    // A server that leaves the field out: the newest row's mask when that row is the leader's (review Q7).
    ["absent: the leader's own newest row", undefined, "+251 9•• ••• •19", "+251 9•• ••• •19"],
  ] as const)(
    "the leader's mask is the snapshot's leaderPhoneMask (only if they opted in): %s (F28a AC6)",
    async (_, leaderPhoneMask, rowMask, shown) => {
      world();
      const snapshot = story.snapshot(3411, AT);
      const withoutMask = { ...snapshot };
      delete withoutMask.leaderPhoneMask;
      serve(fake, DROP, [
        {
          ...withoutMask,
          recentBids: snapshot.recentBids.map((row) => ({ ...row, phoneMask: rowMask })),
          ...(leaderPhoneMask === undefined ? {} : { leaderPhoneMask }),
        },
        story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
      ]);
      await open();
      const leader = screen.getByRole("region", { name: "Leading now" });
      expect(leader).toHaveTextContent("Meron_19");
      expect(leader).toHaveTextContent(shown);
      if (leaderPhoneMask === null) expect(leader).not.toHaveTextContent("•19");
    },
  );

  it("no leaderPhoneMask and the newest row isn't the leader's: number hidden, never another bidder's mask (Q7)", async () => {
    world();
    const snapshot = story.snapshot(3411, AT);
    delete snapshot.leaderPhoneMask;
    // The newest row (3411, Meron_19's) is now Abel_77's, masked; the snapshot still names Meron_19.
    const rows = snapshot.recentBids.map((row, i, all) =>
      i === all.length - 1 ? { ...row, handle: "Abel_77", phoneMask: "+251 9•• ••• •77" } : row,
    );
    serve(fake, DROP, [
      { ...snapshot, recentBids: rows, leaderHandle: "Meron_19" },
      story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ]);
    await open();
    const leader = screen.getByRole("region", { name: "Leading now" });
    expect(leader).toHaveTextContent("Meron_19");
    expect(leader).toHaveTextContent("Verified · number hidden");
    expect(leader).not.toHaveTextContent("•77");
  });

  it("a newer bid by someone else shows outbid at once (AC 2; the haptic is F28b's)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT),
      story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
    ]);
    await open();
    expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
    expect(text(bar())).toBe("You're leading");

    // Meron_19's 3413: no `you` yet (the outbid one is best effort), the snapshot's leader is enough.
    act(() => fake.push(story.bid(3413, AT + 4)));
    await run(0);
    expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
    expect(text(bar())).toBe("Bid back · ETB 15");
  });

  it.each([
    [true, [[[30, 80, 30]]]],
    [false, []],
  ] as const)(
    "the room's feedback (F28b AC1): led, then another's bid → the outbid vibration; Sound effects %s",
    async (sound, calls) => {
      useDevicePrefs.setState({ sound });
      try {
        world();
        serve(fake, DROP, [
          story.snapshot(3412, AT),
          story.you(3412, AT, {
            isLeader: true,
            bidsUsed: 5,
            nextBidNumber: 6,
            nextFeeSantim: 1500,
          }),
        ]);
        await open();
        expect(text(bar())).toBe("You're leading");
        expect(vibrate).not.toHaveBeenCalled(); // opening while leading: nothing
        act(() => fake.push(story.bid(3413, AT + 4))); // Meron_19's
        await run(0);
        expect(vibrate.mock.calls).toEqual(calls);
      } finally {
        useDevicePrefs.setState({ sound: true });
      }
    },
  );

  it("the outbid `you` before the public bid (contract: either order): still announced (A3)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT),
      story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
    ]);
    await open();
    expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
    const outbid = { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    act(() => fake.push(story.you(3413, AT + 4, outbid)));
    await run(0);
    act(() => fake.push(story.bid(3413, AT + 4)));
    await run(0);
    expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
    const assertive = document.querySelector('[aria-live="assertive"]');
    expect(assertive?.textContent).toBe("You've been outbid by Meron_19");
  });

  it("becoming the leader is read politely, once both answers agree; outbid empties it (06-acceptance §8; F36)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ]);
    await open();
    const polite = () => document.querySelector("[data-leading-announcement]");
    expect(polite()?.getAttribute("aria-live")).toBe("polite");
    expect(polite()?.textContent).toBe("");
    const leading = { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    act(() => fake.push(story.you(3412, AT + 4, leading)));
    await run(150);
    expect(polite()?.textContent).toBe(""); // the public bid hasn't said so yet (both answers must agree)
    act(() => fake.push(story.bid(3412, AT + 4))); // Selam_42's (an even seq)
    await run(0);
    expect(polite()?.textContent).toBe("You're leading");
    const outbid = { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    act(() => fake.push(story.you(3413, AT + 6, outbid)));
    act(() => fake.push(story.bid(3413, AT + 6)));
    await run(0);
    expect(polite()?.textContent).toBe("");
  });

  it("a spell with no answer while leading keeps the line: not read again on recovery (review L2)", async () => {
    world();
    const leading = { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT, leading)]);
    await open();
    const polite = () => document.querySelector("[data-leading-announcement]");
    expect(polite()?.textContent).toBe("You're leading");
    act(() => fake.silence());
    await run(3_100);
    expect(text(bar())).toBe("Reconnecting…");
    expect(polite()?.textContent).toBe("You're leading");
  });

  describe("back from the background (06-acceptance §9; the owner, 29 Nov 2026; F36)", () => {
    const pageIs = (state: "hidden" | "visible") => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      act(() => document.dispatchEvent(new Event("visibilitychange")));
    };
    const away = () =>
      useToasts.getState().toasts.filter((t) => t.title === "You were outbid while away");
    afterEach(() => {
      Reflect.deleteProperty(document, "visibilityState");
      useToasts.setState(useToasts.getInitialState(), true);
    });

    it("leading when the page hid, outbid by the resync's state: said once", async () => {
      world();
      serve(fake, DROP, [
        story.snapshot(3412, AT),
        story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
      ]);
      await open();
      expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
      pageIs("hidden");
      // While away, Meron_19 bid: the server's state the page comes back to.
      serve(fake, DROP, [
        story.snapshot(3413, AT + 6),
        story.you(3413, AT + 6, { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
      ]);
      pageIs("visible");
      await run(200);
      expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
      expect(away()).toHaveLength(1);
      pageIs("hidden");
      pageIs("visible");
      await run(200);
      expect(away()).toHaveLength(1); // not leading when it hid this time: nothing more
    });

    it("still leading on return: nothing said", async () => {
      world();
      serve(fake, DROP, [
        story.snapshot(3412, AT),
        story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
      ]);
      await open();
      pageIs("hidden");
      pageIs("visible");
      await run(200);
      expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
      expect(away()).toEqual([]);
    });

    it("not leading when the page hid: an outbid on return isn't 'while away'", async () => {
      world();
      serve(fake, DROP, [
        story.snapshot(3411, AT),
        story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
      ]);
      await open();
      pageIs("hidden");
      serve(fake, DROP, [
        story.snapshot(3413, AT + 6),
        story.you(3413, AT + 6, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
      ]);
      pageIs("visible");
      await run(200);
      expect(away()).toEqual([]);
    });

    const LEADING = { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    const OUTBID = { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    async function leadThenHide() {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT, LEADING)]);
      await open();
      expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
      pageIs("hidden");
    }

    it("the decision is the resync's answer: a rival's bid folded in while it is awaited says nothing (review Q1)", async () => {
      await leadThenHide();
      fake.play({
        name: "room",
        dropId: DROP,
        subReplies: [
          {
            delayMs: 2_000,
            messages: [story.snapshot(3413, AT + 6), story.you(3413, AT + 6, OUTBID)],
          },
        ],
        steps: [],
      });
      pageIs("visible");
      await run(400);
      act(() => fake.push(story.bid(3413, AT + 6))); // Meron_19's, before the answer
      await run(0);
      expect(away()).toEqual([]);
      await run(2_000);
      expect(away()).toHaveLength(1);
    });

    it("out of bids when outbid while away: still said, whatever the tone (review L1)", async () => {
      world();
      const last = { bidsUsed: 10, nextBidNumber: null, nextFeeSantim: null, spentSantim: 16_800 };
      serve(fake, DROP, [
        story.snapshot(3412, AT),
        story.you(3412, AT, { ...last, isLeader: true }),
      ]);
      await open();
      pageIs("hidden");
      serve(fake, DROP, [story.snapshot(3413, AT + 6), story.you(3413, AT + 6, last)]);
      pageIs("visible");
      await run(200);
      expect(text(statusLine())).toBe("You've used all 10 bids. Wait for the result.");
      expect(away()).toHaveLength(1);
    });

    it("paused on return: an outbid before the pause is still said (review L3)", async () => {
      await leadThenHide();
      serve(fake, DROP, [
        story.snapshot(3413, AT + 6, { status: "PAUSED", pausedAt: story.at(AT + 6) }),
        story.you(3413, AT + 6, OUTBID),
      ]);
      pageIs("visible");
      await run(200);
      expect(away()).toHaveLength(1);
    });

    it("hidden past the socket's sleep: the new socket's own answer decides, once (review L4)", async () => {
      await leadThenHide();
      await run(LIVE_TIMING.hiddenCloseAfterMs + 1_000);
      serve(fake, DROP, [story.snapshot(3413, AT + 40), story.you(3413, AT + 40, OUTBID)]);
      pageIs("visible");
      await run(3_000);
      expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
      expect(away()).toHaveLength(1);
    });
  });

  it("the user's leading `you` before their own public bid: locked, no outbid line, then leading (review L1)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ]);
    await open();
    expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
    // Selam_42's bid 5 (3412, even): its `you` may come up to 200 ms before the `bid` it follows (contract).
    const leading = { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    act(() => fake.push(story.you(3412, AT + 4, leading)));
    await run(150);
    expect(document.querySelector("button[data-state]")?.getAttribute("data-state")).toBe(
      "syncing",
    );
    expect(statusLine()).toBeNull(); // the two answers don't agree yet: no line
    expect(document.querySelector('[aria-live="assertive"]')?.textContent).toBe("");
    act(() => fake.push(story.bid(3412, AT + 4)));
    await run(0);
    expect(text(bar())).toBe("You're leading");
    expect(text(statusLine())).toBe("If nobody bids before 0:00, you win.");
  });

  it("the clock reads deadlineAt − serverNow within 250 ms, on the server's clock (AC 3)", async () => {
    world(7_340); // the phone is 7.34 s behind the server
    const deadlineAt = new Date(fake.serverNow() + 52_300).toISOString();
    serve(fake, DROP, [story.snapshot(3412, AT, { deadlineAt }), story.you(3412, AT)]);
    await open();
    const deadlineMs = Date.parse(deadlineAt);
    for (const step of [0, 90, 180, 370, 610, 1_000, 4_130, 9_999, 20_250]) {
      await run(step);
      const now = Date.now();
      const exact = remainingMs({ deadlineMs, clientNowMs: now, serverOffsetMs: 7_340 });
      const tickOld = remainingMs({ deadlineMs, clientNowMs: now - 250, serverOffsetMs: 7_340 });
      expect([formatCountdown(exact), formatCountdown(tickOld)]).toContain(digits());
    }
  });

  // F23a (0.13.0, B21): a user who hasn't joined gets the lobby — the clock, the phase and the counts, never the feed,
  // the leader or a bid bar; no "Joining closed" (joining stays open while live, ADR-F10).
  it("the lobby (not paid): never the room — sent to the live join sheet (rule 11; F28a AC2)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT, { registeredCount: 1290 })]);
    // REST agrees: the user isn't in this drop (the mock's sample user is; a lobby alone no longer decides).
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    delete mock.db.myDrops[DROP];
    await open({ mock });
    expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
    expect(screen.queryByText(/Meron_19|Selam_42/)).toBeNull();
    expect(navigation.replace).toHaveBeenCalledWith(
      expect.stringMatching(/^\/drop\/\?code=[^&]+&sheet=join$/),
    );
  });

  it("the lobby with joining closed: Detail, not the join sheet (F28a AC2)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.drops[DROP]!.joinOpen = false;
    delete mock.db.myDrops[DROP];
    await open({ mock });
    expect(navigation.replace).toHaveBeenCalledWith(
      expect.stringMatching(/^\/drop\/\?code=[^&]+$/),
    );
  });

  it("a live join just landed: the socket still answers with the lobby while REST says joined — no bounce to the sheet; the room asks again and opens (F28a L3; main's live-joined-toast, 29 Nov)", async () => {
    world();
    // The sub made before paying gets the lobby; the room's second sub, the joined user's room.
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.snapshot(3412, AT), story.you(3412, AT)] },
      ],
      steps: [],
    });
    await open(); // REST: the mock's sample user is in this drop
    await run(500);
    expect(navigation.replace).not.toHaveBeenCalledWith(expect.stringContaining("sheet=join"));
    expect(fake.subs(DROP)).toBe(2);
    expect(document.querySelector("button[data-state]")).not.toBeNull();
  });

  // F12a L2: with the lobby on the socket, the room waits for REST's word; a drop read that fails for good was a
  // spinner for good.
  it("the lobby, and REST's word (the user's own /drops/{id}/me since B31) fails for good: Try again, which reads it again — no endless spinner (F12a L2; F64)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.handlers.unshift(mock.scenario("myDrop:FORBIDDEN"));
    await open({ mock });
    await run(1_000); // a refused read (a coded answer) isn't retried
    const reads = () => mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/me").length;
    const before = reads();
    expect(before).toBeGreaterThan(0);
    const retry = screen.getByRole("button", { name: /try again/i });
    expect(document.querySelector("button[data-state]")).toBeNull();
    fireEvent.click(retry);
    await run(1_000);
    expect(reads()).toBe(before + 1); // read once more
    // Refused again: back to Try again, never a spinner.
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(document.querySelector("button[data-state]")).toBeNull();
  });

  it("the lobby while REST says joined: the socket is asked again and REST's word re-read after each wait, then Try again starts over (F12a L1/L2; F64)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    await open({ mock });
    // REST (the drop's /me) says joined; the socket keeps answering the lobby: asked again, re-read after each wait.
    await run(12_000);
    const reads = () => mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/me").length;
    const before = reads();
    const retry = screen.getByRole("button", { name: /try again/i });
    expect(document.querySelector("button[data-state]")).toBeNull();
    fireEvent.click(retry);
    await run(1_300); // Try again starts the ladder over: the socket asked at once, REST read after its first wait
    expect(reads()).toBe(before + 1);
    await run(12_000);
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(document.querySelector("button[data-state]")).toBeNull();
  });

  // F12c Q1: the prize card and the bar render through the kit, which throws on input it refuses (a price that isn't
  // whole santim): that part goes, never the room's clock and its button.
  it("a prize price the kit refuses takes down the prize card only: the clock and the bid button stay (F12c Q1)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.drops[DROP]!.product.referencePriceSantim = 1.5;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await open({ mock });
    await run(300);
    expect(document.querySelector("button[data-state]")).not.toBeNull();
    expect(screen.getByRole("timer")).toBeInTheDocument();
    error.mockRestore();
  });

  it("a balance the kit refuses takes down the wallet chip, never the bar's Back or the room (F12d's quality Q1)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT, { balanceSantim: 1.5 })]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.wallet.balanceSantim = 1.5; // whichever the room reads, the kit refuses it
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await open({ mock });
    await run(300);
    expect(screen.getByRole("link", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Live drop" })).toBeInTheDocument();
    // The bottom bar reads the same balance for its price line: its own boundary offers Try again there.
    error.mockRestore();
  });

  // F12a L1: the socket can answer the room's second sub with the lobby again (a lagging replica, a hand-over); one ask
  // left the room on loading for good.
  it("the socket keeps answering with the lobby while REST says joined: the room asks again (1, 2, 4 s) and opens (F12a L1)", async () => {
    world();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.snapshot(3412, AT), story.you(3412, AT)] },
      ],
      steps: [],
    });
    await open();
    await run(500);
    expect(fake.subs(DROP)).toBe(2);
    expect(document.querySelector("button[data-state]")).toBeNull();
    await run(1_000);
    expect(fake.subs(DROP)).toBe(3);
    await run(2_000);
    expect(fake.subs(DROP)).toBe(4);
    expect(navigation.replace).not.toHaveBeenCalledWith(expect.stringContaining("sheet=join"));
    expect(document.querySelector("button[data-state]")).not.toBeNull();
  });

  // F12f (live-clock L1 on F12a's ladder): a later lobby spell (a reconnect answered by a lagging replica) gets the whole
  // ladder again, asked at once, never the old spell's leftover step.
  it("a second lobby spell after the room opened asks again at once, then after 1 s, and opens (F12f L1)", async () => {
    world();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.snapshot(3412, AT), story.you(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.lobby(3412, AT)] },
        { messages: [story.snapshot(3412, AT), story.you(3412, AT)] },
      ],
      steps: [],
    });
    await open();
    await run(500 + 1_000 + 2_000);
    expect(fake.subs(DROP)).toBe(4);
    expect(document.querySelector("button[data-state]")).not.toBeNull(); // the room, on the third ask
    // The connection drops; the reconnect's sub is answered by the lobby while REST still says joined.
    act(() => fake.drop());
    // The reconnect (0.5–2 s), its lobby, an ask at once and one more after 1 s: the room again. The old spell's
    // leftover step would have waited 4 s before asking anything.
    await run(4_000);
    expect(fake.subs(DROP)).toBe(7);
    expect(document.querySelector("button[data-state]")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /try again/i })).toBeNull();
  });

  it("the lobby every time while REST says joined: no endless spinner — after the tries, Try again, which asks again (F12a L1)", async () => {
    world();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.lobby(3412, AT)] }],
      steps: [],
    });
    await open();
    await run(500 + 1_000 + 2_000 + 4_000 + 500);
    expect(fake.subs(DROP)).toBe(5); // the first sub, the one at once, then 1, 2 and 4 s
    // The last ask's answer gets its wait too: no error in the render that sent it.
    expect(screen.queryByRole("button", { name: /try again/i })).toBeNull();
    await run(4_000);
    expect(fake.subs(DROP)).toBe(5);
    const retry = screen.getByRole("button", { name: /try again/i });
    expect(document.querySelector("button[data-state]")).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalledWith(expect.stringContaining("sheet=join"));
    fireEvent.click(retry);
    await run(500);
    expect(fake.subs(DROP)).toBe(6);
  });

  it("no session (outside telebirr): no ticket, never a room — the room is a protected route, the gate sends the user to the sign-in sheet (F23 Q2, F33a)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    await open({
      bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
    });
    await run(500);
    expect(navigation.replace).toHaveBeenCalledWith(
      expect.stringMatching(/^\/\?sheet=signin&step=start&reason=general&next=%2Fdrop%2Flive%2F/),
    );
    expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
    expect(fake.connections).toHaveLength(0);
  });

  it("offline before the first snapshot: Try again while still offline turns busy (no reload); back online the room opens by itself (F43 scenario 3)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    fake.refuse(4000); // the outage: no socket opens until the device is back
    let online = false;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    try {
      await open();
      await run(500);
      expect(screen.getByRole("heading", { name: "You're offline" })).toBeInTheDocument();
      const retry = screen.getByRole("button", { name: /try again/i });
      expect(retry).not.toHaveAttribute("aria-busy", "true");
      reload.mockReset();
      fireEvent.click(retry);
      // The tap shows it was heard (the existing busy state, "Please wait…"), and reloads nothing while offline.
      expect(screen.getByRole("button", { name: /try again|please wait/i })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      expect(reload).not.toHaveBeenCalled();
      // Back online: the client reconnects by itself, and the button is no longer busy meanwhile.
      await run(4000); // the refusals end with the outage
      online = true;
      await act(async () => {
        window.dispatchEvent(new Event("online"));
      });
      await run(2000);
      expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
      expect(reload).not.toHaveBeenCalled(); // the live client reconnected; nothing reloaded
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
    }
  });

  it("4409 (replaced): Try again while offline turns busy, never reconnects by itself; back online the tap reloads (F43 scenario 7, F05g A3, review Q7)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    let online = true;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    try {
      await open();
      await run(500);
      const sockets = fake.connections.length;
      act(() => fake.drop(4409));
      await run(500);
      const retry = () => screen.getByRole("button", { name: /try again|please wait/i });
      expect(retry()).not.toHaveAttribute("aria-busy", "true");
      online = false;
      reload.mockReset();
      fireEvent.click(retry());
      expect(retry()).toHaveAttribute("aria-busy", "true");
      await run(10_000);
      expect(reload).not.toHaveBeenCalled(); // offline: nothing yet
      expect(fake.connections).toHaveLength(sockets); // and never a reconnect by itself (the contract)
      online = true;
      await act(async () => {
        window.dispatchEvent(new Event("online"));
      });
      await run(2000);
      // Back online: the user's tap is carried out once, a reload (a new client), not a socket of this one.
      expect(reload).toHaveBeenCalledTimes(1);
      expect(fake.connections).toHaveLength(sockets);
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
    }
  });

  it("4409, offline tap, and a WebView that never fires `online`: the flag's check reloads once it reads online (review Q7)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    let online = true;
    Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    try {
      await open();
      await run(500);
      act(() => fake.drop(4409));
      await run(500);
      online = false;
      reload.mockReset();
      fireEvent.click(screen.getByRole("button", { name: /try again/i }));
      await run(3000);
      expect(reload).not.toHaveBeenCalled();
      online = true; // no `online` event
      await run(1500);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      delete (navigator as { onLine?: boolean }).onLine;
    }
  });

  it("before B21, a non-player's snapshot: never the room either, sent to the join sheet (rule 11)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, { isRegistered: false }),
      story.you(3412, AT, { isRegistered: false }),
    ]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    delete mock.db.myDrops[DROP]; // REST agrees
    await open({ mock });
    expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
    expect(screen.queryByText(/Meron_19|Selam_42/)).toBeNull();
    expect(navigation.replace).toHaveBeenCalledWith(expect.stringMatching(/&sheet=join$/));
  });

  describe("where the room sends the user (AC 5)", () => {
    it("closed → the result", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      expect(navigation.replace).not.toHaveBeenCalled();
      act(() => fake.push(story.closed(3412, AT + 52, "Selam_42")));
      await run(CLOSE_SPREAD_MS); // the room's own delay after a close, below this (F75 D1)
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/result\/\?code=/),
      );
    });
    // F41 review L1: the exits are by the page's own code, so a drop read that failed never leaves the room without one.
    it("the drop's read failed: closed → still the result, by the page's code (F41 L1)", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
      mock.handlers.unshift(mock.scenario("drop:FORBIDDEN"));
      const room = await open({ mock });
      // F57b: the drop came with its code; here it is gone from the cache (as after a hand-over) and its read is
      // refused, so the room has no drop data and only the page's code to exit by (review Q2).
      act(() => void room.client.resetQueries({ queryKey: queryKeys.dropAll(DROP) }));
      await run(500); // a refused read (a coded answer) isn't retried
      expect(mock.log.some((entry) => entry.op === "GET /drops/{dropId}")).toBe(true);
      act(() => fake.push(story.closed(3412, AT + 52, "Selam_42")));
      await run(CLOSE_SPREAD_MS); // the room's own delay after a close (F75 D1)
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?code=${dropCode(DROP)}`);
    });
    it("F75 D1: after a close the room shows its end for its own random delay, then the result (10,000 players don't read in one second)", async () => {
      vi.spyOn(Math, "random").mockReturnValue(0.5); // this room's delay: 5 s of CLOSE_SPREAD_MS
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      const room = await open();
      const from = room.mock.log.length;
      act(() => fake.push(story.closed(3412, AT + 52, "Selam_42")));
      await run(4_900);
      expect(navigation.replace).not.toHaveBeenCalled();
      expect(text(bar())).toBe("Drop ended"); // the room's own end, never a blank page
      expect(document.querySelector("[data-digits]")?.textContent).toBe("0:00");
      await run(200);
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/result\/\?code=/),
      );
      // Nothing read by the room meanwhile: the result's read is the next page's, after the delay.
      expect(room.mock.log.slice(from).map((entry) => entry.op)).toEqual([]);
    });
    it("F75 D7, review L2/L4: a resync during the close's wait reads nothing; leaving during it never sends the user on", async () => {
      vi.spyOn(Math, "random").mockReturnValue(0.5); // a 5 s wait
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      const room = await open();
      act(() => fake.push(story.closed(3412, AT + 52, "Selam_42")));
      await run(500);
      const from = room.mock.log.length;
      // A return or a gap during the wait: the closed drop's snapshot comes with no `you` (contract).
      serve(fake, DROP, [
        story.snapshot(3412, AT + 52, {
          status: "AWARDED",
          deadlineAt: story.at(AT + 52),
          nextPhaseAt: null,
        }),
      ]);
      act(() => room.live.getClient().resync(DROP));
      await run(3_000);
      expect(room.mock.log.slice(from).map((entry) => entry.op)).toEqual([]);
      // Back before the wait ends: no way out fires later from a room that is gone.
      act(() => room.view.unmount());
      await run(5_000);
      expect(navigation.replace).not.toHaveBeenCalled();
    });
    it("cancelled → the result", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      act(() => fake.push(story.cancelled(3412, AT + 5)));
      await run(0);
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/result\/\?code=/),
      );
    });
    for (const status of ["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"] as const) {
      it(`opened on a ${status} drop → the result`, async () => {
        world();
        serve(fake, DROP, [story.snapshot(3412, AT, { status })]);
        await open();
        expect(navigation.replace).toHaveBeenCalledWith(
          expect.stringMatching(/^\/drop\/result\/\?code=/),
        );
      });
    }
    it("a postpone is never an end (0.13.34, no funding gate): the room sends no one to the result or Detail", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      act(() => fake.push(story.postponed(3412, AT + 1, AT + 7200)));
      await run(500);
      expect(navigation.replace).not.toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/(result\/)?\?code=/),
      );
    });
    it("opened on a drop the funding gate postponed (before 0.13.34) → the result, its refund (as the waiting room; F59 review D1)", async () => {
      world();
      serve(fake, DROP, [
        story.snapshot(0, AT, {
          status: "POSTPONED",
          deadlineAt: null,
          phaseIndex: null,
          resetS: null,
          nextPhaseAt: null,
        }),
      ]);
      await open();
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/result\/\?code=[^&]+$/),
      );
    });
    it("not started yet → the waiting room", async () => {
      world();
      serve(fake, DROP, [
        story.snapshot(0, AT, {
          status: "SCHEDULED",
          deadlineAt: null,
          phaseIndex: null,
          resetS: null,
          nextPhaseAt: null,
        }),
      ]);
      await open();
      expect(navigation.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/drop\/wait\/\?code=/),
      );
    });
  });

  it("a malformed row keeps the clock and the button (AC 7)", async () => {
    world();
    const snapshot = story.snapshot(3412, AT);
    const recentBids = snapshot.recentBids.map((row, i) =>
      // The newest row (the room shows the newest three).
      i === snapshot.recentBids.length - 1 ? { ...row, at: "yesterday" } : row,
    );
    serve(fake, DROP, [{ ...snapshot, recentBids }, story.you(3412, AT)]);
    await open({ devTools: false }); // a live build: no validator in front of the room
    await run(1_000); // the feed's ages on their first tick
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.queryByRole("list")).toBeNull();
    expect(digits()).toMatch(/^0:5\d$/);
    expect(text(bar())).toBe("Bid back · ETB 10");
  });

  it("'Reconnecting…' is read in the room's always-mounted live region (AC 8)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    await open();
    const regions = [...document.querySelectorAll('[role="status"][aria-live="polite"]')];
    expect(regions.some((r) => r.textContent?.includes("Reconnecting"))).toBe(false);
    act(() => fake.silence());
    await run(3_100);
    const after = [...document.querySelectorAll('[role="status"][aria-live="polite"]')];
    const reading = after.find((r) => r.textContent?.includes("Reconnecting… your bids are safe"));
    expect(reading).toBeDefined();
    expect(regions).toContain(reading); // the same element, mounted before the banner came
    expect(text(bar())).toBe("Reconnecting…");
  });

  it("two phase.soon within 3 s each show 3 s (AC 8)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    await open();
    // Sent 60 s before the final phase (contract `phase.soon`).
    act(() => fake.push({ ...story.phaseSoon(3412, AT, 3), at: story.at(AT + 60) }));
    await run(0);
    const announced = "Final phase in 1:00. The clock drops to 0:30.";
    expect(notices()).toHaveTextContent(announced);
    // An assertive alert is read again on every change: its time stays as it was announced (A2).
    await run(1_500);
    expect(notices()).toHaveTextContent(announced);
    await run(2_000);
    // A pause moved the boundary: a new announcement, its own 3 s.
    act(() => fake.push({ ...story.phaseSoon(3412, AT + 2, 3), at: story.at(AT + 80) }));
    await run(1_500);
    expect(notices()).toHaveTextContent(/phase in/); // the first's 3 s are over, the second's aren't
    await run(1_600);
    expect(notices()).not.toHaveTextContent(/phase in/);
  });

  it("a remount within the minute shows the same phase.soon again, never read again (backlog F28a L4, review S1)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    const room = await open();
    act(() => fake.push({ ...story.phaseSoon(3412, AT, 3), at: story.at(AT + 60) }));
    await run(0);
    expect(notices()).toHaveTextContent(/Final phase in/);
    act(() => room.remount()); // Back and forward 1 s later: the announcement is still ahead
    await run(1_000);
    // Seen (the banner one minute before, 06-acceptance §4), not read: outside the room's live region.
    expect(screen.getByText(/^Final phase in/)).toBeVisible();
    expect(notices()).not.toHaveTextContent(/phase in/);
    // A new announcement (a pause moved the boundary) is read, once.
    act(() => fake.push({ ...story.phaseSoon(3412, AT + 2, 3), at: story.at(AT + 80) }));
    await run(0);
    expect(notices()).toHaveTextContent(/Final phase in/);
  });

  it("F75 D5: a mount past every lifetime reads nothing (the drop, /me, /config, /wallet, /drops/{id}/me): the start, every player's room in one second", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT)]);
    const room = await open();
    await run(1_000);
    // Every read the room holds as old as at the start (the waiting room's), the drop marked stale by `started`.
    const old = Date.now() - 6 * 60_000;
    for (const queryKey of [
      queryKeys.drop(DROP),
      queryKeys.me,
      queryKeys.config,
      queryKeys.wallet,
      queryKeys.dropMe(DROP),
    ]) {
      const data = room.client.getQueryData(queryKey);
      if (data !== undefined)
        act(() => void room.client.setQueryData(queryKey, data, { updatedAt: old }));
    }
    act(
      () =>
        void room.client.invalidateQueries({ queryKey: queryKeys.drop(DROP), refetchType: "none" }),
    );
    const from = room.mock.log.length;
    act(() => room.remount());
    await run(YOU_WAIT_MS + 1_000);
    expect(text(bar())).toBe("Bid back · ETB 10"); // the `you`'s numbers
    expect(room.mock.log.slice(from).map((entry) => entry.op)).toEqual([]);
  });

  it("F75 D4: REST's money only once read on this page: a cached wallet and drop state never show; read when no `you` comes", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3411, AT)]); // no `you` after the sub
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const room = await renderLiveRoom(fake, { mock });
    // Answers from another page, before this one opened: a balance and bids the server no longer has.
    const before = Date.now() - 1_000;
    const mine = await act(() => room.client.fetchQuery(dropMeQuery(room.api, DROP)));
    act(() => {
      room.client.setQueryData(
        queryKeys.wallet,
        { ...mock.db.wallet, balanceSantim: 999_900 },
        { updatedAt: before },
      );
      room.client.setQueryData(
        queryKeys.dropMe(DROP),
        { ...mine, bidsUsed: 8, nextBidNumber: 9, nextFeeSantim: 3_000 },
        { updatedAt: before },
      );
    });
    await run(50);
    const from = room.mock.log.length;
    expect(text(bar())).toBe("Checking your bids…");
    expect(document.body.textContent).not.toMatch(/9,999/);
    await run(YOU_WAIT_MS);
    await run(50);
    const reads = room.mock.log.slice(from).map((entry) => entry.op);
    expect(reads.sort()).toEqual(["GET /drops/{dropId}/me", "GET /wallet"]); // once each
    expect(text(bar())).toBe("Bid back · ETB 10"); // the mock's state, read here
  });

  it("before the user's own state answers: 'Checking your bids…', locked; then the REST state", async () => {
    world();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    serve(fake, DROP, [story.snapshot(3411, AT)]); // no `you` after the sub (contract request 005)
    await open({ delay: (path) => (path === `/drops/${DROP}/me` ? held : undefined) });
    expect(text(bar())).toBe("Checking your bids…");
    expect(bar()).toHaveAttribute("aria-disabled", "true");
    expect(statusLine()).toBeNull();
    await run(YOU_WAIT_MS); // no `you` within the wait: REST is due (F75 D4)
    act(() => release());
    await run(50);
    // The mock's Galaxy A17: 4 bids, ETB 28, bid 5 at ETB 10, Meron_19 leading.
    expect(text(bar())).toBe("Bid back · ETB 10");
    expect(text(statusLine())).toBe("You were outbid. Bid back to lead.");
  });

  it("after a resubscribe (no `you`), the last `you` stays until both refetches are newer (Q4, M1)", async () => {
    world();
    // The user is short of the next fee (C9a); the mock's wallet says ETB 85.
    const short = story.you(3411, AT, { balanceSantim: 400 });
    fake.play({
      name: "resync",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3411, AT), short] },
        { messages: [story.snapshot(3413, AT + 2)] }, // the resync's snapshot: no `you` (005)
      ],
      steps: [],
    });
    let holding = false;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await open({ delay: (path) => (holding && path === "/wallet" ? held : undefined) });
    await run(3_000); // the refetch after the first snapshot has answered
    expect(text(bar())).toBe("Not enough demo balance");
    holding = true;
    act(() => fake.push(story.bid(3413, AT + 2))); // 3412 never came: a gap, a resubscribe
    await run(3_000); // the snapshot, and its refetch: /drops/{id}/me answers, /wallet is held
    expect(text(bar())).toBe("Not enough demo balance");
    act(() => release());
    await run(100);
    // Both newer now, and the REST state has seen the user's bids: the server's wallet (ETB 85) wins.
    expect(text(bar())).toBe("Bid back · ETB 10");
  });

  it("a failed read of the user's state, with no `you`: the error and Try again, not 'Checking…' for good (Q1)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3411, AT)]);
    let failing = true;
    await open({
      delay: (path) =>
        failing && path === "/wallet"
          ? Promise.reject(new TypeError("Failed to fetch"))
          : undefined,
    });
    await run(30_000); // the QueryClient's retries
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(digits()).not.toBeNull();
    failing = false;
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    await run(100);
    expect(text(bar())).toBe("Bid back · ETB 10");
  });

  it("a malformed phase.soon loses the banner, not the room (Q2)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    await open({ devTools: false }); // a live build: no validator
    act(() => fake.push({ ...story.phaseSoon(3412, AT, 3), at: "soon" }));
    await run(0);
    expect(notices()).not.toHaveTextContent(/phase in/);
    expect(digits()).toMatch(/^0:5\d$/);
    expect(text(bar())).toBe("Bid back · ETB 10");
  });

  it("C9c: the daily limit locks the button and links to My limits", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { todaySpentSantim: 29_500 }),
    ]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.config.flags.saferPlay = true; // phase 1 hides limits (O20)
    await open({ mock });
    expect(text(bar())).toBe("Daily limit reached");
    expect(screen.getByRole("link", { name: "See my limits" })).toHaveAttribute(
      "href",
      "/me/limits/",
    );
  });

  it("Amharic: the room's copy is translated", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT)]);
    await open({ locale: "am" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ቀጥታ ጨረታ");
    expect(text(statusLine())).toBe("ተበልጠዋል። ለመምራት መልሰው ይጫረቱ።");
  });
});

describe("contract 0.6.0–0.10.0 (F05g)", () => {
  it("R2: the socket's NOT_FOUND shows the room's not-found state", async () => {
    world();
    serve(fake, DROP, [
      { type: "error", code: "NOT_FOUND", dropId: DROP, serverTime: story.at(AT) },
    ]);
    await open();
    // It replaces the loading screen: its title takes focus, so it is read (review A2).
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "This drop isn't available" }),
    );
    await run(30_000);
    expect(fake.subs(DROP)).toBe(1);
  });

  it("R3: close 4409 shows the generic error, and nothing reconnects", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    await open();
    expect(screen.getByRole("list")).toBeInTheDocument();
    act(() => fake.drop(4409));
    await run(50);
    // It replaces the room under the user's focus: its title takes focus, so it is read (review A1).
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Something went wrong" }),
    );
    await run(60_000);
    expect(fake.connections).toHaveLength(1);
    // "Try again" online is the user's own tap: a reload (a new client), never this socket (review S2); offline, the
    // tests "4409 (replaced): …" above (F43).
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.connections).toHaveLength(1);
  });

  it("R4: a PAUSED snapshot with pausedAt shows the time left at the pause, frozen", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, {
        status: "PAUSED",
        deadlineAt: story.at(AT + 37),
        pausedAt: story.at(AT - 15),
      }),
      story.you(3412, AT),
    ]);
    await open();
    expect(digits()).toBe(formatCountdown(52_000));
    await run(10_000);
    expect(digits()).toBe(formatCountdown(52_000));
  });
});

describe("live-room polish (F06f)", () => {
  /** The app bar's line under "Live drop". */
  const subtitle = () => text(document.querySelector("main > header [data-count]"));

  it("C8: at 0:00 the room says the drop ended, result coming (F06b D4)", async () => {
    world();
    const deadlineAt = new Date(fake.serverNow() + 2_000).toISOString();
    serve(fake, DROP, [story.snapshot(3412, AT, { deadlineAt }), story.you(3412, AT)]);
    await open();
    expect(subtitle()).toBe("1,284 in this drop");
    expect(screen.getByText("Hot · each bid puts the clock back to 1:00")).toBeInTheDocument();

    await run(2_300); // 0:00 on the shared tick, before the server's `closed`
    expect(digits()).toBe("0:00");
    expect(screen.getByText("Drop ended · result coming")).toBeInTheDocument();
  });

  /**
   * Every state the bar's button commits from now on, a replaced one too (each mutation's old value, then the last), so
   * one render a later commit undoes is still seen.
   */
  function barStates() {
    const seen: string[] = [];
    const take = (node: Node) => {
      if (!(node instanceof Element)) return;
      for (const button of [node, ...node.querySelectorAll("button[data-state]")]) {
        if (button.matches("button[data-state]")) seen.push(button.getAttribute("data-state")!);
      }
    };
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "attributes" && record.oldValue !== null) seen.push(record.oldValue);
        record.addedNodes.forEach(take);
      }
    });
    const main = document.querySelector("main")!;
    observer.observe(main, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
      attributeOldValue: true,
    });
    return () => {
      for (const record of observer.takeRecords()) {
        if (record.type === "attributes" && record.oldValue !== null) seen.push(record.oldValue);
        record.addedNodes.forEach(take);
      }
      observer.disconnect();
      // The room watched is still the one on screen: a remount would leave nothing seen (review L2).
      expect(main.isConnected).toBe(true);
      const now = document.querySelector("main button[data-state]")?.getAttribute("data-state");
      return now ? [...seen, now] : seen;
    };
  }

  /**
   * 0:00 while cut off (the room already off: Bid locked, "Reconnecting…"), then the socket back with `next` as its
   * snapshot (the room's clock: the shared ticker).
   */
  async function zeroWhileCutOff(next: (serverNow: number) => string) {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, { deadlineAt: new Date(fake.serverNow() + 5_000).toISOString() }),
      story.you(3412, AT),
    ]);
    await open();
    act(() => {
      fake.refuse(8_000);
      fake.drop();
    });
    await run(5_300); // off at 3 s, then the old deadline passes while cut off
    expect(document.querySelector("main button[data-state]")?.getAttribute("data-state")).toBe(
      "off",
    );
    expect(digits()).toBe("0:00");
    serve(fake, DROP, [
      story.snapshot(3413, AT + 2, { deadlineAt: next(fake.serverNow()) }),
      story.you(3413, AT + 2),
    ]);
    const states = barStates();
    await run(20_000); // the refusal ends, the next attempt (backoff) connects and the snapshot lands
    return states();
  }

  it("a reconnect whose snapshot carries another deadline that has passed too: ended in its first render, never Bid (F55, F12g L1)", async () => {
    const seen = await zeroWhileCutOff((serverNow) => new Date(serverNow - 100).toISOString());
    // Off while cut off, then ended: no other state is ever committed, Bid or anything else (reviews L1, Q2).
    expect(seen).toEqual(["off", "ended"]);
    expect(screen.getByText("Drop ended · result coming")).toBeInTheDocument();
  });

  it("a reconnect whose snapshot moved the deadline on (a bid while cut off): never one render of ended (F43's rule, kept)", async () => {
    const seen = await zeroWhileCutOff((serverNow) => new Date(serverNow + 30_000).toISOString());
    expect(seen).toEqual(["off", "back"]);
    expect(screen.queryByText("Drop ended · result coming")).toBeNull();
  });

  it("Amharic: the ended line is translated", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, { deadlineAt: story.at(AT - 1) }),
      story.you(3412, AT),
    ]);
    await open({ locale: "am" });
    expect(screen.getByText("ጨረታው አልቋል · ውጤቱ በመምጣት ላይ ነው")).toBeInTheDocument();
  });
});

describe("F73 — the room's page copy is trimmed; phase 2's top-up sheet brings its own", () => {
  it("the room's page carries `live`, `liveRoom` and, of `detail`, only `notFound`", () => {
    expect(Object.keys(PAGE_MESSAGES.live)).toEqual(["live", "liveRoom", "detail"]);
    expect(Object.keys(PAGE_MESSAGES.live.detail.en)).toEqual(["notFound"]);
    expect(Object.keys(PAGE_MESSAGES.live.detail.am)).toEqual(["notFound"]);
  });

  /** An accessible name with its no-break spaces read as spaces. */
  const named = (label: string) => (name: string) => name.replace(/ /g, " ") === label;
  for (const [locale, button, title, pay, error] of [
    [
      "en",
      "Top up ETB 50 to bid",
      "Top up with telebirr",
      "Pay ETB 50 with telebirr",
      "We couldn't start the top-up. Please try again.",
    ],
    [
      "am",
      "ለመጫረት ETB 50 ይሙሉ",
      "በtelebirr ይሙሉ",
      "ETB 50 በtelebirr ይክፈሉ",
      "ሙሌቱን መጀመር አልቻልንም። እባክዎ እንደገና ይሞክሩ።",
    ],
  ] as const) {
    it(`in ${locale}: the lazy sheet opens with its \`topup\` lines and shows a \`join\` one`, async () => {
      world();
      const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
      mock.db.config.flags.topup = true; // phase 2
      mock.db.wallet.balanceSantim = 400; // short of the next ETB 10 fee: the smallest chip, ETB 50
      serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, { balanceSantim: 400 })]);
      // The strict mount throws on a missing message: the page's trimmed copy alone can't show the sheet.
      await open({
        mock,
        locale,
        // The order gets no answer: `join.topupError`.
        delay: (path) =>
          path === "/wallet/topups" ? Promise.reject(new TypeError("Failed to fetch")) : undefined,
      });
      await run(3_000); // the refetch after the first snapshot
      fireEvent.click(screen.getByRole("button", { name: named(button) }));
      await run(50);
      const sheet = screen.getByRole("dialog", { name: title }); // `topup.title`
      await run(TAP_LATCH_MS);
      fireEvent.click(within(sheet).getByRole("button", { name: named(pay) })); // `topup.pay`
      await run(500);
      expect(within(sheet).getByText(error)).toBeInTheDocument(); // `join.topupError`
    });
  }
});
