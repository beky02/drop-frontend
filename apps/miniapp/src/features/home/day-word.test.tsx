// The phone's zone here is neither Addis nor UTC: a regression to the device's own calendar day fails on every machine.
process.env.TZ = "America/Los_Angeles";

import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDayWord } from "./day-word";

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

// 26 Nov 2026, noon in Addis (UTC+3).
const NOW = "2026-11-26T09:00:00Z";

describe("dayWord (F77, the row card's day tag)", () => {
  it("Today and Tomorrow in Addis time, the weekday within the week ahead, else the date", () => {
    expect(day("2026-11-26T17:30:00Z", NOW)).toBe("Today");
    // 00:30 on the 27th in Addis, still the 26th in UTC and on the phone.
    expect(day("2026-11-26T21:30:00Z", NOW)).toBe("Tomorrow");
    expect(day("2026-11-25T18:00:00Z", NOW)).toBe("Yesterday");
    expect(day("2026-11-28T17:00:00Z", NOW)).toBe("Sat");
    expect(day("2026-12-05T17:00:00Z", NOW)).toBe("Dec 5");
  });

  it("speaks Amharic", () => {
    expect(day("2026-11-27T16:30:00Z", NOW, "am")).toBe("ነገ");
  });
});
