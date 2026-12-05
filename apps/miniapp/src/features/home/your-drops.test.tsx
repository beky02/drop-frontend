// F26a: Your drops — the server's state line per row (leading, outbid, in), each row to its room or waiting room,
// and a section that hides when empty or when its read fails.
import { queryKeys, type Schemas } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, screen, waitFor, within } from "@testing-library/react";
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

// A live row's clock follows the drop on the live connection (live-cards.test.tsx covers it): here, not followed.
vi.mock("../drops/live-clock", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../drops/live-clock")>()),
  useFollowedDrop: () => ({
    ref: () => {},
    live: { remainingMs: () => null, lobby: null, snapshot: null, end: null },
    followed: false,
  }),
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

describe("Your drops (F26a)", () => {
  it("an upcoming drop: You're in, to its waiting room; See all to My drops", async () => {
    await openScreen((deps) => <YourDrops {...deps} />, {
      mocked: true,
      answer: answering([row({})]),
    });
    const section = await screen.findByRole("region", { name: "Your drops" });
    const card = within(section).getByRole("link", { name: /LG 55/ });
    expect(card).toHaveTextContent("You're in");
    expect(card).toHaveAttribute("href", "/drop/wait/?code=DR-3M8XA");
    expect(within(section).getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/me/drops/",
    );
  });

  it("outbid in a live drop: Outbid · bid back with the next bid's fee from the server, to the room", async () => {
    const live = row({
      status: "LIVE",
      deadlineAt: new Date(Date.now() + 60_000).toISOString(), // its clock still running
      mine: { bidsUsed: 2, nextFeeSantim: 500 }, // after 2 bids the ladder's next is ETB 5 (golden row 2)
      leaderHandle: "Meron_19",
    });
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([live]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    const card = within(section).getByRole("link", { name: /LG 55/ });
    // Exactly the line (not "ETB 50"): the state line is the card's last text. "ETB" and its amount are held together
    // by a no-break space (U+00A0), so they never split over two lines (F26a D5).
    expect(card.textContent).toMatch(/Outbid · bid back ETB\u00a05$/);
    expect(card.getAttribute("href")).toMatch(/^\/drop\/live\//);
  });

  it("a live row past its deadlineAt (0.13.24): Drop ended · result coming, never Outbid · bid back", async () => {
    const overdue = row({
      status: "LIVE",
      deadlineAt: new Date(Date.now() - 5_000).toISOString(),
      mine: { bidsUsed: 2, nextFeeSantim: 500 }, // still set past the deadline: no bid is taken then
      leaderHandle: "Meron_19",
    });
    await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([overdue]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    const card = within(section).getByRole("link", { name: /LG 55/ });
    expect(card.textContent).toMatch(/Drop ended · result coming$/);
    expect(card.textContent).not.toMatch(/bid back/);
  });

  it("a live row whose drop's own read says it ended (a close's facts): Drop ended · result coming, never a leader from the old read (F75b, review L1)", async () => {
    const leading = row({
      status: "LIVE",
      deadlineAt: new Date(Date.now() + 60_000).toISOString(),
      mine: { bidsUsed: 3, isLeader: true },
    });
    const { client } = await openScreen(
      (deps) => (
        <LiveSlotsProvider>
          <YourDrops {...deps} />
        </LiveSlotsProvider>
      ),
      { mocked: true, answer: answering([leading]) },
    );
    const section = await screen.findByRole("region", { name: "Your drops" });
    const card = () => within(section).getByRole("link", { name: /LG 55/ });
    expect(card().textContent).toMatch(/You're leading$/);
    // The room's `closed` wrote the end into the drop's own read (F71): the row lets the drop go and says so.
    act(() =>
      client.setQueryData(queryKeys.drop(FIXTURE_IDS.lgTv), {
        id: FIXTURE_IDS.lgTv,
        status: "AWARDED",
      }),
    );
    await waitFor(() => expect(card().textContent).toMatch(/Drop ended · result coming$/));
    expect(card().textContent).not.toMatch(/leading/);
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
    expect(within(section).getByRole("link", { name: /LG 55/ })).toBeInTheDocument();
    expect(within(section).queryByRole("link", { name: /Galaxy A17/ })).toBeNull();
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
      within(section).getByRole("link", { name }).querySelector("img")?.getAttribute("src");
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
