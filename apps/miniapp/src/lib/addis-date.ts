"use client";

// One way to write an Addis day (`YYYY-MM-DD`) in a line: I2's "The hash of {date}" (F34b) and I5's report row (F34c).
import { toEthiopian } from "@drop/core-ts";
import { useFormatDate, useLocale, useT } from "@drop/i18n";

/** An Addis `YYYY-MM-DD` as "Nov 28" in en, the Ethiopian month and day in am (as H2's days, F34a). */
export function useAddisDate() {
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  return (key: string) => {
    // Noon in Addis: the same calendar day whatever the formatter's zone.
    const noon = `${key}T09:00:00.000Z`;
    if (locale !== "am") return formatDate(noon, "day");
    const [year, month, day] = key.split("-").map(Number) as [number, number, number];
    const eth = toEthiopian({ year, month, day });
    return `${common(`ethMonth.${eth.month}` as "ethMonth.1")} ${eth.day}`;
  };
}
