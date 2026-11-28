# F27c report: You're in (C4) and the real-backend join flow

## Review brief
- **C4 You're in** (`apps/miniapp/src/features/join/joined-screen.tsx`, `app/drop/joined/page.tsx`).
  - It decides only on reads that landed after it opened (plan D2): `dropMe` and `wallet` use `refetchOnMount:
    "always"` and count only through `answeredHere()` (`isFetchedAfterMount && !isError`).
  - "You're in!" and the entry paid (`entryPaidSantim`) wait for `GET /drops/{id}/me`; the balance waits for
    `GET /wallet`. There is no arithmetic on amounts.
  - The sub is `join.joined.doneSub` with `smsReminders` on, else "The drop starts {when}." (D1).
  - Redirects (D3): not joined or signed out → Detail; LIVE/PAUSED → `/drop/live/?id=`; ended → Detail.
  - Starts-in runs on core-ts `remainingMs` with `useLiveDrop(id, { lifecycleOnly: true })`'s offset, on the shared
    ticker. The socket's start, end or move re-reads the drop (Detail's pattern).
- **Wiring:** pay success in `features/drop/drop-detail.tsx` → `dropHref("/drop/joined", drop)`. `routes.ts` row
  (`headingKey: detail.title`, D4). `page-messages.ts` `joined: { join, detail }`.
- **Copy:** `join.joined.*` in en and am. The money lines are pasted by script from money-copy.md (`paidL`/`balNow`
  existing, `doneSub` approved); the rest come from the handoff's `join` namespace.
- **Tests:**
  - unit: `joined-screen.test.tsx` (AC 2);
  - e2e: `e2e/detail.spec.ts` + `e2e/detail.ts` `joined-sms-{off,on}` (AC 1);
  - `e2e/live-demo.spec.ts` (**lane A's file**): the journey goes through C4;
  - the smoke `e2e/live-backend.smoke.ts`: the app's join, then the API replays the app's key.
- **Where the risk is:** a stale balance or a stale "not joined" from the pre-join cache, and the tracked-props
  re-render (fixed during the build: see Tests proven).
- **Deliberately not done:** the moved line on C4 (D9), the share sheet (F31), "Today" mid-sentence (`format.ts`,
  outside owns), and the live smoke run (drop-backend's API is down).

## Self-review
- **Server is right:** "You're in!", the entry paid and the redirect wait for a `dropMe` read that landed after C4
  opened. The balance waits for a wallet read made after it opened. Nothing is patched; C4 adds no invalidation (the
  join's own stays F27a's).
- **Money:** integer santim, formatted only by `useFormatEtb()` at render. There is no arithmetic on amounts in the
  app (the smoke's `/ 100` builds expected text only).
- **Clock:** core-ts `remainingMs` and `serverNowMs` with the pong offset, on `useNow` (250 ms for the boxes, 1 s for
  the date lines). There is no `setInterval` and no `Date.now()` in core-ts.
- **Idempotency:** C4 has no chargeable action. The smoke asserts the app's key is a v4 UUID and replays it via the
  API: the stored 201 comes back and nothing more is charged.
- **New values:** `entryPaidSantim` is shown only in "Entry paid", the fresh `balanceSantim` only in "Balance now".
- **Async tests:** every assertion waits for its data (`run(300)` after the held answer is released, Playwright
  `expect` polling).
- **Static export:** `page.tsx` is a server component; `useSearchParams` runs only inside `<Suspense>`
  (`useDropId`). The live build writes `drop/joined/index.html`.
- **Boundaries and privacy:** no phone numbers. C4 imports `features/drop/use-share` (same app), not the join sheet
  or `use-join` (bundle).
- **Copy:** all strings go through `join.joined.*`, `common.close` and `detail.*`, in en and am. No banned words.
  `join.notCharged` doesn't ship.
- **Screens:** joined-sms-{off,on}-{en,am}, route-drop-joined-{en,am}.
- **Docs:** the plan's Files list matches the diff (plus `report.md`).

## Automated gate (lean, before review; commit `2ae1301` + `70092d6`)
| check | result | command |
| --- | --- | --- |
| check | PASS (miniapp 1,319 tests in 78 files; root 181 in 10; i18n, contracts, format, static-export source) | `pnpm check` |
| build (live) | PASS: the static export OK, no MSW in `out/` | `pnpm build` |
| size-limit | PASS 36/36: `/drop/joined` 266.75 kB (placeholder before: 257.25), `/drop` 278.42 kB (F27b: 277.81), the largest route `/drop/live` 285.92 kB | `pnpm size` |
| area e2e (mock build) | PASS 199/199: detail, routes, messages, drop-code | `playwright test --project=static e2e/detail.spec.ts e2e/routes.spec.ts e2e/messages.spec.ts e2e/drop-code.spec.ts` |
| demo journey | PASS (2.3 min) | `playwright test --project=static e2e/live-demo.spec.ts --grep "demo journey"` |

## Tests proven
Each new test was green, then failed with the behaviour broken once, then green again once restored:
- "the balance is a wallet read made after You're in opened, never the cached one": balance from `wallet.data` without
  `answeredHere`. Fails: ETB 85 shows while the read is held.
- "entry paid is the server's (`entryPaidSantim`), not the drop's fee": `etb(drop.entryFeeSantim)`. Fails.
- "the SMS line only with drop alerts on…" / "with drop alerts off…": `smsReminders` inverted. Both fail.
- "a cached `isRegistered: false` from before the join doesn't bounce a joiner…": `joined = mine.data`. Fails: the
  stale "not joined" redirects.
- "not joined → back to Detail…": the not-joined branch dropped. Fails.
- "a drop that is already running goes to the room": the running check set to `false`. Fails.
- `drop-detail.test.tsx` "…a pay join lands on You're in (C4, F27c)": `router.push(links.wait)` restored. Fails.
- Found while building: the first version of the "answered here" check read `dataUpdateCount` from the cache and
  short-circuited before reading `data`. TanStack re-renders only on the fields a render reads, so a fresh answer never
  re-rendered: the stale-cache test caught it (You're in never showed). `answeredHere()` now reads
  `isFetchedAfterMount`, `isError` and `data` on every render.

## Screens
| frame | state | am | en | matches the frame? |
| --- | --- | --- | --- | --- |
| V2Joined | SMS off (`joined-sms-off`) | ✓ | ✓ | yes; the sub is "The drop starts {when}." (D1); no reminder chips (O21) |
| V2Joined | SMS on (`joined-sms-on`) | ✓ | ✓ | yes; the sub is `doneSub` (D1) |
| — (D4) | not available (`route-drop-joined`) | ✓ | ✓ | Detail's not-found pattern, the sr-only "Drop details" h1 |
