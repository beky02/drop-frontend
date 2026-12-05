// F26a, V3 F80: Your drops — F77's small cards (the picture, the date line, the name, "✓ You're in") for the joined drops
// still to come, each to its waiting room, following nothing (a running drop is Next up's and Starting soon's), and a
// section that hides when empty or when its read fails. `rowState` (My drops' state lines, Next up's outbid and leading) keeps its tests here.
import { queryKeys, type Schemas } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { LiveSlotsProvider } from "../drops/live-slots";
import { YourDrops, rowState } from "./your-drops";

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

// The small cards follow nothing (F80 plan D4): a follow would show here.
const follow = vi.hoisted(() =>
  vi.fn(() => ({
    ref: () => {},
    live: { remainingMs: () => null, lobby: null, snapshot: null, end: null },
    followed: false,
  })),
);
vi.mock("../drops/live-clock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../drops/live-clock")>()),
  useFollowedDrop: follow,
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const row = (
  over: Omit<Partial<Schemas["MyDropRow"]>, "mine"> & {
    mine?: Partial<Schemas["MyDropRow"]["mine"]>;
  },
) => {
  const { mine, ...rest } = over;
  return {
    dropId: FIXTURE_IDS.lgTv,
    code: "DR-3M8XA",
    status: "SCHEDULED",
    postponedFromStartAt: null,
    startAt: "2026-11-27T17:00:00.000Z",
    deadlineAt: null,
    product: {
      name: 'LG 55" Smart TV',
      image: "https://cdn.drop.test/products/lg-tv.png",
      imageSmall: null,
      category: "TV",
      referencePriceSantim: null,
    },
    mine: {
      bidsUsed: 0,
      maxBids: 10,
      spentSantim: 1000,
      maxSpendSantim: 16800,
      isLeader: false,
      nextFeeSantim: 200,
      ...mine,
    },
    leaderHandle: null,
    outcome: null,
    ...rest,
  } as Schemas["MyDropRow"];
};

/** `/me/drops` answering these rows (the mock's handler is empty until F26a's `areas/me` step, after F25). */
const answering =
  (items: Schemas["MyDropRow"][]) =>
  (path: string): Response | undefined =>
    path === "/me/drops"
      ? // As every REST answer (0.13.1): the server's clock, here the phone's.
        Response.json(
          { items, nextCursor: null },
          { headers: { "X-Server-Time": String(Date.now()) } },
        )
      : undefined;

describe("Your drops' state line (F26a): the server's numbers only", () => {
  it("live and leading → You're leading; live, bid and someone else leads → Outbid; else You're in", () => {
    const live = { status: "LIVE" as const, deadlineAt: "2026-11-27T12:00:00.000Z" };
    expect(
      rowState(row({ ...live, mine: { isLeader: true, bidsUsed: 2 }, leaderHandle: "Selam_42" })),
    ).toEqual({
      key: "mLead",
      tone: "green",
    });
    expect(rowState(row({ ...live, mine: { bidsUsed: 2 }, leaderHandle: "Meron_19" }))).toEqual({
      key: "mOut",
      tone: "amber",
      feeSantim: 200,
    });
    // No bid left (no next fee): "Outbid" alone.
    expect(
      rowState(
        row({ ...live, mine: { bidsUsed: 10, nextFeeSantim: null }, leaderHandle: "Meron_19" }),
      ),
    ).toEqual({ key: "mOutbid", tone: "amber" });
    // In, no bid yet: not outbid, whoever leads.
    expect(rowState(row({ ...live, leaderHandle: "Meron_19" }))).toEqual({
      key: "mIn",
      tone: "green",
    });
    expect(rowState(row({}))).toEqual({ key: "mIn", tone: "green" });
  });

  it("past its deadline (overdue): the result is coming, whatever the numbers say (0.13.24)", () => {
    const live = { status: "LIVE" as const, deadlineAt: "2026-11-27T12:00:00.000Z" };
    const outbid = row({ ...live, mine: { bidsUsed: 2 }, leaderHandle: "Meron_19" });
    expect(rowState(outbid, null, true)).toEqual({ key: "mEnded", tone: "neutral" });
    expect(rowState(outbid, { isLeader: true, bidsUsed: 2, nextFeeSantim: 500 }, true)).toEqual({
      key: "mEnded",
      tone: "neutral",
    });
  });
});

describe("Your drops' state line follows the room's you over the row (review Q2)", () => {
  it("the row says leading, the room's you says outbid: Outbid · bid back with you's fee", () => {
    const leading = row({
      status: "LIVE",
      deadlineAt: "2026-11-27T12:00:00.000Z",
      mine: { isLeader: true, bidsUsed: 2 },
      leaderHandle: "Selam_42",
    });
    expect(rowState(leading, { isLeader: false, bidsUsed: 2, nextFeeSantim: 500 })).toEqual({
      key: "mOut",
      tone: "amber",
      feeSantim: 500,
    });
    expect(rowState(leading, null)).toEqual({ key: "mLead", tone: "green" });
  });
});

describe("Your drops (F26a; V3 small cards, F80)", () => {
  const cardOf = (section: HTMLElement, name: RegExp) =>
    within(section).getByRole("article", { name });

  it("an upcoming drop: its start, ✓ You're in, to its waiting room; See all to My drops", async () => {
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([row({})]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    const card = cardOf(section, /LG 55/);
    expect(card).toHaveAttribute("data-card", "small");
    expect(card).toHaveTextContent("You're in");
    expect(card).not.toHaveTextContent("Live now");
    expect(within(card).getByRole("link", { name: /LG 55/ })).toHaveAttribute(
      "href",
      "/drop/wait/?code=DR-3M8XA",
    );
    expect(within(section).getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/me/drops/",
    );
  });

  it("a running drop is no small card: Next up and Starting soon carry it (the board; review S2, D2)", async () => {
    follow.mockClear();
    const live = row({
      dropId: FIXTURE_IDS.galaxy,
      status: "LIVE",
      deadlineAt: new Date(Date.now() + 60_000).toISOString(),
      mine: { bidsUsed: 2, nextFeeSantim: 500 },
      leaderHandle: "Meron_19",
      product: { ...row({}).product, name: "Galaxy A17" },
    });
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([live, row({})]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    expect(within(section).getAllByRole("article")).toHaveLength(1);
    expect(cardOf(section, /LG 55/)).toHaveTextContent("You're in");
    expect(within(section).queryByRole("article", { name: /Galaxy A17/ })).toBeNull();
    expect(follow).not.toHaveBeenCalled();
  });

  it("only running drops: no section", async () => {
    const live = row({ status: "LIVE", deadlineAt: new Date(Date.now() + 60_000).toISOString() });
    const { client } = await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([live]) },
    );
    await waitFor(() =>
      expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("success"),
    );
    expect(screen.queryByRole("region", { name: "Your drops" })).toBeNull();
  });

  it("a row whose status says the drop ended isn't shown (F75b: Active is the drops still to play)", async () => {
    const ended = row({
      dropId: FIXTURE_IDS.galaxy,
      status: "AWARDED",
      product: { ...row({}).product, name: "Galaxy A17" },
    });
    const soon = row({});
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([ended, soon]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    expect(within(section).getByRole("article", { name: /LG 55/ })).toBeInTheDocument();
    expect(within(section).queryByRole("article", { name: /Galaxy A17/ })).toBeNull();
  });

  it("the photo is imageSmall when there is one, else the main image (request 021)", async () => {
    const small = "https://cdn.drop.test/products/lg-tv-small.png";
    const rows = [
      row({}),
      row({
        dropId: FIXTURE_IDS.galaxy,
        product: { ...row({}).product, name: "Galaxy A17", imageSmall: small },
      }),
    ];
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering(rows) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    const src = (name: RegExp) =>
      within(section).getByRole("article", { name }).querySelector("img")?.getAttribute("src");
    expect(src(/LG 55/)).toBe("https://cdn.drop.test/products/lg-tv.png");
    expect(src(/Galaxy A17/)).toBe(small);
  });

  it("no drops: no section", async () => {
    const { client } = await openScreen((deps) => <YourDrops {...deps} />, {
      mocked: true,
      answer: answering([]),
    });
    await waitFor(() =>
      expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("success"),
    );
    expect(screen.queryByRole("region", { name: "Your drops" })).toBeNull();
  });

  it("a failed read hides the section (once the read has failed, not while it waits)", async () => {
    mock.use("myDrops:NETWORK");
    const { client } = await openScreen((deps) => <YourDrops {...deps} />, {
      mocked: true,
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() =>
      expect(client.getQueryState(queryKeys.myDrops("active"))?.status).toBe("error"),
    );
    expect(screen.queryByRole("region", { name: "Your drops" })).toBeNull();
  });
});
