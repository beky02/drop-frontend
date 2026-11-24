// The bid (F06b) on the app's real wiring: the session, the QueryClient and its mutation cache, the live store on
// F05a's in-memory fake live server, and the shared mock API (its POST /bids: ladder fee, free tokens, the stored
// 201/409 replayed to a repeated key). Fake timers drive the socket, the retries and the toasts.
import { isIdempotencyKey } from "@drop/api";
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { TAP_LATCH_MS } from "@drop/ui";
import { focusManager } from "@tanstack/react-query";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderLiveRoom, serve } from "../../test/live-room";
import { BID_SETTLE_MS, BID_TOAST_MS } from "./use-bid";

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
/** 2,200 s in (phase 3, "Hot", 0:52): the stories' room. Odd seqs are other people's bids, even ones the user's. */
const AT = 2200;

let fake: FakeLive;
let story: LiveStory;
const vibrate = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 23, 17, 36, 40));
  navigation.replace.mockReset();
  navigation.push.mockReset();
  navigation.setUrl(`/drop/live/?id=${DROP}`);
  vibrate.mockReset();
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
  fake = createFakeLive();
  story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - AT * 1000 });
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The text with the no-break spaces that keep amounts whole (`noBreak`) read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
const bar = () => document.querySelector("button[data-state]") as HTMLButtonElement;
/** A tap, and the few ms TanStack's resend and its notifications take (`setTimeout(0)` chains under fake timers). */
const tap = async () => {
  act(() => fireEvent.click(bar()));
  await run(10);
};
const statusLine = () => document.querySelector("[data-status] > p");
/** The app bar's line under "Live drop": "Live · 1,284 joined", or "Ended · …" (F06f). */
const header = () => text(document.querySelector("main > header p"));
/** The access token the mock issues to the identity after one hand-over (the harness's `handOver`). */
const BEARER_AFTER_HAND_OVER = "Bearer mock-access-2";
/** The toast region above the bar (always mounted, polite). */
const toast = () => document.querySelector(".bottom-full[role='status']");
/** What a screen reader reads of a node: its text without the `aria-hidden` parts. */
const spoken = (node: Element | null | undefined) => {
  if (!node) return null;
  const copy = node.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return text(copy);
};
/** What it shows: its text without the screen-reader-only parts. */
const shown = (node: Element | null | undefined) => {
  if (!node) return null;
  const copy = node.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll(".sr-only")) hidden.remove();
  return text(copy);
};

/** C5 as the mock server has it: Selam_42 has bid 4 times (ETB 28), Meron_19 leads, bid 5 is ETB 10, no free bids. */
const C5 = { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000, freeTokens: 0 };

async function open({
  you = C5,
  freeTokens = 0,
  ...options
}: {
  /** null: no `you` after the sub (the REST state answers, contract request 005). */
  you?: Parameters<LiveStory["you"]>[2] | null;
} & { freeTokens?: number } & Parameters<typeof renderLiveRoom>[1] = {}) {
  const mock = options.mock ?? createMockApi({ liveUrl: FAKE_LIVE_URL });
  mock.db.me.freeTokens = freeTokens;
  // One server in production: the mock's next bid is the room's next seq (3412).
  mock.db.bids[DROP] = [];
  mock.db.drops[DROP]!.bidCount = 3411;
  serve(fake, DROP, [story.snapshot(3411, AT), ...(you ? [story.you(3411, AT, you)] : [])]);
  const room = await renderLiveRoom(fake, { ...options, mock });
  await run(50); // ticket, socket, sub, the reply, the first pong
  return room;
}
/** The bid requests the mock server saw, in arrival order. */
const bids = (room: { mock: MockApi }) =>
  room.mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids");

/** The bid's request held until `release()`. */
function holdBids() {
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  return {
    delay: (path: string) => (path === `/drops/${DROP}/bids` ? held : undefined),
    release: () => act(() => release()),
  };
}

describe("the bid: one tap, one key, the server's answer (F06b)", () => {
  it("a delayed 201: sending until it lands, then the toast; leading only from the server's you (AC 1)", async () => {
    const hold = holdBids();
    const room = await open({ delay: hold.delay });
    expect(text(bar())).toBe("Bid back · ETB 10");

    await tap();
    await run(5_000); // the server takes its time
    expect(bar()).toHaveAttribute("data-state", "sending");
    expect(bar()).toHaveAttribute("aria-busy", "true");
    expect(text(bar())).toBe("Placing bid…");
    expect(screen.getByText(/stays locked until we confirm/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/you're leading/i); // not the status, the button or a toast
    expect(vibrate).not.toHaveBeenCalled();

    hold.release();
    await run(0);
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10 · you're leading");
    expect(vibrate).toHaveBeenCalledWith(30);
    // The 201 isn't the user's state: no "You're leading" status or button until the `you` that follows it.
    expect(text(statusLine())).not.toBe("You're leading");
    expect(bar()).toHaveAttribute("data-state", "sending");

    act(() => {
      fake.push(story.bid(3412, AT + 6));
      fake.push(
        story.you(3412, AT + 6, {
          ...C5,
          bidsUsed: 5,
          nextBidNumber: 6,
          nextFeeSantim: 1500,
          isLeader: true,
        }),
      );
    });
    await run(0);
    expect(text(statusLine())).toBe("You're leading");
    expect(text(bar())).toBe("You're leading");
    expect(bids(room)).toHaveLength(1);
    expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });

    await run(3_900);
    expect(spoken(toast())).toContain("Bid #5 placed."); // 4 s from the answer…
    await run(150);
    expect(toast()?.textContent).toBe(""); // …then gone
  });

  it("a newer bid while the toast shows: it drops 'you're leading' on screen, and reads as it came (A2)", async () => {
    await open();
    await tap();
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10 · you're leading");
    act(() => fake.push(story.bid(3412, AT + 1, { handle: "Selam_42" })));
    act(() => fake.push(story.bid(3413, AT + 2))); // Meron_19, after the user's
    await run(0);
    expect(shown(toast())).toBe("Bid #5 placed.ETB 10");
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10 · you're leading"); // unchanged: not read again
  });

  it("a stale socket when the 201 lands: placed, without 'you're leading' (L3)", async () => {
    const hold = holdBids();
    await open({ delay: hold.delay });
    await tap();
    act(() => fake.silence());
    await run(3_100);
    hold.release();
    await run(10);
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10");
  });

  it("a newer bid already known when the 201 lands: placed, without 'you're leading' (B7)", async () => {
    const hold = holdBids();
    await open({ delay: hold.delay });
    await tap();
    act(() => fake.push(story.bid(3412, AT + 1, { handle: "Selam_42" })));
    act(() => fake.push(story.bid(3413, AT + 2))); // Meron_19, after the user's
    await run(0);
    hold.release();
    await run(10);
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10");
    expect(document.body.textContent).not.toMatch(/you're leading/i);
  });

  it("after the 201 the button waits at most 3 s for the user's state (B6)", async () => {
    await open();
    await tap();
    expect(spoken(toast())).toContain("Bid #5 placed.");
    expect(bar()).toHaveAttribute("data-state", "sending");
    await run(2_900); // no `you` came; the REST refetch ran meanwhile
    expect(bar()).toHaveAttribute("data-state", "sending");
    await run(150);
    expect(bar()).not.toHaveAttribute("data-state", "sending");
  });

  it("TOO_LATE: 'Too late.' with the seconds from lateByMs, ended, and the result waits for the toast (AC 2)", async () => {
    const room = await open();
    room.use("bid:TOO_LATE", { lateByMs: 1210, once: true });
    await tap();
    expect(spoken(toast())).toBe(
      "Too late.The clock hit zero 1.3 s before your bid arrived. You weren't charged.",
    );
    expect(text(bar())).toBe("Drop ended");
    expect(text(statusLine())).toBe("Drop ended · result coming");
    // The server's clock hit zero, whatever the phone's said: C8's grey 0:00.
    expect(document.querySelector("[data-digits]")?.textContent).toBe("0:00");
    expect(document.querySelector("[data-look]")).not.toHaveAttribute("data-look", "live");

    act(() => fake.push(story.closed(3411, AT + 1, "Meron_19")));
    await run(1_000);
    expect(navigation.replace).not.toHaveBeenCalled(); // C8's toast is read first (B8)
    await run(3_100);
    expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${DROP}`);
  });

  describe("one key per tap (AC 3)", () => {
    it("two taps, two keys; a key never comes back on another tap", async () => {
      const room = await open();
      room.use("bid:FEE_CHANGED", { once: true });
      await tap();
      expect(spoken(toast())).toBe("Price updated — tap again");
      await run(600); // past the tap latch
      await tap();
      const sent = bids(room);
      expect(sent).toHaveLength(2);
      expect(sent[0]!.idempotencyKey).not.toBe(sent[1]!.idempotencyKey);
      expect(sent[1]!.status).toBe(201);
    });

    for (const [name, scenario, options, waitMs] of [
      ["no answer (NETWORK)", "bid:NETWORK", {}, 0],
      ["a 429 with Retry-After 1", "bid:RATE_LIMITED", { retryAfterS: 1 }, 1_000],
      ["the busy 503 with Retry-After 1", "bid:INTERNAL", { status: 503, retryAfterS: 1 }, 1_000],
    ] as const) {
      it(`${name}: one resend with the same key, the button locked throughout`, async () => {
        const room = await open();
        room.use(scenario, { ...options, once: true });
        await tap();
        if (waitMs > 0) {
          expect(bids(room)).toHaveLength(1);
          expect(bar()).toHaveAttribute("data-state", "sending");
          await run(waitMs);
        }
        const sent = bids(room);
        expect(sent).toHaveLength(2);
        expect(sent[1]!.idempotencyKey).toBe(sent[0]!.idempotencyKey);
        expect(sent[1]!.status).toBe(201);
        expect(spoken(toast())).toContain("Bid #5 placed.");
      });
    }

    it("bid:LOST: the resend gets the stored 201 back, one bid placed and charged once", async () => {
      const room = await open();
      room.use("bid:LOST", { once: true });
      await tap();
      const sent = bids(room);
      expect(sent).toHaveLength(2);
      expect(sent[1]).toMatchObject({ status: 201, replayed: true });
      expect(sent[1]!.idempotencyKey).toBe(sent[0]!.idempotencyKey);
      expect(room.mock.db.myDrops[DROP]!.bidsUsed).toBe(5);
      expect(room.mock.db.wallet.balanceSantim).toBe(8500 - 1000);
      expect(spoken(toast())).toContain("Bid #5 placed.");
    });

    it("no answer twice: 'couldn't confirm'; the next tap is a new key the server can't charge twice (B4)", async () => {
      const room = await open();
      room.use("bid:NETWORK", { once: true });
      room.use("bid:LOST", { once: true }); // the first send placed the bid; neither answer arrived
      await tap();
      expect(spoken(toast())).toBe(
        "We couldn't confirm your bid.If it went through, it shows in the latest bids. Tapping again can't charge you twice for it.",
      );
      await run(600);
      await tap(); // the stale state still says bid 5
      const sent = bids(room);
      expect(sent).toHaveLength(3);
      expect(sent[2]!.idempotencyKey).not.toBe(sent[0]!.idempotencyKey);
      expect(sent[2]!.status).toBe(409); // ALREADY_LEADING: the first one led
      expect(room.mock.db.myDrops[DROP]!.bidsUsed).toBe(5);
      expect(room.mock.db.wallet.balanceSantim).toBe(8500 - 1000);
    });

    it("a remount mid-bid (Back and forward) stays sending, and a tap there sends nothing", async () => {
      const hold = holdBids();
      const room = await open({ delay: hold.delay });
      await tap();
      act(() => room.remount());
      await run(50);
      expect(bar()).toHaveAttribute("data-state", "sending");
      act(() => fireEvent.click(bar()));
      await run(600);
      act(() => fireEvent.click(bar()));
      hold.release();
      await run(0);
      expect(bids(room)).toHaveLength(1);
      expect(spoken(toast())).toContain("Bid #5 placed."); // the answer reaches the room that shows now
    });

    it("a resend TanStack held while the page was hidden isn't sent 15 s after the tap (B3)", async () => {
      const room = await open();
      room.use("bid:NETWORK", { once: true });
      act(() => focusManager.setFocused(false)); // telebirr or another app in front
      await tap();
      expect(bids(room)).toHaveLength(1);
      await run(20_000);
      act(() => focusManager.setFocused(true)); // back: TanStack sends the resend now
      await run(0);
      expect(bids(room)).toHaveLength(1);
      expect(spoken(toast())).toMatch(/^We couldn't confirm your bid\./);
    });

    it("a tap at 0:00 sends nothing and shows ended, before the tick does (B9)", async () => {
      const room = await open();
      // The deadline passes between two ticks of the shared ticker.
      act(() => vi.setSystemTime(Date.now() + 60_000));
      await tap();
      expect(bids(room)).toHaveLength(0);
      expect(text(bar())).toBe("Drop ended");
      expect(header()).toBe("Ended · 1,284 joined"); // the header with the bar (F06f D6)
      // A bid accepted just before the deadline arrives before the next tick: its reset reopens the room (L1).
      act(() => fake.push(story.bid(3412, AT + 60, { handle: "Abel_77" })));
      await run(300);
      expect(text(bar())).toBe("Bid back · ETB 10");
      expect(header()).toBe("Live · 1,284 joined"); // and back with it (F06f review Q4)
      expect(document.querySelector("[data-digits]")?.textContent).not.toBe("0:00");
    });

    it("no answer within the tap's 15 s: 'couldn't confirm', and the result doesn't wait on it (Q2)", async () => {
      const hold = holdBids(); // never released: a stalled connection
      const room = await open({ delay: hold.delay });
      await tap();
      await run(14_000);
      expect(bar()).toHaveAttribute("data-state", "sending");
      await run(1_100);
      expect(spoken(toast())).toMatch(/^We couldn't confirm your bid\./);
      expect(bids(room)).toHaveLength(0); // it never reached the server; the resend wasn't sent
      act(() => fake.push(story.closed(3411, AT + 20, "Meron_19")));
      await run(7_000);
      expect(navigation.replace).not.toHaveBeenCalled(); // the money toast is read first (8 s, A3)
      await run(1_100);
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${DROP}`);
    });

    it("no answer: the resend is the same request and the button stays locked until it answers", async () => {
      let sends = 0;
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const room = await open({
        delay: (path) => (path === `/drops/${DROP}/bids` && ++sends === 2 ? held : undefined),
      });
      room.use("bid:NETWORK", { once: true });
      await tap();
      expect(sends).toBe(2);
      expect(bar()).toHaveAttribute("aria-busy", "true");
      act(() => release());
      await run(10);
      expect(spoken(toast())).toContain("Bid #5 placed.");
    });
  });

  describe("every answer to its state (AC 4)", () => {
    it("FEE_CHANGED: 'Price updated — tap again', the user's state refetched", async () => {
      const room = await open();
      room.use("bid:FEE_CHANGED", { once: true });
      const before = room.mock.log.length;
      await tap();
      await run(100);
      expect(spoken(toast())).toBe("Price updated — tap again");
      const after = room.mock.log.slice(before).map((entry) => entry.op);
      expect(after).toEqual(
        expect.arrayContaining(["GET /drops/{dropId}/me", "GET /wallet", "GET /me"]),
      );
    });

    it("ON_BREAK: G6 with the break's countdown in place of the room", async () => {
      const room = await open();
      room.use("bid:ON_BREAK", {
        once: true,
        breakUntil: new Date(Date.now() + 90_000).toISOString(),
      });
      await tap();
      await run(0);
      expect(screen.getByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
      expect(document.body.textContent).toContain("1:30");
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
        "href",
        `/drop/?id=${DROP}`,
      );
      // It replaced the button that had focus: its title has it, so the refusal is read (A1).
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "You're on a break" }),
      );
    });

    it("when the break ends: the room again, focus on its title (A5)", async () => {
      const room = await open();
      room.use("bid:ON_BREAK", {
        once: true,
        breakUntil: new Date(Date.now() + 2_000).toISOString(),
      });
      await tap();
      expect(screen.getByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
      await run(2_500);
      expect(screen.queryByRole("heading", { name: "You're on a break" })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Live drop" }));
    });

    it("EXCLUDED: G6 for a paused account, counted down to /me.excludedUntil (F10a D3, D4)", async () => {
      const room = await open();
      room.mock.db.me.excludedUntil = new Date(Date.now() + 3_600_000).toISOString();
      room.use("bid:EXCLUDED", { once: true });
      await tap();
      await run(100);
      const paused = { name: "Your account is paused" };
      expect(screen.getByRole("heading", paused)).toBeInTheDocument();
      expect(screen.getByRole("timer", { name: "Time left in the pause" }).textContent).toBe(
        "1:00:00",
      );
      // Still there after TanStack's 5 minutes for a mutation nobody observes (Q1).
      await run(5 * 60_000 + 1_000);
      expect(screen.getByRole("heading", paused)).toBeInTheDocument();
    });

    it("FLAG_OFF: switched off, not charged", async () => {
      const room = await open();
      room.use("bid:FLAG_OFF", { once: true });
      await tap();
      expect(spoken(toast())).toBe("Bidding is switched off right now.You weren't charged.");
    });

    it("FORBIDDEN: couldn't place it, not charged", async () => {
      const room = await open();
      room.use("bid:FORBIDDEN", { once: true });
      await tap();
      expect(spoken(toast())).toBe("We couldn't place your bid.You weren't charged.");
    });

    for (const code of [
      "ALREADY_LEADING",
      "NO_BIDS_LEFT",
      "INSUFFICIENT_FUNDS",
      "LIMIT_REACHED_DAILY",
      "LIMIT_REACHED_MONTHLY",
      "NOT_LIVE",
      "NOT_REGISTERED",
    ] as const) {
      it(`${code}: 'couldn't place it', and the user's state refetched (S1)`, async () => {
        const room = await open();
        room.use(`bid:${code}`, { once: true });
        const before = room.mock.log.length;
        await tap();
        await run(100);
        // A live `you` outranks the refetch until the next one: never a tap with no answer.
        expect(spoken(toast())).toBe("We couldn't place your bid.You weren't charged.");
        expect(room.mock.log.slice(before).map((entry) => entry.op)).toContain(
          "GET /drops/{dropId}/me",
        );
        expect(bar()).not.toHaveAttribute("data-state", "sending");
      });
    }

    for (const [code, change, button] of [
      [
        "INSUFFICIENT_FUNDS",
        (mock: MockApi) => (mock.db.wallet.balanceSantim = 400),
        "Top up ETB 50 to bid",
      ],
      [
        "NO_BIDS_LEFT",
        (mock: MockApi) => (mock.db.myDrops[DROP]!.bidsUsed = 10),
        "All 10 bids used",
      ],
      [
        "LIMIT_REACHED_DAILY",
        (mock: MockApi) => (mock.db.me.limits.todaySpentSantim = 29_500),
        "Daily limit reached",
      ],
    ] as const) {
      it(`${code} with the REST state (no you): the room lands on its state (§6)`, async () => {
        const room = await open({ you: null });
        expect(text(bar())).toBe("Bid back · ETB 10");
        change(room.mock); // changed on the server since the room read it
        room.use(`bid:${code}`, { once: true });
        await tap();
        await run(100);
        expect(text(bar())).toBe(button);
      });
    }
  });

  describe("C1: the first bid in a drop (B13, §8.5)", () => {
    const FIRST = {
      bidsUsed: 0,
      spentSantim: 1000,
      nextBidNumber: 1,
      nextFeeSantim: 200,
      freeTokens: 0,
    };
    const firstBidMock = () => {
      const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
      mock.db.myDrops[DROP]!.bidsUsed = 0;
      mock.db.myDrops[DROP]!.spentSantim = 1000;
      return mock;
    };

    it("the max from the API before the first bid; Not now sends nothing and asks again; Got it sends", async () => {
      const room = await open({ you: FIRST, mock: firstBidMock() });
      expect(text(bar())).toBe("Bid · ETB 2");
      await tap();
      const sheet = screen.getByRole("dialog", { name: "Before your first bid" });
      expect(text(sheet)).toContain("Entry fee (paid)ETB 10");
      expect(text(sheet)).toContain("10 bids, at mostETB 158");
      expect(text(sheet)).toContain("Most this drop can costETB 168");
      expect(bids(room)).toHaveLength(0);

      act(() => fireEvent.click(within(sheet).getByRole("button", { name: "Not now" })));
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(room)).toHaveLength(0);

      await tap();
      await run(TAP_LATCH_MS); // read before agreeing: a tap inside the latch is a double tap (F06f D3)
      const again = screen.getByRole("dialog", { name: "Before your first bid" });
      act(() => fireEvent.click(within(again).getByRole("button", { name: "Got it, bid ETB 2" })));
      await run(0);
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: false });
      expect(spoken(toast())).toContain("Bid #1 placed.");
    });

    it("the server changes the state under C1 (reconnecting): it closes, and opens again only on a tap (Q3)", async () => {
      await open({ you: FIRST, mock: firstBidMock() });
      await tap();
      expect(screen.getByRole("dialog", { name: "Before your first bid" })).toBeInTheDocument();
      act(() => fake.silence());
      await run(3_100);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(text(bar())).toBe("Reconnecting…");
      await run(20_000); // whatever the socket does meanwhile, C1 waits for a tap
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("once per user and drop: after Got it, a reload on the same tab doesn't ask again", async () => {
      const mock = firstBidMock();
      const room = await open({ you: FIRST, mock });
      room.use("bid:FEE_CHANGED", { once: true }); // the first bid didn't go: still the first
      await tap();
      await run(TAP_LATCH_MS); // past the latch C1 opened with (F06f D3)
      act(() => fireEvent.click(screen.getByRole("button", { name: "Got it, bid ETB 2" })));
      await run(0);
      expect(bids(room)).toHaveLength(1);
      room.view.unmount();

      fake = createFakeLive();
      story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - AT * 1000 });
      const reloaded = await open({ you: FIRST, mock, storage: room.storage });
      await tap();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(reloaded)).toHaveLength(2);
    });

    it("an entry-free drop: no entry row (§8.5)", async () => {
      const mock = firstBidMock();
      serve(fake, DROP, [
        story.snapshot(3411, AT, { entryFeeSantim: 0, maxSpendSantim: 15800 }),
        story.you(3411, AT, { ...FIRST, spentSantim: 0 }),
      ]);
      mock.db.me.freeTokens = 0;
      await renderLiveRoom(fake, { mock });
      await run(50);
      await tap();
      const sheet = screen.getByRole("dialog", { name: "Before your first bid" });
      expect(text(sheet)).not.toContain("Entry fee");
      expect(text(sheet)).toContain("Most this drop can costETB 158");
    });
  });

  describe("a free bid (B14)", () => {
    it("no token usable after all: the balance pays the fee the hint named, and the toast says so", async () => {
      const room = await open({ you: { ...C5, freeTokens: 2 }, freeTokens: 0 });
      expect(text(bar())).toBe("Bid back · free bid");
      await tap();
      await run(TAP_LATCH_MS);
      act(() => fireEvent.click(screen.getByRole("button", { name: "Yes, use free bids" }))); // F06d
      await run(10);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: true });
      expect(spoken(toast())).toBe("Bid #5 placed.ETB 10 · you're leading");
      expect(room.mock.db.wallet.balanceSantim).toBe(8500 - 1000);
    });

    it("the button names it, the hint the fee without one; the token pays: 'Free bid · you're leading'", async () => {
      const room = await open({ you: { ...C5, freeTokens: 2 }, freeTokens: 2 });
      expect(text(bar())).toBe("Bid back · free bid");
      expect(
        screen.getByText("2 free bids left · otherwise ETB 10", {
          normalizer: (s) => s.replaceAll("\u00a0", " "),
        }),
      ).toBeInTheDocument();
      await tap();
      await run(TAP_LATCH_MS);
      act(() => fireEvent.click(screen.getByRole("button", { name: "Yes, use free bids" }))); // F06d
      await run(10);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: true });
      expect(spoken(toast())).toBe("Bid #5 placed.Free bid · you're leading");
      expect(room.mock.db.wallet.balanceSantim).toBe(8500); // a token bid moves no money
    });
  });

  describe("Use free bids first? once per user and drop (F06d)", () => {
    const ASK = "Use free bids first?";
    const C5_FREE = { ...C5, freeTokens: 2 };
    const FIRST_FREE = {
      bidsUsed: 0,
      spentSantim: 1000,
      nextBidNumber: 1,
      nextFeeSantim: 200,
      freeTokens: 2,
    };
    const firstBidMock = () => {
      const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
      mock.db.myDrops[DROP]!.bidsUsed = 0;
      mock.db.myDrops[DROP]!.spentSantim = 1000;
      return mock;
    };
    const answer = (dialog: HTMLElement, name: string) =>
      act(() => fireEvent.click(within(dialog).getByRole("button", { name })));

    it("a later bid: asked once; No sends nothing, the button shows the fee, its tap sends false (AC 1)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      expect(text(bar())).toBe("Bid back · free bid"); // the default, before an answer, is yes
      await tap();
      await run(TAP_LATCH_MS); // the user reads the ask (review L4: the first moment answers nothing)
      const ask = screen.getByRole("dialog", { name: ASK });
      expect(text(ask)).toContain(
        "You have 2 free bids. A free bid works like a paid one and costs nothing.",
      );
      // The worst case before Yes sends (review M1): with no usable token the balance pays the fee.
      expect(text(ask)).toContain("2 free bids left · otherwise ETB 10");
      expect(bids(room)).toHaveLength(0);

      answer(ask, "No, pay from my balance");
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(room)).toHaveLength(0); // the button without a price never pays (D1)
      expect(text(bar())).toBe("Bid back · ETB 10");

      await tap();
      expect(screen.queryByRole("dialog")).toBeNull(); // once: not asked again
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });
      expect(room.mock.db.wallet.balanceSantim).toBe(8500 - 1000);
      expect(room.mock.db.me.freeTokens).toBe(2); // kept, as chosen
      room.view.unmount();

      // A reload on the same tab: the answer holds.
      fake = createFakeLive();
      story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - AT * 1000 });
      const reloaded = await open({
        you: C5_FREE,
        freeTokens: 2,
        mock: room.mock,
        storage: room.storage,
      });
      expect(text(bar())).toBe("Bid back · ETB 10");
      await tap();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(reloaded).at(-1)!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });
    });

    it("a later bid: a double tap on No doesn't pay through the bar's button under it (review A1)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      await run(2_000); // the user reads the ask: the tap that opened it latches nothing any more
      answer(screen.getByRole("dialog", { name: ASK }), "No, pay from my balance");
      await run(100); // the second tap of the double tap lands where the sheet was: the bid button
      expect(text(bar())).toBe("Bid back · ETB 10");
      await tap();
      expect(bids(room)).toHaveLength(0);
      expect(screen.queryByRole("dialog")).toBeNull();
      await run(TAP_LATCH_MS);
      await tap();
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });
    });

    it("a double tap on the bar: its second tap on the ask that just opened answers nothing (review L4)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      const ask = screen.getByRole("dialog", { name: ASK });
      answer(ask, "No, pay from my balance"); // ~10 ms after the tap: where the bid button was
      await run(100);
      expect(screen.getByRole("dialog", { name: ASK })).toBe(ask); // still asking
      expect(room.prompts.freeFirst(FIXTURE_IDS.user, DROP)).toBeUndefined();
      expect(text(bar())).toBe("Bid back · free bid");
      await run(TAP_LATCH_MS);
      answer(ask, "No, pay from my balance");
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(room.prompts.freeFirst(FIXTURE_IDS.user, DROP)).toBe(false);
      expect(bids(room)).toHaveLength(0);
    });

    it("the deadline passes while the ask is open: Yes sends nothing and shows ended (review L1, B9)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      await run(TAP_LATCH_MS);
      const ask = screen.getByRole("dialog", { name: ASK });
      act(() => vi.setSystemTime(Date.now() + 60_000)); // between two ticks of the shared ticker
      answer(ask, "Yes, use free bids");
      expect(bids(room)).toHaveLength(0);
      expect(text(bar())).toBe("Drop ended");
      await run(600);
      expect(bids(room)).toHaveLength(0);
    });

    it("a first bid, the deadline passed while the ask was open: the answer is kept, no C1 (review L1, L2)", async () => {
      const room = await open({ you: FIRST_FREE, freeTokens: 2, mock: firstBidMock() });
      await tap();
      await run(TAP_LATCH_MS);
      const ask = screen.getByRole("dialog", { name: ASK });
      act(() => vi.setSystemTime(Date.now() + 60_000));
      answer(ask, "Yes, use free bids");
      expect(screen.queryByRole("dialog", { name: "Before your first bid" })).toBeNull();
      expect(text(bar())).toBe("Drop ended");
      expect(room.prompts.freeFirst(FIXTURE_IDS.user, DROP)).toBe(true); // D3: kept on the answer
      await run(600);
      expect(bids(room)).toHaveLength(0);
    });

    it("a later bid: Yes sends the free bid at once, with true, and the token pays (AC 1)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      await run(TAP_LATCH_MS);
      answer(screen.getByRole("dialog", { name: ASK }), "Yes, use free bids");
      await run(10);
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: true });
      expect(spoken(toast())).toBe("Bid #5 placed.Free bid · you're leading");
      expect(room.mock.db.wallet.balanceSantim).toBe(8500); // a token bid moves no money
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("a later bid: a double tap on Yes sends one bid with one key (review M3)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      await run(2_000);
      answer(screen.getByRole("dialog", { name: ASK }), "Yes, use free bids");
      await run(100);
      await tap(); // the second tap lands on the bar, now sending
      await run(1_000);
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.idempotencyKey).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it("a first bid: the ask, then C1 in the same sheet with the matching button; dismissing either sends nothing (AC 2)", async () => {
      const room = await open({ you: FIRST_FREE, freeTokens: 2, mock: firstBidMock() });
      expect(text(bar())).toBe("Bid · free bid");
      await tap();
      const ask = screen.getByRole("dialog", { name: ASK }); // before C1
      act(() => fireEvent(ask, new Event("cancel", { cancelable: true }))); // Escape
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(room)).toHaveLength(0);

      await tap();
      await run(TAP_LATCH_MS);
      const again = screen.getByRole("dialog", { name: ASK }); // nothing was kept: asked again
      answer(again, "No, pay from my balance");
      await run(10);
      const c1 = screen.getByRole("dialog", { name: "Before your first bid" });
      expect(c1).toBe(again); // one dialog throughout
      expect(document.activeElement).toHaveTextContent("Before your first bid"); // the new step is read
      expect(within(c1).getByRole("button", { name: "Got it, bid ETB 2" })).toBeInTheDocument();
      expect(bids(room)).toHaveLength(0);

      await run(TAP_LATCH_MS); // the step's buttons are the ask's: a tap latches them for a moment
      answer(c1, "Not now");
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(room)).toHaveLength(0);
      expect(text(bar())).toBe("Bid · ETB 2");

      await tap(); // the answer is kept: C1 straight away
      await run(TAP_LATCH_MS); // past the latch C1 opened with (F06f D3)
      const c1Again = screen.getByRole("dialog", { name: "Before your first bid" });
      answer(c1Again, "Got it, bid ETB 2");
      await run(0);
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: false });
    });

    it("a first bid: Yes → C1's 'Got it, use a free bid' → true; a double tap on Yes doesn't confirm C1 (AC 2)", async () => {
      const room = await open({ you: FIRST_FREE, freeTokens: 2, mock: firstBidMock() });
      await tap();
      await run(TAP_LATCH_MS);
      answer(screen.getByRole("dialog", { name: ASK }), "Yes, use free bids");
      await run(10);
      const c1 = screen.getByRole("dialog", { name: "Before your first bid" });
      answer(c1, "Got it, use a free bid"); // the second tap of a double tap lands on C1's button
      await run(10);
      expect(bids(room)).toHaveLength(0);
      expect(screen.getByRole("dialog", { name: "Before your first bid" })).toBe(c1);
      await run(TAP_LATCH_MS);
      answer(c1, "Got it, use a free bid");
      await run(0);
      expect(bids(room)).toHaveLength(1);
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: true });
    });

    it("the state changes under the ask (reconnecting, the tokens gone): it closes, and opens only on a tap (D5)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      await tap();
      expect(screen.getByRole("dialog", { name: ASK })).toBeInTheDocument();
      act(() => fake.push(story.you(3411, AT + 1, { ...C5, freeTokens: 0 })));
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(text(bar())).toBe("Bid back · ETB 10");
      act(() => fake.push(story.you(3411, AT + 2, C5_FREE)));
      await run(600);
      expect(screen.queryByRole("dialog")).toBeNull();

      await tap();
      expect(screen.getByRole("dialog", { name: ASK })).toBeInTheDocument();
      act(() => fake.silence());
      await run(3_100);
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(text(bar())).toBe("Reconnecting…");
      await run(20_000);
      expect(text(bar())).toBe("Bid back · free bid"); // back live, biddable again (review Q3)
      expect(screen.queryByRole("dialog")).toBeNull(); // and the ask still waits for a tap
      expect(bids(room)).toHaveLength(0);
    });

    it("the button follows the stored answer whoever writes it (review Q2)", async () => {
      const room = await open({ you: C5_FREE, freeTokens: 2 });
      expect(text(bar())).toBe("Bid back · free bid");
      act(() => room.prompts.chooseFree(FIXTURE_IDS.user, DROP, false));
      expect(text(bar())).toBe("Bid back · ETB 10");
      await tap();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });
    });

    it("Amharic: the ask is translated", async () => {
      await open({ you: C5_FREE, freeTokens: 2, locale: "am" });
      await tap();
      const ask = screen.getByRole("dialog", { name: "መጀመሪያ ነፃ ቢዶችን ይጠቀሙ?" });
      expect(text(ask)).toContain("2 ነፃ ቢድ አለዎት።");
      expect(within(ask).getByRole("button", { name: "አይ፣ ከቀሪ ሂሳቤ ልክፈል" })).toBeInTheDocument();
    });
  });

  it("Amharic: the toasts are translated", async () => {
    const room = await open({ locale: "am" });
    room.use("bid:TOO_LATE", { once: true });
    await tap();
    expect(spoken(toast())).toBe("ዘግይቷል።ሰዓቱ ቢድዎ ከመድረሱ 0.4 ሰከንድ በፊት ዜሮ ደርሷል። አልተከፈለዎትም።");
  });
});

describe("F06f: the bid's answer before a stopped room, hand-overs, C1", () => {
  it("L2: close 4409 while a bid is in flight: its answer first, then the generic error", async () => {
    const hold = holdBids();
    await open({ delay: hold.delay });
    await tap();
    act(() => fake.drop(4409));
    await run(50);
    // Still the room, still locked: the bid's answer comes before the stopped screen (F05g L2).
    expect(screen.queryByRole("heading", { name: "Something went wrong" })).toBeNull();
    expect(bar()).toHaveAttribute("data-state", "sending");
    hold.release();
    await run(10);
    // The fee, and no "you're leading": a stopped socket says nothing about newer bids (review M1).
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10");
    await run(BID_TOAST_MS - 200);
    // Nothing reconnects after 4409: no "Reconnecting…" banner while the toast is read (review A1).
    expect(screen.queryByText("Reconnecting… your bids are safe")).toBeNull();
    await run(200);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Something went wrong" }),
    );
  });

  /** Someone else signs in on the phone (another `Me.userId`). */
  const OTHER = "00000000-0000-4000-8000-0000000000b2";
  /** A hand-over (the harness's), run to the end: the new identity signed in, its socket and state read. */
  async function handOver(room: Awaited<ReturnType<typeof open>>, options?: { userId?: string }) {
    const done = room.handOver(options);
    await run(500);
    await act(() => done);
    await run(100);
    expect(room.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
  }
  const bidsSent = (room: Awaited<ReturnType<typeof open>>) =>
    room.sent.filter((request) => request.path === `/drops/${DROP}/bids`);

  it("SEC1: a hand-over to someone else mid-bid: their room isn't locked, and the answer isn't theirs", async () => {
    const hold = holdBids();
    const room = await open({ delay: hold.delay });
    await tap();
    expect(bar()).toHaveAttribute("data-state", "sending");
    await handOver(room, { userId: OTHER });
    expect(bar()).toHaveAttribute("data-state", "back"); // not their bid: not their lock
    hold.release();
    await run(10);
    expect(bids(room)).toHaveLength(1); // the tapper's bid landed…
    expect(spoken(toast())).toBe(""); // …but its answer and its buzz are the tapper's, not theirs
    expect(vibrate).not.toHaveBeenCalled();
    expect(bar()).toHaveAttribute("data-state", "back");

    await run(TAP_LATCH_MS);
    await tap(); // their own tap: their token, a new key
    const [tapper, theirs] = bidsSent(room);
    expect(bidsSent(room)).toHaveLength(2);
    expect(tapper!.authorization).toBe("Bearer mock-access-1");
    expect(theirs!.authorization).toBe(BEARER_AFTER_HAND_OVER);
    expect(isIdempotencyKey(theirs!.idempotencyKey)).toBe(true);
    expect(theirs!.idempotencyKey).not.toBe(tapper!.idempotencyKey);
  });

  it("SEC1: the resend never goes out for the next identity", async () => {
    let sends = 0;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const room = await open({
      delay: (path) => (path === `/drops/${DROP}/bids` && ++sends === 1 ? held : undefined),
    });
    room.use("bid:NETWORK", { once: true }); // the first send gets no answer: TanStack resends it
    await tap();
    await handOver(room, { userId: OTHER });
    act(() => release());
    await run(1_000);
    // The resend would carry the next identity's token: it is stopped before it leaves.
    expect(bidsSent(room)).toHaveLength(1);
    expect(bidsSent(room)[0]!.authorization).toBe("Bearer mock-access-1");
    expect(spoken(toast())).toBe("");
    expect(bar()).toHaveAttribute("data-state", "back");
  });

  it("SEC1: a hand-over back to the same person keeps the lock and the answer", async () => {
    const hold = holdBids();
    const room = await open({ delay: hold.delay });
    await tap();
    await handOver(room); // the same Me.userId signs in again
    expect(bar()).toHaveAttribute("data-state", "sending");
    act(() => fireEvent.click(bar()));
    await run(10);
    hold.release();
    await run(10);
    expect(spoken(toast())).toContain("Bid #5 placed.");
    expect(bidsSent(room)).toHaveLength(1);
  });

  it("TOO_LATE before the phone's clock reaches 0:00: the header says Ended too (F06b D4)", async () => {
    const room = await open();
    room.use("bid:TOO_LATE", { once: true });
    await tap();
    expect(text(bar())).toBe("Drop ended");
    expect(header()).toBe("Ended · 1,284 joined");
    expect(screen.queryByText("Hot · 1:00")).toBeNull();
  });

  it("L2: the socket's NOT_FOUND while a bid is in flight: its answer first, then not found", async () => {
    const hold = holdBids();
    await open({ delay: hold.delay });
    await tap();
    act(() =>
      fake.push({ type: "error", code: "NOT_FOUND", dropId: DROP, serverTime: story.at(AT) }),
    );
    await run(50);
    expect(screen.queryByRole("heading", { name: "This drop isn't available" })).toBeNull();
    expect(bar()).toHaveAttribute("data-state", "sending");
    hold.release();
    await run(10);
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10");
    await run(BID_TOAST_MS);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "This drop isn't available" }),
    );
  });

  it("L2: the room kept up for the answer is locked: no bid on a stopped socket (review L1)", async () => {
    const hold = holdBids();
    const room = await open({ delay: hold.delay });
    await tap();
    act(() =>
      fake.push({ type: "error", code: "NOT_FOUND", dropId: DROP, serverTime: story.at(AT) }),
    );
    await run(50);
    hold.release();
    await run(10);
    await run(BID_SETTLE_MS + 100); // the 201 counted: the bar no longer `sending`, the toast still up
    expect(spoken(toast())).toBe("Bid #5 placed.ETB 10");
    expect(bar()).toHaveAttribute("data-state", "off");
    expect(screen.queryByText("Reconnecting… your bids are safe")).toBeNull();
    act(() => fireEvent.click(bar()));
    await run(10);
    expect(bids(room)).toHaveLength(1); // no second bid from a room the socket stopped following
    await run(BID_TOAST_MS);
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "This drop isn't available" }),
    );
  });
  /** A first bid in the drop (C1), as the mock server has it: the entry paid, no bid yet. */
  const FIRST = {
    bidsUsed: 0,
    spentSantim: 1000,
    nextBidNumber: 1,
    nextFeeSantim: 200,
    freeTokens: 0,
  };
  const firstBidMock = () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.myDrops[DROP]!.bidsUsed = 0;
    mock.db.myDrops[DROP]!.spentSantim = 1000;
    return mock;
  };
  const press = (dialog: HTMLElement, name: string) =>
    act(() => fireEvent.click(within(dialog).getByRole("button", { name })));

  it("C1 closes when the free bid it named stops being free under it (F06d M2/L3)", async () => {
    const room = await open({
      you: { ...FIRST, freeTokens: 2 },
      freeTokens: 2,
      mock: firstBidMock(),
    });
    act(() => bar().focus()); // a tap focuses the button in a browser; jsdom's click doesn't
    await tap();
    await run(TAP_LATCH_MS);
    press(screen.getByRole("dialog", { name: "Use free bids first?" }), "Yes, use free bids");
    await run(10);
    const c1 = screen.getByRole("dialog", { name: "Before your first bid" });
    expect(within(c1).getByRole("button", { name: "Got it, use a free bid" })).toBeInTheDocument();

    act(() => fake.push(story.you(3411, AT + 1, FIRST))); // the tokens are gone under the user's finger
    await run(10);
    // Never "Got it, bid ETB 2" on the sheet the user agreed to: it closes, and nothing is sent.
    expect(screen.queryByRole("button", { name: "Got it, bid ETB 2" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bids(room)).toHaveLength(0);
    expect(text(bar())).toBe("Bid · ETB 2");
    expect(bar()).toHaveFocus(); // the sheet gives focus back to the button that opened it (review A2)

    await run(TAP_LATCH_MS);
    await tap(); // a new tap: C1 again, naming the fee this time
    await run(TAP_LATCH_MS);
    press(screen.getByRole("dialog", { name: "Before your first bid" }), "Got it, bid ETB 2");
    await run(0);
    expect(bids(room)).toHaveLength(1);
    expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: false });
  });

  it("C1 closes when the fee it named changes under it (review M2)", async () => {
    const room = await open({ you: FIRST, mock: firstBidMock() });
    await tap();
    await run(TAP_LATCH_MS);
    const c1 = screen.getByRole("dialog", { name: "Before your first bid" });
    expect(within(c1).getByRole("button", { name: "Got it, bid ETB 2" })).toBeInTheDocument();
    act(() => fake.push(story.you(3411, AT + 1, { ...FIRST, nextFeeSantim: 300 })));
    await run(10);
    expect(screen.queryByRole("button", { name: "Got it, bid ETB 3" })).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bids(room)).toHaveLength(0);
  });

  it("a double tap on the bar's first bid doesn't confirm the C1 it opened (F06d)", async () => {
    const room = await open({ you: FIRST, mock: firstBidMock() });
    expect(text(bar())).toBe("Bid · ETB 2");
    await tap();
    const c1 = screen.getByRole("dialog", { name: "Before your first bid" });
    press(c1, "Got it, bid ETB 2"); // the second tap, ~10 ms after the first, lands on C1's button
    await run(100);
    expect(bids(room)).toHaveLength(0);
    expect(screen.getByRole("dialog", { name: "Before your first bid" })).toBe(c1);

    await run(TAP_LATCH_MS); // the user reads C1, then agrees
    press(c1, "Got it, bid ETB 2");
    await run(0);
    expect(bids(room)).toHaveLength(1);
    expect(bids(room)[0]!.body).toEqual({ expectedBidNumber: 1, useFreeToken: false });
  });
});
