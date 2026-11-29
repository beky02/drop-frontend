import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { SpendBar } from "./SpendBar";

const text = (selector: string) => document.querySelector(selector)?.textContent;
const fill = () => document.querySelector<HTMLElement>("[data-fill]")!;
const today = () => document.querySelector<HTMLElement>("[data-today]");
/** Amounts stay on one line with their "ETB" (no-break space). */
const nb = (text: string) => text.replaceAll("ETB ", "ETB\u00a0");

describe("SpendBar", () => {
  it("bids left and Spent ETB 28 / ETB 168 from santim", () => {
    renderIntl(<SpendBar bidsLeft={6} spentSantim={2800} maxSpendSantim={16800} />);
    expect(text("[data-left]")).toBe("Bids left 6");
    expect(text("[data-spent]")).toBe(nb("Spent ETB 28 / ETB 168"));
    expect(fill().style.width).toMatch(/^16\.66/);
    expect(fill()).toHaveClass("bg-indigo");
    expect(today()).toBeNull();
  });

  it("the max is the API's, whatever it is (an entry of 0, a short ladder)", () => {
    renderIntl(<SpendBar bidsLeft={3} spentSantim={500} maxSpendSantim={1000} />);
    expect(text("[data-spent]")).toBe(nb("Spent ETB 5 / ETB 10"));
    expect(fill().style.width).toBe("50%");
  });

  it("amber bar at max, not a santim before", () => {
    const { rerender } = renderIntl(
      <SpendBar bidsLeft={1} spentSantim={16799} maxSpendSantim={16800} />,
    );
    expect(fill()).toHaveClass("bg-indigo");
    rerender(<SpendBar bidsLeft={0} spentSantim={16800} maxSpendSantim={16800} />);
    expect(fill()).toHaveClass("bg-outbid");
    expect(fill().style.width).toBe("100%");
  });

  it("amber when no bids are left, even under the max (the server's spend, never assumed)", () => {
    const { rerender } = renderIntl(
      <SpendBar bidsLeft={1} spentSantim={12600} maxSpendSantim={16800} />,
    );
    expect(fill()).toHaveClass("bg-indigo");
    rerender(<SpendBar bidsLeft={0} spentSantim={16600} maxSpendSantim={16800} />);
    expect(fill()).toHaveClass("bg-outbid");
    expect(fill().style.width).toMatch(/^98\.8/); // the bar still shows what was spent
  });

  it("the today line: hidden at 79 %, amber at 80 %, red at 100 % (integers)", () => {
    const at = (todaySpentSantim: number) => (
      <SpendBar
        bidsLeft={6}
        spentSantim={2800}
        maxSpendSantim={16800}
        today={{ spentSantim: todaySpentSantim, limitSantim: 30000 }}
      />
    );
    const { rerender } = renderIntl(at(23999));
    expect(today()).toBeNull();
    rerender(at(24000));
    expect(today()?.textContent).toBe(nb("Today ETB 240 of your ETB 300 limit"));
    expect(today()).toHaveClass("text-outbid");
    rerender(at(29999));
    expect(today()).toHaveClass("text-outbid");
    rerender(at(30000));
    expect(today()?.textContent).toBe(nb("Today ETB 300 of your ETB 300 limit"));
    expect(today()).toHaveClass("text-phase-4");
    expect(today()).not.toHaveClass("text-outbid");
  });

  it("C11 in Amharic", () => {
    renderIntl(
      <SpendBar
        bidsLeft={6}
        spentSantim={2800}
        maxSpendSantim={16800}
        today={{ spentSantim: 24600, limitSantim: 30000 }}
      />,
      "am",
    );
    expect(today()?.textContent).toBe(nb("ዛሬ ETB 246 ከETB 300 ገደብዎ"));
    expect(text("[data-left]")).toBe("ቀሪ ቢድ 6");
  });

  it("refuses amounts that aren't whole santim and a bids-left count below 0", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      renderIntl(<SpendBar bidsLeft={6} spentSantim={28.5} maxSpendSantim={16800} />),
    ).toThrow(RangeError);
    expect(() =>
      renderIntl(<SpendBar bidsLeft={-1} spentSantim={2800} maxSpendSantim={16800} />),
    ).toThrow(RangeError);
  });
});

/** The pinned bottom bar's white (design-spec §5), where the bar sits. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-v1-sheet">{children}</div>;
}

// Sample santim: ETB 10 entry + PRD §4.2's ladder (ETB 158) = ETB 168 max; a daily limit of ETB 300.
const MAX = 16800;
const LIMIT = 30000;

/** The spend bar's fill colour and its today line (none, near or at the limit). */
function spendBar(page: HTMLElement, fill: string, today: string | null) {
  expect(page.querySelector("[data-fill]")).toHaveClass(fill);
  expect(page.querySelector("[data-today]")?.getAttribute("data-today") ?? null).toBe(today);
}

describe("SpendBar's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // Joined, no bid yet: the entry fee is spent.
      name: "Start",
      render: () => (
        <Bar>
          <SpendBar bidsLeft={10} spentSantim={1000} maxSpendSantim={MAX} />
        </Bar>
      ),
      check: (page) => spendBar(page, "bg-indigo", null),
    },
    {
      // Four bids in: ETB 10 + 2 + 3 + 5 + 8.
      name: "Midway",
      render: () => (
        <Bar>
          <SpendBar bidsLeft={6} spentSantim={2800} maxSpendSantim={MAX} />
        </Bar>
      ),
      check: (page) => spendBar(page, "bg-indigo", null),
    },
    {
      // C9b: the max is reached — the bar turns amber.
      name: "Maxed",
      render: () => (
        <Bar>
          <SpendBar bidsLeft={0} spentSantim={MAX} maxSpendSantim={MAX} />
        </Bar>
      ),
      check: (page) => spendBar(page, "bg-outbid", null),
    },
    {
      // C11: today ETB 246 of ETB 300 (82 %) — the amber today line.
      name: "NearLimit",
      render: () => (
        <Bar>
          <SpendBar
            bidsLeft={6}
            spentSantim={2800}
            maxSpendSantim={MAX}
            today={{ spentSantim: 24600, limitSantim: LIMIT }}
          />
        </Bar>
      ),
      check: (page) => spendBar(page, "bg-indigo", "near"),
    },
    {
      // C9c: today at the limit — red.
      name: "AtLimit",
      render: () => (
        <Bar>
          <SpendBar
            bidsLeft={5}
            spentSantim={3800}
            maxSpendSantim={MAX}
            today={{ spentSantim: LIMIT, limitSantim: LIMIT }}
          />
        </Bar>
      ),
      check: (page) => spendBar(page, "bg-indigo", "at"),
    },
  ]);
});
