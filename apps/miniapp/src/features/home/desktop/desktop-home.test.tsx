// F93 AC1, AC7 and plan D9: HomeScreen takes the desktop page only for a settled guest at 1024 px and wider (a phone, a
// signed-in user and a narrower window keep the phone Home), and the page's sections from the phone Home's own reads:
// their order, See all N drops counting kits, two kits beside the vote (three without a poll, the vote alone without
// kits), the first winner's card when nobody has won yet; the guest's soft buttons and no live clock. On the app's
// live client and the mock API as the mock build runs it (home-screen.test.tsx's harness).
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import type { Schemas } from "@drop/api";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { HomeScreen } from "../home-screen";
import { useHomeUi } from "../home-ui";
import { resetHomeOffset } from "../server-offset";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
// Home's lazy chunks, loaded up front so the fake clock's first steps find them ready.
import "../get-started";
import "../guest-lower";
import "../kits-row";
import "./desktop-home";
import { DESKTOP_WINNERS, kitsBesideVote } from "./desktop-sections";
import { reportDesktopFailure, resetDesktopFailure } from "../../../shell/desktop-pages";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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

/** What each drop's last `useFollowedDrop` call asked: whether to follow it (a pass-through spy, F93 L4). */
const follows = vi.hoisted(() => new Map<string, boolean>());
vi.mock("../../drops/live-clock", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../drops/live-clock")>();
  const useFollowedDrop: typeof real.useFollowedDrop = (dropId, options) => {
    follows.set(dropId, options?.follow ?? true);
    return real.useFollowedDrop(dropId, options);
  };
  return { ...real, useFollowedDrop };
});

let fake: FakeLive;
let wide = true;
// The media queries' change listeners, to resize the window across 1024 px.
const listeners = new Set<() => void>();
const native = window.matchMedia;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  wide = true;
  listeners.clear();
  // The window's width as the desktop query asks it; everything else (reduced motion) doesn't match.
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = native;
  useHomeUi.setState(useHomeUi.getInitialState(), true);
  resetHomeOffset();
  resetDesktopFailure();
});

type Mock = ReturnType<typeof createMockApi>;
const asGuest = {
  bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
};

async function openHome(prepare: (mock: Mock) => void = () => {}, options = asGuest) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.home,
    route: (deps) => <HomeScreen {...deps} />,
    ...options,
  });
  await run(200);
  return room;
}

/** `count` business kits, copies of the upcoming LG TV drop a day apart (as e2e/home-kits.ts). */
const addKits = (count: number) => (mock: Mock) => {
  const template = mock.db.drops[FIXTURE_IDS.lgTv]!;
  for (let i = 0; i < count; i++) {
    const id = `00000000-0000-4000-8000-0000000c0de${i + 1}`;
    const startAt = new Date(Date.parse(template.startAt) + (i + 1) * 86_400_000).toISOString();
    mock.db.drops[id] = {
      ...structuredClone(template),
      id,
      code: `DR-K1T0${i + 1}`,
      startAt,
      registrationClosesAt: startAt,
      product: {
        ...structuredClone(template.product),
        name: `Kit ${i + 1}`,
        category: "GAMING",
        kind: "KIT",
        items: [{ qty: 2, name: "Smart TV" }],
        description: null,
        keyFacts: [],
        highlights: [],
        businessIdeas: [],
      },
    };
  }
};
const noPoll = (mock: Mock) => {
  mock.db.currentPollId = null;
};
const noWinners = (mock: Mock) => {
  for (const id of Object.keys(mock.db.results)) delete mock.db.results[id];
};
/** Five winners: each won drop and its result copied under a new id, a day earlier each. */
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
const page = () => document.querySelector<HTMLElement>("[data-desktop-home]");
const region = (name: RegExp | string) => screen.getByRole("region", { name });
/** A section's grid cells (the three columns' items, not the lists inside the cards). */
const cells = (section: HTMLElement) => [...section.querySelectorAll(":scope > ul > li")];
const kitCells = () =>
  cells(region("Start a business")).filter((cell) => cell.querySelector("article"));
const voteCard = () => document.querySelector("main [data-vote]");

describe("the desktop Home: when (F93 AC1)", () => {
  it("a guest at 1024 px and wider: the desktop page and Home's h1; no header or footer of its own (the shell's, F94)", async () => {
    await openHome();
    expect(page()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    // The top bar and the footer are the shell's desktop chrome (app-shell.test.tsx): not the page's, nor the phone's.
    expect(screen.queryByRole("banner")).toBeNull();
    expect(screen.queryByRole("contentinfo")).toBeNull();
  });

  it("after a desktop chunk failed on this visit (the shell's, or another page's): the phone guest Home with its header (F94 D19)", async () => {
    act(() => reportDesktopFailure());
    await openHome();
    expect(page()).toBeNull();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Live & coming up/ })).toBeInTheDocument();
  });

  it("narrower than 1024 px: the phone Home", async () => {
    wide = false;
    await openHome();
    expect(page()).toBeNull();
    expect(screen.getByRole("region", { name: /Live & coming up/ })).toBeInTheDocument();
  });

  it("resized across 1024 px and back: the pages swap, one hero at a time, no timer left behind", async () => {
    await openHome();
    const tracks = () => document.querySelectorAll("[data-hero-track]");
    expect(page()).not.toBeNull();
    expect(tracks()).toHaveLength(1);
    const resize = async (to: boolean) => {
      wide = to;
      act(() => listeners.forEach((listener) => listener()));
      await run(200);
    };
    await resize(false);
    expect(page()).toBeNull();
    expect(tracks()).toHaveLength(1);
    await resize(true);
    expect(page()).not.toBeNull();
    expect(tracks()).toHaveLength(1);
    // A second round trip adds no timer: the unmounted hero stopped its own.
    const timers = vi.getTimerCount();
    await resize(false);
    await resize(true);
    expect(tracks()).toHaveLength(1);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(timers);
  });

  it("signed in, however wide: never the guest's page (the signed-in one is F97's, desktop-signed-in.test.tsx)", async () => {
    await openHome(undefined, {} as typeof asGuest);
    expect(document.querySelector('[data-desktop-home=""]')).toBeNull();
    expect(screen.queryByRole("region", { name: /Live & coming up/ })).toBeNull();
  });
});

describe("the desktop Home's sections (F93 AC1, AC7, plan D9)", () => {
  it("in the board's order; See all N drops counts every drop still to play, kits too; Coming next under the kits", async () => {
    await openHome(addKits(2));
    // The page's named sections in order (the hero's region is not one: its slides' headings are the slides').
    const sections = [...document.querySelectorAll("main section[aria-labelledby]")].map(
      (section) => document.getElementById(section.getAttribute("aria-labelledby")!)?.textContent,
    );
    expect(sections).toEqual([
      "Live & coming up",
      "Start a business",
      // The vote card, in the kits row's third column.
      "You pick the next prize",
      "They tapped last",
      "Ready for your last tap?",
    ]);
    // Galaxy live, the LG TV upcoming, two kits.
    const drops = region("Live & coming up");
    expect(within(drops).getByRole("link", { name: "See all 4 drops" })).toHaveAttribute(
      "href",
      "/drops/",
    );
    expect(within(drops).getAllByRole("article")).toHaveLength(2);
    expect(region("Start a business")).toHaveTextContent(
      "Coming next: coffee stand, juice bar and tailoring kits.",
    );
  });

  it("two kits beside the vote card in the third column", async () => {
    await openHome(addKits(3));
    expect(kitCells()).toHaveLength(2);
    expect(cells(region("Start a business"))[2]!.querySelector("[data-vote]")).not.toBeNull();
  });

  it("no poll: three kits, no vote card", async () => {
    await openHome((mock) => {
      addKits(3)(mock);
      noPoll(mock);
    });
    await run(1000);
    expect(kitCells()).toHaveLength(3);
    expect(voteCard()).toBeNull();
  });

  it("no kits: the vote card alone, with no Start a business heading over nothing", async () => {
    await openHome();
    expect(screen.queryByRole("region", { name: "Start a business" })).toBeNull();
    expect(voteCard()).not.toBeNull();
  });

  it("winners: one row of three at most, See all to Winners; nobody yet: the first winner's card, no See all", async () => {
    const first = await openHome(fiveWinners);
    const winners = region("They tapped last");
    expect(winners.querySelectorAll("[data-winner-card]")).toHaveLength(DESKTOP_WINNERS);
    expect(DESKTOP_WINNERS).toBe(3);
    expect(within(winners).getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/winners/",
    );
    first.view.unmount();
    await openHome(noWinners);
    const none = region("They tapped last");
    expect(none.querySelector("[data-winner-card]")).toBeNull();
    expect(within(none).queryByRole("link", { name: "See all" })).toBeNull();
    expect(cells(none)).toHaveLength(1);
  });

  it("a guest's buttons are soft; Sign up free (the hero's and the final card's) is the only strong one; no live clock", async () => {
    await openHome(addKits(2));
    const joins = within(document.querySelector("main")!)
      .getAllByRole("link")
      .filter((link) => link.textContent?.startsWith("Join"));
    // Each card's own price (the Galaxy live, the LG TV and the two kits at ETB 10), the phone's `useAction`.
    expect(joins.map((join) => join.textContent!.replaceAll("\u00a0", " "))).toEqual([
      "Join live · ETB 10",
      "Join · ETB 10",
      "Join · ETB 10",
      "Join · ETB 10",
    ]);
    // The kits' same-rules line from /config's defaultDrop.
    expect(region("Start a business").textContent!.replaceAll("\u00a0", " ")).toContain(
      "Same rules: ETB 10 to join, max ETB 168.",
    );
    for (const join of joins) {
      expect(join).toHaveClass("bg-mint-soft");
      expect(join.getAttribute("href")).toMatch(/^\/\?sheet=signin/);
    }
    const strong = [...document.querySelectorAll("main .bg-mint, main [data-strong]")];
    expect(strong.map((el) => el.textContent?.trim())).toEqual(["Sign up free", "Sign up free"]);
    expect(screen.queryByText("Live clock")).toBeNull();
    expect(screen.queryByRole("link", { name: /^Notifications/ })).toBeNull();
  });

  it("a guest's live card follows nothing: no live slot for the clock it never shows (F93 L4, taken by F97)", async () => {
    follows.clear();
    await openHome();
    expect(document.querySelector('article[data-card="live"]')).not.toBeNull();
    // The card asks for no slot at all (`follow: false`, as F92's Drops card), so it takes none of the screen's ten.
    expect(follows.get(FIXTURE_IDS.galaxy)).toBe(false);
    expect(fake.received.filter((message) => message.type === "sub")).toEqual([]);
  });
});

describe("kitsBesideVote (F93 plan D9)", () => {
  const kits = Array.from({ length: 5 }, (_, i) => ({ id: `${i}` })) as Schemas["DropSummary"][];
  it("two beside a poll; three without one; never more than there are", () => {
    expect(kitsBesideVote(kits, true).map((kit) => kit.id)).toEqual(["0", "1"]);
    expect(kitsBesideVote(kits, false).map((kit) => kit.id)).toEqual(["0", "1", "2"]);
    expect(kitsBesideVote(kits.slice(0, 1), false)).toHaveLength(1);
  });
});
