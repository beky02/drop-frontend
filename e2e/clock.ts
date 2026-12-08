/**
 * Noon today in Addis Ababa (UTC+3, no daylight saving). Some mock fixtures place drops relative to now: the TV drop
 * starts "tonight". So specs that need a fixed time of day pin the page's clock here.
 * - F42: H2's day folds in `wallet.spec.ts`.
 * - F96: `back.spec.ts`'s F58 tests. After ~19:30 Addis the TV drop started after midnight, and phone `/drops/` had no
 *   Join card.
 */
export const addisNoon = () =>
  new Date(`${new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)}T09:00:00Z`);
