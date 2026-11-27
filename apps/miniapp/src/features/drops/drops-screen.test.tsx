// F26b: the Drops tab — the sub line priced from the cheapest open drop (the owner, 27 Nov; none open: no line), the
// chips with their counts filter the cards, an empty filter shows the end card's copy, the end card leads to Me.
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

describe("the Drops tab (F26b)", () => {
  it("the sub line prices joining from the cheapest open drop", async () => {
    await openDrops((mock) => {
      mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim = 2000;
    });
    const sub = subLine()!;
    expect(text(sub)).toMatch(/^Pay ETB 20 to join a drop/);
    expect(within(sub).getByRole("link", { name: /How it works/ })).toHaveAttribute(
      "href",
      "/how-it-works/",
    );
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
    const all = chip(/^All/);
    expect(all).toHaveAttribute("aria-pressed", "true");
    const cards = () => screen.getAllByRole("article").length;
    expect(text(all)).toContain(String(cards()));
    act(() => chip(/^Live now/).click());
    expect(screen.queryByRole("region", { name: "Starting soon" })).toBeNull();
    expect(screen.getByRole("region", { name: "Live now" })).toBeInTheDocument();
    expect(text(chip(/^Live now/))).toContain(String(cards()));
  });

  it("a filter with nothing in it: the end card's copy", async () => {
    await openDrops((mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    act(() => chip(/^Joined/).click());
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "New drops every Monday" })).toBeInTheDocument();
  });

  it("the end card leads to Me, where drop alerts are turned on", async () => {
    await openDrops();
    expect(screen.getByRole("link", { name: /New drops every Monday/ })).toHaveAttribute(
      "href",
      "/me/",
    );
  });
});
