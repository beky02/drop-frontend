// F94: All drops on desktop. From 1024 px DropsScreen shows the owner's board from F92's view: the head and the LIVE
// pill, the sidebar (the filter rows with `aria-pressed` and the URL, the trust card only when true, Looking is free or
// Your drops), Live now and Tonight side by side, one strong button, no bell, no guest clock; narrower, the phone page;
// a resize swaps them with no live sub left behind; a failed desktop chunk brings the phone page back. On the app's live
// client and the mock API (drops-screen.test.tsx's harness); every state on screen in e2e/desktop-drops.spec.ts.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { reportDesktopFailure, resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { DropsScreen } from "../drops-screen";
// The desktop chunk, loaded up front so the fake clock's first steps find it ready.
import "./desktop-drops";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-drops", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-drops")>();
  function DesktopDrops(props: Parameters<typeof real.DesktopDrops>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopDrops {...props} />;
  }
  return { ...real, DesktopDrops };
});

const nav = vi.hoisted(() => ({ params: new URLSearchParams(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/drops/",
  useRouter: () => ({ push: vi.fn(), replace: nav.replace }),
  useSearchParams: () => nav.params,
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

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
let wide = true;
const listeners = new Set<() => void>();
const native = window.matchMedia;
const nativeScroll = Element.prototype.scrollIntoView;
const scrolled = vi.fn();
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null) => node?.textContent?.replace(/ /g, " ") ?? "";

// Fri 27 Nov 2026, 12:00 in Addis (09:00Z): the fixture's live Galaxy (joined, 4 bids) and the LG TV at 17:14 (Tonight).
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  nav.params = new URLSearchParams();
  nav.replace.mockReset();
  boom.on = false;
  wide = true;
  listeners.clear();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  scrolled.mockReset();
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled(this.id);
  };
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
  serve(fake, FIXTURE_IDS.lgTv, []);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = native;
  Element.prototype.scrollIntoView = nativeScroll;
  resetDesktopFailure();
});

const asGuest = {
  bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
};

async function openDrops(prepare: (mock: Mock) => void = () => {}, options = {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drops,
    route: (deps) => <DropsScreen {...deps} />,
    ...options,
  });
  await run(300);
  return room;
}

/** The TV joined too (upcoming): a row in Your drops, "You're in · waiting room" on its card. */
const joinTv = (mock: Mock) => {
  mock.db.myDrops[FIXTURE_IDS.lgTv] = {
    registeredAt: new Date(Date.UTC(2026, 10, 27, 8, 0, 0)).toISOString(),
    entryPaidSantim: 1000,
    bidsUsed: 0,
    spentSantim: 1000,
  };
};

/** A copy of the upcoming TV later today (Tonight gets a second card). */
const secondTonight = (mock: Mock) => {
  const tv = mock.db.drops[FIXTURE_IDS.lgTv]!;
  const id = "00000000-0000-4000-8000-0000000f9401";
  const startAt = new Date(Date.parse(tv.startAt) + 3_600_000).toISOString();
  mock.db.drops[id] = {
    ...structuredClone(tv),
    id,
    code: "DR-F94A1",
    startAt,
    registrationClosesAt: startAt,
    product: { ...structuredClone(tv.product), name: "Second TV" },
  };
};

/** Five winners: each won drop and its result copied under a new id, a day earlier each (desktop-home.test's). */
const fiveWinners = (mock: Mock) => {
  const won = Object.keys(mock.db.results).filter((id) => mock.db.results[id]!.winnerHandle);
  for (let i = won.length; i < 5; i++) {
    const from = won[i % won.length]!;
    const id = `00000000-0000-4000-8000-00000000a${String(i).padStart(3, "0")}`;
    const result = structuredClone(mock.db.results[from]!);
    mock.db.drops[id] = { ...structuredClone(mock.db.drops[from]!), id };
    mock.db.results[id] = {
      ...result,
      dropId: id,
      closedAt: new Date(Date.parse(result.closedAt!) - i * 86_400_000).toISOString(),
    };
  }
};

const board = () => document.querySelector<HTMLElement>("[data-desktop-drops]");
const sidebar = () => document.querySelector<HTMLElement>("[data-sidebar]")!;
const section = (name: string | RegExp) => screen.queryByRole("region", { name });
const filters = () => within(screen.getByRole("group", { name: "Show" }));
/** Mint buttons on the page: the strong look (the cards' `bg-mint`, Sign up free's own class). */
const strongButtons = () =>
  [...document.querySelectorAll("main a, main button")].filter(
    (node) =>
      node.classList.contains("bg-mint") ||
      [...node.classList].some((name) => name.includes("signUp")),
  );

describe("All drops on desktop: when (F94 AC1, AC2)", () => {
  it("at 1024 px and wider: the board's head and sidebar, no phone header or chips", async () => {
    await openDrops();
    expect(board()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Drops" })).toBeInTheDocument();
    // The phone page isn't there: one h1, no chips row (its buttons are named "All · <count>").
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /^All · / })).toBeNull();
    expect(sidebar()).toBeInTheDocument();
  });

  it("narrower than 1024 px: the phone page", async () => {
    wide = false;
    await openDrops();
    expect(board()).toBeNull();
    expect(screen.getByRole("button", { name: /^All · / })).toBeInTheDocument();
  });

  it("resized across 1024 px and back: the layouts swap, with one socket and the same subs", async () => {
    await openDrops();
    const subs = fake.subs(FIXTURE_IDS.galaxy);
    const resize = async (to: boolean) => {
      wide = to;
      act(() => listeners.forEach((listener) => listener()));
      await run(500);
    };
    await resize(false);
    expect(board()).toBeNull();
    await resize(true);
    expect(board()).not.toBeNull();
    expect(screen.getAllByRole("article").length).toBeGreaterThan(0);
    expect(fake.connections).toHaveLength(1);
    // The followed drop stays followed through the swap (no second sub piled up on the channel).
    expect(fake.subs(FIXTURE_IDS.galaxy)).toBe(subs);
  });

  it("a desktop chunk that failed: the phone page at every width for the visit (D19)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    boom.on = true;
    await openDrops();
    expect(board()).toBeNull();
    expect(screen.getByRole("main")).not.toHaveClass("lg:hidden");
    expect(screen.getByRole("button", { name: /^All · / })).toBeInTheDocument();
    // The chunk would load now, but the visit keeps the phone page: narrower and back, it isn't tried again.
    boom.on = false;
    for (const to of [false, true]) {
      wide = to;
      act(() => listeners.forEach((listener) => listener()));
      await run(500);
    }
    expect(board()).toBeNull();
    expect(screen.getByRole("main")).not.toHaveClass("lg:hidden");
  });

  it("the shell's failure flag alone (the chrome's chunk failed): the phone page too", async () => {
    await openDrops();
    expect(board()).not.toBeNull();
    act(() => reportDesktopFailure());
    await run(100);
    expect(board()).toBeNull();
    expect(screen.getByRole("main")).not.toHaveClass("lg:hidden");
  });
});

describe("the sidebar (F94 scope 4, AC3–AC4)", () => {
  it("the filter rows: F92's chips with counts, the chosen one pressed; a click replaces the URL's ?type=", async () => {
    await openDrops();
    const rows = filters().getAllByRole("button");
    expect(rows.map((row) => row.textContent)).toEqual(["All 2", "Phones 1", "TVs 1", "Joined 1"]);
    expect(filters().getByRole("button", { name: "All 2" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(filters().getByRole("button", { name: "TVs 1" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    fireEvent.click(filters().getByRole("button", { name: "TVs 1" }));
    expect(nav.replace).toHaveBeenCalledWith("/drops/?type=tv", { scroll: false });
  });

  it("opened on ?type=tv: TVs pressed, All not, and only the TV's card", async () => {
    nav.params = new URLSearchParams("type=tv");
    await openDrops();
    expect(filters().getByRole("button", { name: "TVs 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(filters().getByRole("button", { name: "All 2" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("the trust card: the shield line and How it works, only when true of every drop in view", async () => {
    const room = await openDrops();
    const trust = sidebar().querySelector("[data-trust]");
    expect(text(trust)).toBe("Every drop: ETB 10 to join, max ETB 168 in total.How it works ›");
    expect(
      within(trust as HTMLElement).getByRole("link", { name: "How it works" }),
    ).toHaveAttribute("href", "/how-it-works/");
    room.view.unmount();
    await openDrops((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    expect(sidebar().querySelector("[data-trust]")).toBeNull();
  });

  it("signed in: Your drops, the live row first to the room by the server's numbers, the upcoming one to the drop", async () => {
    await openDrops(joinTv);
    const yours = within(screen.getByRole("region", { name: "Your drops" }));
    const rows = yours.getAllByRole("link").filter((link) => text(link) !== "My drops ›");
    expect(rows).toHaveLength(2);
    // The Galaxy: 4 bids used, someone else leading (the mock's leader) — outbid, to its live room.
    expect(text(rows[0]!)).toMatch(/^Galaxy A17Live now · you were outbid$/);
    expect(rows[0]).toHaveAttribute("href", expect.stringMatching(/^\/drop\/live\/\?code=/));
    // The TV tonight: today's day word and its time.
    expect(text(rows[1]!)).toMatch(/Today, 5:14 PM · you're in$/);
    expect(rows[1]).toHaveAttribute("href", expect.stringMatching(/^\/drop\/\?code=/));
    expect(yours.getByRole("link", { name: "My drops" })).toHaveAttribute("href", "/me/drops/");
    expect(screen.queryByRole("button", { name: "Sign up free" })).toBeNull();
  });

  it("a followed live row: the room's `you` over the row's numbers (leading now, though the row says outbid)", async () => {
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, 2200),
      story.you(100, 2200, { bidsUsed: 5, isLeader: true }),
    ]);
    await openDrops();
    await run(500);
    const yours = within(screen.getByRole("region", { name: "Your drops" }));
    expect(text(yours.getAllByRole("link")[0]!)).toMatch(/^Galaxy A17Live now · you're leading$/);
  });

  it("a followed live row whose socket goes quiet: never the last `you`'s lead, only you're in (L1)", async () => {
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, 2200),
      story.you(100, 2200, { bidsUsed: 5, isLeader: true }),
    ]);
    await openDrops();
    await run(500);
    const row = () =>
      text(within(screen.getByRole("region", { name: "Your drops" })).getAllByRole("link")[0]!);
    expect(row()).toMatch(/you're leading$/);
    act(() => fake.silence());
    await run(3500);
    expect(row()).toMatch(/^Galaxy A17Live now · you're in$/);
  });

  it("a guest: Looking is free with Sign up free (the sign-in modal over this page); no Your drops, no Joined row", async () => {
    await openDrops(undefined, asGuest);
    expect(text(sidebar().querySelector("[data-free]"))).toMatch(/^Looking is free\./);
    expect(screen.queryByRole("region", { name: "Your drops" })).toBeNull();
    expect(filters().queryByRole("button", { name: /^Joined/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign up free" }));
    expect(window.location.search).toContain("sheet=signin");
    window.history.replaceState(null, "", "/");
  });
});

describe("the main column (F94 scope 5, AC5–AC6)", () => {
  it("Live now and Tonight side by side; the joined live card: Back to the live drop, strong, and N bidding · you're in", async () => {
    await openDrops();
    const live = section("Live now")!;
    expect(live).toHaveAttribute("data-big", "paired");
    expect(section("Tonight")).toHaveAttribute("data-big", "paired");
    expect(live.parentElement).toBe(section("Tonight")!.parentElement);
    expect(within(live).getByRole("link", { name: "Back to the live drop" })).toHaveClass(
      "bg-mint",
    );
    expect(text(live)).toMatch(/1,284 bidding · you're in/);
    // Said once: no "✓ You're in" tag on its picture (the phone keeps it).
    expect(within(live).queryByText("You're in")).toBeNull();
    // One strong button on the page, no bell anywhere.
    expect(strongButtons()).toHaveLength(1);
    expect(screen.queryByRole("link", { name: /Remind/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Remind/ })).toBeNull();
  });

  it("a second card tonight: each section its own row of two columns", async () => {
    await openDrops(secondTonight);
    expect(section("Live now")).toHaveAttribute("data-big", "stacked");
    expect(within(section("Tonight")!).getAllByRole("article")).toHaveLength(2);
  });

  it("a guest: every Join soft, Sign up free the one strong button; no live clock", async () => {
    await openDrops(undefined, asGuest);
    const live = section("Live now")!;
    expect(within(live).getByRole("button", { name: "Join live · ETB 10" })).toHaveClass(
      "bg-mint-soft",
    );
    expect(strongButtons().map((node) => node.textContent)).toEqual(["Sign up free"]);
    expect(within(live).queryByText("Live clock")).toBeNull();
  });

  it("the LIVE pill counts every live drop and scrolls to Live now", async () => {
    await openDrops();
    fireEvent.click(screen.getByRole("button", { name: "1 LIVE" }));
    expect(scrolled).toHaveBeenCalledWith(section("Live now")!.id);
  });

  it("the LIVE pill counts every type under a filter, and hides with no drop live", async () => {
    nav.params = new URLSearchParams("type=tv");
    const room = await openDrops();
    expect(section("Live now")).toBeNull();
    expect(screen.getByRole("button", { name: "1 LIVE" })).toBeInTheDocument();
    room.view.unmount();
    nav.params = new URLSearchParams();
    await openDrops((mock) => {
      delete mock.db.drops[FIXTURE_IDS.galaxy];
    });
    expect(section("Tonight")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /LIVE$/ })).toBeNull();
  });

  it("Just ended: 2 cards of five, each to its result; the desktop end card's line", async () => {
    await openDrops(fiveWinners);
    const ended = section("Just ended")!;
    const cards = within(ended).getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    for (const card of cards)
      expect(within(card).getByRole("link")).toHaveAttribute(
        "href",
        expect.stringMatching(/^\/drop\/result\/\?code=/),
      );
    // Each one's spent amount, the server's `winnerSpentSantim` (6,300 and 1,500 santim in the mock), read as "Won for".
    expect(within(cards[0]!).getByRole("link")).toHaveAccessibleName(
      'LG 55" TV Won by Abel_77 · 2,960 players Won for ETB 63',
    );
    expect(within(cards[1]!).getByRole("link")).toHaveAccessibleName(
      "Galaxy A17 Won by Selam_42 · 1,180 players Won for ETB 15",
    );
    expect(text(screen.getByRole("link", { name: /New drops every Monday/ }))).toMatch(
      /Turn on drop alerts in your account to hear first\./,
    );
  });
});
