// Where a guest's sign-in goes from Home (F77 plan D13): today's A1 (`/welcome/`), with `next` when there is somewhere
// to come back to (a card's Join: that drop's join sheet). F79's sign-in sheet replaces A1; its switch is this one place.

/** A1, with `next` (one of the app's own paths, `safeNext` checks it again on arrival) when given. */
export function signInHref(next?: string | null): `/${string}` {
  return next ? `/welcome/?next=${encodeURIComponent(next)}` : "/welcome/";
}
