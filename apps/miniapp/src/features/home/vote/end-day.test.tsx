// The phone's zone here is neither Addis nor UTC — but set inside the file it reaches Intl only where vitest started with
// another zone: on a machine set to Addis time the zone cases prove something only with `TZ=America/Los_Angeles` set when
// vitest starts (review Q2; a runner setting, a follow-up).
process.env.TZ = "America/Los_Angeles";

import { I18nProvider, type Locale } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useEndDay } from "./end-day";

function Day({ iso, now }: { iso: string; now: string }) {
  const endDay = useEndDay();
  return <p>{endDay(iso, Date.parse(now))}</p>;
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

// Thursday 26 Nov 2026, noon in Addis (UTC+3).
const NOW = "2026-11-26T09:00:00Z";

describe("useEndDay (F81 plan D5): voting ends {day}", () => {
  it("the long weekday within the next 6 Addis days, today included; else the date", () => {
    expect(day("2026-11-26T20:00:00Z", NOW)).toBe("Thursday"); // tonight
    // 00:30 on Sunday 29 Nov in Addis, still Saturday in UTC and on the phone.
    expect(day("2026-11-28T21:30:00Z", NOW)).toBe("Sunday");
    expect(day("2026-12-02T12:00:00Z", NOW)).toBe("Wednesday"); // 6 days on
    expect(day("2026-12-03T12:00:00Z", NOW)).toBe("Dec 3"); // a week on: the weekday would mislead
    // 00:30 on Thursday 3 Dec in Addis is a week on (the date), though only 6 days on the phone's calendar.
    expect(day("2026-12-02T21:30:00Z", NOW)).toBe("Dec 3");
  });

  it("speaks Amharic (Intl's weekday names)", () => {
    const sunday = day("2026-11-29T09:00:00Z", NOW, "am");
    expect(sunday).toBe(
      new Intl.DateTimeFormat("am", { weekday: "long", timeZone: "Africa/Addis_Ababa" }).format(
        Date.parse("2026-11-29T09:00:00Z"),
      ),
    );
    expect(sunday).toMatch(/\p{Script=Ethiopic}/u);
  });
});
