// Money is integer santim everywhere (1 ETB = 100 santim, CLAUDE.md rule 3); this is the one place it becomes
// text, at render. Integer arithmetic only: no floats, no toFixed.
import { assertSafeInteger } from "./guards";

export type MoneyLocale = "am" | "en";

/** Both languages write amounts the same way in the design copy: `ETB 1,250`. */
const SEPARATORS: Record<MoneyLocale, { group: string; decimal: string }> = {
  am: { group: ",", decimal: "." },
  en: { group: ",", decimal: "." },
};

/** U+2212, as in the F1 ledger rows ("−ETB 8"). */
const MINUS = "−";

/**
 * `ETB 1,250` from `125000` santim: whole birr without decimals, otherwise two (`ETB 1,250.50`); a debit reads
 * `−ETB 8`. Throws on a non-integer or unsafe amount rather than show a wrong one.
 */
export function formatEtb(santim: number, locale: MoneyLocale): string {
  assertSafeInteger("santim", santim);
  // Only am and en have messages; a contract locale like "om" must be mapped by the caller (F02b), not guessed.
  const separators = Object.hasOwn(SEPARATORS, locale) ? SEPARATORS[locale] : undefined;
  if (!separators)
    throw new RangeError(`formatEtb has no format for locale ${JSON.stringify(locale)}`);
  const { group, decimal } = separators;
  const abs = Math.abs(santim);
  const cents = abs % 100;
  const birr = (abs - cents) / 100; // exact: abs − cents is a multiple of 100
  const grouped = String(birr).replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const amount = cents === 0 ? grouped : `${grouped}${decimal}${String(cents).padStart(2, "0")}`;
  return `${santim < 0 ? MINUS : ""}ETB ${amount}`;
}
