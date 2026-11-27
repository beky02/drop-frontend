// F26b: the Drops tab — the sub line priced from the cheapest open drop (the owner, 27 Nov; none open, or a free one:
// no line), the chips with their counts filter the cards, "Today" by the server's clock, an empty filter shows the end
// card alone, the end card leads to Me.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DropsScreen } from "./drops-screen";
import { useDropsUi } from "./drops-ui";

vi.mock("next/navigation", () => ({
  usePathname: () => "/drops/",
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
const text = (node: Element | null) => node?.textContent?.replaceAll(" ", " ") ?? "";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
});
afterEach(() => {
  vi.useRealTimers();
  useDropsUi.setState(useDropsUi.getInitialState(), true);
});

async function openDrops(prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {}) {
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drops,
    route: (deps) => <DropsScreen {...deps} />,
  });
  await run(200);
  return room;
}

const chip = (name: RegExp) => screen.getByRole("button", { name });
const subLine = () =>
  screen.queryByText((_, node) => node?.tagName === "P" && text(node).startsWith("Pay "));

/** The cards shown, by name, in order. */
const articles = () =>
  screen.queryAllByRole("article").map((card) => within(card).getByRole("heading").textContent);

describe("the Drops tab (F26b)", () => {
  it("the sub line prices joining from the cheapest open drop, live or upcoming (review M2)", async () => {
    await openDrops((mock) => {
      // Both open: the live galaxy (not joined) at ETB 5, the upcoming TV at ETB 20.
      delete mock.db.myDrops[FIXTURE_IDS.galaxy];
      mock.db.drops[FIXTURE_IDS.galaxy]!.entryFeeSantim = 500;
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    const sub = subLine()!;
    expect(text(sub)).toMatch(/^Pay ETB 5 to join a drop/);
    expect(within(sub).getByRole("link", { name: /How it works/ })).toHaveAttribute(
      "href",
      "/how-it-works/",
    );
  });

  it("the cheapest, not the first or the last: the upcoming TV's ETB 20 under a live ETB 30", async () => {
    await openDrops((mock) => {
      delete mock.db.myDrops[FIXTURE_IDS.galaxy];
      mock.db.drops[FIXTURE_IDS.galaxy]!.entryFeeSantim = 3000;
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    expect(text(subLine())).toMatch(/^Pay ETB 20 to join a drop/);
  });

  it('the cheapest open drop free: no price line, never "ETB 0" (review M1)', async () => {
    await openDrops((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 0;
    });
    expect(subLine()).toBeNull();
    expect(screen.getByRole("link", { name: /How it works/ })).toBeInTheDocument();
    expect(text(document.body)).not.toMatch(/ETB 0(?![\d.,])/);
  });

  it("no open drop loaded: no price line, the How it works link alone", async () => {
    await openDrops((mock) => {
      for (const drop of Object.values(mock.db.drops)) drop.joinOpen = false;
    });
    expect(subLine()).toBeNull();
    expect(screen.getByRole("link", { name: /How it works/ })).toBeInTheDocument();
  });

  it("the chips count every loaded drop and filter the cards; Live now keeps only the live ones", async () => {
    await openDrops();
    expect(chip(/^All/)).toHaveAttribute("aria-pressed", "true");
    expect(chip(/^All/)).toHaveAccessibleName("All · 2");
    expect(articles()).toEqual(["Galaxy A17", 'LG 55" TV']);
    act(() => chip(/^Live now/).click());
    expect(chip(/^Live now/)).toHaveAccessibleName("Live now · 1");
    expect(screen.queryByRole("region", { name: "Starting soon" })).toBeNull();
    expect(articles()).toEqual(["Galaxy A17"]);
  });

  it("a filter with nothing in it: the end card alone, its copy once (review D1)", async () => {
    await openDrops((mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    act(() => chip(/^Joined/).click());
    expect(chip(/^Joined/)).toHaveAccessibleName("Joined · 0");
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getAllByText("New drops every Monday")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /New drops every Monday/ })).toHaveAttribute(
      "href",
      "/me/",
    );
  });

  it("nothing on sale at all: the chips at 0, the end card once (review Q6)", async () => {
    await openDrops((mock) => {
      for (const id of Object.keys(mock.db.drops)) delete mock.db.drops[id];
    });
    expect(chip(/^All/)).toHaveAccessibleName("All · 0");
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getAllByText("New drops every Monday")).toHaveLength(1);
  });

  it("Today by the server's clock: a phone 2 h fast, past Addis midnight, is corrected by the pong (review L1–L3)", async () => {
    // The server: 27 Nov 22:30 Addis (19:30Z). The phone: 21:30Z, already 00:30 on the 28th in Addis.
    vi.setSystemTime(Date.UTC(2026, 10, 27, 21, 30));
    fake = createFakeLive({ serverOffsetMs: -2 * 3_600_000 });
    const story = liveStory({
      dropId: FIXTURE_IDS.galaxy,
      startedAtMs: fake.serverNow() - 2200_000,
    });
    serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
    await openDrops((mock) => {
      mock.db.drops[FIXTURE_IDS.galaxy]!.startAt = "2026-11-27T18:53:00.000Z"; // 21:53 Addis, the 27th
      mock.db.drops[FIXTURE_IDS.lgTv]!.startAt = "2026-11-27T20:30:00.000Z"; // 23:30 Addis, the 27th
    });
    // The followed live card's pong gave the offset: both drops are today's, without waiting for the minute's tick.
    expect(chip(/^Today/)).toHaveAccessibleName("Today · 2");
    act(() => chip(/^Today/).click());
    expect(articles()).toEqual(["Galaxy A17", 'LG 55" TV']);
  });

  it("a chip chosen by another identity (before a hand-over) doesn't carry over: All (review Q7)", async () => {
    useDropsUi.setState({ filter: "live", identity: 987 });
    await openDrops();
    expect(chip(/^All/)).toHaveAttribute("aria-pressed", "true");
  });

  it("the end card leads to Me, where drop alerts are turned on", async () => {
    await openDrops();
    expect(screen.getByRole("link", { name: /New drops every Monday/ })).toHaveAttribute(
      "href",
      "/me/",
    );
  });
});
