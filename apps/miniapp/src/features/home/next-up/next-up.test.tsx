// F80 AC1 and AC3: Next up on Home with the mock API and the fake live server. The mock user is in the live Galaxy A17
// with bids made; the room's `you` and snapshot change the card in place (outbid ⇄ leading) with no request; Bid back is
// priced with `you.nextFeeSantim`, and the spend line is `you`'s; a drop past its deadline is no live step; and Home
// follows only the drops it followed before (one `sub` for Galaxy, shared by the card, its follower and the list).
import { queryKeys, type Schemas } from "@drop/api";
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { HomeScreen } from "../home-screen";
import { NextUpCard } from "./next-up-card";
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

  it("a seq gap clears the room's you: Next up keeps the room's last word, never the older row's leading (review L1)", async () => {
    // The row (read at Home's load) says leading; the room has since said outbid. A bid with a gap clears `you` and
    // resubscribes; the answer to that sub is held 5 s.
    fake.play({
      name: "room",
      dropId: FIXTURE_IDS.galaxy,
      subReplies: [
        { messages: [story.snapshot(100, AT), story.you(100, AT, { isLeader: false })] },
        {
          delayMs: 5000,
          messages: [story.snapshot(102, AT + 2), story.you(102, AT + 2, { isLeader: false })],
        },
      ],
      steps: [],
    });
    await openHome((mock) => {
      noClaim(mock);
      mock.db.leaders[FIXTURE_IDS.galaxy] = mock.db.me.handle;
    });
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    act(() => fake.push(story.bid(102, AT + 2)));
    for (let i = 0; i < 6; i += 1) {
      await run(1000);
      expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
      expect(document.body.textContent).not.toContain("You're leading");
    }
  });

  it("a kept you that led stops leading once a later bid shows (the new snapshot before its you; review L1)", async () => {
    fake.play({
      name: "room",
      dropId: FIXTURE_IDS.galaxy,
      subReplies: [
        {
          messages: [
            story.snapshot(100, AT, { leaderHandle: "Selam_42" }),
            story.you(100, AT, { isLeader: true }),
          ],
        },
        // The resubscribe's snapshot: someone bid since (seq 103). Its `you` is pushed later.
        { delayMs: 500, messages: [story.snapshot(103, AT + 3)] },
      ],
      steps: [],
    });
    await openHome((mock) => {
      noClaim(mock);
      mock.db.leaders[FIXTURE_IDS.galaxy] = mock.db.me.handle;
    });
    expect(nextUp()).toHaveAttribute("data-card", "next-leading");
    act(() => fake.push(story.bid(102, AT + 2))); // a gap: `you` cleared, a new sub
    await run(1500);
    expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
    expect(text(nextUp()!)).toContain(`Outbid by ${story.snapshot(103, AT + 3).leaderHandle}`);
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

  it("Bid back's price is the card's own you, the spend line's source, even before the pick has caught up (review M2)", async () => {
    // The pick (a commit behind) still says ETB 10; the room's you already says ETB 15.
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT),
      story.you(100, AT, { bidsUsed: 5, spentSantim: 3800, nextFeeSantim: 1500 }),
    ]);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const galaxy = mock.db.drops[FIXTURE_IDS.galaxy]!;
    const row = {
      dropId: galaxy.id,
      code: galaxy.code,
      status: "LIVE",
      product: { name: galaxy.product.name, image: galaxy.product.image, imageSmall: null },
      mine: {
        bidsUsed: 4,
        maxBids: 10,
        spentSantim: 2800,
        maxSpendSantim: 16800,
        isLeader: false,
        nextFeeSantim: 1000,
      },
      leaderHandle: "Meron_19",
    } as unknown as Schemas["MyDropRow"];
    await renderLiveRoom(fake, {
      mock,
      mocked: true,
      copy: PAGE_MESSAGES.home,
      route: () => (
        <LiveSlotsProvider>
          <NextUpCard
            pick={{ type: "outbid", row, followed: undefined, feeSantim: 1000 }}
            listSettled
            onSkip={() => {}}
          />
        </LiveSlotsProvider>
      ),
    });
    await run(300);
    const card = nextUp()!;
    expect(text(within(card).getByRole("link", { name: /Bid back/ }))).toBe("Bid back · ETB 15");
    expect(text(card)).toContain("5 of 10 bids left · spent ETB 38 of 168");
  });

  describe("join: the price on the button, from the drop (review M1)", () => {
    /** Not in any drop, no claim: Next up is the join step. */
    const notIn = (mock: ReturnType<typeof createMockApi>) => {
      noClaim(mock);
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    };
    /** No live drop: the next upcoming one not joined (the LG TV, first by its start). */
    const noLive = (mock: ReturnType<typeof createMockApi>) => {
      notIn(mock);
      for (const [id, drop] of Object.entries(mock.db.drops)) {
        if (drop.status === "LIVE" || drop.status === "PAUSED") delete mock.db.drops[id];
      }
    };
    const joinButton = (card: HTMLElement) => within(card).getByRole("link", { name: /^Join/ });

    it("a live drop not joined: Join live · ETB 10", async () => {
      serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, AT)]);
      await openHome((mock) => {
        notIn(mock);
        mock.db.drops[FIXTURE_IDS.galaxy]!.entryFeeSantim = 1000;
      });
      const card = nextUp()!;
      expect(card).toHaveAttribute("data-card", "next-join-live");
      expect(text(joinButton(card))).toBe("Join live · ETB 10");
      expect(joinButton(card).getAttribute("href")).toMatch(/^\/drop\/\?code=.*&sheet=join$/);
    });

    it("an upcoming drop not joined: Join · ETB 20", async () => {
      await openHome((mock) => {
        noLive(mock);
        for (const drop of Object.values(mock.db.drops)) drop.entryFeeSantim = 2000;
      });
      const card = nextUp()!;
      expect(card).toHaveAttribute("data-card", "next-join");
      expect(text(joinButton(card))).toBe("Join · ETB 20");
    });

    for (const count of [12, 0]) {
      it(`launch mode (F83 D4): ${count} players isn't drawn on the join card; the counter stays (review S1)`, async () => {
        await openHome((mock) => {
          noLive(mock);
          for (const drop of Object.values(mock.db.drops)) drop.registeredCount = count;
        });
        const card = nextUp()!;
        expect(card).toHaveAttribute("data-card", "next-join");
        expect(card.textContent).not.toMatch(/\d+ players?/);
        expect(card.querySelector("[role='timer']")).not.toBeNull();
      });
    }

    it("a free drop: Join · Free, never ETB 0", async () => {
      await openHome((mock) => {
        noLive(mock);
        for (const drop of Object.values(mock.db.drops)) drop.entryFeeSantim = 0;
      });
      const card = nextUp()!;
      expect(text(joinButton(card))).toBe("Join · Free");
      expect(card.textContent).not.toContain("ETB 0");
    });
  });

  describe("an ended drop is no live step: the next one shows (review Q1)", () => {
    /** Outbid in Galaxy, no claim: once Galaxy ends, the join step for the next drop not joined. */
    async function outbidThenEnd(end: (room: Awaited<ReturnType<typeof openHome>>) => void) {
      serve(fake, FIXTURE_IDS.galaxy, [story.snapshot(100, AT), story.you(100, AT)]);
      const room = await openHome(noClaim);
      expect(nextUp()).toHaveAttribute("data-card", "next-outbid");
      act(() => end(room));
      await run(2000);
      expect(nextUp()).toHaveAttribute("data-card", "next-join");
      expect(document.body.textContent).not.toMatch(/Bid back|You're leading/);
    }

    it("the drop's own read says it ended (a close's facts)", () =>
      outbidThenEnd((room) =>
        room.client.setQueryData(queryKeys.drop(FIXTURE_IDS.galaxy), {
          id: FIXTURE_IDS.galaxy,
          status: "AWARDED",
        }),
      ));

    it("the room's closed, kept after the slot lets the drop go", () =>
      outbidThenEnd(() => fake.push(story.closed(101, AT + 1, "Meron_19"))));

    it("a list's cached row says it ended", () =>
      outbidThenEnd((room) =>
        room.client.setQueryData(
          queryKeys.drops("live"),
          (page: { items: { id: string; status: string }[] } | undefined) =>
            page && {
              ...page,
              items: page.items.map((drop) =>
                drop.id === FIXTURE_IDS.galaxy ? { ...drop, status: "AWARDED" } : drop,
              ),
            },
        ),
      ));
  });

  it("a live join paused: no Join button while join is closed, back on the resume — never skipped for good (review Q2)", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [story.lobby(100, AT)]);
    await openHome((mock) => {
      noClaim(mock);
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    const card = () => document.querySelector<HTMLElement>('[data-card="next-join-live"]');
    expect(card()).not.toBeNull();
    const join = () => card() && within(card()!).queryByRole("link", { name: /^Join live/ });
    expect(join()).not.toBeNull();
    act(() => fake.push(story.lobbyTick(100, AT + 1, { status: "PAUSED", joinOpen: false })));
    await run(500);
    expect(card()).not.toBeNull();
    expect(join()).toBeNull();
    act(() => fake.push(story.lobbyTick(100, AT + 2, { joinOpen: true })));
    await run(500);
    expect(join()).not.toBeNull();
  });

  it("a drop past its deadline is no live step (no bid is taken then): the card moves on", async () => {
    serve(fake, FIXTURE_IDS.galaxy, [
      story.snapshot(100, AT, { deadlineAt: story.at(AT - 5) }),
      story.you(100, AT),
    ]);
    await openHome(noClaim);
    await run(1000);
    // The next step exactly (not merely "not outbid": a thrown part would render nothing; review Q8).
    expect(nextUp()).toHaveAttribute("data-card", "next-join");
    expect(document.body.textContent).not.toMatch(/Bid back|You're leading/);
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
