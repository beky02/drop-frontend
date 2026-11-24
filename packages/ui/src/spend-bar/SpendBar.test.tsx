import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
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
