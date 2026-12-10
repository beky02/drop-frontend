// F106: the live room on desktop (the owner's boards "Desktop · Live room", from 1024 px) on the app's real wiring: the
// session, the QueryClient, the live store on F05a's in-memory fake live server and the shared mock API, with the
// window desktop-wide. The stage (the clock, the phase, who leads), the bid log and the action column draw the phone
// room's state: nothing optimistic, the button locked until the server answers (rule 2), the clock from core-ts with
// the server's offset and red only in FINAL and LAST (rule 4, §2.5), every amount the server's (rules 3 and 7), no
// top-up or telebirr in phase 1 (rule 12). Narrower, or after a failed chunk, the phone room. Every state on screen in
// e2e/desktop-live.spec.ts.
import { FIXTURE_IDS, createMockApi, dropCode, type MockApi } from "@drop/api/mocks";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  liveStory,
  type FakeLive,
  type LiveStory,
} from "@drop/live/testing";
import { TAP_LATCH_MS } from "@drop/ui";
import { act, fireEvent, renderHook, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetDesktopFailure, useDesktopFailed } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { useToasts } from "../../../state/toasts";
import { renderLiveRoom, serve } from "../../../test/live-room";
// The desktop chunk and phase 2's top-up sheet, loaded up front so the lazy imports resolve at once.
import "./desktop-room";
import "../room-topup-sheet";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 plan D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-room", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-room")>();
  function DesktopRoom(props: Parameters<typeof real.DesktopRoom>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopRoom {...props} />;
  }
  return { ...real, DesktopRoom };
});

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
vi.mock("../../../lib/reload", () => ({ reloadPage: reload }));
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
/** 2,200 s in: phase 3 "Hot". Odd seqs are other people's bids (Meron_19's 3411), even ones the user's (Selam_42). */
const AT = 2200;
/** 2,750 s in: phase 4 "Final" (30 s back on each bid). */
const FINAL_AT = 2750;
/** The board's outbid room: Selam_42 has bid 4 times (ETB 28), Meron_19 leads, bid 5 is ETB 10. */
const OUTBID = { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 };
/** The board's leading room: bid 5 placed (ETB 38 in all), bid 6 would be ETB 15. */
const LEADING = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
};

let fake: FakeLive;
let story: LiveStory;
let wide = true;
const native = window.matchMedia;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 10, 17, 36, 40));
  wide = true;
  boom.on = false;
  navigation.replace.mockReset();
  navigation.push.mockReset();
  navigation.setUrl(`/drop/live/?code=${dropCode(DROP)}`);
  useToasts.setState(useToasts.getInitialState(), true);
  Object.defineProperty(navigator, "vibrate", { value: vi.fn(), configurable: true });
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  world();
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = native;
  resetDesktopFailure();
});

function world(serverOffsetMs = 0) {
  fake = createFakeLive({ serverOffsetMs });
  story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - AT * 1000 });
}
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** A node's text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
/** What a screen reader reads of a node: its text without the `aria-hidden` parts (an avatar's initial). */
const spoken = (node: Element | null | undefined) => {
  if (!node) return null;
  const copy = node.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return text(copy);
};
/** What a node shows: its text without the screen-reader-only parts (the room's announcements). */
const shown = (node: Element | null | undefined) => {
  if (!node) return null;
  const copy = node.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll(".sr-only")) hidden.remove();
  return text(copy);
};
const room = () => document.querySelector("[data-desktop-room]");
const pill = () => document.querySelector("[data-leader]");
const column = () => document.querySelector("[data-room-actions]") as HTMLElement;
const bar = () => column().querySelector("button[data-state]") as HTMLButtonElement;
const digits = () => document.querySelector("[data-digits]")?.textContent ?? null;
const timer = () => screen.getByRole("timer");
const cells = () =>
  [...column().querySelectorAll("[data-cell]")].map((cell) => [
    cell.getAttribute("data-cell"),
    text(cell),
  ]);
/** The bid requests the mock server saw, in arrival order. */
const bids = (mock: MockApi) =>
  mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids");

async function open(options: Parameters<typeof renderLiveRoom>[1] = {}) {
  const mock = options.mock ?? createMockApi({ liveUrl: FAKE_LIVE_URL });
  // One server in production: the mock's next bid is the room's next seq (3412), the user's bids as the room's.
  mock.db.bids[DROP] = [];
  mock.db.drops[DROP]!.bidCount = 3411;
  mock.db.myDrops[DROP]!.bidsUsed = OUTBID.bidsUsed;
  mock.db.leaders[DROP] = "Meron_19";
  const opened = await renderLiveRoom(fake, { ...options, mock });
  await run(50); // ticket, socket, sub, the reply, the first pong
  return opened;
}

describe("the live room on desktop (F106)", () => {
  it("outbid (the board): the stage, the log, the red banner, Bid · ETB 10 with Your 5th bid of 10, Spent and Bids left, the ladder", async () => {
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, OUTBID)]);
    await open();
    expect(room()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Live drop");
    // The stage: LIVE, the phase, who leads, the product line with the snapshot's counts.
    expect(document.querySelector('[data-phase="HOT"]')).toBeInTheDocument();
    expect(spoken(document.querySelector('[data-leader="other"]'))).toBe("Meron_19 is leading");
    expect(text(document.querySelector("[data-count]"))).toBe("1,284 bidding · 3,411 bids so far");
    // The log: the snapshot's five rows (up to six), newest first, each with its seq.
    const log = screen.getByRole("region", { name: "Bid log" });
    expect(within(log).getAllByRole("listitem")).toHaveLength(5);
    expect(spoken(within(log).getAllByRole("listitem")[0]!)).toBe("Meron_19#3,4118 s ago");
    // The column: the banner, the price on the button (rule 7), every figure the server's.
    expect(text(column().querySelector('[data-tone="outbid"]'))).toBe(
      "You were outbid by Meron_19Bid back before the clock runs out.",
    );
    expect(bar()).toHaveAttribute("data-state", "back");
    expect(text(bar())).toBe("Bid · ETB 10Your 5th bid of 10");
    expect(text(column().querySelector('[data-tile="spent"]'))).toBe("SpentETB 28of ETB 168");
    expect(text(column().querySelector('[data-tile="left"]'))).toBe("Bids left6/ 10");
    expect(cells()).toEqual([
      ["paid", "✓ 2"],
      ["paid", "✓ 3"],
      ["paid", "✓ 5"],
      ["paid", "✓ 8"],
      ["next", "10"],
      ["rest", "15"],
      ["rest", "20"],
      ["rest", "25"],
      ["rest", "30"],
      ["rest", "40"],
    ]);
    expect(column().querySelector('[aria-current="step"]')).toHaveTextContent("10");
    expect(screen.getByRole("link", { name: "Leave the live room" })).toHaveAttribute(
      "href",
      "/drops/",
    );
    // No bottom bar, no phone header: the desktop room alone.
    expect(document.querySelector("main > header [data-count]")).toBeNull();
  });

  it("a tap locks the button until the 201; leading only from the server's you, never before (AC 2; rule 2)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, OUTBID)]);
    const opened = await open({
      delay: (path) => (path === `/drops/${DROP}/bids` ? held : undefined),
    });
    act(() => fireEvent.click(bar()));
    await run(10);
    expect(bar()).toHaveAttribute("data-state", "sending");
    expect(bar()).toHaveAttribute("aria-busy", "true");
    expect(bar()).toHaveAttribute("aria-disabled", "true");
    // Locked: more taps send nothing more (one key per tap; the button doesn't take one while it waits).
    await run(TAP_LATCH_MS + 50);
    act(() => fireEvent.click(bar()));
    act(() => fireEvent.click(bar()));
    await run(2_000);
    // Sent once (held on its way: the mock hasn't answered), with one key.
    const sent = opened.sent.filter((request) => request.path === `/drops/${DROP}/bids`);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(document.body.textContent).not.toMatch(/you're leading/i);
    expect(document.querySelector('[data-leader="you"]')).toBeNull();

    act(() => release());
    await run(0);
    // The 201 isn't the user's state: still not leading until the socket's `you`.
    expect(document.querySelector('[data-leader="you"]')).toBeNull();
    expect(column().querySelector('[data-tone="leading"]')).toBeNull();
    expect(bar().dataset.state).toMatch(/^(sending|checking)$/);

    // The user's own public bid before their `you`: the pill names them, still not "You're leading" (review L3).
    act(() => fake.push(story.bid(3412, AT + 3)));
    await run(0);
    expect(pill()).toHaveAttribute("data-leader", "me");
    expect(spoken(pill())).toBe("You · Selam_42");
    expect(shown(room())).not.toMatch(/you're leading/i);

    act(() => fake.push(story.you(3412, AT + 3, LEADING)));
    await run(0);
    expect(bar()).toHaveAttribute("data-state", "leading");
    expect(text(bar())).toBe("You're leadingNext bid: ETB 15, only if someone bids");
    expect(spoken(document.querySelector('[data-leader="you"]'))).toBe("You're leading");
    expect(text(column().querySelector('[data-tone="leading"]'))).toBe(
      "You're leadingIf nobody bids before 0:00, you win.",
    );
    expect(bids(opened.mock)).toHaveLength(1);
    expect(bids(opened.mock)[0]!.body).toEqual({ expectedBidNumber: 5, useFreeToken: false });
    // The user's bid tops the log, "(you)", which keeps its six newest rows.
    const rows = within(screen.getByRole("region", { name: "Bid log" })).getAllByRole("listitem");
    expect(rows).toHaveLength(6);
    expect(spoken(rows[0]!)).toBe("Selam_42 (you)#3,412now");
  });

  it("the clock reads deadlineAt − serverNow on the server's clock within 250 ms, through core-ts (AC 3; rule 4)", async () => {
    world(7_340); // this computer is 7.34 s behind the server
    const deadlineAt = new Date(fake.serverNow() + 52_300).toISOString();
    serve(fake, DROP, [story.snapshot(3412, AT, { deadlineAt }), story.you(3412, AT, LEADING)]);
    await open();
    const deadlineMs = Date.parse(deadlineAt);
    for (const step of [0, 90, 370, 1_000, 4_130, 9_999]) {
      await run(step);
      const now = Date.now();
      const exact = remainingMs({ deadlineMs, clientNowMs: now, serverOffsetMs: 7_340 });
      const tickOld = remainingMs({ deadlineMs, clientNowMs: now - 250, serverOffsetMs: 7_340 });
      expect([formatCountdown(exact), formatCountdown(tickOld)]).toContain(digits());
    }
  });

  it("red only in FINAL and LAST: Hot's clock and phase plain, Final's red (AC 3; design-spec §2.5)", async () => {
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, OUTBID)]);
    const opened = await open();
    // Outbid in Hot: not red (§2.5: red only in FINAL and LAST, as the board).
    expect(timer()).not.toHaveAttribute("data-final");
    expect(document.querySelector('[data-phase="HOT"]')).toBeInTheDocument();
    opened.view.unmount();

    world();
    story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - FINAL_AT * 1000 });
    serve(fake, DROP, [
      story.snapshot(3411, FINAL_AT, { deadlineAt: story.at(FINAL_AT + 8) }),
      story.you(3411, FINAL_AT, OUTBID),
    ]);
    await open();
    expect(timer()).toHaveAttribute("data-final", "true");
    expect(document.querySelector('[data-phase="FINAL"]')).toBeInTheDocument();
  });

  it("final phase and leading: the amber banner counts the clock's own seconds and names the reset (plan D8)", async () => {
    story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - FINAL_AT * 1000 });
    serve(fake, DROP, [
      story.snapshot(3412, FINAL_AT, { deadlineAt: story.at(FINAL_AT + 8.5) }),
      story.you(3412, FINAL_AT, LEADING),
    ]);
    await open();
    const banner = () => text(column().querySelector('[data-tone="leading"]'));
    const seconds = () => Number(/(\d+) seconds? left/.exec(banner() ?? "")?.[1]);
    expect(banner()).toMatch(
      /^Final phase · you're leading\d+ seconds left\. Any new bid puts the clock back to 0:30\.$/,
    );
    expect(`0:0${seconds()}`).toBe(digits());
    const before = seconds();
    await run(1_000);
    expect(seconds()).toBe(before - 1);
    expect(`0:0${seconds()}`).toBe(digits());
  });

  it("every amount is the server's: a ladder and max that aren't the board's, the price from the user's next fee (AC 4; rule 3)", async () => {
    const ladderSantim = [300, 700, 1_100, 2_000];
    serve(fake, DROP, [
      { ...story.snapshot(3411, AT), ladderSantim, maxSpendSantim: 5_100, maxBids: 4 },
      story.you(3411, AT, {
        bidsUsed: 1,
        spentSantim: 1_300,
        nextBidNumber: 2,
        // Not the ladder's 700: the button's price is the server's next fee, never the ladder read here (review S2).
        nextFeeSantim: 800,
        maxBids: 4,
      }),
    ]);
    await open();
    expect(text(bar())).toBe("Bid · ETB 8Your 2nd bid of 4");
    expect(text(column().querySelector('[data-tile="spent"]'))).toBe("SpentETB 13of ETB 51");
    expect(text(column().querySelector('[data-tile="left"]'))).toBe("Bids left3/ 4");
    expect(cells()).toEqual([
      ["paid", "✓ 3"],
      ["next", "7"],
      ["rest", "11"],
      ["rest", "20"],
    ]);
    // The bar's share is Spent over the max, both the server's (display only).
    expect(column().querySelector("[data-progress]")).toHaveAttribute("data-progress", "25");
  });

  it("phase 1: a low balance shows the demo line, no top-up and no telebirr anywhere (AC 5; rule 12)", async () => {
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { ...OUTBID, balanceSantim: 400 }),
    ]);
    await open();
    expect(bar()).toHaveAttribute("data-state", "demoLow");
    expect(column().querySelector('[data-tone="low"]')).toBeInTheDocument();
    expect(room()!.textContent).not.toMatch(/top.?up|telebirr/i);
    act(() => fireEvent.click(bar()));
    await run(50);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("narrower than 1024 px: the phone room, unchanged (AC 6)", async () => {
    wide = false;
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, OUTBID)]);
    await open();
    expect(room()).toBeNull();
    expect(document.querySelector("[data-room-actions]")).toBeNull();
    expect(text(document.querySelector("button[data-state]"))).toBe("Bid back · ETB 10");
    expect(text(document.querySelector("main > header [data-count]"))).toBe("1,284 in this drop");
  });

  it("a desktop chunk that fails: the phone room at every width, for the visit (F94 plan D19)", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    serve(fake, DROP, [story.snapshot(3411, AT), story.you(3411, AT, OUTBID)]);
    await open();
    await run(50);
    expect(room()).toBeNull();
    expect(text(document.querySelector("button[data-state]"))).toBe("Bid back · ETB 10");
    // Reported to the shell, which drops its desktop chrome for the visit (review Q2).
    expect(renderHook(() => useDesktopFailed()).result.current).toBe(true);
  });

  it.each([
    [
      "the socket goes quiet",
      () => [story.snapshot(3412, AT), story.you(3412, AT, LEADING)],
      async () => {
        act(() => fake.silence());
        await run(3_100);
      },
      "off",
    ],
    [
      "the drop is paused",
      () => [
        story.snapshot(3412, AT, { status: "PAUSED" }),
        story.paused(3412, AT),
        story.you(3412, AT, LEADING),
      ],
      async () => {},
      "paused",
    ],
  ] as const)(
    'while %s, the stage never says "You\'re leading": the pill names the user, no ring (review L1; F06f L1)',
    async (_, messages, then, state) => {
      serve(fake, DROP, [...messages()]);
      await open();
      await then();
      expect(bar()).toHaveAttribute("data-state", state);
      expect(pill()).toHaveAttribute("data-leader", "me");
      expect(spoken(pill())).toBe("You · Selam_42");
      expect(shown(room())).not.toMatch(/you're leading/i);
    },
  );

  it("phase 2: short of the next fee, the desktop button tops up through the one sheet (review M2)", async () => {
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    mock.db.config.flags.topup = true; // phase 2
    mock.db.wallet.balanceSantim = 400; // short of the next ETB 10 fee: the smallest chip, ETB 50
    serve(fake, DROP, [
      story.snapshot(3411, AT),
      story.you(3411, AT, { ...OUTBID, balanceSantim: 400 }),
    ]);
    await open({ mock });
    await run(3_000); // the wallet read after the first snapshot
    expect(bar()).toHaveAttribute("data-state", "topup");
    expect(text(bar())).toMatch(/^Top up ETB 50 to bid/);
    act(() => fireEvent.click(bar()));
    await run(50);
    const sheet = screen.getByRole("dialog", { name: "Top up with telebirr" });
    expect(text(sheet)).toContain("Pay ETB 50 with telebirr");
  });
});
