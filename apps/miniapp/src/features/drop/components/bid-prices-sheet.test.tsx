// F27 AC 3 (F27b): C1b's rows are the drop's own ladder and totals from its entry, ending at `maxSpendSantim`; numbers
// that don't add up show the load error, never a total of our own.
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../../test/screen";
import { BidPricesSheet, priceRows } from "./bid-prices-sheet";

vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

// Not the default ladder: entry ETB 5, three bids ETB 1, 4, 7 → ETB 17.
const drop = { entryFeeSantim: 500, ladderSantim: [100, 400, 700], maxSpendSantim: 1700 };

describe("C1b Bid prices (F27b)", () => {
  it("one row per bid of the drop's ladder, the running total from its entry, ending at maxSpendSantim", async () => {
    await openScreen(() => <BidPricesSheet open drop={drop} onClose={() => {}} />);
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual([
      "#1ETB 1ETB 6",
      "#2ETB 4ETB 10",
      "#3ETB 7ETB 17",
    ]);
    expect(
      screen.getByText(/never costs you more than ETB 17, entry included/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your 1st bid costs ETB 1/)).toBeInTheDocument();
    expect(screen.getByText(/bid 3 times at most/)).toBeInTheDocument();
  });

  it("a drop whose numbers don't add up shows the error, never a total of our own", async () => {
    await openScreen(() => (
      <BidPricesSheet open drop={{ ...drop, maxSpendSantim: 1800 }} onClose={() => {}} />
    ));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText(/ETB 18/)).toBeNull();
  });

  it("Got it closes it", async () => {
    const onClose = vi.fn();
    await openScreen(() => <BidPricesSheet open drop={drop} onClose={onClose} />);
    (await screen.findByRole("button", { name: "Got it" })).click();
    expect(onClose).toHaveBeenCalled();
  });

  it("priceRows: an empty ladder is no table", () => {
    expect(priceRows({ entryFeeSantim: 500, ladderSantim: [], maxSpendSantim: 500 })).toBeNull();
  });
});
