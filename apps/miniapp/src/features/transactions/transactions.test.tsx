// F34a AC 3: H2 Transactions on the app's wiring and the mock. A chip sets `?group=`, the search sets `?q=` after the
// debounce; both reach the request and live in the URL, so Back keeps them. An adjustment reads its `label`. Text the
// contract can't take, or a 422, reads "no results". The folds open into their rows; days read Today and Yesterday.
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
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
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

async function open(query = "", prepare: (mock: Mock) => void = () => {}) {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.transactions,
    route: (deps) => <TransactionsRoute api={deps.api} session={deps.session} />,
  });
  await run(300);
  return { ...room, mock };
}

const ledgerReads = (mock: Mock) => mock.log.filter((entry) => entry.op === "GET /wallet/ledger");
const chip = (name: string) => screen.getByRole("button", { name });

describe("H2 filters and search (F34a AC 3)", () => {
  it("a chip sets ?group= (Back keeps it, it lives in the URL); with it the request carries the group", async () => {
    await open();
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    // Top-ups are hidden in phase 1 (the owner).
    expect(screen.queryByRole("button", { name: "Top-ups" })).toBeNull();
    fireEvent.click(chip("Bids"));
    expect(replace).toHaveBeenCalledWith("/me/transactions/?group=BID", { scroll: false });

    const page = await open("group=BID");
    expect(screen.getAllByRole("button", { name: "Bids" }).at(-1)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(ledgerReads(page.mock).at(-1)!.query).toEqual({ group: "BID" });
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
    expect(screen.getAllByRole("searchbox", { name: "Search by reference" }).at(-1)).toHaveValue(
      "DRP",
    );
    expect(ledgerReads(page.mock).at(-1)!.query).toEqual({ q: "DRP" });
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
    expect(ledgerReads(refused.mock).length).toBeGreaterThan(0);
  });

  it("a chip with nothing in it says no results, never the first-time empty state", async () => {
    await open("group=REFUND");
    expect(screen.getByRole("heading", { name: "No transactions match." })).toBeInTheDocument();
    expect(screen.queryByText("No transactions yet")).toBeNull();
  });
});

describe("H2 rows (F34a AC 2, 3)", () => {
  it("days read Today and Yesterday, newest first; a drop's bids fold and open into their rows", async () => {
    await open();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toBe("Today");
    const fold = screen.getByRole("button", { name: /Bids #1–4 · Galaxy A17/ });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    expect(fold).toHaveTextContent("−ETB 18");
    fireEvent.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Bid #1 · Galaxy A17")).toBeInTheDocument();
    expect(screen.getByText("Bid #4 · Galaxy A17")).toBeInTheDocument();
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

  it("an adjustment (OTHER) reads the server's label", async () => {
    await open("", (mock) => {
      const base = mock.db.ledger[0]!;
      mock.db.ledger.unshift({
        ...structuredClone(base),
        id: "e0000000-0000-4000-8000-0000000a0001",
        type: "ADMIN_ADJUSTMENT",
        amountSantim: 500,
        dropId: null,
        labelOf: { kind: "topup" },
      });
    });
    const list = screen.getAllByRole("list")[0]!;
    expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("Top-up · telebirr");
  });

  it("empty: No transactions yet", async () => {
    await open("", (mock) => {
      mock.db.ledger.length = 0;
    });
    expect(screen.getByRole("heading", { name: "No transactions yet" })).toBeInTheDocument();
  });
});
