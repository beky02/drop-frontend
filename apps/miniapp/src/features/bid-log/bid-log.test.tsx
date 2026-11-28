// G5 the bid log (F31a), on the app's real wiring (openScreen: the session through the mock telebirr bridge, the app's
// QueryClient, SessionGate) against the shared mock server. Sample drops: D2 "lost" (412 bids, Abel_77 won with seq 412,
// Selam_42 — the user — bid once), the live Galaxy A17 (Selam_42 registered), the no-winner drop (no bids).
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { TAP_LATCH_MS } from "@drop/ui";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { BidLogRoute } from "./bid-log-screen";
import { winningResetSeconds } from "./end-note";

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
/** Past the button's tap latch (F03a), so the next tap counts. */
const pastLatch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));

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
    await waitFor(() => expect(rows()).toHaveLength(50));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Every bid");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Last 50 of 412 bids");
    expect(
      logReads().map((entry) => [entry.query.order, entry.query.limit, entry.query.beforeSeq]),
    ).toEqual([["desc", "50", undefined]]);
    // The winner: the row of winningBid.seq only, with the yellow tag.
    const winningSeq = mock.db.results[LOST]!.winningBid!.seq;
    const winners = document.querySelectorAll("li[data-winner]");
    expect(winners).toHaveLength(1);
    expect(winners[0]).toHaveAttribute("data-seq", String(winningSeq));
    expect(winners[0]!.querySelector("[data-winner-tag]")).toHaveTextContent("Winner");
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

  it("the end note names the winner and the reset of the winning bid's phase (core-ts over the drop's phases)", async () => {
    await open(LOST);
    const note = await screen.findByText(/^No one bid in the/);
    const drop = mock.db.drops[LOST]!;
    const winning = mock.db.results[LOST]!.winningBid!;
    const seconds = winningResetSeconds(drop.startAt, winning.acceptedAt, drop.phases);
    expect(note).toHaveTextContent(
      `No one bid in the ${seconds} seconds after this, so Abel_77 won.`,
    );
  });

  it("the user's own bid says (you) (MyDropState.bids, B23b: the mock's)", async () => {
    await open(LOST);
    await waitFor(() => expect(rows()).toHaveLength(50));
    // Selam_42's bid is early in D2: page on until it shows.
    for (let page = 0; page < 8 && !screen.queryByText(/Selam_42 \(you\)/); page += 1) {
      await pastLatch();
      fireEvent.click(screen.getByRole("button", { name: "Load earlier bids" }));
      await waitFor(() => expect(rows()).toHaveLength(50 * (page + 2)));
    }
    expect(screen.getByText("Selam_42 (you)")).toBeInTheDocument();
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
  it("signed out (401): the join with its price, no row", async () => {
    await open(LIVE, { bridge: signedOut() });
    const gate = await screen.findByText("Only players can see the bids while a drop is live.");
    expect(gate).toBeInTheDocument();
    const fee = mock.db.drops[LIVE]!.entryFeeSantim;
    // The amount kept whole by a no-break space (noBreak).
    const join = screen.getByRole("link", { name: `Join · ${etb(fee).replace(" ", "\u00a0")}` });
    expect(join).toHaveAttribute("href", `/drop/?code=${codeOf(LIVE)}&sheet=join`);
    expect(rows()).toHaveLength(0);
  });

  it("signed in, not in the drop (403 NOT_REGISTERED): the join, no row", async () => {
    delete mock.db.myDrops[LIVE];
    await open(LIVE);
    expect(
      await screen.findByText("Only players can see the bids while a drop is live."),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(0);
    expect(logReads().at(-1)!.authenticated).toBe(true);
  });

  it("a player: the log, read with the session", async () => {
    await open(LIVE);
    await waitFor(() => expect(rows().length).toBeGreaterThan(0));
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

  it("offline: G3 with Try again", async () => {
    mock.use("bidLog:NETWORK");
    await open(LOST, {
      prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
  });
});
