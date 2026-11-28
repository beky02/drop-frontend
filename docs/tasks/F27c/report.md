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

## Review findings
Panel on `70092d6`. Verdicts:
- contract-keeper PASS;
- design-match PASS;
- money-reviewer PASS;
- spec-verifier PASS;
- quality-reviewer FAIL (2 MAJOR);
- live-clock-reviewer FAIL (1 MAJOR).

Every MAJOR is fixed in `cabf796`, with a test that fails without the fix (Tests proven, below). None was a BLOCKER, so none is re-reviewed.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| Q1 | quality (+ live-clock L3) | MAJOR | a refetch that fails after C4 showed (focus, the socket's re-read) replaced it with an error, or the balance with the shimmer | fixed in `cabf796`: `useAnsweredHere` latches a read made here; read states only with nothing to show |
| Q2 | quality (+ money M1, contract note) | MAJOR | a failed wallet read left "Balance now" loading for good | fixed in `cabf796`: Try again (`common.tryAgain`), never the cached balance |
| L1 | live-clock | MAJOR | no test drove the socket: start → re-read → room, or Starts-in on the pong offset | fixed in `cabf796`: Detail's L4/L2 tests ported |
| L2 | live-clock | MINOR | a lagging REST read at the start left C4 at 0:00 | fixed in `cabf796`: the socket's LIVE/PAUSED goes to the room |
| Q3 | quality (+ spec S2) | MINOR | the plan claimed unit tests for branches that had none | fixed in `cabf796`: signed out, ended, offline, G3 tests; the plan's row corrected |
| Q4 | quality | MINOR | the Detail redirect could replace twice (`?id=` then `?code=`) | fixed in `cabf796`: waits for the drop's read, once per target |
| Q5 | quality | MINOR | the entry-paid assertion matched substrings | fixed in `cabf796`: exact text |
| Q6 | quality | MINOR | C4's Page/Loading/NotFound copy Detail's | follow-up: one shared state page touches Detail's files |
| Q7 | quality | MINOR | the smoke's tick step used a non-waiting `isVisible()` | fixed in `cabf796`: decided from `GET /me` |
| M2 | money | MINOR | the smoke formatted amounts with `/ 100` | fixed in `cabf796`: core-ts `formatEtb`, escaped |
| M3 | money | MINOR | the e2e didn't check the two amounts after the mock join | fixed in `cabf796` |
| C1 | contract | MINOR | the smoke's replay sent no body (a 422 once B20's body is built) | fixed in `69368aa`: the tap's own body |
| C2 | contract | MINOR | contracts at 0.13.9, drop-backend at 0.13.11 | follow-up: its own `contracts: sync` PR (nothing C4 reads changed) |
| D1 | design | MINOR | the frame's Starts-in boxes are larger (56×44, 24 px, no colons) | follow-up: a large CountdownBoxes size in `packages/ui` (outside owns), with F29's waiting room |
| D2 | design | MINOR | sub, date line and row labels should be text-3 | fixed in `cabf796` |
| D3 | design | MINOR | 12 px between the money rows | fixed in `cabf796` |
| S1 | spec | MINOR | plan D10 didn't match the smoke as built | fixed in `cabf796` (D10 rewritten, D11 added) |
| S3 | spec | MINOR | `doneSub`'s Amharic TODO(am-review) not in the report | fixed: Gaps |

Notes:
- A free drop shows "Entry paid ETB 0" (F27b's M5, the owner's).
- The countdown runs on the phone's clock before the first pong (F27b L6, backlog).
- The smoke seeds real tokens into sessionStorage in a test browser with traces off (security note: test only).

### Tests proven (fixes)
Each test failed with its fix undone, then passed restored (15/15):
- "a refetch that fails after You're in showed keeps it on screen, the balance too":
  - with the read states shown over data, it fails;
  - with `useAnsweredHere` dropping its answer on a later error, it fails.
- "a wallet read that fails offers Try again, never the cached balance": with `balanceFailed = false`, it fails.
- "signed out → Detail, replaced once by the drop's own link": with the target from `drop.data ?? { id }` before the
  read, it fails (2 calls).
- "a drop that has ended → Detail…": with ended staying on C4, it fails.
- "Starts-in is on the server's clock: the pong's offset…": with the offset forced to 0, it fails.
- "the drop starts while You're in is open…":
  - with the status read from REST only, it fails;
  - with the re-read effect off, it fails.
- "no drop to show: offline…" and "a refused drop read shows the generic error…": with the read-state branch turned
  off, both fail.

## Gaps
- **AC 3, the live smoke run:** not run. drop-backend's API at `localhost:8000` doesn't answer (`/healthz` gives no
  connection), because its `make dev` waits for the owner to remove two empty `TELEBIRR_*_KEY_PATH=` lines in
  drop-backend's `.env`. The spec is written and lists 8 tests (`playwright test -c playwright.smoke.config.ts
  --list`), and the bid stays skipped for B20. Run it with `pnpm smoke` once the API is up (README § "Real-backend
  smoke").
- **TODO(am-review):** `join.joined.doneSub` (am) "ከመጀመሩ 15 ደቂቃ በፊት በSMS እናሳውቅዎታለን።" is approved but goes to the
  native copywriter (money-copy.md row `join.doneSub`).
- **Not seen in a screenshot:** the balance placeholder and Try again on C4 (unit-tested only).
- **"Today" capitalised mid-sentence** ("The drop starts Today, 6:03 PM.") comes from `useDateLine` (F27b D9
  follow-up, `packages/i18n/src/format.ts`).

## Final `pnpm verify`
- **Attempt 3 on `988694c` (main `d5da9db` merged in, under the lock): PASS.**
  - `pnpm check`: miniapp 1,327 tests in 78 files; root 181 in 10; i18n, contracts, format and static-export checks.
  - The live build and size-limit: 36/36. `/drop/joined` is 266.95 kB, `/drop` 278.42 kB, and the largest route,
    `/drop/live`, 285.91 kB. Every route is under 290 kB.
  - e2e: live 36, static 704 (5.7 min), dev 2. None flaky, none failed.
  - The lock is released.
- Attempt 1 on `bd9555d`: FAIL in `pnpm check`'s root tests, 2 of 181. Both were 5 s timeouts in tests that spawn a
  Node CLI (`scripts/ports.test.mjs`, `e2e/live-demo.test.ts`), neither in this diff, while lane A's worktree ran
  Playwright at load 33. Run alone, both passed (8/8).
- Attempt 2 on `988694c`: check, live (36) and size passed. Static had 5 failed and 18 flaky in 30 min, all timing
  tests in `live-room.spec.ts`, `live-demo.spec.ts`, `messages.spec.ts` and `result.spec.ts`. The machine's 5-minute
  load was 80–99, from a Docker VM and pytest in drop-backend's B20 worktree. The demo journey got past this task's
  step (You're in → the waiting room) and timed out later, in the room's final phase. Attempt 3 ran once the load
  fell below 8.

## Acceptance criteria
| AC | status | evidence |
| --- | --- | --- |
| 1 | PASS | `e2e/detail.spec.ts` joined-sms-off-{en,am} and joined-sms-on-{en,am}: `checkScreen()` at 360×800 after a real pay join in the mock build, checking both amounts (static 704/704 in the final verify) |
| 2 | PASS | `joined-screen.test.tsx` 15/15 (each proven): the balance is the fresh wallet's (the cached one never shows, and Try again appears after a failed read); entry paid is `entryPaidSantim`; the SMS line only with `smsReminders`; not joined → Detail; a cached "not joined" doesn't bounce a joiner; a shown read survives a failed refetch |
| 3 | GAP | `pnpm smoke` not run: drop-backend's API is down (Gaps). The join flow is written in `e2e/live-backend.smoke.ts` (8 tests listed) |
| 4 | PASS | `pnpm verify` attempt 3, above |

## What changed
- C4 You're in (`/drop/joined`) replaces the placeholder:
  - it decides only on reads made after it opened, and keeps them shown through a failed refetch;
  - "Entry paid" comes from `GET /drops/{id}/me`, "Balance now" from a fresh `GET /wallet` (Try again if it fails);
  - the SMS line shows only with drop alerts on;
  - Starts-in runs on the server's clock;
  - not joined, signed out or ended → Detail; started → the room.
- A pay join on Detail lands on C4. The demo journey goes through it to the waiting room.
- `join.joined.*` in en and am (the money lines pasted from money-copy.md).
- The real-backend smoke joins in the app's own screens and replays the app's key and body through the API.

## Deviations from the design
- **The sub** is `join.doneSub` (SMS on) or "The drop starts {when}." (SMS off), and there are no reminder chips:
  money-copy.md (`join.doneSub` replaces the frame's line; the chips are `removed`, O21). Plan D1.
- **Starts-in** uses the kit's CountdownBoxes, smaller than the frame's 56×44 boxes. A large size needs
  `packages/ui` (follow-up D1).
- **"See other drops" and "Invite a friend"** are 48 px quiet buttons, not the frame's 44 px (design-spec §2.2).
- **The close ×** has a 48 px hit area (§2.2).
- **The h1 while loading or unavailable** is the sr-only "Drop details", never "You're in!" before the server says so
  (rule 2). Plan D4.

## Contract requests
None.

## Follow-ups
- A large CountdownBoxes size (`packages/ui`) for C4's Starts-in and F29's waiting room (design D1).
- One shared state page (back or close, the sr-only title, not found) for Detail, the V1 detail host and C4
  (quality Q6).
- The moved line on C4 for a postponed drop (plan D9, design-spec §2.13), once B25 serves `postponedFromStartAt`.
- "Today" capitalised mid-sentence in `useDateLine` (F27b D9, `packages/i18n/src/format.ts`).
- `contracts: sync` to drop-backend's 0.13.11 (contract C2; F37 takes it on the board).
- Run `pnpm smoke` once drop-backend's `make dev` is up (AC 3).
- `join.joined.doneSub` (am) to the native copywriter (TODO(am-review)).
