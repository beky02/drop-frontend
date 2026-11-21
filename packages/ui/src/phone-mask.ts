/** The mask's dot (`+251 9•• ••• •42`, design-spec §8.4). */
const DOT = "•";
/** The digits a mask shows: the country code, the first national digit and the last two (251 + 9 + 42). */
const MAX_DIGITS = 6;

/**
 * Another user's phone number as the feed and leader rows may show it (CLAUDE.md rule 9): the API's `phoneMask`
 * exactly as given, with no-break spaces so it never splits across lines — or `null` (the caller shows "Verified
 * telebirr user · number hidden") when there is none or it doesn't look masked: no mask dot, or more digits than a
 * mask shows. Defence in depth: if the API ever sent a full number, the row hides it rather than show it.
 * `packages/ui` never masks a number itself (the server does; core-ts `maskMsisdn` is for the user's own).
 */
export function shownMask(phoneMask: string | null | undefined): string | null {
  if (!phoneMask || !phoneMask.includes(DOT)) return null;
  if ((phoneMask.match(/\p{Nd}/gu) ?? []).length > MAX_DIGITS) return null;
  return phoneMask.replaceAll(" ", " ");
}
