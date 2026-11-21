/**
 * A formatted amount that never splits across lines: "ETB 10", not "ETB" at the end of one line and "10" on the next
 * (design-match D2, Amharic C9a at 360 px). For amounts inside wrapping text; a one-line button label doesn't need it.
 */
export function noBreak(text: string): string {
  return text.replaceAll(" ", " ");
}
