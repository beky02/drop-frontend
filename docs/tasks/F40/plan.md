# F40 plan: Back goes where you came from

auto-approved (chain and lane mode; lean, the PM's brief of 29 Nov 2026: the spec is the scope, so no lead scope pass)

## Understanding
Every in-app Back was a fixed path, so Back went to that page whatever the user came from (11 wrong trips in the
PM's table). Back must go to the previous page when it was reached inside the app in this visit, and to today's fixed
path (the fallback) otherwise: a deep or shared link, a reload, a notification from outside. It must never leave the
app, the login keeps its fixed backs, and a join never brings its sheet back.

## Doc conflicts and decisions
- **D1 The record:** the app wraps `history.pushState` / `replaceState` once (`lib/back.tsx`) and stamps each entry it
  writes with its place in this visit (`__dropBack`, beside the router's `__NA` and tree, which it keeps); a `popstate`
  reads the place back. The visit's first entry (a reload included) is place 0 for that visit: `canGoBack` is "the
  place is past the start", never `history.length` (the telebirr host's pages count there). Next 16's router patches
  the same two functions and calls through whichever was installed first (checked in `app-router.js`), so either
  order chains; a write without a URL isn't followed by the router.
- **D2 Back's two ways:** an in-app page behind → `router.back()`; none → `router.replace(fallback)`: the fallback
  takes the page's place, so the browser's back doesn't return to the page opened first. A modified click (a new tab)
  is the browser's. The control keeps the fallback as its `href`.
- **D3 One control:** `BackLink` (`next/link` + `useBack(href)`) is the kit BackBar's `Link` and the screens' own back
  links; the kit is unchanged (its `Link` is only the back link). The story's Close calls `useBack("/")`.
- **D4 No sheet comes back:** the join's push (You're in, or the room for a live join) first takes `?sheet=` out of the
  URL in place (`dropSheetFromUrl`, a `replaceState` that keeps the router's state), so Back lands on Detail without
  the sheet. The other sheets open and close by `replace` with no push from them.
- **D5 The practice tour's steps** go back through history too (a fixed previous step would loop: Me → step 1 → 2 →
  Back → 1 → Back → 2); their fixed previous step is the fallback.
- Kept: the login's fixed backs (`auth-top-bar.tsx`, 03-flows §1b); V1's unrouted `detail-screen.tsx`.

## Design
`apps/miniapp/src/lib/back.tsx`: `createBackHistory(win)`, the app's one record `backHistory()` (installed while the
root layout renders, `<BackHistoryRecord />`, before any screen's first effect), `useBack(fallback)`, `BackLink`,
`isInAppPath` (one leading slash, never `//host`, a backslash or a space: a fallback is never a URL from data),
`dropSheetFromUrl()`.

## Files
- `apps/miniapp/src/lib/back.tsx`, `back.test.tsx` (new); `apps/miniapp/app/layout.tsx` (mounts the record).
- BackBar callers (`Link={BackLink}`): `features/{bid-log/bid-log-screen,claim/claim-route,fairness/fairness-screen,
  help/help-screen,how/how-screen,my-drops/my-drops-screen,notifications/notifications-screen,result/result-screen,
  transactions/transactions-screen,wallet/wallet-screen}.tsx`.
- The screens' own back links (`BackLink`): `features/live/components/room-bar.tsx`, `features/live/room-screen.tsx`
  (RoomShell's back only), `features/wait/wait-screen.tsx`, `features/limits/limits-screen.tsx`,
  `features/practice/tour-screen.tsx`, `features/drop/drop-detail.tsx` (DetailBack, and `goOn`'s `dropSheetFromUrl()`).
- `features/story/story-screen.tsx` (Close) and its test (`story.test.tsx`: the record instead of `history.length`).
- `e2e/back.spec.ts` (new).
- **Lane A (F12) overlap:** `room-screen.tsx`, `drop-detail.tsx` and the area screens are in F12's globs; only their back
  control (and the join's push) changed here. `main` is merged before the final verify.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/back.spec.ts`: 12 table rows (9 wrong ones and 3 right, one test each), Detail → room / Help, the story's Close, two steps deep; 5 fallbacks and a reload; the join (no sheet on Back) |
| 2 | `lib/back.test.tsx`: the record (push, replace, a reload, an entry from before the app), `useBack` (back, the fallback in place, a modified click, a refused fallback), `isInAppPath`, `dropSheetFromUrl` |
| 3 | the final `pnpm verify`; the PM's walk after the merge |

## Risks
- **Security:** Back never navigates to data: `router.back()` only when the entry behind is this visit's, else a
  literal in-app fallback (`isInAppPath`, thrown on anything else).
- **Router:** wrapping `history` beside Next's own patch (D1); the e2e runs on the real static build.
- **Android hardware Back:** the browser's own; unchanged.

## Out of scope
New screens or copy; the `?id=` fallback's removal; F39 (paused at 7685568 on `task/F39-release-gaps`).
