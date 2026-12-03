// G5 the bid log (F31a), on the app's real wiring (openScreen: the session through the mock telebirr bridge, the app's
// QueryClient, SessionGate) against the shared mock server. Sample drops: D2 "lost" (412 bids, Abel_77 won with seq 412,
// Selam_42 — the user — bid once), the live Galaxy A17 (Selam_42 registered), the no-winner drop (no bids).
import type { Schemas } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { BidLogRoute } from "./bid-log-screen";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/bids/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => navigation.search(),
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const { lost: LOST, galaxy: LIVE, noWinner: NO_WINNER } = FIXTURE_IDS;
const codeOf = (id: string) => mock.db.drops[id]!.code;
const signedOut = () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false });
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;
const etb = (santim: number) => `ETB ${(santim / 100).toLocaleString("en-US")}`;
const logReads = () => mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/bids");
const rows = () => Array.from(document.querySelectorAll("li[data-seq]"));

function open(id: string, options: Parameters<typeof openScreen>[1] = {}) {
  navigation.setUrl(`/drop/bids/?code=${codeOf(id)}`);
  return openScreen((deps) => <BidLogRoute api={deps.api} session={deps.session} />, {
    copy: PAGE_MESSAGES.bids,
    ...options,
  });
}

describe("G5 the bid log (F31a AC1)", () => {
  it("newest first by 50; Load earlier bids asks before the oldest shown; no repeats; the winner on winningBid.seq; ladder prices", async () => {
    await open(LOST);
    // The result's total (its own read): waited for, not assumed (review Q4).
    expect(
      await screen.findByRole("heading", { level: 2, name: "Last 50 of 412 bids" }),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(50);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Every bid");
    expect(
      logReads().map((entry) => [entry.query.order, entry.query.limit, entry.query.beforeSeq]),
    ).toEqual([["desc", "50", undefined]]);
    // The winner: the row of winningBid.seq only, with the yellow tag.
    const winningSeq = mock.db.results[LOST]!.winningBid!.seq;
    const winners = document.querySelectorAll("li[data-winner]");
    expect(winners).toHaveLength(1);
    expect(winners[0]).toHaveAttribute("data-seq", String(winningSeq));
    expect(winners[0]!.querySelector("[data-winner-tag]")).toHaveTextContent("Winner");
    // Its price as written: bid #1 on the sample ladder is ETB 2 (review M5).
    expect(text(winners[0]!.querySelector("[data-fee]"))).toBe("ETB 2");
    // Prices from the drop's ladder, by each bid's number.
    const ladder = mock.db.drops[LOST]!.ladderSantim;
    const feed = mock.db.bids[LOST]!;
    for (const row of rows().slice(0, 5)) {
      const bid = feed.find((b) => b.seq === Number(row.getAttribute("data-seq")))!;
      expect(text(row.querySelector("[data-fee]"))).toBe(etb(ladder[bid.bidNumber - 1]!));
    }
    fireEvent.click(screen.getByRole("button", { name: "Load earlier bids" }));
    await waitFor(() => expect(rows()).toHaveLength(100));
    expect(logReads().at(-1)!.query.beforeSeq).toBe("363");
    const seqs = rows().map((row) => row.getAttribute("data-seq"));
    expect(new Set(seqs).size).toBe(100);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Last 100 of 412 bids");
  });

  it("each row's time is the server's acceptedAt in Addis time, to the second (06-acceptance §5; F36)", async () => {
    await open(LOST);
    await screen.findByRole("heading", { level: 2, name: "Last 50 of 412 bids" });
    const feed = mock.db.bids[LOST]!;
    const addis = new Intl.DateTimeFormat("en", {
      timeZone: "Africa/Addis_Ababa",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    });
    for (const row of rows().slice(0, 3)) {
      const bid = feed.find((b) => b.seq === Number(row.getAttribute("data-seq")))!;
      expect(text(row)).toContain(addis.format(new Date(bid.acceptedAt)).replaceAll(" ", " "));
    }
  });

  it("the end note names the winner and the reset of the winning bid's phase (core-ts over the drop's phases)", async () => {
    // D2's winning bid 70:30 after its start: the Final phase (from 45:00), reset 30 s; it closed 30 s later.
    await open(LOST);
    const note = await screen.findByText(/^No one bid in the/);
    expect(note).toHaveTextContent("No one bid in the 30 seconds after this, so Abel_77 won.");
  });

  it("no end note when the drop closed sooner after the bid than the reset read (a pause or a late start; review L1)", async () => {
    // The log's winning row (the card reads its own bid's time).
    const winning = mock.db.bids[LOST]!.at(-1)!;
    mock.db.results[LOST]!.closedAt = new Date(
      Date.parse(winning.acceptedAt) + 29_000,
    ).toISOString();
    await open(LOST);
    await waitFor(() => expect(document.querySelector("li[data-winner]")).not.toBeNull());
    expect(screen.queryByText(/^No one bid in the/)).toBeNull();
  });

  it("the user's own bid says (you) (MyDropState.bids, B23b: the mock's)", async () => {
    // Selam_42 — the user — made the bid just before the winning one (the mock's receipts follow the public log).
    const feed = mock.db.bids[LOST]!;
    feed[feed.length - 2]!.handle = mock.db.me.handle;
    await open(LOST);
    await waitFor(() => expect(rows()).toHaveLength(50));
    // MyDropState is its own read: waited for (review Q4).
    const mine = () =>
      rows().find((row) => row.getAttribute("data-seq") === String(feed.at(-2)!.seq))!;
    await waitFor(() => expect(mine()).toHaveTextContent(`${mock.db.me.handle} (you)`));
    // Nobody else's row says it.
    expect(screen.getAllByText(/\(you\)/)).toHaveLength(1);
  });

  /** `/me` answered with these receipts (or, `null`, an API before 0.13.31 without `bids`): F51. */
  const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];
  const meWith = (receipts: { seq: number; paidWith?: "BALANCE" | "FREE_TOKEN" }[] | null) => {
    const bids = (receipts ?? []).map(
      ({ seq, paidWith = "BALANCE" }, i): Schemas["MyBidReceipt"] => ({
        bidId: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
        seq,
        bidNumber: i + 1,
        feeSantim: LADDER[i]!,
        paidWith,
        acceptedAt: "2026-11-27T09:00:00.000Z",
      }),
    );
    const state = {
      isRegistered: true,
      entryPaidSantim: 1000,
      bidsUsed: bids.length,
      maxBids: 10,
      // Entry + the BALANCE receipts' fees: a FREE_TOKEN one moved no money (review M4).
      spentSantim:
        1000 +
        bids.filter((b) => b.paidWith === "BALANCE").reduce((sum, b) => sum + b.feeSantim, 0),
      nextBidNumber: null,
      nextFeeSantim: null,
      isLeader: false,
      ...(receipts === null ? {} : { bids }),
    } satisfies Omit<Schemas["MyDropState"], "bids"> & { bids?: Schemas["MyBidReceipt"][] };
    return {
      answer: (path: string) =>
        /^\/drops\/[^/]+\/me$/.test(path) ? Response.json(state) : undefined,
    };
  };
  const youSeqs = () =>
    rows()
      .filter((row) => /\(you\)/.test(row.textContent ?? ""))
      .map((row) => Number(row.getAttribute("data-seq")));

  it("(you) on exactly the receipts' seqs, never by handle (0.13.31: the server's receipts; F51)", async () => {
    const feed = mock.db.bids[LOST]!;
    const [a, b] = [feed.at(-3)!.seq, feed.at(-5)!.seq]; // other bidders' rows, by handle
    feed[feed.length - 2]!.handle = mock.db.me.handle; // her handle on a row with no receipt: no (you) there
    await open(LOST, meWith([{ seq: b }, { seq: a }]));
    await waitFor(() => expect(rows()).toHaveLength(50));
    await waitFor(() => expect(youSeqs().sort()).toEqual([a, b].sort()));
  });

  it("a FREE_TOKEN receipt (test data before 0.13.2, no money moved) is still the user's bid: (you) (F51)", async () => {
    const feed = mock.db.bids[LOST]!;
    const seq = feed.at(-4)!.seq;
    await open(LOST, meWith([{ seq, paidWith: "FREE_TOKEN" }]));
    await waitFor(() => expect(rows()).toHaveLength(50));
    await waitFor(() => expect(youSeqs()).toEqual([seq]));
  });

  it("an API before 0.13.31 (no `bids`): no row says (you), as before (F51)", async () => {
    // One of the user's own rows in view: still no (you) without the server's receipts (no guess by handle).
    const feed = mock.db.bids[LOST]!;
    feed[feed.length - 2]!.handle = mock.db.me.handle;
    const { client } = await open(LOST, meWith(null));
    await waitFor(() => expect(rows()).toHaveLength(50));
    // /me answered (in the cache, not only asked; review Q5): then no (you) anywhere.
    await waitFor(() => expect(client.getQueryState(["drop", LOST, "me"])?.status).toBe("success"));
    expect(youSeqs()).toEqual([]);
  });

  it("no winner: no Winner card and no end note; no bids: Nobody bid in this drop", async () => {
    await open(NO_WINNER);
    expect(await screen.findByText("Nobody bid in this drop.")).toBeInTheDocument();
    expect(document.querySelector("li[data-winner]")).toBeNull();
    expect(screen.queryByText(/^No one bid in the/)).toBeNull();
  });

  it("the end of the log: a short page leaves no Load earlier bids", async () => {
    mock.db.bids[LOST] = mock.db.bids[LOST]!.slice(-30);
    mock.db.results[LOST]!.totalBids = 30;
    await open(LOST);
    await waitFor(() => expect(rows()).toHaveLength(30));
    expect(screen.queryByRole("button", { name: "Load earlier bids" })).toBeNull();
  });
});

describe("a running drop's log is its players' (F31a AC2, 0.13.17)", () => {
  const GATE = "Only players can see the bids while a drop is live.";
  const LIVE_WARN =
    "It's already running and can end before you bid. The entry fee isn't refunded.";
  // The amount kept whole by a no-break space (noBreak); the sample's live drop costs ETB 10 (review M5).
  const joinLive = () => screen.findByRole("link", { name: "Join live · ETB\u00a010" });

  it("signed out (401): the drop's live join with its price and the live warning, no row", async () => {
    await open(LIVE, { bridge: signedOut() });
    expect(await screen.findByText(GATE)).toBeInTheDocument();
    expect(await joinLive()).toHaveAttribute("href", `/drop/?code=${codeOf(LIVE)}&sheet=join`);
    expect(screen.getByText(LIVE_WARN)).toBeInTheDocument();
    expect(rows()).toHaveLength(0);
  });

  it("signed in, not in the drop (403 NOT_REGISTERED): the live join with the live warning, no row", async () => {
    delete mock.db.myDrops[LIVE];
    await open(LIVE);
    expect(await screen.findByText(GATE)).toBeInTheDocument();
    expect(await joinLive()).toHaveAttribute("href", `/drop/?code=${codeOf(LIVE)}&sheet=join`);
    expect(screen.getByText(LIVE_WARN)).toBeInTheDocument(); // F66a (F60's review Q1)
    expect(rows()).toHaveLength(0);
    expect(logReads().at(-1)!.authenticated).toBe(true);
  });

  it("joining closed (joinOpen false, a paused drop): the gate without a priced join (review M2)", async () => {
    mock.db.drops[LIVE]!.joinOpen = false;
    await open(LIVE, { bridge: signedOut() });
    expect(await screen.findByText(GATE)).toBeInTheDocument();
    // The drop's header came (its read), and still no join.
    await waitFor(() => expect(document.querySelector("[data-ended]")).not.toBeNull());
    expect(screen.queryByRole("link", { name: /^Join/ })).toBeNull();
    expect(screen.queryByText(LIVE_WARN)).toBeNull();
  });

  it("a free drop's gate says Join · Free, never ETB 0 (review M3)", async () => {
    mock.db.drops[LIVE]!.entryFeeSantim = 0;
    await open(LIVE, { bridge: signedOut() });
    expect(await screen.findByRole("link", { name: "Join · Free" })).toBeInTheDocument();
    expect(screen.queryByText(/ETB\s0\b/)).toBeNull();
  });

  it("a player: the log, read with the session; the total is the newest bid's seq while it runs (no result; review Q2, L3)", async () => {
    mock.db.bids[LIVE] = mock.db.bids[LOST]!.map((bid) => ({ ...bid }));
    await open(LIVE);
    expect(
      await screen.findByRole("heading", { level: 2, name: "Last 50 of 412 bids" }),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(50);
    expect(logReads().every((entry) => entry.authenticated)).toBe(true);
  });

  it("403 FORBIDDEN: the paused account's line, no row", async () => {
    mock.use("bidLog:FORBIDDEN");
    await open(LIVE);
    expect(
      await screen.findByText("You can't join or bid while your account is paused."),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(0);
  });

  it("signed in, the result (the winner, the totals) is read without the token: B31's shared answer (F64 D1)", async () => {
    await open(LOST);
    await waitFor(() => expect(rows()).toHaveLength(50));
    const results = mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/result");
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((entry) => !entry.authenticated)).toBe(true);
  });

  it("a finished drop loads with no session, read without a token", async () => {
    await open(LOST, { bridge: signedOut() });
    await waitFor(() => expect(rows()).toHaveLength(50));
    expect(logReads().every((entry) => !entry.authenticated)).toBe(true);
  });
});

describe("edge states", () => {
  it("a code that names no drop: not available", async () => {
    navigation.setUrl("/drop/bids/?code=DR-ZZZZZ");
    await openScreen((deps) => <BidLogRoute api={deps.api} session={deps.session} />, {
      copy: PAGE_MESSAGES.bids,
    });
    expect(await screen.findByText("This drop isn't available")).toBeInTheDocument();
  });

  it("the drop can't be read: offline with Try again, not a skeleton for ever (review Q1; F57b: its one read is by its code)", async () => {
    mock.use("dropByCode:NETWORK");
    mock.use("drop:NETWORK");
    await open(LOST, {
      prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("a finished drop's log waits for its result: never the rows without the winner (review Q2)", async () => {
    // The result's first read fails and its retry waits: the log has come by then.
    mock.use("result:NETWORK", { once: true });
    await open(LOST, {
      prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 400 } }),
    });
    await waitFor(() => expect(logReads()).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(rows()).toHaveLength(0);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    await waitFor(() => expect(document.querySelector("li[data-winner]")).not.toBeNull(), {
      timeout: 2000,
    });
  });

  it("a finished drop's result fails: the error, never the log without its winner (review Q2)", async () => {
    mock.use("result:NETWORK");
    await open(LOST, {
      prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(rows()).toHaveLength(0);
  });

  it("offline: G3 with Try again", async () => {
    mock.use("bidLog:NETWORK");
    await open(LOST, {
      prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
  });
});
