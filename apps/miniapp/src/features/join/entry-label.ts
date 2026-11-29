// A free entry says Free wherever its fee shows, never "ETB 0" (the owner, 29 Nov 2026; F12c): Detail's bar and cost
// line, the join sheet, its toast, You're in and the waiting room. The lines: docs/tasks/F12c/free-entry-lines.md.

/** Free only by the server's own figure: exactly 0 santim (`entryFeeSantim`, or `entryPaidSantim` after the join). */
export const isFreeEntry = (santim: number | null | undefined): boolean => santim === 0;
