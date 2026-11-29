import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { FeeTable } from "./FeeTable";

const LADDER = [2, 3, 5, 8, 10, 15, 20, 25, 30, 40].map((birr) => birr * 100);
const rowsOf = () =>
  within(screen.getByRole("table"))
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent));

describe("FeeTable", () => {
  it("lists the entry fee, then every bid with the running total; the caption and the last total are the max", () => {
    renderIntl(<FeeTable entryFeeSantim={1000} ladderSantim={LADDER} maxSpendSantim={16800} />);
    expect(
      screen.getByRole("table", { name: "What it can cost (max ETB 168)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Fee" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Total" })).toBeInTheDocument();
    expect(rowsOf()).toEqual([
      ["Entry fee · non-refundable", "ETB 10", "ETB 10"],
      ["Bid 1", "ETB 2", "ETB 12"],
      ["Bid 2", "ETB 3", "ETB 15"],
      ["Bid 3", "ETB 5", "ETB 20"],
      ["Bid 4", "ETB 8", "ETB 28"],
      ["Bid 5", "ETB 10", "ETB 38"],
      ["Bid 6", "ETB 15", "ETB 53"],
      ["Bid 7", "ETB 20", "ETB 73"],
      ["Bid 8", "ETB 25", "ETB 98"],
      ["Bid 9", "ETB 30", "ETB 128"],
      ["Bid 10", "ETB 40", "ETB 168"],
    ]);
    // Each row is named by its first cell, so a screen reader says "Bid 4, Total, ETB 28".
    expect(screen.getByRole("rowheader", { name: "Bid 4" })).toBeInTheDocument();
    const last = document.querySelector("[data-last-total]");
    expect(last).toHaveTextContent("ETB 168");
    expect(last).toHaveClass("text-phase-4");
    expect(document.querySelectorAll("[data-last-total]")).toHaveLength(1);
  });

  it("without an entry fee there is no entry row, and the totals are the bids alone (design-spec §8.5)", () => {
    renderIntl(<FeeTable entryFeeSantim={0} ladderSantim={LADDER} maxSpendSantim={15800} />);
    expect(
      screen.getByRole("table", { name: "What it can cost (max ETB 158)" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Entry fee/)).toBeNull();
    expect(screen.queryByText("ETB 0")).toBeNull();
    const rows = rowsOf();
    expect(rows[0]).toEqual(["Bid 1", "ETB 2", "ETB 2"]);
    expect(rows.at(-1)).toEqual(["Bid 10", "ETB 40", "ETB 158"]);
    expect(rows).toHaveLength(10);
  });

  it("follows the API's ladder, however long, and formats amounts that aren't whole birr", () => {
    renderIntl(<FeeTable entryFeeSantim={550} ladderSantim={[250, 400]} maxSpendSantim={1200} />);
    expect(rowsOf()).toEqual([
      ["Entry fee · non-refundable", "ETB 5.50", "ETB 5.50"],
      ["Bid 1", "ETB 2.50", "ETB 8"],
      ["Bid 2", "ETB 4", "ETB 12"],
    ]);
  });

  it("with a heading level, its title is a heading that names the table (heading navigation finds it; review A4)", () => {
    renderIntl(
      <FeeTable
        entryFeeSantim={1000}
        ladderSantim={LADDER}
        maxSpendSantim={16800}
        headingLevel={2}
      />,
    );
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "What it can cost (max ETB 168)",
    });
    expect(
      screen.getByRole("table", { name: "What it can cost (max ETB 168)" }),
    ).toBeInTheDocument();
    expect(heading.closest("table")).toBeNull();
    expect(document.querySelector("caption")).toBeNull();
  });

  it("in Amharic", () => {
    renderIntl(
      <FeeTable entryFeeSantim={1000} ladderSantim={LADDER} maxSpendSantim={16800} />,
      "am",
    );
    expect(screen.getByRole("table", { name: "ቢበዛ የሚያስወጣው (ETB 168)" })).toBeInTheDocument();
    expect(rowsOf()[1]).toEqual(["ቢድ 1", "ETB 2", "ETB 12"]);
  });
});

describe("FeeTable's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // A3 with an ETB 10 entry: entry + 10 bids, the last total (ETB 168) in red.
      name: "Priced",
      render: () => <FeeTable entryFeeSantim={1000} ladderSantim={LADDER} maxSpendSantim={16800} />,
      check: (page) => {
        expect(page.querySelector("tbody tr th")?.textContent).toMatch(/·/);
        expect(page.querySelector("[data-last-total]")?.textContent).toBe("ETB 168");
      },
    },
    {
      // A free drop (design-spec §8.5): no entry row; the max is the ladder's total.
      name: "Free",
      render: () => <FeeTable entryFeeSantim={0} ladderSantim={LADDER} maxSpendSantim={15800} />,
      check: (page) => {
        expect(page.querySelectorAll("tbody tr")).toHaveLength(10);
        expect(page.querySelector("[data-last-total]")?.textContent).toBe("ETB 158");
      },
    },
  ]);
});
