# F40 report: Back goes where you came from

## Review brief
- **What changed:** `apps/miniapp/src/lib/back.tsx` (new) records the app's own history entries: it wraps
  `history.pushState`/`replaceState` once, stamps each entry it writes with its place in this visit (beside the
  router's state, kept), and reads the place back on `popstate`; the visit's first entry (a reload too) starts the count.
  `useBack(fallback)`: this visit's previous page → `router.back()`, else `router.replace(fallback)` (an in-app path
  only, `isInAppPath`). `BackLink` carries it: the kit BackBar's `Link` on ten screens, and the room bar, the room's
  shell, the waiting room, limits, the practice tour and Detail's own back links; the story's Close calls `useBack`.
  The join's push takes `?sheet=` out of the URL first (`dropSheetFromUrl`). `app/layout.tsx` mounts the record.
- **Where the risk is:** wrapping `history` beside Next 16's own patch (plan D1: it calls through either order; a
  write without a URL isn't followed); Back never goes to data or outside the app (security); lane A's F12 is in the
  same screens (only their back controls changed).
- **Decided:** the PM's brief and spec (fallback = today's fixed path; login keeps its fixed backs; no `history.length`).
- **Not done:** the `?id=` fallback's removal; F39 (paused at 7685568).

## Automated gate
| check | result |
|---|---|
| `pnpm check` | PASS |
| `e2e/back.spec.ts` (static mock build) | PASS 24 after the review fixes (the live join and the signed-out deep link added) |
| `pnpm build`, `pnpm size` | PASS: every route under 290 kB, the largest `/drop/live` 283.66 kB; the record adds about 1 kB to each page |
| **final `pnpm verify`** (main 2edc59c merged, F12a in, under the lock) | **PASS first try** at 05b6fe8: check, build, size, live 31, static 904, dev 2, none flaky |

## Tests proven
| test | what was broken |
|---|---|
| back.spec: the 9 wrong table rows, Detail → room / Help, two steps deep | Back always taking its fallback (the old behaviour): all red; the 3 right rows, the story and the 5 fallbacks stay green |
| back.spec "after a join, Back from You're in lands on Detail without the join sheet" | the join's push without `dropSheetFromUrl()`: red |
| lib/back.test "a sign-in page is never a page to go back to …" (review Q1) | the sign-in rule removed: red |
| lib/back.test "an entry the app didn't write … a new count starts there" (review Q2) | an unstamped entry poisoning the count (−∞): red |
| lib/back.test "a push the browser refused …" (review SEC1) | the place counted before the push: red (written first, then fixed) |
| lib/back.test "a path that starts with // stays this page's" (review SEC2) | the path string instead of the whole URL: red (written first, then fixed) |
| lib/back.test (12) | six breaks, each red: the start counted as behind (6 red), a reload's stamp ignored, a replace moving on, an unstamped entry counted, `//host` allowed as a fallback (2), the sheet kept in the URL |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | `e2e/back.spec.ts` PASS 24: the 12 table rows (9 wrong, 3 right), Detail → room / Help, the story's Close, two steps deep; the 5 fallbacks in the page's place and a reload; the join and the live join (no sheet on Back); a signed-out deep link through sign-in (one Back). Red on the old behaviour (Tests proven) |
| 2 | MET | `lib/back.test.tsx` PASS 15: the record (push, replace, a reload, a foreign entry behind the start, a refused push, the sign-in pages), `useBack` (back, the fallback in place, a modified click left alone, a refused fallback), `isInAppPath`, `dropSheetFromUrl` (and a `//` path) |
| 3 | MET (the PM's walk after the merge) | the final `pnpm verify` above |

## Screens
No visual change: the back controls keep their look and `href` (the fallback); only what a tap does changed.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | the sign-in pages counted as pages to go back to: after a signed-out deep link and sign-in, Back bounced through the phone step and Welcome (3 taps, the room remounted each time) | fixed in dee40fc: each place remembers its path; a sign-in page behind the page is never gone back to; unit test red then green, e2e "signed out, a link to the room, sign in" |
| SEC1 | security | MINOR | the place counted before the push: a refused or dropped push faked a page behind | fixed in dee40fc: counted after the push; `canGoBack` reads the entry's own stamp; test red then green |
| SEC2 | security | MINOR | the sheet removal wrote a path: one starting with `//` reads as another host (a SecurityError after a paid join) | fixed in dee40fc: the whole URL; test red then green |
| Q2 | quality | MINOR | an unstamped entry (a fragment) poisoned the count for the rest of the visit | fixed in dee40fc: a new count starts there; test red then green |
| Q3 | quality | MINOR | installed during render, with a wrong reason in its comment | fixed in dee40fc: a layout effect, the comment corrected |
| Q4 / S3 | quality, spec | MINOR | the join test asserted no dialog before Detail drew; no live-join case | fixed in dee40fc: waits for Detail's heading; the live join → room → Back test |
| Q5 | quality | MINOR | the unit tests shared state and were weaker than their names | fixed in dee40fc: `restart()` for each, a foreign entry behind the start, the modified click's default checked |
| S1 | spec | MINOR | README's F40 row says in_progress | rejected: lane mode, the PM keeps the README table |
| S2 | spec | MINOR | the report lacked the verify row and sections | fixed (this report) |

Notes: You're in's Close still goes Home (a Close on a finished page, not a Back; not in the spec). `BackLink` doesn't
prefetch its fallback (Detail → Home used to); a tap that goes back reads the router's cache. The review fixes weren't
re-reviewed (one pass).

## Gaps
- The telebirr WebView's own history isn't simulated: the e2e proves Back never goes to an entry the app didn't write
  (a host entry behind the visit's start, unit test); a real device walk is F12's.
- `dropSheetFromUrl` leaves the router's internal URL with `?sheet=` until the push that always follows it (both
  callers push at once).

## What changed
- Back goes where the user came from in this visit, else to the screen's fallback in its place; never out of the app
  (`lib/back.tsx`, mounted in `app/layout.tsx`).
- Every routed back control uses it (`BackLink` on ten BackBars and six own back links, the story's Close); the login
  keeps its fixed backs.
- A join (and a live join) leaves no sheet behind for Back.
- `e2e/back.spec.ts` walks the owner's table; `lib/back.test.tsx` holds the record's rules.

## Deviations from the design
None (no visual change).

## Contract requests
None.

## Follow-ups
- You're in's Close could go back too (not in the spec; the owner's call).
