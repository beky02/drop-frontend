// The live room (F06a) on the app's real wiring: the session, the QueryClient, the live store and its refetch after
// snapshots, F05a's in-memory fake live server and the shared mock API. Fake timers drive the socket, the ticker and
// the 3 s rules.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderLiveRoom, serve } from "../../test/live-room";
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
  navigation.setUrl(`/drop/live/?id=${DROP}`);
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
  screen.getByRole("button", { name: /bid|leading|top up|limit|reconnect|ended|paused|checking/i });
const statusLine = () => document.querySelector("[data-status] > p");
const digits = () => document.querySelector("[data-digits]")?.textContent ?? null;

async function open(options: Parameters<typeof renderLiveRoom>[1] = {}) {
  const mock = options.mock ?? createMockApi({ liveUrl: FAKE_LIVE_URL });
  const room = await renderLiveRoom(fake, { ...options, mock });
  await run(50); // ticket, socket, sub, the reply, the first pong
  return room;
}

describe("the live room from the server's state (F06a)", () => {
  it("C5: outbid by Meron_19, Bid back · ETB 10, next and then, spent of the max, the last five bids", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ]);
    await open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Live drop");
    expect(text(statusLine())).toBe("You've been outbid by Meron_19");
    expect(text(bar())).toBe("Bid back · ETB 10");
    expect(
      screen.getByText("Next bid ETB 10 · then ETB 15", {
        normalizer: (s) => s.replaceAll(" ", " "),
      }),
    ).toBeInTheDocument();
    expect(document.body.textContent?.replaceAll(" ", " ")).toContain("ETB 28 / ETB 168");
    const feed = screen.getByRole("list");
    expect(within(feed).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText("Live · 1,284 joined")).toBeInTheDocument();
  });

  it("a newer bid by someone else shows outbid at once, with one outbid haptic (AC 2)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT),
      story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
    ]);
    await open();
    expect(text(statusLine())).toBe("You're leading");
    expect(text(bar())).toBe("You're leading");
    expect(vibrate).not.toHaveBeenCalled();

    // Meron_19's 3413: no `you` yet (the outbid one is best effort), the snapshot's leader is enough.
    act(() => fake.push(story.bid(3413, AT + 4)));
    await run(0);
    expect(text(statusLine())).toBe("You've been outbid by Meron_19");
    expect(text(bar())).toBe("Bid back · ETB 15");
    expect(vibrate).toHaveBeenCalledTimes(1);

    // The `you` that follows changes nothing more: one haptic.
    act(() =>
      fake.push(story.you(3413, AT + 4, { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 })),
    );
    await run(0);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("the outbid `you` before the public bid (contract: either order): still announced, still one haptic (A3)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT),
      story.you(3412, AT, { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 }),
    ]);
    await open();
    expect(text(statusLine())).toBe("You're leading");
    const outbid = { bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    act(() => fake.push(story.you(3413, AT + 4, outbid)));
    await run(0);
    act(() => fake.push(story.bid(3413, AT + 4)));
    await run(0);
    expect(text(statusLine())).toBe("You've been outbid by Meron_19");
    const assertive = document.querySelector('[data-status] [aria-live="assertive"]');
    expect(assertive?.textContent).toBe("You've been outbid by Meron_19");
    expect(vibrate).toHaveBeenCalledTimes(1);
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
  it("the lobby: no bid bar, no feed, no leader; the clock, the joined count and the bid count", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT, { registeredCount: 1290 })]);
    await open();
    expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
    expect(screen.queryByText("Joining closed — watching live")).toBeNull();
    expect(screen.queryByText(/Meron_19|Selam_42/)).toBeNull();
    expect(screen.getByText("Live · 1,290 joined")).toBeInTheDocument();
    expect(screen.getByText("3,412")).toBeInTheDocument();
    expect(digits()).toMatch(/^0:5\d$/);
  });

  it("no session (outside telebirr): no ticket, and the sign-in error with Try again instead of a room (F23 Q2)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    await open({
      bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
    });
    await run(500);
    expect(
      screen.getByText(
        "Something went wrong while signing you in with telebirr. Please try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(fake.connections).toHaveLength(0);
  });

  it("the lobby, then close 4409: the replaced screen, not a lobby stuck offline (F23a review Q1)", async () => {
    world();
    serve(fake, DROP, [story.lobby(3412, AT)]);
    await open();
    expect(document.querySelector("[data-lobby]")).not.toBeNull();
    act(() => fake.drop(4409));
    await run(50);
    expect(document.querySelector("[data-lobby]")).toBeNull();
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
  });

  it("before B21, a non-player's snapshot shows the same lobby, not the room (rule 11)", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, { isRegistered: false }),
      story.you(3412, AT, { isRegistered: false }),
    ]);
    await open();
    expect(screen.queryByRole("button", { name: /bid/i })).toBeNull();
    expect(screen.queryByText(/Meron_19|Selam_42/)).toBeNull();
    expect(screen.getByText("Live · 1,284 joined")).toBeInTheDocument();
    expect(digits()).toMatch(/^0:5\d$/);
  });

  describe("where the room sends the user (AC 5)", () => {
    it("closed → the result", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      expect(navigation.replace).not.toHaveBeenCalled();
      act(() => fake.push(story.closed(3412, AT + 52, "Selam_42")));
      await run(0);
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${DROP}`);
    });
    it("cancelled → the result", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      act(() => fake.push(story.cancelled(3412, AT + 5)));
      await run(0);
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${DROP}`);
    });
    for (const status of ["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"] as const) {
      it(`opened on a ${status} drop → the result`, async () => {
        world();
        serve(fake, DROP, [story.snapshot(3412, AT, { status })]);
        await open();
        expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${DROP}`);
      });
    }
    it("the postponed event → the drop's detail", async () => {
      world();
      serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
      await open();
      act(() => fake.push(story.postponed(3412, AT + 1)));
      await run(0);
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/?id=${DROP}`);
    });
    it("opened on a postponed drop → its detail", async () => {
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
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/?id=${DROP}`);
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
      expect(navigation.replace).toHaveBeenCalledWith(`/drop/wait/?id=${DROP}`);
    });
  });

  it("a malformed row keeps the clock and the button (AC 7)", async () => {
    world();
    const snapshot = story.snapshot(3412, AT);
    const recentBids = snapshot.recentBids.map((row, i) =>
      i === 1 ? { ...row, at: "yesterday" } : row,
    );
    serve(fake, DROP, [{ ...snapshot, recentBids }, story.you(3412, AT)]);
    await open({ devTools: false }); // a live build: no validator in front of the room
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
    expect(text(statusLine())).toBe("Connection lost");
  });

  it("two phase.soon within 3 s each show 3 s (AC 8)", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3412, AT), story.you(3412, AT)]);
    await open();
    // Sent 60 s before the final phase (contract `phase.soon`).
    act(() => fake.push({ ...story.phaseSoon(3412, AT, 3), at: story.at(AT + 60) }));
    await run(0);
    const announced = "Final phase in 1:00. The clock drops to 0:30.";
    expect(screen.getByRole("alert")).toHaveTextContent(announced);
    // An assertive alert is read again on every change: its time stays as it was announced (A2).
    await run(1_500);
    expect(screen.getByRole("alert")).toHaveTextContent(announced);
    await run(2_000);
    // A pause moved the boundary: a new announcement, its own 3 s.
    act(() => fake.push({ ...story.phaseSoon(3412, AT + 2, 3), at: story.at(AT + 80) }));
    await run(1_500);
    expect(screen.getByRole("alert")).toBeInTheDocument(); // the first's 3 s are over, the second's aren't
    await run(1_600);
    expect(screen.queryByRole("alert")).toBeNull();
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
    act(() => release());
    await run(50);
    // The mock's Galaxy A17: 4 bids, ETB 28, bid 5 at ETB 10, Meron_19 leading.
    expect(text(bar())).toBe("Bid back · ETB 10");
    expect(text(statusLine())).toBe("You've been outbid by Meron_19");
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
    expect(text(bar())).toBe("Top up ETB 50 to bid");
    holding = true;
    act(() => fake.push(story.bid(3413, AT + 2))); // 3412 never came: a gap, a resubscribe
    await run(3_000); // the snapshot, and its refetch: /drops/{id}/me answers, /wallet is held
    expect(text(bar())).toBe("Top up ETB 50 to bid");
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
    expect(screen.queryByRole("alert")).toBeNull();
    expect(digits()).toMatch(/^0:5\d$/);
    expect(text(bar())).toBe("Bid back · ETB 10");
  });

  it("C9c: the daily limit locks the button and links to My limits", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { todaySpentSantim: 29_500 }),
    ]);
    await open();
    expect(text(bar())).toBe("Daily limit reached");
    expect(screen.getByRole("link", { name: "See my limits" })).toHaveAttribute(
      "href",
      "/settings/limits/",
    );
  });

  it("Amharic: the room's copy is translated", async () => {
    world();
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT)]);
    await open({ locale: "am" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ቀጥታ ጨረታ");
    expect(text(statusLine())).toBe("በMeron_19 ተበልጠዋል");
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
    // "Try again" is the user's own tap: a reload (a new client), only when online (review S2).
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    expect(reload).not.toHaveBeenCalled();
    await run(1000); // past the button's tap latch
    online.mockReturnValue(true);
    act(() => screen.getByRole("button", { name: "Try again" }).click());
    expect(reload).toHaveBeenCalledTimes(1);
    online.mockRestore();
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
  const subtitle = () => text(document.querySelector("main > header p"));

  it("C8: the ended room's header says Ended, without the phase badge (F06b D4)", async () => {
    world();
    const deadlineAt = new Date(fake.serverNow() + 2_000).toISOString();
    serve(fake, DROP, [story.snapshot(3412, AT, { deadlineAt }), story.you(3412, AT)]);
    await open();
    expect(subtitle()).toBe("Live · 1,284 joined");
    expect(screen.getByText("Hot · 1:00")).toBeInTheDocument();

    await run(2_300); // 0:00 on the shared tick, before the server's `closed`
    expect(digits()).toBe("0:00");
    expect(subtitle()).toBe("Ended · 1,284 joined");
    expect(screen.queryByText("Hot · 1:00")).toBeNull();
  });

  it("Amharic: the ended header is translated", async () => {
    world();
    serve(fake, DROP, [
      story.snapshot(3412, AT, { deadlineAt: story.at(AT - 1) }),
      story.you(3412, AT),
    ]);
    await open({ locale: "am" });
    expect(subtitle()).toBe("አልቋል · 1,284 ተቀላቅለዋል");
  });
});
