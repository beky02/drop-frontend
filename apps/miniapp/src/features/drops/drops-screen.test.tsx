// F92: the Drops tab, the owner's Version B. Sections from the two shared lists (Live now, Tonight/Today, Later this
// week), one strong button (the first live card's), the chips and the URL's `?type=`, the trust line only when true of
// every drop in view, Just ended on All only, the empty and nothing states, and socket lifecycle events moving cards
// with no list read (AC6). The pure rules are in week.test.ts; every state on screen in e2e/drops.spec.ts.
import { queryKeys, type Schemas } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DropsScreen } from "./drops-screen";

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
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = (node: Element | null) => node?.textContent?.replace(/\u00a0/g, " ") ?? "";

// Fri 27 Nov 2026, 12:00 in Addis (09:00Z): the fixture's live Galaxy (joined) and the LG TV at 17:14:30 Addis (Tonight).
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  nav.params = new URLSearchParams();
  nav.replace.mockReset();
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
  // The TV's sub is lifecycle-only: the server answers it nothing (0.13.0).
  serve(fake, FIXTURE_IDS.lgTv, []);
});
afterEach(() => vi.useRealTimers());

async function openDrops(prepare: (mock: Mock) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drops,
    route: (deps) => <DropsScreen {...deps} />,
  });
  await run(300);
  return room;
}

/** A copy of the upcoming TV, `days` later (Addis), as a kit or a product of `category`. */
function addDrop(
  mock: Mock,
  n: number,
  { days, kit = false, category = "TV" }: { days: number; kit?: boolean; category?: string },
) {
  const tv = mock.db.drops[FIXTURE_IDS.lgTv]!;
  const id = `00000000-0000-4000-8000-0000000f92${String(n).padStart(2, "0")}`;
  const startAt = new Date(Date.parse(tv.startAt) + days * 86_400_000).toISOString();
  mock.db.drops[id] = {
    ...structuredClone(tv),
    id,
    code: `DR-F92${String.fromCharCode(65 + n)}${n % 10}`,
    startAt,
    registrationClosesAt: startAt,
    product: {
      ...structuredClone(tv.product),
      name: kit ? `Kit ${n}` : `Drop ${n}`,
      category: category as Schemas["ProductCategory"],
      ...(kit ? { kind: "KIT" as const, items: [{ qty: 2, name: "Chair" }] } : {}),
    },
  };
  return id;
}

const section = (name: string | RegExp) => screen.queryByRole("region", { name });
const cards = (region: HTMLElement | null) =>
  region ? within(region).queryAllByRole("article") : [];
const chip = (name: RegExp) => screen.getByRole("button", { name });

describe("the Drops tab, Version B (F92)", () => {
  it("Live now and Tonight as big cards, the LIVE pill's count, one strong button: the first live card's", async () => {
    await openDrops();
    expect(cards(section("Live now"))).toHaveLength(1);
    expect(within(section("Live now")!).getByRole("heading", { level: 3 })).toHaveTextContent(
      "Galaxy A17",
    );
    // Every Today drop at 17:00 Addis or later: "Tonight", with today's date (Addis) beside it.
    const tonight = section("Tonight")!;
    expect(cards(tonight)).toHaveLength(1);
    expect(text(tonight)).toMatch(/Fri, Nov 27 · Hidar 18/);
    expect(screen.getByRole("button", { name: "1 LIVE" })).toBeInTheDocument();
    // The joined live Galaxy: Back to the live drop, strong; the TV's Join soft, priced.
    const back = screen.getByRole("link", { name: "Back to the live drop" });
    expect(back).toHaveClass("bg-mint");
    const join = within(tonight).getByRole("link", { name: "Join · ETB 10" });
    expect(join).toHaveClass("bg-mint-soft");
    expect(join).not.toHaveClass("bg-mint");
    // No bell anywhere (the owner, 7 Dec).
    expect(screen.queryByRole("link", { name: /Remind/ })).toBeNull();
  });

  it("Later this week: tiles (no button) from tomorrow to day 6; day 7 waits", async () => {
    await openDrops((mock) => {
      addDrop(mock, 1, { days: 1 });
      addDrop(mock, 2, { days: 6, kit: true, category: "GAMING" });
      addDrop(mock, 3, { days: 7 });
    });
    const later = section("Later this week")!;
    expect(cards(later)).toHaveLength(2);
    expect(text(later)).toMatch(/2 drops/);
    const tomorrow = within(later).getByRole("link", { name: /Drop 1/ });
    expect(text(tomorrow)).toMatch(/^Tomorrow · 5:14 PM/);
    expect(within(later).getByRole("link", { name: /Kit 2/ })).toHaveTextContent("Business kit");
    expect(within(later).queryByRole("link", { name: /Join/ })).toBeNull();
    expect(screen.queryByText("Drop 3")).toBeNull();
  });

  it("the chips: counts over the week, 0s left out; a tap replaces the URL's ?type= (no history entry)", async () => {
    await openDrops((mock) => {
      addDrop(mock, 1, { days: 2, kit: true, category: "BARBER" });
    });
    expect(chip(/^All/)).toHaveAccessibleName("All · 3");
    expect(chip(/^All/)).toHaveAttribute("aria-pressed", "true");
    expect(chip(/^Kits/)).toHaveAccessibleName("Kits · 1");
    expect(chip(/^Phones/)).toHaveAccessibleName("Phones · 1");
    expect(chip(/^TVs/)).toHaveAccessibleName("TVs · 1");
    expect(chip(/^Joined/)).toHaveAccessibleName("Joined · 1");
    expect(screen.queryByRole("button", { name: /^Appliances/ })).toBeNull();
    act(() => chip(/^Kits/).click());
    expect(nav.replace).toHaveBeenCalledWith("/drops/?type=kit", { scroll: false });
    act(() => chip(/^All/).click());
    expect(nav.replace).toHaveBeenLastCalledWith("/drops/", { scroll: false });
  });

  it("?type=kit: the kits alone, every section alike; no Just ended (All only), and /winners isn't read", async () => {
    nav.params = new URLSearchParams("type=kit");
    const room = await openDrops((mock) => {
      addDrop(mock, 1, { days: 2, kit: true, category: "BARBER" });
    });
    expect(chip(/^Kits/)).toHaveAttribute("aria-pressed", "true");
    expect(section("Live now")).toBeNull();
    expect(section("Tonight")).toBeNull();
    expect(text(section("Later this week"))).toMatch(/1 business kit/);
    expect(section("Just ended")).toBeNull();
    expect(room.mock.log.some((entry) => entry.op === "GET /winners")).toBe(false);
  });

  it("All: Just ended, the first 3 winners, each to its result with what the win cost; All winners to the tab", async () => {
    await openDrops((mock) => {
      // Four wins, so exactly 3 rows proves the slice (the fixture has 2), each with a known cost (review M1): the entry
      // ETB 10 and the first 4 fees (2 + 3 + 5 + 8), ETB 28.
      Object.values(mock.db.results).forEach((result, i) =>
        Object.assign(result, {
          status: "AWARDED",
          winnerHandle: result.winnerHandle || `Winner_${i}`,
          closedAt: new Date(Date.parse("2026-12-01T12:00:00Z") + i * 3_600_000).toISOString(),
          winnerBidsUsed: 4,
          winnerSpentSantim: 2800,
        }),
      );
    });
    const ended = await vi.waitFor(() => section("Just ended")!);
    const rows = within(ended).getAllByRole("listitem");
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      // The green amount shows ETB 28, and says "Won for" to a screen reader.
      expect(text(within(row).getByText("ETB 28"))).toBe("Won for ETB 28");
    }
    expect(text(rows[0]!)).toMatch(/Won by \S+/);
    expect(within(rows[0]!).getByRole("link")).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/result\/\?code=DR-/),
    );
    expect(within(ended).getByRole("link", { name: /All winners/ })).toHaveAttribute(
      "href",
      "/winners/",
    );
  });

  it("All, then Kits: Just ended goes, though /winners' answer is still in the cache", async () => {
    const room = await openDrops((mock) => {
      addDrop(mock, 1, { days: 2, kit: true, category: "BARBER" });
    });
    await vi.waitFor(() => expect(section("Just ended")).not.toBeNull());
    nav.params = new URLSearchParams("type=kit");
    room.remount();
    await run(300);
    expect(chip(/^Kits/)).toHaveAttribute("aria-pressed", "true");
    expect(section("Just ended")).toBeNull();
  });

  it("the big cards' buttons carry their own price: Join live · ETB 10 on a live drop not joined, Join · Free on a free one", async () => {
    await openDrops((mock) => {
      delete mock.db.myDrops[FIXTURE_IDS.galaxy];
      const id = addDrop(mock, 1, { days: 0 });
      mock.db.drops[id]!.entryFeeSantim = 0;
    });
    const actions = (region: HTMLElement | null) =>
      region ? within(region).queryAllByRole("link").map(text) : [];
    expect(actions(section("Live now"))).toContain("Join live · ETB 10");
    expect(actions(section("Tonight"))).toContain("Join · Free");
  });

  it("a start passed with no word from the server: Starting… in place of the countdown, and the heading says Today", async () => {
    await openDrops((mock) => {
      const id = addDrop(mock, 1, { days: 0 });
      const soon = new Date(fake.serverNow() + 30_000).toISOString(); // 12:00:30 Addis: before 17:00
      Object.assign(mock.db.drops[id]!, { startAt: soon, registrationClosesAt: soon });
    });
    const today = section("Today")!;
    expect(today).not.toBeNull();
    expect(within(today).queryByText("Starting…")).toBeNull();
    await run(35_000);
    expect(within(section("Today")!).getByText("Starting…")).toBeInTheDocument();
  });

  it("an empty chip: in its own place (Kits after All), its line and See all drops (back to All)", async () => {
    nav.params = new URLSearchParams("type=kit");
    await openDrops();
    expect(chip(/^Kits/)).toHaveAccessibleName("Kits · 0");
    // Review D8: never tacked on at the row's end, off screen at 360 px.
    const row = screen
      .getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-pressed"));
    expect(row.map(text).slice(0, 2)).toEqual([
      expect.stringMatching(/^All/),
      expect.stringMatching(/^Kits/),
    ]);
    expect(row.length).toBeGreaterThan(2);
    expect(screen.getByText("No kits this week")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: /See all drops/ }).click());
    expect(nav.replace).toHaveBeenCalledWith("/drops/", { scroll: false });
  });

  it("nothing this week: No drops scheduled yet, no chips; Just ended and the end card still there", async () => {
    await openDrops((mock) => {
      delete mock.db.drops[FIXTURE_IDS.galaxy];
      delete mock.db.drops[FIXTURE_IDS.lgTv];
    });
    expect(screen.getByText("No drops scheduled yet")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filter drops" })).toBeNull();
    expect(screen.getByRole("link", { name: /New drops every Monday/ })).toHaveAttribute(
      "href",
      "/me/",
    );
    await vi.waitFor(() => expect(section("Just ended")).not.toBeNull());
  });

  it("an unknown ?type= is All", async () => {
    nav.params = new URLSearchParams("type=boats");
    await openDrops();
    expect(chip(/^All/)).toHaveAttribute("aria-pressed", "true");
  });
});

describe("the trust line (the owner, 7 Dec: only when true of every drop in view)", () => {
  const trust = () => screen.queryByText(/^Every drop:/);

  it("every drop on /config's defaultDrop: shown with its figures", async () => {
    await openDrops();
    expect(text(trust())).toBe("Every drop: ETB 10 to join, max ETB 168 in total.");
  });

  it("one drop on other terms: hidden, and each card keeps its own price", async () => {
    await openDrops((mock) => {
      const tv = mock.db.drops[FIXTURE_IDS.lgTv]!;
      tv.entryFeeSantim = 2000;
      tv.maxSpendSantim = 2000 + (tv.maxSpendSantim - 1000);
    });
    expect(trust()).toBeNull();
    expect(screen.getByRole("link", { name: "Join · ETB 20" })).toBeInTheDocument();
  });

  it("per chip: hidden on All with the TV dearer, shown on Phones where every drop matches", async () => {
    nav.params = new URLSearchParams("type=phone");
    const room = await openDrops((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    expect(text(trust())).toMatch(/^Every drop: ETB 10 to join/);
    nav.params = new URLSearchParams();
    room.remount();
    await run(300);
    expect(chip(/^All/)).toHaveAttribute("aria-pressed", "true");
    expect(trust()).toBeNull();
  });
});

describe("socket lifecycle events move cards without a list read (AC6)", () => {
  const lists = (room: Awaited<ReturnType<typeof openDrops>>) =>
    room.mock.log.filter((entry) => entry.op === "GET /drops").length;

  it("started: the Tonight card moves to Live now, the pill counts it", async () => {
    const room = await openDrops();
    const before = lists(room);
    expect(cards(section("Tonight"))).toHaveLength(1);
    const story = liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: fake.serverNow() });
    act(() => fake.push(story.started()));
    await run(500);
    expect(section("Tonight")).toBeNull();
    expect(cards(section("Live now"))).toHaveLength(2);
    expect(screen.getByRole("button", { name: "2 LIVE" })).toBeInTheDocument();
    expect(lists(room)).toBe(before);
  });

  it("a list read racing `started` (its answer from before the start): the card stays in Live now (F92 L3)", async () => {
    const room = await openDrops();
    const story = liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: fake.serverNow() });
    act(() => fake.push(story.started()));
    await run(500);
    expect(cards(section("Live now"))).toHaveLength(2);
    // The upcoming list read again (a return to the app) answers what the server held before the start: the TV still
    // SCHEDULED there. What the card heard keeps it live; it never goes back to Tonight.
    const before = lists(room);
    act(() => void room.client.invalidateQueries({ queryKey: queryKeys.drops("upcoming") }));
    await run(500);
    expect(lists(room)).toBeGreaterThan(before);
    expect(room.mock.db.drops[FIXTURE_IDS.lgTv]!.status).toBe("SCHEDULED");
    expect(section("Tonight")).toBeNull();
    expect(cards(section("Live now"))).toHaveLength(2);
    expect(screen.getByRole("button", { name: "2 LIVE" })).toBeInTheDocument();
  });

  it("a Tonight card whose socket first answers LIVE moves to Live now: the cached row is older (no event to patch it)", async () => {
    // The drop started before the page's sub opened: no `started` reaches it, and a channel's first lobby isn't a change
    // to the live store, so only what the card heard moves it (plan D4).
    const story = liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: fake.serverNow() - 10_000 });
    serve(fake, FIXTURE_IDS.lgTv, [story.lobby(1, 10)]);
    const room = await openDrops();
    const before = lists(room);
    await run(500);
    expect(section("Tonight")).toBeNull();
    expect(cards(section("Live now"))).toHaveLength(2);
    expect(lists(room)).toBe(before);
  });

  it("closed: the live card leaves at once", async () => {
    const room = await openDrops();
    const before = lists(room);
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    act(() => fake.push(story.closed(101, 2201, "Meron_19")));
    await run(500);
    expect(section("Live now")).toBeNull();
    expect(screen.queryByRole("button", { name: /LIVE$/ })).toBeNull();
    expect(lists(room)).toBe(before);
  });

  it("cancelled: the Tonight card leaves at once, with no list read", async () => {
    const room = await openDrops();
    const before = lists(room);
    const tvStart = Date.parse(room.mock.db.drops[FIXTURE_IDS.lgTv]!.startAt);
    const story = liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: tvStart });
    act(() => fake.push(story.cancelled(1, -3600)));
    await run(500);
    expect(section("Tonight")).toBeNull();
    expect(lists(room)).toBe(before);
  });

  it("postponed: the Tonight card moves to Later this week at its new start, with no list read", async () => {
    const room = await openDrops();
    const before = lists(room);
    const tvStart = Date.parse(room.mock.db.drops[FIXTURE_IDS.lgTv]!.startAt);
    const story = liveStory({ dropId: FIXTURE_IDS.lgTv, startedAtMs: tvStart });
    act(() => fake.push(story.postponed(1, -3600, 2 * 86_400)));
    await run(500);
    expect(section("Tonight")).toBeNull();
    expect(cards(section("Later this week"))).toHaveLength(1);
    expect(lists(room)).toBe(before);
  });

  it("a Tonight card's sub is lifecycle-only: no snapshot to wait for, so one socket and one ticket after 12 s", async () => {
    const room = await openDrops();
    await run(12_000);
    expect(fake.subs(FIXTURE_IDS.lgTv)).toBeGreaterThan(0);
    expect(fake.connections).toHaveLength(1);
    expect(room.mock.log.filter((entry) => entry.op === "POST /live/ticket")).toHaveLength(1);
  });

  it("a cached row whose status says the drop ended is no card", async () => {
    const room = await openDrops();
    act(() =>
      room.client.setQueryData(
        queryKeys.drops("live"),
        (page: { items: Schemas["DropSummary"][] } | undefined) =>
          page && {
            ...page,
            items: page.items.map((d) =>
              d.id === FIXTURE_IDS.galaxy ? { ...d, status: "AWARDED" as const } : d,
            ),
          },
      ),
    );
    await run(100);
    expect(section("Live now")).toBeNull();
  });
});

describe("a moved drop (0.13.32, B25; plan D15)", () => {
  it("not joined: Moved to its new time in place of the time", async () => {
    await openDrops((mock) => {
      const tv = mock.db.drops[FIXTURE_IDS.lgTv]!;
      tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 3_600_000).toISOString();
    });
    expect(text(section("Tonight"))).toMatch(/Moved to /);
  });
});
