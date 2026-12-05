// The phone's zone here is neither Addis nor UTC (review S1/Q8): a regression to the device's own calendar day fails on
// every machine, this one (on Addis time) included. Node applies a TZ change at once.
process.env.TZ = "America/Los_Angeles";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ALL_NAMESPACES } from "./all-messages";
import { useDateLine, useDayWord } from "./format";
import type { Locale } from "./provider";
import { I18nProvider } from "./provider";

function Line({ iso, now, ethiopian }: { iso: string; now: string; ethiopian?: boolean }) {
  const dateLine = useDateLine();
  return <p>{dateLine(iso, Date.parse(now), { ethiopian })}</p>;
}

const line = (iso: string, now: string, locale: Locale = "en", ethiopian = false) => {
  const { unmount } = render(
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      <Line iso={iso} now={now} ethiopian={ethiopian} />
    </I18nProvider>,
  );
  const text = screen.getByRole("paragraph").textContent;
  unmount();
  return text;
};

// 26 Nov 2026, noon in Addis (UTC+3).
const NOW = "2026-11-26T09:00:00Z";

describe("dateLine (F24a, 05-design-system §7.8)", () => {
  it("Today, Tomorrow and Yesterday against the given now, with the 12-hour time", () => {
    expect(line("2026-11-26T17:30:00Z", NOW)).toBe("Today, 8:30\u00a0PM");
    expect(line("2026-11-27T16:30:00Z", NOW)).toBe("Tomorrow, 7:30\u00a0PM");
    expect(line("2026-11-25T18:14:00Z", NOW)).toBe("Yesterday, 9:14\u00a0PM");
  });

  it("any other day is the date", () => {
    expect(line("2026-11-29T17:00:00Z", NOW)).toBe("Nov 29, 8:00\u00a0PM");
  });

  it("in Addis time, not the phone's zone or UTC: 11 PM on the 26th is yesterday at 1:30\u00a0AM on the 27th", () => {
    // In UTC both are on the 26th ("Today"); in Addis the drop was yesterday.
    expect(line("2026-11-26T20:00:00Z", "2026-11-26T22:30:00Z")).toBe("Yesterday, 11:00\u00a0PM");
    // And 1 AM Addis on the 27th, seen at noon Addis on the 26th, is tomorrow (UTC: still the 26th).
    expect(line("2026-11-26T22:00:00Z", NOW)).toBe("Tomorrow, 1:00\u00a0AM");
  });

  it("adds the Ethiopian date when asked, in Addis's calendar day", () => {
    expect(line("2026-11-27T16:30:00Z", NOW, "en", true)).toBe(
      "Tomorrow, 7:30\u00a0PM · Hidar 18, 2019 E.C.",
    );
    expect(line("2026-11-26T22:00:00Z", NOW, "en", true)).toBe(
      "Tomorrow, 1:00\u00a0AM · Hidar 18, 2019 E.C.",
    );
  });

  it("the time never leaves its AM/PM at a line's end: a no-break space after its digits, en and am (F42, F12d Q5)", () => {
    for (const locale of ["en", "am"] as const) {
      const text = line("2026-11-27T16:30:00Z", NOW, locale, true);
      expect(text, locale).toMatch(/7:30\u00a0\S/);
      expect(text, locale).not.toMatch(/7:30 /);
    }
  });

  it("Amharic: the relative word, the time and the Ethiopian date in Amharic, year never grouped", () => {
    const am = line("2026-11-27T16:30:00Z", NOW, "am", true);
    expect(am).toMatch(/^ነገ 7:30\u00a0.+ · ኅዳር 18 ቀን 2019 ዓ\.ም\.$/);
    expect(line("2026-11-26T17:30:00Z", NOW, "am")).toMatch(/^ዛሬ 8:30\u00a0/);
    expect(line("2026-11-25T18:14:00Z", NOW, "am")).toMatch(/^ትላንት 9:14\u00a0/);
  });
});

function Day({ iso, now }: { iso: string; now: string }) {
  const dayWord = useDayWord();
  return <p>{dayWord(iso, Date.parse(now))}</p>;
}

const day = (iso: string, now: string, locale: Locale = "en") => {
  const { unmount } = render(
    <I18nProvider messages={ALL_NAMESPACES} locale={locale}>
      <Day iso={iso} now={now} />
    </I18nProvider>,
  );
  const text = screen.getByRole("paragraph").textContent;
  unmount();
  return text;
};

describe("dayWord (F77, the row card's day tag)", () => {
  it("Today and Tomorrow in Addis time, the weekday within the week ahead, else the date", () => {
    expect(day("2026-11-26T17:30:00Z", NOW)).toBe("Today");
    // 00:30 on the 27th in Addis, still the 26th in UTC and on the phone.
    expect(day("2026-11-26T21:30:00Z", NOW)).toBe("Tomorrow");
    expect(day("2026-11-28T17:00:00Z", NOW)).toBe("Sat");
    expect(day("2026-12-05T17:00:00Z", NOW)).toBe("Dec 5");
  });

  it("speaks Amharic", () => {
    expect(day("2026-11-27T16:30:00Z", NOW, "am")).toBe(
      line("2026-11-27T16:30:00Z", NOW, "am")!.split(" ")[0],
    );
  });
});
