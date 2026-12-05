// F80 AC1 and AC3: Next up on Home with the mock API and the fake live server. The mock user is in the live Galaxy A17
// with bids made; the room's `you` and snapshot change the card in place (outbid ⇄ leading) with no request; Bid back is
// priced with `you.nextFeeSantim`, and the spend line is `you`'s; a drop past its deadline is no live step; and Home
// follows only the drops it followed before (one `sub` for Galaxy, shared by the card, its follower and the list).
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { HomeScreen } from "../home-screen";
import "../get-started";
import "./next-up"; // the lazy chunk, loaded before the fake timers run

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

const AT = 2200;
let fake: FakeLive;
let story: ReturnType<typeof liveStory>;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Text with its no-break spaces as plain ones. */
const text = (element: Element) => element.textContent!.replaceAll(" ", " ");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: fake.serverNow() - AT * 1000 });
});
afterEach(() => vi.useRealTimers());

async function openHome(prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {}) {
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

/** Next up's card (the list below may show the same drop). */
const nextUp = () => document.querySelector<HTMLElement>('[data-card^="next-"]');

/** The pending claim the mock derives from its claims is out of the way: Next up shows the live step or nothing. */
const noClaim = (mock: ReturnType<typeof createMockApi>) => {
  for (const claim of Object.values(mock.db.claims)) claim.status = "DELIVERED";
};

describe("Next up (F80)", () => {
  it("outbid from the room: Outbid by the snapshot's leader, Bid back · you.nextFeeSantim, the spend line from you", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT),
      story.you(100, AT, { bidsUsed: 4, spentSantim: 2800, nextFeeSantim: 1000, isLeader: false }),
    ]);
    await openHome();
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-outbid");
    expect(card).toHaveTextContent("Galaxy A17");
    expect(card).toHaveTextContent(/NEXT UP/);
    expect(card).toHaveTextContent("1,284 bidding");
    expect(text(card)).toContain(`Outbid by ${story.snapshot(100, AT).leaderHandle}`);
    const bidBack = within(card).getByRole("link", { name: /Bid back/ });
    expect(text(bidBack)).toBe("Bid back · ETB 10");
    expect(bidBack.getAttribute("href")).toMatch(/^\/drop\/live\/\?code=/);
    expect(text(card)).toContain("6 of 10 bids left · spent ETB 28 of 168");
  });

  it("outbid ⇄ leading on the room's you messages, with no request", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.snapshot(100, AT), story.you(100, AT)]);
    // The mock's won prize would rank above leading (claim, then leading): out of the way.
    const { mock } = await openHome(noClaim);
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    const requests = mock.log.length;

    act(() =>
      fake.push(story.you(101, AT + 1, { isLeader: true, bidsUsed: 5, spentSantim: 3800 })),
    );
    await run(100);
    const leading = nextUp()!;
    expect(leading).toHaveAttribute("data-card", "next-leading");
    expect(leading).toHaveTextContent("You're leading");
    expect(
      within(leading).getByRole("link", { name: "Back to the live drop" }),
    ).toBeInTheDocument();
    expect(text(leading)).toContain("5 of 10 bids left · spent ETB 38 of 168");

    act(() =>
      fake.push(
        story.you(102, AT + 2, {
          isLeader: false,
          bidsUsed: 5,
          nextFeeSantim: 1500,
          spentSantim: 3800,
        }),
      ),
    );
    await run(100);
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    expect(text(within(nextUp()!).getByRole("link", { name: /Bid back/ }))).toBe(
      "Bid back · ETB 15",
    );
    expect(mock.log.length).toBe(requests);
  });

  it("a prize waiting on the winner ranks above leading: You won! and Claim your prize → the claim", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT),
      story.you(100, AT, { isLeader: true }),
    ]);
    await openHome();
    const card = nextUp()!;
    expect(card).toHaveAttribute("data-card", "next-claim");
    expect(card).toHaveTextContent("You won!");
    expect(
      within(card).getByRole("link", { name: "Claim your prize" }).getAttribute("href"),
    ).toMatch(/^\/claim\/\?code=/);
  });

  it("a drop past its deadline is no live step (no bid is taken then): the card moves on", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT, { deadlineAt: story.at(AT - 5) }),
      story.you(100, AT),
    ]);
    await openHome(noClaim);
    await run(1000);
    expect(nextUp()?.getAttribute("data-card")).not.toBe("next-outbid");
    expect(document.body.textContent).not.toMatch(/Bid back/);
  });

  it("follows only what Home followed before: one sub for Galaxy, nothing else", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.snapshot(100, AT), story.you(100, AT)]);
    await openHome();
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    const subscribed = new Set(
      fake.received.filter((message) => message.type === "sub").map((message) => message.dropId),
    );
    expect([...subscribed]).toEqual([FIXTURE_IDS.galaxy]);
    expect(fake.subs(FIXTURE_IDS.galaxy)).toBe(1);
  });
});
