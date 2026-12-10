// The Winner page (F103), on the app's real wiring (openScreen) against the shared mock server, phone and desktop.
// Sample drops: D2 "lost" (Abel_77 won, 412 bids, entry ETB 20 + 6 bids = ETB 63, the silence 30 s), D1 "won" (Selam_42),
// D3 cancelled (41 bids), the live Galaxy A17 (no result yet: 409).
import { winnersQuery } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TAP_LATCH_MS } from "@drop/ui";
import type { QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { resetDesktopFailure } from "../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../shell/use-desktop";
import { openScreen } from "../../test/screen";
import { refetchPendingOnMount } from "./parts";
import { moreWinners } from "./winner-view";
import { WinnerRoute } from "./winner-screen";
import "./desktop/desktop-winner";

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
  usePathname: () => "/winner/",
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

const {
  lost: LOST,
  won: WON,
  cancelled: CANCELLED,
  noWinner: NO_WINNER,
  galaxy: LIVE,
} = FIXTURE_IDS;
const codeOf = (id: string) => mock.db.drops[id]!.code;
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll(" ", " ").replaceAll(" ", " ") ?? null;
const HIDDEN = "Verified · number hidden";
const logReads = () => mock.log.filter((entry) => entry.op === "GET /drops/{dropId}/bids");
const phoneRows = () => Array.from(document.querySelectorAll("li[data-seq]"));
/** The element once it is on screen (waits, unlike a bare `querySelector`). */
const found = (selector: string) =>
  waitFor(() => {
    const element = document.querySelector(selector);
    if (!element) throw new Error(`${selector} isn't on screen yet`);
    return element as HTMLElement;
  });
/** The log's list: its first item is the end row whenever there is a winner. */
const firstOfLog = () => document.querySelector("[data-rows]")!.firstElementChild!;
/** Sets a bid's `bidNumber` in the mock's log: a row's fee is the ladder's fee for it (ladder[bidNumber − 1]). */
function bidNumberOf(dropId: string, seq: number, bidNumber: number) {
  mock.db.bids[dropId]!.find((bid) => bid.seq === seq)!.bidNumber = bidNumber;
}

let wide = false;
const native = window.matchMedia;
beforeEach(() => {
  wide = false;
  resetDesktopFailure();
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
// The globals a test stubs (the CSV's Blob URL, the clipboard), put back whatever the test's outcome (review Q6).
const nativeUrl = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
const nativeClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
afterEach(() => {
  window.matchMedia = native;
  URL.createObjectURL = nativeUrl.create;
  URL.revokeObjectURL = nativeUrl.revoke;
  if (nativeClipboard) Object.defineProperty(navigator, "clipboard", nativeClipboard);
  else Reflect.deleteProperty(navigator, "clipboard");
  vi.restoreAllMocks();
});
const noRetry = (client: QueryClient) => client.setDefaultOptions({ queries: { retry: false } });

function open(code: string, options: Parameters<typeof openScreen>[1] = {}) {
  navigation.setUrl(`/winner/?code=${code}`);
  return openScreen((deps) => <WinnerRoute api={deps.api} />, {
    copy: PAGE_MESSAGES.winner,
    ...options,
  });
}

describe("the Winner page on the phone (F103)", () => {
  it("the prize, the winner, the server's spend, entry + bids from the ladder; the h1 is Winner", async () => {
    await open(codeOf(LOST));
    const card = await screen.findByRole("heading", { level: 2, name: "Abel_77" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winner");
    const winner = card.closest("[data-winner-card]")!;
    expect(text(winner.querySelector('[data-tile="spent"]'))).toBe("Abel_77 spentETB 63");
    expect(text(winner.querySelector('[data-tile="worth"]'))).toBe("Prize worthETB 150,000");
    expect(text(winner.querySelector('[data-tile="bids"]'))).toBe("Bids412");
    // ETB 20 entry + the ladder's first 6 fees (2+3+5+8+10+15 = 43): the server's 6,300 santim, so the line shows.
    expect(text(winner.querySelector("[data-spent-note]"))).toBe(
      "ETB 20 entry + 6 bids (2, 3, 5, 8, 10, 15)",
    );
    expect(text(document.querySelector("[data-prize] h2"))).toBe(mock.db.drops[LOST]!.product.name);
  });

  it("AC2: the how-won line and the end row use closedAt − winningBid.acceptedAt, rounded down", async () => {
    const result = mock.db.results[LOST]!;
    // 10.9 s of silence: 10, never 11.
    result.closedAt = new Date(Date.parse(result.winningBid!.acceptedAt) + 10_900).toISOString();
    await open(codeOf(LOST));
    const line = await screen.findByText(/^Nobody bid in the/);
    expect(text(line)).toBe(
      "Nobody bid in the 10 seconds after Abel_77, so the clock hit 0:00 and Abel_77 won.",
    );
    await waitFor(() => expect(phoneRows().length).toBeGreaterThan(0));
    expect(text(firstOfLog())).toBe("0:00 · Abel_77 wins");
  });

  it("AC3: 6 rows newest first, the end row on top; Show all, then earlier pages; the end row stays first", async () => {
    bidNumberOf(LOST, 412, 6); // Abel_77's 6th bid: the ladder's 6th fee, ETB 15
    bidNumberOf(LOST, 411, 1); // a first bid: ETB 2
    await open(codeOf(LOST));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    expect(phoneRows().map((row) => row.getAttribute("data-seq"))).toEqual([
      "412",
      "411",
      "410",
      "409",
      "408",
      "407",
    ]);
    // The fee, then the bid's clock under it, each its own text (F100b; review M2).
    const feeOf = (row: Element) => text([...row.querySelectorAll("b")].at(-1));
    const clockIn = (row: Element) => text(row.querySelector("[data-clock]"));
    expect(phoneRows().slice(0, 2).map(feeOf)).toEqual(["ETB 15", "ETB 2"]);
    expect(phoneRows().slice(0, 2).map(clockIn)).toEqual(["0:20 → 0:30", "0:20 → 0:30"]);
    expect(firstOfLog()).toHaveAttribute("data-end-row");
    expect(phoneRows()[0]).toHaveAttribute("data-winner-row");
    fireEvent.click(screen.getByRole("button", { name: "Show all 412 bids" }));
    expect(phoneRows()).toHaveLength(50); // the page already read
    fireEvent.click(screen.getByRole("button", { name: "Load earlier bids" }));
    await waitFor(() => expect(phoneRows()).toHaveLength(100));
    expect(logReads().map((entry) => entry.query.beforeSeq)).toEqual([undefined, "363"]);
    const seqs = phoneRows().map((row) => Number(row.getAttribute("data-seq")));
    expect(seqs).toEqual([...seqs].sort((a, b) => b - a));
    expect(firstOfLog()).toHaveAttribute("data-end-row");
    expect(logReads().every((entry) => !entry.authenticated)).toBe(true);
  });

  it("F100b: each row's clock under its fee: 0:20 → 0:30, red at 0:01 or less, — when the server can't say", async () => {
    const bids = mock.db.bids[LOST]!;
    bids.find((bid) => bid.seq === 410)!.clockLeftMs = 800; // the board's red row
    bids.find((bid) => bid.seq === 409)!.clockLeftMs = null; // a drop paused before 29 Nov
    bids.find((bid) => bid.seq === 408)!.resetS = null;
    await open(codeOf(LOST));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    const clockOf = (seq: number) =>
      document.querySelector(`li[data-seq="${seq}"] [data-clock]`) as HTMLElement;
    expect(text(clockOf(412))).toBe("0:20 → 0:30");
    expect(clockOf(412)).toHaveAttribute("data-clock", "");
    expect(text(clockOf(410))).toBe("0:01 → 0:30");
    expect(clockOf(410)).toHaveAttribute("data-clock", "red");
    expect([text(clockOf(409)), text(clockOf(408))]).toEqual(["—", "—"]);
  });

  it("F100b: an older server (no clock members on its rows): the rows as before, no clock line", async () => {
    bidNumberOf(LOST, 412, 6); // Abel_77's 6th bid: ETB 15
    for (const bid of mock.db.bids[LOST]!) {
      Reflect.deleteProperty(bid, "clockLeftMs");
      Reflect.deleteProperty(bid, "resetS");
    }
    await open(codeOf(LOST));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    expect(document.querySelector("[data-clock]")).toBeNull();
    expect(text([...phoneRows()[0]!.querySelectorAll("b")].at(-1))).toBe("ETB 15");
  });

  it("AC4: Getting the prize is Won ✓ and On its way, no dates and no We called; delivered: ✓ and the chip", async () => {
    const { view } = await open(codeOf(LOST));
    const steps = await found("[data-steps]");
    // The step's number (2) is the board's, hidden from screen readers.
    expect(text(steps)).toBe("Won2DeliveryOn its way");
    expect(document.querySelector("[data-delivered]")).toBeNull();
    expect(document.body).not.toHaveTextContent(/We called/);
    view.unmount();
    mock.db.results[LOST]!.status = "FULFILLED";
    await open(codeOf(LOST));
    const delivered = await found('[data-delivery="delivered"]');
    expect(text(delivered)).toBe("DeliveryDelivered");
    expect(text(document.querySelector("[data-prize] [data-delivered]"))).toBe("Delivered");
  });

  it("a forfeited prize: Won ✓ only, no delivery step and no chip", async () => {
    mock.db.results[LOST]!.status = "FORFEITED";
    await open(codeOf(LOST));
    const steps = await found("[data-steps]");
    expect(text(steps)).toBe("Won");
  });

  it("AC5: the winner's mask only when sent, else Verified · number hidden", async () => {
    const { view } = await open(codeOf(LOST));
    const card = (await screen.findByRole("heading", { name: "Abel_77" })).closest(
      "[data-winner-card]",
    )!;
    expect(card).toHaveTextContent(HIDDEN);
    expect(card).not.toHaveTextContent("•");
    view.unmount();
    mock.db.results[LOST]!.winnerPhoneMask = "+251 9•• ••• •77";
    await open(codeOf(LOST));
    const masked = (await screen.findByRole("heading", { name: "Abel_77" })).closest(
      "[data-winner-card]",
    )!;
    await waitFor(() => expect(masked).toHaveTextContent("+251 9•• ••• •77"));
    expect(masked).not.toHaveTextContent(HIDDEN);
  });

  it("AC5: a bidder's mask only when sent; nothing for one without (no Verified line in the log)", async () => {
    const bids = mock.db.bids[LOST]!;
    bids.find((bid) => bid.seq === 410)!.phoneMask = "+251 9•• ••• •11";
    await open(codeOf(LOST));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    const row = (seq: number) => document.querySelector(`li[data-seq="${seq}"]`)!;
    expect(row(410)).toHaveTextContent("+251 9•• ••• •11");
    for (const seq of [412, 411, 409, 408, 407]) {
      expect(row(seq)).not.toHaveTextContent("•");
      expect(row(seq)).not.toHaveTextContent(HIDDEN);
    }
  });

  it("the fairness checks: stamped and locked at closedAt; never the staff line", async () => {
    await open(codeOf(LOST));
    const checks = await found("[data-checks]");
    const items = within(checks).getAllByRole("listitem").map(text);
    expect(items[0]).toBe("Every bid timestamped by our server");
    expect(items[1]).toMatch(/^Bid log locked at \d{1,2}:\d{2}:\d{2} [AP]M$/);
    expect(items).toHaveLength(2);
    expect(document.body).not.toHaveTextContent(/staff/i);
  });

  it("More winners: up to 3 others (never this drop), each to its own Winner page with that winner's spend", async () => {
    mock.db.results[WON]!.winnerSpentSantim = 1_234_500; // Selam_42's spend as /winners sends it: ETB 12,345
    const { client, api } = await open(codeOf(LOST));
    const more = await found("[data-more]");
    const links = Array.from(more.querySelectorAll("a[data-more-winner]"));
    const items = client.getQueryData(winnersQuery(api).queryKey)?.items;
    const expected = moreWinners(items, LOST).map((winner) => `/winner/?code=${winner.code}`);
    expect(expected.length).toBeGreaterThan(0);
    expect(links.map((link) => link.getAttribute("href"))).toEqual(expected);
    expect(expected.join()).not.toContain(codeOf(LOST));
    expect(text(more.querySelector(`a[href="/winner/?code=${codeOf(WON)}"]`))).toMatch(
      /Selam_42Won for ETB 12,345$/,
    );
    expect(within(more).getByRole("link", { name: /^All/ })).toHaveAttribute("href", "/winners/");
  });

  it("AC4: a cancelled drop: Cancelled · all refunded instead of the winner, with its log, no end row", async () => {
    await open(codeOf(CANCELLED));
    const card = await screen.findByRole("heading", { name: "Cancelled · all refunded" });
    expect(card.closest("[data-outcome]")).toHaveAttribute("data-outcome", "cancelled");
    expect(document.querySelector("[data-winner-card]")).toBeNull();
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    expect(document.querySelector("[data-end-row]")).toBeNull();
    expect(document.querySelector("[data-how-won]")).toBeNull();
    expect(screen.getByRole("button", { name: "Show all 41 bids" })).toBeInTheDocument();
  });

  it("a drop not over yet (409): the result isn't in yet, no log read", async () => {
    await open(codeOf(LIVE));
    expect(await screen.findByRole("heading", { name: "The result isn't in yet" })).toBeVisible();
    expect(screen.getByText("It shows here as soon as the drop ends.")).toBeInTheDocument();
    expect(logReads()).toHaveLength(0);
  });

  it("an unknown code: not found, with the upcoming drops", async () => {
    await open("DR-ZZZZZ");
    expect(await screen.findByText("This drop isn't available")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winner");
  });

  it("no winner (NO_WINNER): the prize, No bids were placed in the winner card's place, no log, the checks", async () => {
    await open(codeOf(NO_WINNER));
    const outcome = await screen.findByRole("heading", { name: "No bids were placed" });
    expect(outcome.closest("[data-outcome]")).toHaveAttribute("data-outcome", "no-winner");
    expect(document.querySelector("[data-winner-card]")).toBeNull();
    expect(document.querySelector("[data-log]")).toBeNull();
    expect(document.querySelector("[data-checks]")).not.toBeNull();
    expect(logReads()).toHaveLength(0);
  });

  it("a refusal while reading (not the network): Something went wrong, and Try again reads again", async () => {
    mock.use("result:FORBIDDEN", { once: true });
    await open(codeOf(WON), { prepare: noRetry });
    expect(
      await screen.findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Selam_42" })).toBeInTheDocument();
  });

  it("the log's first page offline: the offline state in the log card, and Try again shows the rows", async () => {
    mock.use("bidLog:NETWORK", { once: true });
    await open(codeOf(LOST), { prepare: noRetry });
    const log = await found("[data-log]");
    expect(await within(log).findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    fireEvent.click(within(log).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
  });

  it("an earlier page that fails: its line over Load earlier bids, which reads it again", async () => {
    await open(codeOf(LOST), { prepare: noRetry });
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    fireEvent.click(screen.getByRole("button", { name: "Show all 412 bids" }));
    mock.use("bidLog:NETWORK", { once: true });
    fireEvent.click(screen.getByRole("button", { name: "Load earlier bids" }));
    expect(await screen.findByText("We couldn't load more of the log.")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50)); // the kit's double-tap guard
    fireEvent.click(screen.getByRole("button", { name: "Load earlier bids" }));
    await waitFor(() => expect(phoneRows()).toHaveLength(100));
  });

  it("exactly one page of bids (50): Show all shows them all, no Load earlier and no empty read", async () => {
    mock.db.bids[LOST] = mock.db.bids[LOST]!.slice(-50);
    mock.db.results[LOST]!.totalBids = 50;
    await open(codeOf(LOST));
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    fireEvent.click(screen.getByRole("button", { name: "Show all 50 bids" }));
    expect(phoneRows()).toHaveLength(50);
    expect(screen.queryByRole("button", { name: "Load earlier bids" })).toBeNull();
    expect(logReads()).toHaveLength(1);
  });

  it("a result not in yet is asked again whenever the page opens; one that is in keeps its lifetime", () => {
    expect(refetchPendingOnMount({ state: { data: null } })).toBe("always");
    expect(refetchPendingOnMount({ state: { data: mock.db.results[LOST] } })).toBe(true);
    expect(refetchPendingOnMount({ state: { data: undefined } })).toBe(true);
  });

  it("offline while reading: the app's offline state, and Try again reads again", async () => {
    mock.use("result:NETWORK", { once: true });
    await open(codeOf(WON), { prepare: noRetry });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    const retry = await screen.findByRole("button", { name: "Try again" });
    fireEvent.click(retry);
    expect(await screen.findByRole("heading", { name: "Selam_42" })).toBeInTheDocument();
  });

  it("in Amharic: the page's lines from the boards", async () => {
    await open(codeOf(LOST), { locale: "am" });
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("አሸናፊ");
    await waitFor(() => expect(phoneRows()).toHaveLength(6));
    expect(text(firstOfLog())).toBe("0:00 · Abel_77 አሸነፈ");
    expect(text(document.querySelector('[data-delivery="onItsWay"]'))).toBe("2ማድረስበመንገድ ላይ ነው");
    expect(text(document.querySelector("[data-spent-note]"))).toBe(
      "ETB 20 መግቢያ + 6 ቢዶች (2፣ 3፣ 5፣ 8፣ 10፣ 15)",
    );
  });
});

describe("the Winner page on desktop (F103)", () => {
  beforeEach(() => {
    wide = true;
  });

  it("the table: # · Server time to the ms · Player · Bid · Clock, the wide end row on top", async () => {
    bidNumberOf(LOST, 412, 6); // the ladder's 6th fee, ETB 15
    const result = mock.db.results[LOST]!;
    // 10.9 s of silence: 10, never 11 (AC2 on desktop too).
    result.closedAt = new Date(Date.parse(result.winningBid!.acceptedAt) + 10_900).toISOString();
    await open(codeOf(LOST));
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("columnheader").map(text)).toEqual([
      "#",
      "Server time",
      "Player",
      "Bid",
      "Clock",
    ]);
    await waitFor(() => expect(table.querySelectorAll("tr[data-seq]")).toHaveLength(6));
    expect(text(table.querySelector("tbody tr"))).toBe(
      "0:00 · no new bid in 10 seconds · Abel_77 wins",
    );
    const first = table.querySelector('tr[data-seq="412"]')!;
    expect([...first.querySelectorAll("td")].map(text)).toEqual([
      "412",
      expect.stringMatching(/^\d{1,2}:\d{2}:\d{2}\.\d{3} [AP]M$/),
      "AAbel_77",
      "ETB 15",
      "0:20 → 0:30",
    ]);
    expect(document.querySelector("[data-desktop-winner]")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Winner");
  });

  it("F100b: the Clock cell, red at 0:01 or less, — for a null; an older server's log has no Clock column", async () => {
    const bids = mock.db.bids[LOST]!;
    bids.find((bid) => bid.seq === 410)!.clockLeftMs = 1000;
    bids.find((bid) => bid.seq === 411)!.clockLeftMs = null;
    const { view } = await open(codeOf(LOST));
    const table = await screen.findByRole("table");
    await waitFor(() => expect(table.querySelectorAll("tr[data-seq]")).toHaveLength(6));
    const cell = (seq: number) => table.querySelector(`tr[data-seq="${seq}"] [data-clock]`)!;
    expect([text(cell(412)), text(cell(411)), text(cell(410))]).toEqual([
      "0:20 → 0:30",
      "—",
      "0:01 → 0:30",
    ]);
    expect(cell(410)).toHaveAttribute("data-clock", "red");
    expect(cell(412)).toHaveAttribute("data-clock", "");
    view.unmount();
    for (const bid of bids) {
      Reflect.deleteProperty(bid, "clockLeftMs");
      Reflect.deleteProperty(bid, "resetS");
    }
    await open(codeOf(LOST));
    const old = await screen.findByRole("table");
    await waitFor(() => expect(old.querySelectorAll("tr[data-seq]")).toHaveLength(6));
    expect(within(old).getAllByRole("columnheader").map(text)).toEqual([
      "#",
      "Server time",
      "Player",
      "Bid",
    ]);
    expect(old.querySelector("[data-clock]")).toBeNull();
    expect(old.querySelector("[data-end-row] td")).toHaveAttribute("colspan", "4");
  });

  it("Download CSV reads the public log.csv without a token and saves it as <code>-bid-log.csv", async () => {
    const created: Blob[] = [];
    const saved: string[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      created.push(blob);
      return "blob:csv";
    });
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    await open(codeOf(LOST));
    fireEvent.click(await screen.findByRole("button", { name: "Download CSV" }));
    await waitFor(() => expect(saved).toEqual([`${codeOf(LOST)}-bid-log.csv`]));
    const reads = mock.log.filter((entry) => entry.op === "GET /public/drops/{dropId}/log.csv");
    expect(reads.map((entry) => entry.authenticated)).toEqual([false]);
    expect((await created[0]!.text()).startsWith("seq,handle,bid_number,accepted_at")).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("More winners: each card's chip is that winner's spend from /winners", async () => {
    mock.db.results[WON]!.winnerSpentSantim = 1_234_500;
    await open(codeOf(LOST));
    const card = await found(`a[data-more-winner][href="/winner/?code=${codeOf(WON)}"]`);
    expect(text(card)).toMatch(/Won for ETB 12,345$/);
  });

  it("Share copies the drop's link (Copy link's toast)", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    await open(codeOf(LOST));
    const actions = await found("[data-winner-card] [data-actions]");
    await act(async () => {
      fireEvent.click(within(actions).getByRole("button", { name: "Share" }));
    });
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(String((writeText.mock.calls[0] as unknown[])[0])).toContain(codeOf(LOST));
  });
});
