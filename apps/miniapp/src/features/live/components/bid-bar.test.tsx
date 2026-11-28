// The bid bar's today line (safer play on; 04-screens F1's near limit): the server's spend against the daily limit,
// amber when near, red at it, nothing without one.
import { I18nProvider } from "@drop/i18n";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { PageCopy, rootCopy } from "../../../test/copy";
import type { RoomToday } from "../room-state";
import { BidBar } from "./bid-bar";

const copy = PAGE_MESSAGES.live;
const bar = (today: RoomToday | null, locale: "en" | "am" = "en") =>
  render(
    <I18nProvider {...rootCopy(copy)} locale={locale}>
      <PageCopy copy={copy}>
        <BidBar
          remainingMs={47_000}
          stale={false}
          phaseKind="HOT"
          resetS={60}
          button={{ state: "back", feeSantim: 1000, bidNumber: 5 }}
          hint={null}
          spend={{ bidsLeft: 6, maxBids: 10, spentSantim: 2800, maxSpendSantim: 16800 }}
          today={today}
          onBid={() => {}}
        />
      </PageCopy>
    </I18nProvider>,
  );
const line = () => document.querySelector<HTMLElement>("[data-today]");

describe("BidBar's today line", () => {
  it("near: the server's spend of the daily limit, in amber", () => {
    bar({ spentSantim: 24_600, limitSantim: 30_000, level: "near" });
    expect(line()).toHaveAttribute("data-today", "near");
    expect(line()!.textContent!.replace(/\s/g, " ")).toBe("Today ETB 246 of your ETB 300 limit");
    expect(line()).toHaveClass("text-amber-text");
  });

  it("at the limit: red", () => {
    bar({ spentSantim: 30_000, limitSantim: 30_000, level: "at" });
    expect(line()).toHaveAttribute("data-today", "at");
    expect(line()).toHaveClass("text-red-text");
  });

  it("Amharic: the same amounts in the am line", () => {
    bar({ spentSantim: 24_600, limitSantim: 30_000, level: "near" }, "am");
    expect(line()!.textContent!.replace(/\s/g, " ")).toBe("ዛሬ ETB 246 ከETB 300 ገደብዎ");
  });

  it("none: no line", () => {
    bar(null);
    expect(line()).toBeNull();
  });
});
