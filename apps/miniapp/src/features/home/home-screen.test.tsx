// F26a, F77: Home's screen (V3) — its sections and states from the server, on the app's live client (the fake server)
// and the mock API as the mock build runs it, signed in and as a guest. The screenshots are e2e/home.spec.ts; these pin
// the behaviour.
import { queryKeys } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { renderLiveRoom, serve } from "../../test/live-room";
import { HOME_CARDS } from "./drop-list";
import { HomeScreen } from "./home-screen";
// Home's lazy chunks (Get started, the guest's last parts): loaded up front, so the fake clock's first steps find them
// ready.
import "./get-started";
import "./guest-lower";
import "./kits-row";
import { useHomeUi } from "./home-ui";
import { resetHomeOffset } from "./server-offset";
import { SLOW_MS } from "./use-slow";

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

let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
});
afterEach(() => {
  vi.useRealTimers();
  useHomeUi.setState(useHomeUi.getInitialState(), true);
  // The shared answers' clock is the app's, kept across renders: each test starts without one (F83).
  resetHomeOffset();
});

async function openHome(
  prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {},
  options: Parameters<typeof renderLiveRoom>[1] = {},
) {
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

/** A cached list's row for `id` with an ended status, as F75's writer (or any later read) puts it in. */
function endedIn<P extends { items: { id: string; status: string }[] }>(
  page: P | undefined,
  id: string,
) {
  return (
    page && {
      ...page,
      items: page.items.map((d) => (d.id === id ? { ...d, status: "AWARDED" } : d)),
    }
  );
}

describe("Home, signed in (F26a; V3 F77)", () => {
  it("returning: Home's h1, Starting soon (live first, three cards), See all N drops, the winners; no stories", async () => {
    await openHome();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    // V3 has no stories row (F77 D16): How it works is the guest's links row and the footer.
    expect(screen.queryByRole("link", { name: "How it works" })).toBeNull();
    expect(screen.queryByRole("region", { name: /^Live now/ })).toBeNull();
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    const cards = within(soon).getAllByRole("article");
    expect(cards).toHaveLength(2); // the mock's two drops still to play: the live one, then the upcoming one
    expect(cards[0]).toHaveTextContent("Galaxy A17"); // the live drop, as the short card
    expect(cards[0]).toHaveAttribute("data-card", "live-joined");
    expect(screen.getByRole("link", { name: /^See all \d+ drops$/ })).toHaveAttribute(
      "href",
      "/drops/",
    );
    expect(screen.getByRole("region", { name: "They tapped last" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Get started" })).toBeNull();
  });

  it("the live card's CTA and price come from the drop; an upcoming card the user hasn't joined says Join · ETB 10", async () => {
    await openHome();
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(
      within(soon).getByRole("link", {
        name: (name) => name.replaceAll(" ", " ").startsWith("Join · ETB 10"),
      }),
    ).toBeInTheDocument();
  });

  it("an upcoming card says You're in from the user's own /me/drops; the lists go without the token (B31; F64 AC 2)", async () => {
    const room = await openHome((mock) => {
      mock.db.myDrops[FIXTURE_IDS.lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
    });
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    const lgTv = within(soon)
      .getAllByRole("article")
      .find((card) => card.textContent?.includes("LG"))!;
    expect(
      within(lgTv).getByRole("link", { name: "You're in · waiting room" }),
    ).toBeInTheDocument();
    expect(lgTv.textContent).not.toContain("Join");
    const lists = room.mock.log.filter((entry) => entry.op === "GET /drops");
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.every((entry) => !entry.authenticated)).toBe(true);
    expect(room.mock.log.some((entry) => entry.op === "GET /me/drops")).toBe(true);
  });

  it("the user's own /me/drops refused: the cards show without 'joined', never a held skeleton (F64 review Q3)", async () => {
    await openHome((mock) => {
      mock.handlers.unshift(mock.scenario("myDrops:FORBIDDEN"));
    });
    expect(screen.getByRole("region", { name: /Starting soon/ })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it("live drops come before upcoming ones, and upcoming ones by their start, soonest first (06-acceptance §2; F36)", async () => {
    await openHome((mock) => {
      const lgTv = mock.db.drops[FIXTURE_IDS.lgTv]!;
      const at = (minutes: number) =>
        new Date(Date.parse(lgTv.startAt) + minutes * 60_000).toISOString();
      // Two more upcoming drops, added out of order: one after the LG TV, one before it.
      const clone = (id: string, name: string, startAt: string) => {
        mock.db.drops[id] = {
          ...structuredClone(lgTv),
          id,
          code: `DR-${id.slice(-5).toUpperCase()}`,
          startAt,
          product: { ...structuredClone(lgTv.product), name },
        };
      };
      clone("00000000-0000-4000-8000-0000000b0001", "Later Watch", at(120));
      clone("00000000-0000-4000-8000-0000000b0002", "Sooner Phone", at(-10));
    });
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    const names = within(soon)
      .getAllByRole("article")
      .map((card) => card.textContent ?? "");
    // HOME_CARDS (3): the live drop first, then the soonest two; the later one waits for Drops.
    expect(names).toHaveLength(HOME_CARDS);
    expect(names[0]).toContain("Galaxy A17");
    expect(names[1]).toContain("Sooner Phone");
    expect(names[2]).toContain("LG");
    expect(names.join(" ")).not.toContain("Later Watch");
  });

  it("a first visit shows Get started", async () => {
    await openHome((mock) => {
      // A first visit has no drop joined (0.13.29: dropJoined is stats.dropsJoined > 0; F47b), so no Your drops either.
      mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
      mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 0 };
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    expect(screen.getByRole("heading", { name: "Get started" })).toBeInTheDocument();
  });

  it("no drops: the end card's copy", async () => {
    await openHome((mock) => {
      for (const id of Object.keys(mock.db.drops)) {
        const drop = mock.db.drops[id]!;
        if (drop.status === "LIVE" || drop.status === "SCHEDULED" || drop.status === "PAUSED") {
          delete mock.db.drops[id];
        }
      }
    });
    expect(screen.getByRole("heading", { name: "New drops every Monday" })).toBeInTheDocument();
    expect(screen.getByText("Turn on drop alerts in Me to hear first.")).toBeInTheDocument();
  });

  it("the list fails: the G-state with Try again, announced politely; the winners stay", async () => {
    await openHome((mock) => mock.handlers.unshift(mock.scenario("drops:FORBIDDEN")));
    await run(5000);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("region", { name: "They tapped last" })).toBeInTheDocument();
  });

  it("loading: skeleton cards, then the slow note after SLOW_MS", async () => {
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await openHome(undefined, { delay: (path) => (path === "/drops" ? held : undefined) });
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText("Slow network? Drops will appear in a moment.")).toBeNull();
    await run(SLOW_MS + 100);
    expect(screen.getByText("Slow network? Drops will appear in a moment.")).toBeInTheDocument();
    release();
    await run(200);
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it("exact prices on the cards: the joined live drop Back to the live drop; an upcoming one at ETB 20 Join · ETB 20 (review M1, M2; F77 D12)", async () => {
    const name = (link: HTMLElement) => link.textContent!.replaceAll("\u00a0", " ");
    await openHome((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(within(soon).getAllByRole("link").map(name)).toContain("Back to the live drop");
    expect(within(soon).getAllByRole("link").map(name)).toContain("Join · ETB 20");
    expect(within(soon).getAllByRole("link").map(name)).not.toContain("Join · ETB 10");
  });

  it("a free drop says Join · Free, never ETB 0 (review M1)", async () => {
    const name = (link: HTMLElement) => link.textContent!.replaceAll("\u00a0", " ");
    await openHome((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 0;
    });
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    const labels = within(soon).getAllByRole("link").map(name);
    expect(labels).toContain("Join · Free");
    expect(labels.some((label) => label.includes("ETB 0"))).toBe(false);
  });

  it("the slow note sits above the skeleton cards, where it is seen (review D3)", async () => {
    const held = new Promise<void>(() => {});
    await openHome(undefined, { delay: (path) => (path === "/drops" ? held : undefined) });
    await run(SLOW_MS + 100);
    const note = screen.getByText("Slow network? Drops will appear in a moment.");
    const skeleton = document.querySelector('[aria-busy="true"] [aria-hidden="true"]')!;
    expect(note.compareDocumentPosition(skeleton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a failed refetch keeps the loaded cards (no full-page G-state over them) (review Q7)", async () => {
    const room = await openHome();
    expect(screen.getByRole("region", { name: /Starting soon/ })).toBeInTheDocument();
    room.mock.handlers.unshift(room.mock.scenario("drops:FORBIDDEN"));
    await act(() => room.client.refetchQueries({ queryKey: ["drops"] }).catch(() => {}));
    await run(500);
    expect(screen.getByRole("region", { name: /Starting soon/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("offline with nothing loaded: You're offline once, the G-state's, not the banner's too (review D6)", async () => {
    Object.defineProperty(window.navigator, "onLine", { value: false, configurable: true });
    try {
      await openHome((mock) => mock.handlers.unshift(mock.scenario("drops:NETWORK")));
      await run(5000);
      expect(screen.getAllByText("You're offline")).toHaveLength(1);
    } finally {
      Object.defineProperty(window.navigator, "onLine", { value: true, configurable: true });
    }
  });

  it("a cached list's row whose status says the drop ended isn't shown, live or upcoming (F75b: an ended drop is no card)", async () => {
    const room = await openHome();
    expect(screen.getAllByRole("article").map((card) => card.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining("Galaxy A17")]),
    );
    act(() =>
      room.client.setQueryData(queryKeys.drops("live"), (page: never) =>
        endedIn(page, FIXTURE_IDS.galaxy),
      ),
    );
    await run(100);
    // The list's cards (Next up above may hold the mock's won Galaxy A17 claim: F80).
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(
      within(soon)
        .queryAllByRole("article")
        .filter((card) => card.textContent?.includes("Galaxy A17")),
    ).toEqual([]);
  });
});

/** Outside telebirr with no session: the guest (F23a). */
const asGuest = {
  bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }),
};

describe("Home, guest (V3, F77)", () => {
  it("V3's guest body: Sign up free, the links and ticks rows, Live & coming up, the winners, the final card, the footer", async () => {
    await openHome(undefined, asGuest);
    expect(screen.getAllByRole("link", { name: "Sign up free" })).toHaveLength(2);
    for (const link of screen.getAllByRole("link", { name: "Sign up free" }))
      expect(link).toHaveAttribute("href", "/?sheet=signin&step=start&reason=general"); // F79's sheet over Home
    expect(screen.getByRole("link", { name: "How it works · 1 min" })).toHaveAttribute(
      "href",
      "/story/?id=how",
    );
    expect(screen.getByRole("link", { name: "Free practice" })).toHaveAttribute(
      "href",
      "/practice/",
    );
    expect(screen.getByText("Free to sign up")).toBeInTheDocument();
    expect(screen.getByText("Every bid public")).toBeInTheDocument();
    const list = screen.getByRole("region", { name: /Live & coming up/ });
    expect(within(list).getAllByRole("article").length).toBeLessThanOrEqual(HOME_CARDS);
    expect(screen.getByRole("region", { name: "They tapped last" })).toBeInTheDocument();
    const final = screen.getByRole("region", { name: /Ready for/ });
    // The live list's own count, the one the guest's live card shows (one drop live in the mock).
    const live = within(list).getAllByRole("article")[0]!;
    const bidding = within(live).getByText(/^[\d,]+ bidding$/).textContent!;
    expect(final).toHaveTextContent(`1 drop live now · ${bidding}`);
    // The line stays number-only (the owner, 6 Dec 2026); the first tile, One tap, names both sign-ins (the owner,
    // 7 Dec 2026; F89).
    expect(
      within(final).getByText("Sign up in a minute with your number. No password, ever."),
    ).toBeInTheDocument();
    expect(within(final).getAllByRole("listitem")[0]).toHaveTextContent(
      "One taptelebirr or Telegram",
    );
    expect(document.querySelector("main footer")).toHaveTextContent(
      "18+ only. DROP never asks for your telebirr PIN.",
    );
    expect(screen.queryByRole("region", { name: /Starting soon/ })).toBeNull();
  });

  it("the guest header: the logo, the language chip and Sign in (F77 D6)", async () => {
    await openHome(undefined, asGuest);
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/?sheet=signin&step=start&reason=general",
    );
    expect(within(banner).queryByRole("link", { name: /^Notifications/ })).toBeNull();
    const chip = within(banner).getByRole("button", { name: "Language, አማ" });
    expect(chip.querySelector('[lang="am"]')).toHaveTextContent("አማ");
    // The switch itself: guest-header.test.tsx (this harness keeps its locale store from the page).
  });

  it("guest buttons are soft: Sign up free is the only strong button (FRONTEND §1)", async () => {
    await openHome(undefined, asGuest);
    const list = screen.getByRole("region", { name: /Live & coming up/ });
    const joins = within(list)
      .getAllByRole("link")
      .filter((link) => link.textContent?.startsWith("Join"));
    expect(joins.length).toBeGreaterThan(0);
    for (const join of joins) expect(join).toHaveClass("bg-mint-soft");
    const strong = [...document.querySelectorAll(".bg-mint")];
    expect(strong.length).toBeGreaterThan(0);
    expect(strong.every((el) => el.textContent === "Sign up free")).toBe(true);
  });

  it("a guest's Join goes to sign-in and back to that drop's join; the card body to its Detail", async () => {
    await openHome(undefined, asGuest);
    const list = screen.getByRole("region", { name: /Live & coming up/ });
    const live = within(list).getAllByRole("article")[0]!;
    const join = within(live).getByRole("link", { name: "Join live · ETB 10" });
    // F79's sheet over Home, with the join heading.
    expect(join.getAttribute("href")).toMatch(/^\/\?sheet=signin&step=start&reason=join&next=/);
    const next = new URL(join.getAttribute("href")!, "https://x").searchParams.get("next")!;
    expect(next).toMatch(/^\/drop\/\?code=DR-[0-9A-Z]{5}&sheet=join$/);
    expect(within(live).getByRole("link", { name: "Galaxy A17" }).getAttribute("href")).toMatch(
      /^\/drop\/\?code=/,
    );
  });

  it("a guest's free drop: Join · Free on the soft button, never ETB 0", async () => {
    await openHome((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 0;
    }, asGuest);
    const lg = within(screen.getByRole("region", { name: /Live & coming up/ }))
      .getAllByRole("article")
      .find((card) => card.textContent?.includes("LG"))!;
    const join = within(lg).getByRole("link", { name: "Join · Free" });
    expect(join).toHaveClass("bg-mint-soft");
    expect(lg.textContent).not.toContain("ETB 0");
  });

  it("a guest's live card: the LIVE pill and the count, no clock (no ticket, B21a; D9)", async () => {
    await openHome(undefined, asGuest);
    const live = within(screen.getByRole("region", { name: /Live & coming up/ })).getAllByRole(
      "article",
    )[0]!;
    expect(live).toHaveAttribute("data-card", "live");
    expect(live).toHaveTextContent("1,284 bidding·Live now"); // the list's count (no lobby for a guest)
    expect(live).not.toHaveTextContent("Live clock");
    expect(live.querySelector("[data-digits]")).toBeNull();
  });

  it("the Max tick reads /config's defaultDrop (D15)", async () => {
    await openHome((mock) => {
      mock.db.config.defaultDrop.maxSpendSantim = 20_000;
    }, asGuest);
    expect(screen.getByText("Max ETB 200")).toBeInTheDocument();
  });

  it("no /config answer: no Max tick, never a literal (D15)", async () => {
    await openHome((mock) => mock.handlers.unshift(mock.scenario("config:NETWORK")), asGuest);
    await run(5000);
    expect(screen.getByText("Free to sign up")).toBeInTheDocument();
    expect(screen.queryByText(/^Max /)).toBeNull();
  });
});

/** The list's cards in order. */
const cardsIn = (name: RegExp) =>
  within(screen.getByRole("region", { name })).getAllByRole("article");
/** Takes the live drops out of the mock, so the list's first card is upcoming. */
const noLiveDrops = (mock: ReturnType<typeof createMockApi>) => {
  for (const [id, drop] of Object.entries(mock.db.drops))
    if (drop.status === "LIVE" || drop.status === "PAUSED") delete mock.db.drops[id];
};
const notJoined = (mock: ReturnType<typeof createMockApi>) => {
  for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
};
const joinLgTv = (mock: ReturnType<typeof createMockApi>) => {
  mock.db.myDrops[FIXTURE_IDS.lgTv] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim: 1000,
    bidsUsed: 0,
    spentSantim: 1000,
  };
};
const label = (el: Element) => el.textContent!.replaceAll(" ", " ");

// F77 AC2: each card state §5.5 gives from today's data, the counter on the server's clock, and its turn to live at 0.
describe("Home cards (V3, F77)", () => {
  it("live, not joined: the LIVE pill, the live clock and phase, Join live · ETB 10", async () => {
    await openHome(notJoined);
    const [live] = cardsIn(/Starting soon/);
    expect(live).toHaveAttribute("data-card", "live");
    expect(live!.querySelector("[data-status='live']")).not.toBeNull();
    expect(live).toHaveTextContent("Live clock");
    expect(live!.querySelector("[data-digits]")).toHaveTextContent(/^\d+:\d\d$/);
    expect(live!.querySelector("[data-phase]")).not.toBeNull();
    expect(within(live!).getAllByRole("link").map(label)).toContain("Join live · ETB 10");
  });

  it("live, joined: ✓ You're in and Back to the live drop, to the room", async () => {
    await openHome();
    const [live] = cardsIn(/Starting soon/);
    expect(live).toHaveAttribute("data-card", "live-joined");
    expect(live).toHaveTextContent("You're in");
    const back = within(live!).getByRole("link", { name: "Back to the live drop" });
    expect(back.getAttribute("href")).toMatch(/^\/drop\/live\/\?code=/);
  });

  it("upcoming, not joined: the UPCOMING pill, Starts in with the counter, Join · ETB 10 (strong when signed in)", async () => {
    await openHome((mock) => {
      noLiveDrops(mock);
      notJoined(mock);
    });
    const [soon] = cardsIn(/Starting soon/);
    expect(soon).toHaveAttribute("data-card", "upcoming");
    expect(soon!.querySelector("[data-status='upcoming']")).not.toBeNull();
    expect(soon).toHaveTextContent("Starts in");
    expect(soon!.querySelectorAll("[role='timer'] [data-unit]")).toHaveLength(3);
    const join = within(soon!)
      .getAllByRole("link")
      .find((l) => label(l) === "Join · ETB 10")!;
    expect(join).toHaveClass("bg-mint");
  });

  it("upcoming, joined: ✓ You're in, no pill, You're in · waiting room (green)", async () => {
    await openHome((mock) => {
      noLiveDrops(mock);
      notJoined(mock);
      joinLgTv(mock);
    });
    const lg = cardsIn(/Starting soon/).find((card) => card.textContent?.includes("LG"))!;
    expect(lg).toHaveAttribute("data-card", "upcoming-joined");
    expect(lg).toHaveTextContent("You're in");
    expect(lg.querySelector("[data-status='upcoming']")).toBeNull();
    const waiting = within(lg).getByRole("link", { name: "You're in · waiting room" });
    expect(waiting.className).toMatch(/bg-green-tint/);
  });

  it("ended: LIVE past its deadline before the close reads Drop ended · result coming, with no button", async () => {
    fake = createFakeLive();
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [
      story.lobby(100, 2200, { deadlineAt: new Date(fake.serverNow() - 1000).toISOString() }),
    ]);
    await openHome(notJoined);
    const [live] = cardsIn(/Starting soon/);
    expect(live).toHaveAttribute("data-card", "ended");
    expect(live).toHaveTextContent("Drop ended · result coming");
    expect(within(live!).queryByRole("link", { name: /Join|Back/ })).toBeNull();
  });

  it("ended, then the socket goes silent: still Drop ended · result coming, never a priced Join again (review L2)", async () => {
    fake = createFakeLive();
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [
      story.lobby(100, 2200, { deadlineAt: new Date(fake.serverNow() - 1000).toISOString() }),
    ]);
    await openHome(notJoined);
    expect(cardsIn(/Starting soon/)[0]).toHaveAttribute("data-card", "ended");
    act(() => {
      fake.silence();
      fake.refuse(120_000); // and no new connection: the card keeps its last clock, stale
    });
    await run(20_000);
    const [live] = cardsIn(/Starting soon/);
    expect(live!.querySelector("[data-digits][data-stale]")).not.toBeNull(); // the socket did go quiet
    expect(live).toHaveAttribute("data-card", "ended");
    expect(live).toHaveTextContent("Drop ended · result coming");
    expect(within(live!).queryByRole("link", { name: /Join|Back/ })).toBeNull();
  });

  it("a drop in both lists (just started: a fresh live list, a cached upcoming one) is one card, counted once (review L1)", async () => {
    const room = await openHome();
    const before = screen.getByRole("link", { name: /^See all \d+ drops$/ }).textContent;
    act(() =>
      room.client.setQueryData(
        queryKeys.drops("upcoming"),
        (page: { items: { id: string; status: string }[] } | undefined) => {
          const galaxy = room.client
            .getQueryData<{ items: { id: string; status: string }[] }>(queryKeys.drops("live"))!
            .items.find((d) => d.id === FIXTURE_IDS.galaxy)!;
          return page && { ...page, items: [{ ...galaxy, status: "SCHEDULED" }, ...page.items] };
        },
      ),
    );
    await run(100);
    const galaxies = cardsIn(/Starting soon/).filter((card) =>
      card.textContent?.includes("Galaxy A17"),
    );
    expect(galaxies).toHaveLength(1);
    expect(galaxies[0]!.querySelector("[data-status='live']")).not.toBeNull();
    expect(screen.getByRole("link", { name: /^See all \d+ drops$/ }).textContent).toBe(before);
  });

  it("the counter: hrs · min · sec on the server's clock (a phone 5 minutes slow), ticking each second", async () => {
    fake = createFakeLive({ serverOffsetMs: 5 * 60_000 });
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
    await openHome((mock) => {
      notJoined(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(
        fake.serverNow() + 2 * 3600_000 + 2000,
      ).toISOString();
    });
    await run(1000);
    const lg = () => cardsIn(/Starting soon/).find((card) => card.textContent?.includes("LG"))!;
    // By the phone's clock it would read 2 hrs 5 min; by the server's (the pong offset), 2 hrs 0 min.
    expect(lg().querySelector("[role='timer']")).toHaveAccessibleName("2 hrs 0 min 1 sec");
    await run(1000);
    expect(lg().querySelector("[role='timer']")).toHaveAccessibleName("2 hrs 0 min 0 sec");
  });

  it("days · hrs · min from one day out", async () => {
    await openHome((mock) => {
      noLiveDrops(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(
        Date.now() + 26 * 3600_000 + 30 * 60_000,
      ).toISOString();
    });
    const lg = cardsIn(/Starting soon/).find((card) => card.textContent?.includes("LG"))!;
    expect(lg.querySelector("[role='timer']")).toHaveAccessibleName("1 days 2 hrs 30 min");
  });

  it("at 0 a signed-in card follows its drop and shows LIVE once the socket says it runs", async () => {
    serve(fake, FIXTURE_IDS.lgTv, [
      liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: fake.serverNow() + 3000 }).lobby(1, 0),
    ]);
    await openHome((mock) => {
      noLiveDrops(mock);
      notJoined(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(Date.now() + 3000).toISOString();
    });
    const lg = () => cardsIn(/Starting soon/).find((card) => card.textContent?.includes("LG"))!;
    expect(lg().getAttribute("data-card")).toMatch(/^upcoming/);
    await run(3500);
    expect(lg()).toHaveAttribute("data-card", "live");
    expect(lg().querySelector("[data-status='live']")).not.toBeNull();
    expect(within(lg()).getAllByRole("link").map(label)).toContain("Join live · ETB 10");
  });

  it("at 0 with the socket silent: no LIVE from the clock alone ('starting', the upcoming pill and line)", async () => {
    await openHome((mock) => {
      noLiveDrops(mock);
      notJoined(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(Date.now() + 3000).toISOString();
    });
    const lg = () => cardsIn(/Starting soon/).find((card) => card.textContent?.includes("LG"))!;
    await run(3500);
    expect(lg()).toHaveAttribute("data-card", "starting");
    expect(lg().querySelector("[data-status='live']")).toBeNull();
    expect(lg().querySelector("[data-status='upcoming']")).not.toBeNull();
    expect(lg()).not.toHaveTextContent("Live now");
    // The upcoming bar at its end, never a live clock (review S2).
    expect(lg()).not.toHaveTextContent("Live clock");
    expect(lg().querySelector("[role='timer']")).toHaveAccessibleName("0 hrs 0 min 0 sec");
  });

  it("at 0 a guest's card stays upcoming until its row says LIVE (no socket to hear it from)", async () => {
    await openHome((mock) => {
      noLiveDrops(mock);
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = new Date(Date.now() + 3000).toISOString();
    }, asGuest);
    const lg = () => cardsIn(/Live & coming up/).find((card) => card.textContent?.includes("LG"))!;
    await run(3500);
    expect(lg()).toHaveAttribute("data-card", "upcoming");
    expect(lg().querySelector("[data-status='live']")).toBeNull();
  });
});

/** A business kit (0.13.41's KIT with items), upcoming, a copy of the LG TV drop under its own id. */
const KIT_ID = "00000000-0000-4000-8000-0000000c0de1";
const addKit = (mock: ReturnType<typeof createMockApi>) => {
  const template = mock.db.drops[FIXTURE_IDS.lgTv]!;
  mock.db.drops[KIT_ID] = {
    ...structuredClone(template),
    id: KIT_ID,
    code: "DR-K1T01",
    product: {
      ...structuredClone(template.product),
      name: "Game zone kit",
      category: "GAMING",
      kind: "KIT",
      items: [
        { qty: 2, name: "Smart TV" },
        { qty: 2, name: "PS5" },
      ],
    },
  };
};

// F83 AC 2 and AC 4 (plan D1): kits leave the product lists for their own row, from the same two list reads.
describe("Home's kits (F83)", () => {
  it("a kit goes to Start a business, never to Live & coming up; still two /drops reads", async () => {
    const room = await openHome(addKit, asGuest);
    await run(500);
    const list = screen.getByRole("region", { name: /Live & coming up/ });
    expect(list).not.toHaveTextContent("Game zone kit");
    const kits = screen.getByRole("region", { name: /Start a business/ });
    const cards = within(kits).getAllByRole("article");
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent("Game zone kit");
    expect(kits).toHaveTextContent(
      "Win a whole kit to open a small business. Same rules: ETB 10 to join, max ETB 168.",
    );
    expect(kits).toHaveTextContent("Coming next: coffee stand, juice bar and tailoring kits.");
    // See all N counts every drop still to play, the kit included: Drops lists them all (the PM, 5 Dec 2026).
    expect(screen.getByRole("link", { name: "See all 3 drops" })).toBeInTheDocument();
    const reads = room.mock.log.filter((entry) => entry.op === "GET /drops");
    expect(reads.map((entry) => entry.query)).toEqual([{ status: "live" }, { status: "upcoming" }]);
  });

  it("launch mode (plan D4): the live card and the final card keep no count under the threshold (the hero: hero.test.tsx)", async () => {
    await openHome((mock) => {
      mock.db.config.display = { launchMode: true, minPlayersToShow: 5000 };
    }, asGuest);
    await run(500);
    const [live, lg] = cardsIn(/Live & coming up/);
    expect(live).toHaveTextContent("Live now");
    expect(live).not.toHaveTextContent(/bidding/);
    // The upcoming card too: its players line goes, its "when" stays (review S2).
    expect(lg).toHaveAttribute("data-card", "upcoming");
    expect(lg).not.toHaveTextContent(/players/);
    expect(lg).toHaveTextContent(/\d:\d\d/);
    const final = screen.getByRole("region", { name: /Ready for/ });
    expect(final).toHaveTextContent("1 drop live now");
    expect(final).not.toHaveTextContent(/bidding/);
  });

  it("signed in (plan D8): Starting soon is products only, the kit is in Start a business; still two /drops reads", async () => {
    const room = await openHome(addKit);
    await run(500);
    expect(screen.getByRole("region", { name: /Starting soon/ })).not.toHaveTextContent(
      "Game zone kit",
    );
    const kits = screen.getByRole("region", { name: /Start a business/ });
    const [card] = within(kits).getAllByRole("article");
    // A signed-in Join is the strong one (FRONTEND §4), to that kit's join sheet.
    const join = within(card!)
      .getAllByRole("link")
      .find((link) => label(link) === "Join · ETB 10")!;
    expect(join.getAttribute("href")).toMatch(/^\/drop\/\?code=DR-K1T01&sheet=join$/);
    expect(room.mock.log.filter((entry) => entry.op === "GET /drops")).toHaveLength(2);
  });

  it("signed in, a joined kit starting within 15 min: Next up's waiting step is the kit (Next up reads every drop, plan D8)", async () => {
    await openHome((mock) => {
      notJoined(mock);
      for (const claim of Object.values(mock.db.claims)) claim.status = "DELIVERED";
      noLiveDrops(mock);
      addKit(mock);
      mock.db.drops[KIT_ID]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
      mock.db.myDrops[KIT_ID] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
    });
    await run(500);
    const next = document.querySelector<HTMLElement>('[data-card^="next-"]')!;
    expect(next).toHaveAttribute("data-card", "next-waiting");
    expect(next).toHaveTextContent("Game zone kit");
  });

  it("a kit on other terms than /config's defaultDrop: the sub-line's first sentence only (review M1)", async () => {
    await openHome((mock) => {
      addKit(mock);
      mock.db.drops[KIT_ID]!.entryFeeSantim = 500;
      mock.db.drops[KIT_ID]!.maxSpendSantim = 9_900;
    }, asGuest);
    await run(500);
    const kits = screen.getByRole("region", { name: /Start a business/ });
    expect(kits).toHaveTextContent("Win a whole kit to open a small business.");
    expect(kits).not.toHaveTextContent("Same rules");
    expect(within(kits).getByText("Max spend ETB 99")).toBeInTheDocument();
  });

  it("no /config answer: the sub-line's first sentence only, never a literal (review M3)", async () => {
    await openHome((mock) => {
      addKit(mock);
      mock.handlers.unshift(mock.scenario("config:NETWORK"));
    }, asGuest);
    await run(5000);
    const kits = screen.getByRole("region", { name: /Start a business/ });
    expect(kits).toHaveTextContent("Win a whole kit to open a small business.");
    expect(kits).not.toHaveTextContent("Same rules");
  });

  it("only kits on sale: no 'no drops' empty state above the kits row (review Q5)", async () => {
    await openHome((mock) => {
      addKit(mock);
      for (const [id, drop] of Object.entries(mock.db.drops))
        if (id !== KIT_ID && ["LIVE", "PAUSED", "SCHEDULED"].includes(drop.status))
          delete mock.db.drops[id];
    }, asGuest);
    await run(500);
    expect(screen.queryByRole("heading", { name: "New drops every Monday" })).toBeNull();
    expect(screen.queryByRole("region", { name: /Live & coming up/ })).toBeNull();
    expect(
      within(screen.getByRole("region", { name: /Start a business/ })).getAllByRole("article"),
    ).toHaveLength(1);
  });

  it("no kits: no Start a business section (FRONTEND §9)", async () => {
    await openHome(undefined, asGuest);
    await run(500);
    expect(screen.queryByRole("region", { name: /Start a business/ })).toBeNull();
  });
});

// F83 AC 2 (plan D7): a guest's countdowns on the server's clock from the token-less lists' X-Server-Time.
describe("a guest's clock (F83)", () => {
  it("the lists' X-Server-Time sets the counter (the /config exclusion: server-offset.test.ts)", async () => {
    const SKEW = 2 * 3_600_000;
    await openHome((mock) => {
      noLiveDrops(mock);
      const answer = mock.fetch.bind(mock);
      mock.fetch = async (request: Request) => {
        const response = await answer(request);
        const path = new URL(request.url).pathname;
        // The server two hours ahead on the lists and winners; /config claims a day ahead (it must be ignored).
        const skew = /\/(drops|winners)$/.test(path)
          ? SKEW
          : /\/config$/.test(path)
            ? 86_400_000
            : 0;
        if (skew === 0) return response;
        const headers = new Headers(response.headers);
        headers.set("X-Server-Time", String(Date.now() + skew));
        return new Response(response.body, { status: response.status, headers });
      };
    }, asGuest);
    await run(500);
    const lg = cardsIn(/Live & coming up/).find((card) => card.textContent?.includes("LG"))!;
    // The LG TV starts 5 h 14 min 30 s after the mock's (phone's) now: 3 h 14 min left on the server's clock.
    expect(lg.querySelector("[role='timer']")!.getAttribute("aria-label")).toMatch(
      /^3 hrs 14 min (29|30) sec$/,
    );
  });
});
