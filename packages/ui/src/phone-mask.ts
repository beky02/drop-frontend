/** The mask's dot (`+251 9•• ••• •42`, design-spec §8.4). */
const DOT = "•";
/** A leading country code, or the national trunk 0, before the 9 national digits. */
const PREFIX = /^\s*(?:\+?251|0)/u;
/** The national digits a mask shows: the first and the last two (`9`, `42`). */
const MAX_NATIONAL_DIGITS = 3;

/**
 * Another user's phone number as the feed may show it (CLAUDE.md rule 9): the API's `phoneMask` exactly as given, with
 * no-break spaces so it never splits across lines — or `null` (the caller shows "Verified telebirr user · number
 * hidden") when there is none or it doesn't look masked: no mask dot, or, after the country code, more numerals of any
 * kind (`\p{N}`: Ethiopic numerals and superscripts too) than the 3 a mask keeps. Defence in depth: if the API ever
 * sent a full or badly masked number, the row hides it rather than show it. `packages/ui` never masks a number itself
 * (the server does; core-ts `maskMsisdn` is for the user's own).
 */
export function shownMask(phoneMask: string | null | undefined): string | null {
  if (!phoneMask || !phoneMask.includes(DOT)) return null;
  const national = phoneMask.replace(PREFIX, "");
  if ((national.match(/\p{N}/gu) ?? []).length > MAX_NATIONAL_DIGITS) return null;
  return phoneMask.replaceAll(" ", " ");
}
