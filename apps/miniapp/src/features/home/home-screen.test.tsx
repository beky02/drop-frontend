// F26a: V2 Home's screen — its sections and states from the server, on the app's live client (the fake server) and
// the mock API as the mock build runs it. AC1's screenshots are e2e/home.spec.ts; these pin the behaviour.
import { queryKeys } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { HOME_UPCOMING, HomeScreen } from "./home-screen";
import { useHomeUi } from "./home-ui";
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

describe("V2 Home (F26a)", () => {
  it("returning: Home's h1, the stories, Live now and Starting soon with their counts, See all N drops, the winners", async () => {
    await openHome();
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute(
      "href",
      "/story/?id=how",
    );
    // Only stories with approved lines (F35 AC 5): prices waits on money-copy.md, claim on its copy.
    expect(screen.queryByRole("link", { name: "Bid prices" })).toBeNull();
    expect(
      document.querySelector('a[href^="/story/?id=prices"], a[href^="/story/?id=claim"]'),
    ).toBeNull();
    const live = screen.getByRole("region", { name: /Live now/ });
    expect(within(live).getAllByRole("article")).toHaveLength(1);
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(within(soon).getAllByRole("article").length).toBeLessThanOrEqual(HOME_UPCOMING);
    expect(screen.getByRole("link", { name: /^See all \d+ drops$/ })).toHaveAttribute(
      "href",
      "/drops/",
    );
    expect(screen.getByRole("region", { name: "Recent winners" })).toBeInTheDocument();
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
    expect(screen.getByRole("region", { name: /Live now/ })).toBeInTheDocument();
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
    const live = screen.getByRole("region", { name: /Live now/ });
    const soon = screen.getByRole("region", { name: /Starting soon/ });
    expect(live.compareDocumentPosition(soon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const names = within(soon)
      .getAllByRole("article")
      .map((card) => card.textContent ?? "");
    // The soonest HOME_UPCOMING (2): the one added last but starting first leads; the later one waits for Drops.
    expect(names).toHaveLength(HOME_UPCOMING);
    expect(names[0]).toContain("Sooner Phone");
    expect(names[1]).toContain("LG");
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

  it("the list fails: the G-state with Try again, announced politely; the stories stay", async () => {
    await openHome((mock) => mock.handlers.unshift(mock.scenario("drops:FORBIDDEN")));
    await run(5000);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("link", { name: "How it works" })).toBeInTheDocument();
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

  it("exact prices on the cards: the joined live drop Enter live drop; an upcoming one at ETB 20 Join · ETB 20; a free one Join · Free (review M1, M2)", async () => {
    const name = (link: HTMLElement) => link.textContent!.replaceAll("\u00a0", " ");
    await openHome((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    const live = screen.getByRole("region", { name: /Live now/ });
    expect(within(live).getAllByRole("link").map(name)).toContain("Enter live drop");
    const soon = screen.getByRole("region", { name: /Starting soon/ });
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
    expect(screen.getByRole("region", { name: /Live now/ })).toBeInTheDocument();
    room.mock.handlers.unshift(room.mock.scenario("drops:FORBIDDEN"));
    await act(() => room.client.refetchQueries({ queryKey: ["drops"] }).catch(() => {}));
    await run(500);
    expect(screen.getByRole("region", { name: /Live now/ })).toBeInTheDocument();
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
    expect(
      screen.queryAllByRole("article").filter((card) => card.textContent?.includes("Galaxy A17")),
    ).toEqual([]);
  });
});
