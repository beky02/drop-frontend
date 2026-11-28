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
const clock = (props: { remainingMs: number; stale?: boolean; paused?: boolean }) =>
  render(
    <I18nProvider {...rootCopy(copy)} locale="en">
      <PageCopy copy={copy}>
        <BidBar
          stale={false}
          phaseKind="LAST"
          resetS={10}
          button={{ state: "back", feeSantim: 1000, bidNumber: 5 }}
          hint={null}
          spend={null}
          onBid={() => {}}
          {...props}
        />
      </PageCopy>
    </I18nProvider>,
  );
const pulses = () => document.querySelector("[data-pulse]") !== null;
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

describe("BidBar's clock pulse (F28b AC3, review L2/Q7/S3)", () => {
  it.each([
    [10_000, true],
    [10_001, false],
    [1, true],
    [0, false],
  ])("%s ms left: pulses %s", (remainingMs, expected) => {
    clock({ remainingMs });
    expect(pulses()).toBe(expected);
  });

  it("not while the clock is stale (reconnecting) or the drop is paused (the clock stopped)", () => {
    clock({ remainingMs: 7_000, stale: true });
    expect(pulses()).toBe(false);
    document.body.innerHTML = "";
    clock({ remainingMs: 7_000, paused: true });
    expect(pulses()).toBe(false);
  });
});
