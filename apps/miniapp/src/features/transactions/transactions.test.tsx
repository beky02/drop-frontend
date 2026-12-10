// F34a AC 3, F105 AC 2–5: H2 Transactions on the app's wiring and the mock, at phone width (the row-11 board). A chip
// sets `?group=`, the search sets `?q=` after the debounce; both reach the request and live in the URL, so Back keeps
// them, and My drops' `?q=DR-…` link fills the search. An adjustment reads its `label`. Text the contract can't take, or
// a 422 on a search, reads "no results"; a 422 on "Show more" keeps the rows. The folds (bids of one drop in one minute,
// a cancelled drop's refunds) open into their rows; days read Today, Yesterday, then the date (the Ethiopian one in am),
// in Addis time. The balance follows "Hide balance"; phase 1 has no Top-ups chip (a Top-ups link shows everything), no
// "+ Top up" and no top-up footer.
import { FIXTURE_IDS, createMockApi, dropCode } from "@drop/api/mocks";
import type { Locale } from "@drop/i18n";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { DEVICE_PREFS_KEY, useDevicePrefs } from "../../state/device-prefs";
import { writeJson } from "../../state/storage";
import { renderLiveRoom } from "../../test/live-room";
import { SearchBox } from "./ledger-parts";
import { TransactionsRoute } from "./transactions-screen";

let search = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/transactions/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
  useSearchParams: () => search,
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

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: false });
  useDevicePrefs.setState(useDevicePrefs.getInitialState(), true);
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

async function open(query = "", prepare: (mock: Mock) => void = () => {}, locale: Locale = "en") {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  // The shell reads the saved preferences on every route (AppShell); the screen is rendered without it here.
  useDevicePrefs.getState().hydrate();
  const room = await renderLiveRoom(fake, {
    locale,
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.transactions,
    route: (deps) => <TransactionsRoute api={deps.api} session={deps.session} />,
  });
  await run(300);
  return { ...room, mock };
}

const ledgerReads = (mock: Mock) => mock.log.filter((entry) => entry.op === "GET /wallet/ledger");

/** The live drop's bids #1 and #2 moved into one minute (30 s apart), as the board's "Bids #1–2" at 7:53. */
function bidsInOneMinute(mock: Mock) {
  const live = mock.db.ledger[0]!.dropId;
  const bid = (n: number) =>
    mock.db.ledger.find(
      (row) =>
        row.type === "BID_DEBIT" &&
        row.dropId === live &&
        row.labelOf.kind === "bid" &&
        row.labelOf.n === n,
    )!;
  // Both inside bid #1's clock minute, 30 s apart, whatever second the fixture's clock is at.
  const minute = Math.floor(Date.parse(bid(1).createdAt) / 60_000) * 60_000;
  bid(1).createdAt = new Date(minute + 5_000).toISOString();
  bid(2).createdAt = new Date(minute + 35_000).toISOString();
}
const chip = (name: string) => screen.getByRole("button", { name });

type Row = Mock["db"]["ledger"][number];
/** The ledger as the API pages it, newest first, with these rows in their place by time. */
function addRows(mock: Mock, rows: Row[]) {
  mock.db.ledger.push(...rows);
  mock.db.ledger.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
/** The sample's cancelled drop (ETB 10 entry, bids of ETB 2 and 3) refunded yesterday, after its cancel. */
const cancelRefunds = (): Row[] =>
  (
    [
      ["ENTRY_FEE_REFUND", 1000, undefined],
      ["DROP_CANCEL_REFUND", 200, 1],
      ["DROP_CANCEL_REFUND", 300, 2],
    ] as const
  ).map(([type, amountSantim, n], i) => ({
    id: `e0000000-0000-4000-8000-0000000d000${i + 1}`,
    type,
    amountSantim,
    balanceAfterSantim: 8500,
    createdAt: "2026-11-27T09:30:00.000Z",
    dropId: FIXTURE_IDS.cancelled,
    labelOf:
      n === undefined
        ? { kind: "refund", product: "Galaxy A17" }
        : { kind: "refund", product: "Galaxy A17", n },
  }));
/** Old top-ups, enough for a second page of 50. */
const oldTopups = (count: number): Row[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `e0000000-0000-4000-8000-0000000f${String(i).padStart(4, "0")}`,
    type: "TOPUP_CREDIT",
    amountSantim: 100,
    balanceAfterSantim: 8500,
    createdAt: new Date(Date.UTC(2026, 9, 1) - i * 60_000).toISOString(),
    dropId: null,
    labelOf: { kind: "topup" },
  }));

describe("H2 filters and search (F34a AC 3)", () => {
  it("a chip sets ?group= (Back keeps it, it lives in the URL); with it the request carries the group", async () => {
    await open();
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    // Top-ups are hidden in phase 1 (the owner).
    expect(screen.queryByRole("button", { name: "Top-ups" })).toBeNull();
    fireEvent.click(chip("Bids"));
    expect(replace).toHaveBeenCalledWith("/me/transactions/?group=BID", { scroll: false });
  });

  it("with ?group= (Back keeps it: it lives in the URL) the chip is on and the request carries the group", async () => {
    const page = await open("group=BID");
    expect(chip("Bids")).toHaveAttribute("aria-pressed", "true");
    expect(ledgerReads(page.mock).at(-1)!.query).toEqual({ group: "BID" });
  });

  it("a ?group=TOPUP link while top-ups are hidden (phase 1) shows everything, under All", async () => {
    // Review S5: no Top-ups chip, so no Top-ups view either.
    const page = await open("group=TOPUP");
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    expect(ledgerReads(page.mock).at(-1)!.query ?? {}).toEqual({});
  });

  it("the search reaches the URL 400 ms after the last key, trimmed, and the request carries it", async () => {
    await open("group=ENTRY");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by reference" }), {
      target: { value: "  drp-0" },
    });
    await run(300);
    expect(replace).not.toHaveBeenCalled();
    await run(200);
    expect(replace).toHaveBeenCalledWith("/me/transactions/?group=ENTRY&q=drp-0", {
      scroll: false,
    });
  });

  it("a search in the URL (Back) fills the field and reaches the request; a drop code finds its entries", async () => {
    const page = await open("q=DRP");
    expect(screen.getByRole("searchbox", { name: "Search by reference" })).toHaveValue("DRP");
    expect(ledgerReads(page.mock).at(-1)!.query).toEqual({ q: "DRP" });
  });

  it("My drops' cancelled card links ?q=DR-…: the search holds the code and only its drop's rows come back (F105 AC 2)", async () => {
    // The live drop's code, as `DropSummary.code` names it.
    const code = dropCode(FIXTURE_IDS.galaxy);
    const page = await open(new URLSearchParams({ q: code }).toString());
    expect(screen.getByRole("searchbox", { name: "Search by reference" })).toHaveValue(code);
    expect(ledgerReads(page.mock).at(-1)!.query).toEqual({ q: code });
    const refs = screen.getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(ref).toContain(`DRP-${code.slice(3)}`);
  });

  it("text the contract can't take is never sent: no results", async () => {
    const page = await open("q=%233");
    expect(screen.getByRole("heading", { name: "No transactions match." })).toBeInTheDocument();
    expect(ledgerReads(page.mock)).toHaveLength(0);
  });

  it("a server 422 on the search reads no results, never an error", async () => {
    const refused = await open("q=DRP", (mock) => {
      mock.handlers.unshift(mock.scenario("ledger:VALIDATION"));
    });
    expect(screen.getByRole("heading", { name: "No transactions match." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(ledgerReads(refused.mock)).toHaveLength(1);
  });

  it("phase 1: no Top-ups chip, no + Top up, no top-up footer; with flags.topup on, the chip and + Top up to Wallet (F105 AC 5)", async () => {
    const off = await open();
    expect(screen.getByText("ETB 85")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Top-ups" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Top up/ })).toBeNull();
    expect(screen.queryByText(/within 2 minutes|Chat with us/)).toBeNull();
    off.view.unmount();
    await open("", (mock) => {
      mock.db.config.flags.topup = true;
    });
    expect(chip("Top-ups")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Top up" })).toHaveAttribute("href", "/me/wallet/");
    // The footer's 2-minute promise waits for F04g (plan D4).
    expect(screen.queryByText(/within 2 minutes|Chat with us/)).toBeNull();
  });

  it("a chip with nothing in it says no results, never the first-time empty state", async () => {
    await open("group=REFUND");
    expect(screen.getByRole("heading", { name: "No transactions match." })).toBeInTheDocument();
    expect(screen.queryByText("No transactions yet")).toBeNull();
  });
});

describe("H2 pages (F34a AC 3)", () => {
  it("Show more reads the next page from its cursor, with the filters, and adds its rows", async () => {
    // A filtered view (Top-ups, phase 2), so page 2 must carry the chip as well as the cursor (F105 review S2).
    const page = await open("group=TOPUP", (mock) => {
      mock.db.config.flags.topup = true;
      addRows(mock, oldTopups(60));
    });
    const before = screen.getAllByRole("listitem").length;
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    // (Before /config lands, the Top-ups view reads as All: phase 1's rule until the flag is known.)
    const reads = ledgerReads(page.mock).filter((read) => read.query.group === "TOPUP");
    expect(reads).toHaveLength(2);
    expect(reads[1]!.query).toEqual({ group: "TOPUP", cursor: expect.any(String) });
    expect(screen.getAllByRole("listitem").length).toBeGreaterThan(before);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("a 422 on Show more keeps the rows and says so; never no results", async () => {
    // Review C2/Q2: the contract's 422 also covers a bad cursor.
    const page = await open("", (mock) => addRows(mock, oldTopups(60)));
    const before = screen.getAllByRole("listitem").length;
    page.mock.handlers.unshift(page.mock.scenario("ledger:VALIDATION"));
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    expect(screen.getAllByRole("listitem")).toHaveLength(before);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.queryByRole("heading", { name: "No transactions match." })).toBeNull();
  });
});

describe("H2 rows (F34a AC 2, 3)", () => {
  it("days read Today and Yesterday, newest first; bids of one drop in one minute fold and open into their rows", async () => {
    await open("", (mock) => {
      addRows(mock, cancelRefunds());
      bidsInOneMinute(mock);
    });
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Today", "Yesterday", "Thu, 26 Nov", "Wed, 25 Nov", "Tue, 24 Nov"]);
    // Bids #4 and #3, minutes apart, stay single rows (F105 plan D1).
    expect(screen.getByText("Bid #4 · Galaxy A17")).toBeInTheDocument();
    expect(screen.getByText("Bid #3 · Galaxy A17")).toBeInTheDocument();
    const fold = screen.getByRole("button", { name: /Bids #1–2 · Galaxy A17/ });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    // ETB 2 + ETB 3, the rows' santim summed; their references, the second by its suffix.
    expect(fold).toHaveTextContent("−ETB 5");
    expect(fold).toHaveTextContent(/DRP-[0-9A-Z]{5}-B01, B02/);
    fireEvent.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    const opened = document.getElementById(fold.getAttribute("aria-controls")!)!;
    expect(
      Array.from(opened.children).map((row) => row.querySelector("[data-row-title]")?.textContent),
    ).toEqual(["Bid #2 · Galaxy A17", "Bid #1 · Galaxy A17"]);
  });

  it("Today is Addis's day, not the phone's: at 00:30 in Addis, 22:00 the evening before is Yesterday (F105 AC 3)", async () => {
    // The pinned clock: 21:30Z on 28 Nov is 00:30 on 29 Nov in Addis. A UTC day would put both rows on the 28th.
    vi.setSystemTime(Date.UTC(2026, 10, 28, 21, 30, 0));
    await open("", (mock) => {
      mock.db.ledger.length = 0;
      const row = (id: string, createdAt: string): Row => ({
        id,
        type: "TOPUP_CREDIT",
        amountSantim: 100,
        balanceAfterSantim: 100,
        createdAt,
        dropId: null,
        labelOf: { kind: "topup" },
      });
      addRows(mock, [
        row("e0000000-0000-4000-8000-0000000e0001", "2026-11-28T21:10:00.000Z"),
        row("e0000000-0000-4000-8000-0000000e0002", "2026-11-28T19:00:00.000Z"),
      ]);
    });
    const days = screen.getAllByRole("heading", { level: 2 });
    expect(days.map((h) => h.textContent)).toEqual(["Today", "Yesterday"]);
    expect(within(days[0]!.closest("section")!).getByText(/12:10/)).toBeInTheDocument();
    expect(within(days[1]!.closest("section")!).getByText(/10:00/)).toBeInTheDocument();
  });

  it("each row's line: the entry fee, a top-up's label, the time and the reference; credits in green with +", async () => {
    await open();
    expect(screen.getAllByText("Entry fee · Galaxy A17").length).toBeGreaterThan(0);
    const topups = screen.getAllByText("Top-up · telebirr");
    expect(topups.length).toBe(2);
    const row = topups[0]!.closest("li")!;
    expect(row).toHaveTextContent(/\+ETB 50/);
    expect(row).toHaveTextContent(/TB-[0-9A-F]{6}/);
  });

  it("in am, a day past Yesterday reads the Ethiopian month and day (26 Nov is Hidar 17)", async () => {
    await open("", (mock) => addRows(mock, cancelRefunds()), "am");
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent ?? "");
    expect(headings).toHaveLength(5);
    expect(headings[2]).toMatch(/ 17$/);
    expect(headings.join(" ")).not.toMatch(/26|Nov|Today|Yesterday/);
  });

  it("a cancelled drop's refunds read as one: Refund · product, its total, entry + 2 bids; it opens into the three", async () => {
    // Review M3: the fold's own strings, from the API's santim (ETB 10 + 2 + 3).
    await open("", (mock) => addRows(mock, cancelRefunds()));
    const fold = screen.getByRole("button", { name: /Refund · Galaxy A17/ });
    expect(fold).toHaveTextContent("+ETB 15");
    expect(fold).toHaveTextContent("cancelled · entry + 2 bids");
    expect(fold).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(fold);
    const rows = document.getElementById(fold.getAttribute("aria-controls")!)!;
    const amounts = Array.from(rows.children).map(
      (row) => row.textContent?.match(/[+−]ETB \d+/)?.[0],
    );
    expect(amounts).toEqual(["+ETB 10", "+ETB 2", "+ETB 3"]);
  });

  it("an adjustment (OTHER) reads the server's label, its amount signed", async () => {
    await open("", (mock) => {
      const base = mock.db.ledger[0]!;
      mock.db.ledger.unshift({
        ...structuredClone(base),
        id: "e0000000-0000-4000-8000-0000000a0001",
        type: "ADMIN_ADJUSTMENT",
        amountSantim: 500,
        dropId: null,
        labelOf: { kind: "adjustment" },
      });
    });
    const list = screen.getAllByRole("list")[0]!;
    const first = within(list).getAllByRole("listitem")[0]!;
    expect(first).toHaveTextContent("Balance correction");
    expect(first).toHaveTextContent("+ETB 5");
  });

  it("a zero amount reads ETB 0, with no sign", async () => {
    // Review M7: neither spend nor a credit.
    await open("", (mock) => {
      const base = mock.db.ledger[0]!;
      mock.db.ledger.unshift({
        ...structuredClone(base),
        id: "e0000000-0000-4000-8000-0000000a0002",
        type: "ADMIN_ADJUSTMENT",
        amountSantim: 0,
        dropId: null,
        labelOf: { kind: "adjustment" },
      });
    });
    const first = within(screen.getAllByRole("list")[0]!).getAllByRole("listitem")[0]!;
    expect(first).toHaveTextContent(/ETB 0$/);
    expect(first).not.toHaveTextContent(/[+−]ETB 0/);
  });

  it("the balance follows Hide balance: masked here too", async () => {
    // Review SEC2: hidden on H1, it stays hidden on H2.
    writeJson(DEVICE_PREFS_KEY, { sound: true, hideBalance: true });
    await open();
    expect(screen.getByText("ETB •••")).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
  });

  it("empty: No transactions yet; in phase 1 its line leaves out top-ups, with top-ups on it names them (the owner)", async () => {
    const demo = await open("", (mock) => {
      mock.db.ledger.length = 0;
    });
    expect(screen.getByRole("heading", { name: "No transactions yet" })).toBeInTheDocument();
    expect(screen.getByText("Entry fees, bids and refunds will show up here.")).toBeInTheDocument();
    demo.view.unmount();
    await open("", (mock) => {
      mock.db.ledger.length = 0;
      mock.db.config.flags.topup = true;
    });
    expect(
      screen.getByText("Top-ups, entry fees, bids and refunds will show up here."),
    ).toBeInTheDocument();
  });

  it("every demo-money credit reads Demo money, the sign-up's and a later one alike (the owner)", async () => {
    await open("", (mock) => {
      const base = mock.db.ledger[0]!;
      for (const [i, amountSantim] of [100_000, 50_000].entries())
        mock.db.ledger.unshift({
          ...structuredClone(base),
          id: `e0000000-0000-4000-8000-0000000b000${i + 1}`,
          type: "TEST_CREDIT",
          amountSantim,
          dropId: null,
          labelOf: { kind: "demo" },
        });
    });
    const rows = within(screen.getAllByRole("list")[0]!).getAllByRole("listitem");
    for (const row of rows.slice(0, 2)) {
      expect(row).toHaveTextContent(/^Demo money/);
      expect(row).not.toHaveTextContent("added at sign-up");
    }
    expect(rows[0]).toHaveTextContent("+ETB 500");
    expect(rows[1]).toHaveTextContent("+ETB 1,000");
  });
});

describe("the search field and a query from outside (F105 review Q1)", () => {
  it("a new ?q= from outside (a link to the same route, Back) replaces what was typed; the old text is never sent back", async () => {
    // The page keeps the field across a change of the query alone; `q` stands for the URL's.
    let setQ: (q: string) => void = () => {};
    function Field() {
      const [q, set] = useState("DRP-0");
      setQ = set;
      return <SearchBox base="/me/transactions/" group={null} q={q} />;
    }
    await renderLiveRoom(fake, {
      mock: createMockApi({ liveUrl: FAKE_LIVE_URL }),
      mocked: true,
      copy: PAGE_MESSAGES.transactions,
      route: () => <Field />,
    });
    const field = screen.getByRole("searchbox", { name: "Search by reference" });
    expect(field).toHaveValue("DRP-0");
    // The top bar's balance (a link to /me/wallet/ itself) clears the query: the field follows, nothing is re-sent.
    act(() => setQ(""));
    expect(field).toHaveValue("");
    await run(1000);
    expect(replace).not.toHaveBeenCalled();
    // The field's own text arriving leaves it alone, keys typed since included.
    fireEvent.change(field, { target: { value: "DRP-0M" } });
    await run(400);
    expect(replace).toHaveBeenLastCalledWith("/me/transactions/?q=DRP-0M", { scroll: false });
    fireEvent.change(field, { target: { value: "DRP-0M5" } });
    act(() => setQ("DRP-0M"));
    expect(field).toHaveValue("DRP-0M5");
    await run(400);
    expect(replace).toHaveBeenLastCalledWith("/me/transactions/?q=DRP-0M5", { scroll: false });
    act(() => setQ("DRP-0M5"));
    // Back to an older query: the field shows it.
    act(() => setQ("DRP-7K"));
    expect(field).toHaveValue("DRP-7K");
    replace.mockClear();
    await run(1000);
    expect(replace).not.toHaveBeenCalled();
  });
});
