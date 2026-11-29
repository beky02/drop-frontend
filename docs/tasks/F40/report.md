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
| `e2e/back.spec.ts` (static mock build) | PASS 22 (2.6 s each at most) |

## Tests proven
| test | what was broken |
|---|---|
| back.spec: the 9 wrong table rows, Detail → room / Help, two steps deep | Back always taking its fallback (the old behaviour): all red; the 3 right rows, the story and the 5 fallbacks stay green |
| back.spec "after a join, Back from You're in lands on Detail without the join sheet" | the join's push without `dropSheetFromUrl()`: red |
| lib/back.test (12) | six breaks, each red: the start counted as behind (6 red), a reload's stamp ignored, a replace moving on, an unstamped entry counted, `//host` allowed as a fallback (2), the sheet kept in the URL |
