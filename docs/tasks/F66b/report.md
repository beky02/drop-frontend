# F66b report: the live client's timers, the flaky tests, the drop's lifetime

## Review brief
- **Item 7 (no ticket on a quick return):** reproduced first (plan D1). The client keeps a quiet socket through a
  20 s hide on main as it is; the e2e's ticket came from its unanswered `sub` (replaced after the 5 s snapshot wait).
  `e2e/api-calls.spec.ts` (e) answers it as drop-backend does; "e-hidden-home" 1 → 0. The hide is pinned in a new
  jsdom test (`packages/live/src/client-hidden.test.ts`). No client timer changed.
- **Item 9 (a drop's start and status aren't static):** `packages/api/src/queries/drops.ts` — a non-final drop lives
  60 s, a final one forever (`FINAL_DROP_STATUSES`, `dropStaleTime`); `packages/live/src/client.ts` — `onLifecycle` for
  `started`/`postponed`/`closed`/`cancelled` of a followed drop (applied or not); `lib/live.tsx` — `markDropChanged`
  marks the drop's reads stale (`refetchType: "none"`); `lib/query-client.ts` — another read's different start or
  status marks it too (never written, never read by itself). `test/live-room.tsx` gets the app's wiring (one line).
- **L1:** `features/wait/wait-screen.tsx` dims the countdown and the bar on a `stale`/`offline` socket (Detail's rule).
- **Item 8 (flaky tests):** the sign-in tests' long waits jump the clock (`pass()`); the acceptance journey runs a
  test-only short drop (`lib/live-demo/sim.ts` `SIM_SHORT`, `flag.ts` `drop.mocks.sim.short`, the panel passes it);
  `connection-screens.spec.ts:519` polls for its socket. Claim screens: the flake-triager's finding below.
- **Risk:** live (the lifecycle callback, L1's dimming), API calls (the 60 s lifetime: a re-read on a mount past it),
  the comparison of reads (no storm: it only marks stale).
- **Not done:** a late-timer guard for frozen WebViews (no evidence in tests; F62's log first, plan D1).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `client-hidden.test.ts` the two "hidden 20 s and back" | `hiddenCloseAfterMs` 10 s | red, 2 (green on main: they pin what holds, D1) |
| `client-hidden.test.ts` "stops answering while hidden" | `pongsMissedDead` 99 and `replaceAfterMs` 600 s | red |
| `client-hidden.test.ts` "visible again: the 2 s cadence at once" | the return's ping removed | red |
| `e2e/api-calls.spec.ts` (e) "e-hidden-home" 0 | the old setup (the `sub` unanswered) | red (1 ticket) |
| `queries.test.ts` the lifetime by status | main's 10 min constant | red (not a function) |
| `queries.test.ts` "a final drop … fresh forever" | the final branch → 60 s | red, 6 |
| `client.test.ts` "onLifecycle tells the app …" | no callback (main) | red |
| `live.test.tsx` the store's `dropChanged`; `markDropChanged` | main | red, 2 |
| `query-client.test.ts` another read's start or status | main | red, 2 |
| `drop-detail.test.tsx` "Home's list shows the new start while Detail is away" | the comparison off | red |
| `drop-detail.test.tsx` "read again when Detail opens past 60 s" | the 10 min lifetime | red |
| `wait-room.test.tsx` "the socket goes quiet with the phone online" (L1) | main's `stale={!online}` | red |
| `sim.test.ts` the short drop's rules and run | no `SIM_SHORT` | red, 2 |
| login/code `longTimers()` in the three "nothing by itself" tests (Q1) | a 40 min timer set at the 503 in each screen | red, 3 |
| `client.test.ts` "a pause and a resume … while its snapshot is on its way" (C1, L6) | the lifecycle list without pause/resume | red |
| `client-hidden.test.ts` "a socket that dies just before the return reads stale within 3 s" (L1) | main (no `tightenTimers`) | red |
| `query-client.test.ts` "only the drop lists and My drops …"; the `/me` left alone (Q2, Q3) | the shape check on every read; the `dropAll` prefix | red, 2 |
| `live.test.tsx` `markDropChanged` marks the drop's own read only (Q3) | the `dropAll` prefix | red |

## Self-review
- Server is right: nothing written from another read or an event; a drop is only marked stale (`refetchType: "none"`).
- Money: not touched.
- Clock: no new countdown; L1 reads the client's `connection`; `pass()` is test-only (`vi.setSystemTime` + one tick).
- Idempotency: not touched.
- New values: `DROP_STALE_MS` (60 s) is read by name in `wait-screen.tsx` and `joined-screen.tsx` (`readOnMountPastLifetime`):
  both now re-read past 60 s, as item 9 asks; `dropStaleTime` only in `dropQuery`; the comparison reads only items with an
  id, a `status` and a `startAt` — in the contract `DropSummary` and `MyDropRow` (the admin rows aren't the mini-app's).
- Async tests: the Detail tests wait for the re-read (counted) before the moved line; the hidden tests advance fake time.
- Static export: nothing new (a `sessionStorage` knob read in the mock build's panel only).
- Boundaries: `packages/live` gains a callback; no app import in packages; `packages/api/src/mocks/**` untouched (F68's).
- Copy: none added.
- Docs: the plan's files, plus `test/live-room.tsx` (one line, noted).

## The flaky tests (item 8): before and after
The flake-triager, 3–4 Dec 2026, on e558bbf4 (the mock build of this branch), `--retries=0`; then the two fixes it named.
| test | before | after: alone | after: contended (`--workers=4` / parallel vitest loops) |
|---|---|---|---|
| `login-screen.test.tsx` | timed out under load (F57b, F59) | 10/10 | 10/10 + 10/10 with 3 loops alongside |
| `code-screen.test.tsx` | the same (F54) | 10/10 | 10/10 + 10/10 with 3 loops alongside |
| `acceptance-drop-en` / `-am` | the sim missed LAST in 150 s (F57b, F59) | 10/10 each, 1.4 min | 10/10 each |
| `conn-wait-replaced-retrying` en/am | 1 of 20 at `:519` (F66a) | 20/20 | 37/40 at the triage (a second race, `:518`: Playwright clears offline on the page before the mock's service worker, so the app's reload landed on the error page); after the fix (a reload from the error page): **40/40** |
| `claim.spec.ts` (38 states) | "four claim screens" (F57b) | **380/380** (10 per state, review S1) | 114/114 + 76/76 traced; the offline state's heading waits 3.3 s for the read's retries against a 5 s default: 15 s now; then **380/380** on four workers (10 per state) |
| `claim.test.tsx` | failed after a Mac sleep (F66a) | **10/10** | 35/35 (no weak wait: an environment failure) |
No app race found. The triager's other notes (one heavy run at a time; the Docker stack ~2 cores; AC power) are for the PM.

## Automated gate
| check | result | command |
|---|---|---|
| lean gate (main merged: F68, F61, F69) | PASS: check (after Prettier on four files), build, size, mock build, 260 e2e (api-calls, acceptance, connection-screens, claim, wait-room, detail, back, auth, live-demo) | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, `npx playwright test --project=static …` |
| size-limit | PASS: the largest `/drop/live` 288.48 kB (main: 288.12 kB, +0.36 kB; limit 290) | `pnpm size` |
| the call budget | "e-hidden-home" 0; every other row as before | `e2e/api-calls.spec.ts` |
| **final `pnpm verify`** (main merged: F70's board, F69's task skill) | **PASS**: unit and check green; e2e 1,037 static + 106 live + 2 dev passed, none flaky; the largest route 288.56 kB (limit 290) | `caffeinate -i pnpm verify` under final-verify.lock (owner file written) |
| **smoke** (relevant: the live client) | **PASS**: 42 passed, 1 skipped (F32b: the seed's award already claimed, as in F57c's and F66a's runs), on AC | `caffeinate -i pnpm smoke` under smoke.lock, DROP_PORT_BASE=4173 |
| final verify, after merging main with F70 (attempt 1) | cut by a clamshell sleep (battery, lid closed, 10:16–10:36): three root tests stalled 36–970 s; stopped and told the PM | the same |
| **final verify, main with F70 merged (attempt 2)** | **PASS**: e2e 1,038 static + 106 live + 2 dev, none flaky; the largest route 288.92 kB (limit 290); lid open, battery 74 % | `caffeinate -i pnpm verify` under final-verify.lock |
| smoke, with F70 (run 1) | FAIL at F44 (below, Gaps); 27 passed, 15 did not run | `caffeinate -i pnpm smoke` |
| **smoke, with F70 (run 2)** | **PASS: 43 passed** (F32b ran too), battery 65 % | the same |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (spec S5) | MAJOR | `pass()`'s clock jump moves pending timers along, so "nothing went by itself" no longer proved it | fixed in b529c2c2: the three tests watch every timer over a minute the app sets during the wait (TanStack's cache collection aside); each red with a resend timer set at the 503 |
| S1 | spec | MAJOR | the claim screens' after-runs weren't 10/10 per state alone and with `--workers=4` | run under final-verify.lock (4 Dec, 09:25–09:33, battery 67 → 63 %, load 4.7–11.6): every state 10/10 alone (380/380) and 10/10 on four workers (380/380); `claim.test.tsx` 10/10 alone |
| C1 | contract | MINOR | `paused`/`resumed` change the drop's status too | fixed in 6f2163d6 |
| C2 | contract | MINOR | CLOSED is reserved, not a status a drop never leaves | fixed in bad31f72 |
| C3 | contract | MINOR | api-calls (e) answered a registered user's sub with a lobby | fixed in bad31f72: the room (snapshot + `you`); still 0 calls |
| L1 | live-clock | MINOR | a quicker cadence kept the slow one's stale/replace slack until the next frame (F57d scope 1) | fixed in 6f2163d6 (`tightenTimers`), red first |
| L2 | live-clock | MINOR | D1's wording on the frozen WebView | plan D1 reworded; the guard stays F62's follow-up |
| L3 | live-clock | MINOR | a drop read in flight when a lifecycle message comes clears the stale mark with its older answer | follow-up (re-mark once the read settles) |
| L4 | live-clock (quality Q4) | MINOR | the waiting room and You're in ignore the stale mark within 60 s (F57c D3) | the docs say so (bad31f72); the socket's snapshot or move corrects them |
| L5 | live-clock | MINOR | a resync's snapshot or lobby with a new status calls no `onLifecycle` | follow-up (compare before/after in the snapshot branch) |
| L6 | live-clock | MINOR | `onLifecycle` untested while awaiting and for a repeat | fixed in 6f2163d6 |
| Q2 | quality | MINOR | the comparison read every query's shape | fixed in bad31f72 (the lists' roots, their own id field) |
| Q3 | quality | MINOR | the `dropAll` prefix also marked the user's `/drops/{id}/me` | fixed in bad31f72 (`drop(id)`, exact) |
| Q5 | quality | MINOR | `dropStaleTime`'s casts | fixed in bad31f72 (typed from the schema, tested directly) |
| Q6 | quality (spec S4) | MINOR | the 4409 test's error-page reload hides the gap | annotated (`sw-offline-gap`) in bad31f72; under Gaps |
| Q7 | quality | MINOR | the hidden tests' loose count and teardown order | fixed in 6f2163d6 |
| S2 | spec | MINOR | README row, report sections, the plan's Files | the report and plan fixed; README is the PM's (lane mode) |
| S3 | spec | MINOR | the app's `dropChanged` line untested | fixed in bad31f72 (`appLiveCallbacks` shared with the harness) |
| S6 | spec | MINOR | F67 AC 3 ("verify green twice") | dropped by the fold into F66 (F66 AC 2: `pnpm verify` green once) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| a quiet socket hidden 20 s isn't replaced | met | `client-hidden.test.ts` (2 tests; pin what holds, D1) |
| one that stops answering while hidden is replaced | met | `client-hidden.test.ts` |
| visible again: the 2 s cadence and its replace at once | met | `client-hidden.test.ts` (2 tests, incl. review L1) |
| Home's 20 s return: 0 calls, the ticket included | met | `e2e/api-calls.spec.ts` (e) "e-hidden-home" 0 |
| a non-final drop re-read past 60 s; a final one never | met | `queries.test.ts`, `drop-detail.test.tsx` |
| the socket's lifecycle messages drop the cached drop | met | `client.test.ts` (2), `live.test.tsx` (2) |
| another read's newer start or status drops it | met | `query-client.test.ts` (4), `drop-detail.test.tsx` |
| L1: the waiting room dims on a quiet socket | met | `wait-room.test.tsx` |
| the named flaky tests 10/10 alone and with `--workers=4` | met | the table above and the claim runs below |

## Screens
None new (L1 reuses F66a's dimmed digits; touches_ui false).

## Gaps
- The 4409 test reloads from the browser's error page when Playwright's offline switch reaches the mock's service worker
  after the app's own reload (`sw-offline-gap` annotation): a test-environment workaround; on a phone the reload and the
  network come back together. If a WebView ever shows an error page after the `online` reload, that is an app task.
- A frozen WebView's overdue timers (D1): F62's log first.
- The smoke's F44 failed once (with F70 merged), then passed on the re-run: the room was live (Warm-up, 3:29) but its
  phase line didn't match the server's snapshot kind within the step's 15 s poll, which takes a new ticket each second
  against drop-backend's ~30 a minute per user. Not reproduced; the same code passed it before F70 and after.
- L3 and L5 (above): follow-ups.

## What changed
- Home's return under 30 s costs no call: the live client already kept a quiet socket through a hide (pinned in a new
  jsdom test); the e2e's ticket was its unanswered `sub`. When the ping cadence quickens, the stale and replace timers
  now shrink at once (review L1).
- A drop that isn't final lives 60 s (a final one forever); the socket's start, postpone, pause, resume, close and cancel,
  and a list or My drops showing another start or status, mark the drop's own read stale — nothing read, nothing written.
- The waiting room dims its countdown on a quiet socket, as Detail does (L1 of F66a).
- The flaky tests: the sign-in tests' long waits jump the clock and watch for any long timer the app sets; the acceptance
  journey runs a short test drop (1.4 min for both locales); the 4409 test and the claim offline state wait on state.

## Deviations from the design
None (no screen changes).

## Contract requests
None (request 025, drop-backend dropping its shared copy on an admin change, already raised by F64).

## Follow-ups
- L3: a `GET /drops/{id}` in flight when a lifecycle message comes clears the stale mark with its older answer: re-mark
  once that read settles.
- L5: a resync's snapshot or lobby showing a new status calls no `onLifecycle`: compare before and after.
- F62: its staging log shows whether a frozen WebView replaces sockets on return; a late-timer guard is its follow-up if so.
- For the PM (the flake-triager): one heavy run at a time; the Docker stack costs ~2 cores idle; AC power for verifies.
