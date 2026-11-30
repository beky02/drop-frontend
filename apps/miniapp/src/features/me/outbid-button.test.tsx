// F30a review Q2/L1/L2: the smart button's "Back to the live drop" follows its drop over the socket — the time left from
// the room's snapshot on the server's clock (a fixed offset), and My drops read again when the socket says the user
// leads again, the drop closed, or a snapshot after a reconnect is already over; a gap re-reads nothing.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { MeScreen } from "./me-screen";
/** A fixture drop's code, as the mock gives it: links are by code (F41). */
const codeOf = (id: string) => createMockApi().db.drops[id]!.code;

vi.mock("next/navigation", () => ({
  usePathname: () => "/me/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    delete attributes.replace;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

/** The phone's clock is 5 s behind the server's: only the pong's offset puts the clock right. */
const OFFSET_MS = 5000;
const galaxy = FIXTURE_IDS.galaxy;
let fake: FakeLive;
let story: ReturnType<typeof liveStory>;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive({ serverOffsetMs: OFFSET_MS });
  story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

/** The room as a player who bid sees it: the snapshot (deadline 52 s on), then their own state, outbid. */
const room = () => [story.snapshot(3410, 2200), story.you(3410, 2200, { isLeader: false })];

async function openOutbid(replies: ReturnType<typeof room>[] = [room()]) {
  fake.play({
    name: "room",
    dropId: galaxy,
    subReplies: replies.map((messages) => ({ messages })),
    steps: [],
  });
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  // No prize waiting: the galaxy row (bid 4 times, Meron_19 leads) is the most urgent thing.
  for (const id of Object.keys(mock.db.claims)) delete mock.db.claims[id]; // no prize: Me.pendingClaim is derived from the claims (0.13.26)
  await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.me,
    route: (deps) => <MeScreen {...deps} />,
  });
  await run(500);
  return mock;
}

const myDropsReads = (mock: ReturnType<typeof createMockApi>) =>
  mock.log.filter((entry) => entry.op === "GET /me/drops").length;
const outbid = () => screen.queryByRole("link", { name: /Back to the live drop/ });

describe("the outbid smart button (F30a)", () => {
  it("follows the drop: the room's time left on the server's clock, to the live room", async () => {
    await openOutbid();
    const button = outbid()!;
    expect(button).toHaveAttribute("href", `/drop/live/?code=${codeOf(galaxy)}`);
    expect(button).toHaveTextContent("Galaxy A17 · you were outbid · 0:52");
    await run(1000);
    expect(button).toHaveTextContent("you were outbid · 0:51");
  });

  it("the socket says the user leads again: My drops is read again and the button moves on", async () => {
    const mock = await openOutbid();
    const before = myDropsReads(mock);
    mock.db.leaders[galaxy] = mock.db.me.handle; // the server's own state: the user leads
    act(() => fake.push(story.bid(3411, 2201), story.you(3411, 2201, { isLeader: true })));
    await run(500);
    expect(myDropsReads(mock)).toBeGreaterThan(before);
    expect(outbid()).toBeNull();
    expect(screen.getByRole("link", { name: /Find a drop/ })).toBeInTheDocument();
  });

  it("the drop closes: My drops is read again and the button moves on", async () => {
    const mock = await openOutbid();
    const before = myDropsReads(mock);
    mock.db.drops[galaxy]!.status = "AWARDED"; // the row leaves the active tab
    // `closed` carries the last bid's seq.
    act(() => fake.push(story.closed(3410, 2252, "Meron_19")));
    await run(500);
    expect(myDropsReads(mock)).toBeGreaterThan(before);
    expect(outbid()).toBeNull();
  });

  it("the `closed` was missed: a snapshot after the reconnect is already over, and My drops is read again (L1)", async () => {
    const ended = [story.snapshot(3420, 2230, { status: "AWARDED" })];
    const mock = await openOutbid([room(), ended]);
    const before = myDropsReads(mock);
    mock.db.drops[galaxy]!.status = "AWARDED";
    act(() => fake.drop());
    await run(10_000);
    expect(myDropsReads(mock)).toBeGreaterThan(before);
    expect(outbid()).toBeNull();
  });

  it("a gap in the bids: the client resubscribes, nothing is read again, the button stays", async () => {
    const mock = await openOutbid();
    const before = myDropsReads(mock);
    act(() => fake.push(story.bid(3415, 2205)));
    await run(1000);
    expect(myDropsReads(mock)).toBe(before);
    expect(outbid()).not.toBeNull();
  });
});
