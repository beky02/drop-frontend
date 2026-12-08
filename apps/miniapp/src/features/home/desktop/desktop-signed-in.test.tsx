// F97: the signed-in Home on desktop. HomeScreen takes the signed-in page for a settled, signed-in player at 1024 px and
// wider (AC1, plan D1), the phone's otherwise or after a chunk failed (AC3). Next up's wide card in each state (AC2):
// outbid as the board (Outbid by the leader, Bid back · you.nextFeeSantim and Open the live room, both links to the live
// room and never a bid; the spend line and its bar), leading, claim, waiting, join, and none. Starting soon's cards
// (AC5): no bell, a joined drop's ✓ and You're in · waiting room, every card button soft (the page's one strong button
// is Next up's, plan D6). The kits and the vote signed in, without "Coming next" (plan D8). On the app's live client and
// the mock API as the mock build runs it (desktop-home.test.tsx's harness).
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { reportDesktopFailure, resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { HomeScreen } from "../home-screen";
import { useHomeUi } from "../home-ui";
import { resetHomeOffset } from "../server-offset";
// Home's lazy chunks, loaded up front so the fake clock's first steps find them ready.
import "../get-started";
import "../kits-row";
import "../next-up/next-up";
import "../vote/vote-section";
import "./desktop-signed-in";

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

/** While `on`, the signed-in page's chunk throws as it renders: a desktop chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-signed-in", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-signed-in")>();
  function DesktopSignedInHome(props: Parameters<typeof real.DesktopSignedInHome>[0]) {
    if (boom.on) throw new Error("the signed-in desktop chunk failed");
    return <real.DesktopSignedInHome {...props} />;
  }
  return { ...real, DesktopSignedInHome };
});

const AT = 2200;
let fake: FakeLive;
let story: ReturnType<typeof liveStory>;
let wide = true;
const native = window.matchMedia;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Text with its no-break spaces as plain ones. */
const text = (element: Element) => element.textContent!.replaceAll("\u00a0", " ");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  fake = createFakeLive();
  story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - AT * 1000 });
});
afterEach(() => {
  boom.on = false;
  vi.useRealTimers();
  window.matchMedia = native;
  useHomeUi.setState(useHomeUi.getInitialState(), true);
  resetHomeOffset();
  resetDesktopFailure();
});

type Mock = ReturnType<typeof createMockApi>;

/** Opens Home signed in (the mock user) with the mock's data as `prepare` leaves it. */
async function openHome(prepare: (mock: Mock) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.home,
    route: (deps) => <HomeScreen {...deps} />,
  });
  await run(300);
  return { ...room, mock };
}

const page = () => document.querySelector<HTMLElement>('[data-desktop-home="signed-in"]');
const nextUp = () => document.querySelector<HTMLElement>('[data-card^="next-"]');
const region = (name: RegExp | string) => screen.getByRole("region", { name });

/** The pending claim the mock derives from its claims is out of the way. */
const noClaim = (mock: Mock) => {
  for (const claim of Object.values(mock.db.claims)) claim.status = "DELIVERED";
};
/** In no drop, no claim. */
const notIn = (mock: Mock) => {
  noClaim(mock);
  for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
};
/** The player joins `id` (as the mock's own join would write it). */
const join = (mock: Mock, id: string) => {
  mock.db.myDrops[id] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim: mock.db.drops[id]!.entryFeeSantim,
    bidsUsed: 0,
    spentSantim: mock.db.drops[id]!.entryFeeSantim,
  };
};
/** No claim, and the LG TV joined (Your drops shows the joined drops still to come: the phone's marker here). */
const withYours = (mock: Mock) => {
  noClaim(mock);
  join(mock, FIXTURE_IDS.lgTv);
};
/** Two business kits, copies of the upcoming LG TV drop a day apart (as e2e/home-kits.ts). */
const addKits = (mock: Mock) => {
  const template = mock.db.drops[FIXTURE_IDS.lgTv]!;
  for (let i = 0; i < 2; i++) {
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
/** A third drop in Starting soon, upcoming and not joined: a copy of the LG TV three hours later. */
const addUpcoming = (mock: Mock) => {
  const template = mock.db.drops[FIXTURE_IDS.lgTv]!;
  const id = "00000000-0000-4000-8000-0000000f9701";
  const startAt = new Date(Date.parse(template.startAt) + 3 * 3_600_000).toISOString();
  mock.db.drops[id] = {
    ...structuredClone(template),
    id,
    code: "DR-F9701",
    startAt,
    registrationClosesAt: startAt,
    product: { ...structuredClone(template.product), name: "Philips blender, 2 L" },
  };
};
/** The room: the snapshot (the leader Meron_19 unless said) and the player's `you`. */
/** Outbid with the room's own numbers (5 bids: ETB 38 spent, ETB 15 next), not the mock row's (4 bids, ETB 28). */
const outbid = (at: number = AT) =>
  serve(fake, FIXTURE_IDS.galaxy, [
    story.snapshot(100, at),
    story.you(100, at, { bidsUsed: 5, spentSantim: 3800, nextFeeSantim: 1500, isLeader: false }),
  ]);

describe("the signed-in desktop Home: when (F97 AC1, AC3, plan D1)", () => {
  it("signed in at 1024 px and wider: the page, Home's h1, the greeting, and its sections in the board's order", async () => {
    outbid();
    await openHome((mock) => {
      noClaim(mock);
      addKits(mock);
    });
    expect(page()).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    // The greeting by the device's hour, with the player's handle.
    expect(page()).toHaveTextContent(/Good (morning|afternoon|evening), Selam_42/);
    const sections = [...document.querySelectorAll("main section[aria-labelledby]")].map(
      (section) => document.getElementById(section.getAttribute("aria-labelledby")!)?.textContent,
    );
    expect(sections, JSON.stringify(sections)).toEqual([
      "Starting soon",
      "Start a business",
      "You pick the next prize",
      "They tapped last",
    ]);
    // No Your drops and no Get started (plan D10). The phone header's absence is the shell's (app-shell.test.tsx).
    expect(screen.queryByRole("region", { name: "Your drops" })).toBeNull();
  });

  it("narrower than 1024 px: the phone signed-in Home", async () => {
    wide = false;
    outbid();
    await openHome(withYours);
    expect(page()).toBeNull();
    expect(screen.getByRole("region", { name: "Your drops" })).toBeInTheDocument();
  });

  it("after a desktop chunk failed on this visit: the phone signed-in Home", async () => {
    act(() => reportDesktopFailure());
    outbid();
    await openHome(withYours);
    expect(page()).toBeNull();
    expect(screen.getByRole("region", { name: "Your drops" })).toBeInTheDocument();
  });

  it("its own chunk that throws: the phone signed-in Home in its place, and the chrome off for the visit (F94 D19)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    boom.on = true;
    outbid();
    await openHome(withYours);
    expect(page()).toBeNull();
    expect(screen.getByRole("region", { name: "Your drops" })).toBeInTheDocument();
    // Reported: the shell reads it and brings back the column and the BottomNav (app-shell.test.tsx).
    const { useDesktopFailed } = await import("../../../shell/desktop-pages");
    const { renderHook } = await import("@testing-library/react");
    expect(renderHook(() => useDesktopFailed()).result.current).toBe(true);
  });
});

describe("Next up's wide card (F97 AC2, plan D4, D5)", () => {
  it("outbid, as the board: Outbid by the leader, the name and bidding count, Bid back and Open the live room to the room, the spend line and bar", async () => {
    outbid();
    const { mock } = await openHome(noClaim);
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-outbid");
    expect(within(card).getByRole("heading", { level: 2, name: "NEXT UP" })).toBeInTheDocument();
    const leader = story.snapshot(100, AT).leaderHandle!;
    expect(within(card).getByRole("heading", { level: 3 })).toHaveTextContent(
      `Outbid by ${leader}`,
    );
    expect(card).toHaveAccessibleName(`Outbid by ${leader}`);
    expect(card).toHaveTextContent("Galaxy A17");
    expect(card).toHaveTextContent("1,284 bidding");
    expect(card).toHaveTextContent("Live clock");
    // The room's numbers, not the row's (review Q7): 5 bids used, ETB 38 of 168.
    expect(text(card)).toContain("5 of 10 bids left · spent ETB 38 of 168");
    // The bar is the spend: 38 of 168.
    expect(card.querySelector<HTMLElement>("[aria-hidden] > div")!.style.width).toBe("22.6%");
    // The clock stays indigo in HOT, outbid or not: red is FINAL and LAST only (design-spec §2.5; review D1).
    expect(card.querySelector("[data-digits]")).toHaveTextContent(/^\d+:\d\d$/);
    expect(card.querySelector("[data-digits]")).not.toHaveAttribute("data-final");
    const requests = mock.log.length;
    const bidBack = within(card).getByRole("link", { name: /Bid back/ });
    expect(text(bidBack)).toBe("Bid back · ETB 15");
    const room = within(card).getByRole("link", { name: "Open the live room" });
    // Both open the live room: a link, never a bid and never a sheet (rule 7, O38).
    for (const link of [bidBack, room]) {
      expect(link.getAttribute("href")).toMatch(/^\/drop\/live\/\?code=/);
      expect(link.getAttribute("href")).not.toMatch(/sheet=/);
    }
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
    await run(500);
    expect(mock.log.slice(requests).filter((entry) => entry.method !== "GET")).toEqual([]);
  });

  it("leading: You're leading, Back to the live drop, no second link; the spend line from the room's you", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT, { leaderHandle: "Selam_42" }),
      story.you(100, AT, { isLeader: true, bidsUsed: 5, spentSantim: 3800 }),
    ]);
    await openHome((mock) => {
      noClaim(mock);
      mock.db.leaders[FIXTURE_IDS.galaxy] = mock.db.me.handle;
    });
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-leading");
    expect(within(card).getByRole("heading", { level: 3 })).toHaveTextContent("You're leading");
    expect(within(card).getByRole("link", { name: "Back to the live drop" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/live\/\?code=/),
    );
    expect(within(card).queryByRole("link", { name: "Open the live room" })).toBeNull();
    expect(text(card)).toContain("5 of 10 bids left · spent ETB 38 of 168");
  });

  it("outbid ⇄ leading in place on the room's you, with no request", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.snapshot(100, AT), story.you(100, AT)]);
    const { mock } = await openHome(noClaim);
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    const before = nextUp();
    const requests = mock.log.length;
    act(() =>
      fake.push(story.you(101, AT + 1, { isLeader: true, bidsUsed: 5, spentSantim: 3800 })),
    );
    await run(100);
    expect(nextUp()).toHaveAttribute("data-card", "next-leading");
    // The same card, not a remount (review Q6): no second follow, no flash.
    expect(nextUp()).toBe(before);
    expect(mock.log.length).toBe(requests);
  });

  it("a prize waiting on the winner: You won!, the prize's name, Claim your prize → the claim", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT),
      story.you(100, AT, { isLeader: true }),
    ]);
    await openHome();
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-claim");
    expect(within(card).getByRole("heading", { level: 3 })).toHaveTextContent("You won!");
    expect(
      within(card).getByRole("link", { name: "Claim your prize" }).getAttribute("href"),
    ).toMatch(/^\/claim\/\?code=/);
  });

  it("joined, starting within 15 minutes: ✓ You're in, Starts in and the countdown, Go to waiting room", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, AT)]);
    await openHome((mock) => {
      notIn(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
      join(mock, FIXTURE_IDS.lgTv);
    });
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-waiting");
    expect(card).toHaveTextContent("You're in");
    expect(card).toHaveTextContent("Starts in");
    expect(card.querySelector("[data-digits]")).toHaveTextContent(/^\d+:\d\d$/);
    expect(within(card).getByRole("link", { name: "Go to waiting room" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/wait\//),
    );
  });

  it("the clock turns red in FINAL (design-spec §2.5): outbid there, its digits marked final", async () => {
    const final = 2800;
    story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - final * 1000 });
    outbid(final);
    await openHome(noClaim);
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-outbid");
    expect(card.querySelector("[data-phase]")).toHaveAttribute("data-phase", "FINAL");
    expect(card.querySelector("[data-digits]")).toHaveAttribute("data-final");
  });

  it("a live drop not joined: LIVE, the live clock, the bidding count, Join live · ETB 10", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, AT)]);
    await openHome((mock) => {
      notIn(mock);
      mock.db.drops[FIXTURE_IDS.galaxy]!.entryFeeSantim = 1000;
    });
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-join-live");
    expect(card).toHaveTextContent("Live clock");
    expect(text(within(card).getByRole("link", { name: /^Join live/ }))).toBe("Join live · ETB 10");
  });

  it("an upcoming drop not joined: UPCOMING, Starts in with the 3 boxes, Join · ETB 20", async () => {
    await openHome((mock) => {
      notIn(mock);
      for (const [id, drop] of Object.entries(mock.db.drops)) {
        if (drop.status === "LIVE" || drop.status === "PAUSED") delete mock.db.drops[id];
        else drop.entryFeeSantim = 2000;
      }
    });
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-join");
    expect(card.querySelector("[role='timer']")).not.toBeNull();
    expect(text(within(card).getByRole("link", { name: /^Join/ }))).toBe("Join · ETB 20");
  });

  it("nothing to show: no card, the greeting and the rest as they are", async () => {
    await openHome((mock) => {
      notIn(mock);
      for (const id of Object.keys(mock.db.drops)) {
        if (!mock.db.results[id]) delete mock.db.drops[id];
      }
    });
    expect(page()).not.toBeNull();
    expect(page()).toHaveTextContent(/Good (morning|afternoon|evening), Selam_42/);
    expect(nextUp()).toBeNull();
  });
});

describe("Starting soon and the kits signed in (F97 AC5, plan D6–D8)", () => {
  it("no bell; a joined drop's ✓ and You're in · waiting room; every card button soft, Next up's the one strong button", async () => {
    outbid();
    await openHome((mock) => {
      noClaim(mock);
      join(mock, FIXTURE_IDS.lgTv);
      addUpcoming(mock);
    });
    const soon = region("Starting soon");
    // No bell, no reminder, on any card (the owner, 7 Dec).
    expect(within(soon).queryAllByRole("button")).toHaveLength(0);
    expect(within(soon).queryByRole("link", { name: /remind|bell|notif/i })).toBeNull();
    const tv = within(soon)
      .getAllByRole("article")
      .find((card) => card.getAttribute("data-card") === "upcoming-joined")!;
    expect(tv).toHaveTextContent("You're in");
    const waiting = within(tv).getByRole("link", { name: "You're in · waiting room" });
    expect(waiting.className).toContain("bg-green-tint");
    // The live Galaxy the player is in: Back to the live drop, soft (strong on the phone).
    const back = within(soon).getByRole("link", { name: "Back to the live drop" });
    expect(back.className.split(" ")).toContain("bg-mint-soft");
    // The drop not joined: Join · ETB 10, soft.
    const joinLink = within(soon).getByRole("link", { name: /^Join/ });
    expect(text(joinLink)).toBe("Join · ETB 10");
    expect(joinLink.className.split(" ")).toContain("bg-mint-soft");
    // No card link anywhere on the page carries the strong mint fill.
    const strong = [...page()!.querySelectorAll("a")].filter((link) =>
      link.className.split(" ").includes("bg-mint"),
    );
    expect(strong).toEqual([]);
    expect(within(nextUp()!).getByRole("link", { name: /Bid back/ })).toBeInTheDocument();
  });

  it("the kits signed in: soft Join, the vote card's signed-in state, and no Coming next line", async () => {
    outbid();
    await openHome((mock) => {
      noClaim(mock);
      addKits(mock);
    });
    const kits = region("Start a business");
    const joins = within(kits).getAllByRole("link", { name: /^Join/ });
    expect(joins).toHaveLength(2);
    for (const link of joins) expect(link.className.split(" ")).toContain("bg-mint-soft");
    expect(kits).not.toHaveTextContent("Coming next");
    // The desktop prize: "ETB" small before the figure, read as one amount with its space (review M1).
    for (const card of within(kits).getAllByRole("article")) {
      const worth = within(card).getByText("Prize worth").nextElementSibling!;
      expect(text(worth)).toBe("ETB 150,000");
    }
    // The vote card signed in: no Sign in to vote.
    const vote = kits.querySelector<HTMLElement>("[data-vote]")!;
    expect(vote.getAttribute("data-vote")).not.toBe("guest");
    expect(within(vote).queryByRole("link", { name: /Sign in/ })).toBeNull();
  });

  it("the vote card once voted: You voted for the prize, the board's after state (spec scope 5)", async () => {
    outbid();
    await openHome((mock) => {
      noClaim(mock);
      addKits(mock);
      const poll = mock.db.polls[mock.db.currentPollId!]!;
      mock.db.pollVotes[poll.id] = poll.options[0]!.id;
    });
    const vote = region("Start a business").querySelector<HTMLElement>("[data-vote]")!;
    expect(vote).toHaveAttribute("data-vote", "after");
    expect(within(vote).getByText("You voted for iPhone 17")).toBeInTheDocument();
  });
});
