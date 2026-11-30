# F12e — report (F12b's part without a device)

## What changed
- **Release checks run from scripts:**
  - `pnpm build:release` refuses a missing or non-`https:` API base before the build starts. Every live build refuses plain `http:` off this machine.
  - `pnpm predeploy` = `api-mode check --expect live --release` (no mock code, no `drop.mocks.sim`, not the local base), then `nginx -t` on render.mjs's output in nginx 1.27 (`scripts/nginx-syntax.mjs`).
- **The real-backend smoke's journeys:**
  - the live join in the app, with its amounts before the first bid;
  - a cancelled drop's refunds through two dev admins, then the result, H1 and H2;
  - the win on the server's clock and its claim in the app. The claim step no longer skips.
- **`pnpm budgets`:**
  - Lighthouse's observed TTI (`e2e/tti.ts`) under 4× CPU and Slow 3G or Lighthouse mobile;
  - Home and Detail on the live build through nginx and drop-backend;
  - the room's TTI and input-to-spinner on the mock build.
- **F12b** keeps only devices, telebirr and the room over `wss:`.

## Deviations
- **The room's bids in the smoke go through the API, and its budgets run on the mock build.** A live build takes `wss:` tickets only (F12d SEC2, kept), and drop-backend's dev gateway hands out `ws:`. Agreed with the PM on 30 Nov.
- **The budget on Slow 3G isn't met.** AC 2 allows the gap when it's named with its cause; the cause and the follow-ups are above.

## Contract requests
None. An optional one-line clarification (C2) is a follow-up.

## Final verify and merge
- `git merge main` (7e10cb4, F42): no conflicts. F42's template and strict style CSP: `nginx -t` OK on the merged live build. F12e's files weren't touched by the merge.
- **`pnpm verify` at f02fe59** (11:11–11:21 EAT, under the lock, 27 GB free): exit 0.
  - Check, build and size: all routes under 290 kB; the largest are `/drop/live` 284.51, `/drop` 284.34 and `/` 282.63 kB gzipped.
  - Playwright: `[live]` 67 passed, `[static]` 919 passed, `[dev]` 2 passed. No flaky test.

## Review brief
- **Release checks:**
  - `scripts/api-mode.mjs`: `resolveApiBase` runs before turbo (`https:` anywhere; `http:` only to this machine; `pnpm build:release` needs it set to `https:`), and `drop.mocks.sim` is among the live build's markers.
  - `scripts/nginx-syntax.mjs` (new): `test` renders through render.mjs's CLI and runs `nginx -t` in `nginx:1.27-alpine`, never pulled, with no network and read-only mounts. `serve` serves the same conf for the budgets.
  - `package.json`: `build:release`, `predeploy`, `budgets*`.
- **Journeys** (`e2e/live-backend.smoke.ts`):
  - the live join in the app, with the sheet's entry, first bid and most-it-can-cost checked before anything is charged;
  - a bid back by API to lead (the room's socket needs `wss:`, see the gaps);
  - a cancelled drop: two dev admins through the admin API, then the result, H1 and H2;
  - the win on the server's clock, then the claim in the app with a typed name (H4–H6).
- **Budgets:** `e2e/tti.ts` (Lighthouse's observed TTI, unit-tested) and `e2e/lowend.ts` (CDP: 4× CPU, Slow 3G or Lighthouse mobile). `e2e/pages.lowend.ts` measures Home and Detail on the live build through nginx and drop-backend (`playwright.budgets.config.ts`). `e2e/room.lowend.ts` measures the room on the mock build (the `lowend` project in `playwright.config.ts`).
- **Risk:**
  - money: the refund equals the entry plus the bid, both the server's figures, and the claim's replay;
  - security: the https base fails closed, admin tokens come from env only, and nginx runs `--pull never`;
  - the rest is test code and scripts only. No app code changed.
- **Not done here:** the room's own bids on the real backend, which need a `wss:` dev gateway and are left to F12b. The cancel step skips while drop-backend refuses dev admin tokens (asked the PM).

## Tests proven
| test | what was broken |
|---|---|
| `api-mode.test.mjs` "the live demo's sim switch… in a live build fails it" | red before (no `SIM_MARKER`); red with the marker taken out of `MOCK_MARKERS` |
| `api-mode.test.mjs` "resolveApiBase" (4 tests) | red before (not exported); red with http allowed off this machine; with a release build taking an unset base; with a release build taking a local `http:` |
| `nginx-syntax.test.mjs` "a broken conf fails, with nginx's own reason" (real nginx 1.27) | the red case itself (an unknown directive); with the conf mounted where nginx doesn't read it, the broken conf passed and the test went red |
| `tti.test.ts` (8 tests) | red before (no module); red with the network ignored, with TTI the quiet period's end, and with no FCP floor |
| smoke "F12e: the new account joins the live drop in the app — the entry and the most it can cost…" | red with the sheet's most-it-can-cost expected 1 ETB off (expected ETB 169, the server's ETB 168 shown) |
| smoke "F12e: the account bids back at the server's next fee and leads" | red with the fee expected 1 santim off |
| smoke "F12e: a cancelled drop — the entry and the bid come back at once…" | its first real run caught a wrong assumption (every refund row a DROP_CANCEL_REFUND; the contract gives the entry back as ENTRY_FEE_REFUND, one DROP_CANCEL_REFUND per bid), fixed to the contract; then red with the balance expected 1 santim more than the server refunded (99,501 vs 99,500) |
| smoke "F12e: the live drop closes on the server's clock and the account won…" | red with H6's URL expected where H5 comes (a missing screen): `/claim/called/` received |
| `predeploy` on a mock build | the red case (exit 1: the worker, the MSW chunks, the chunk with `drop.mocks.sim` named) |
| `build:release` / `build live` with an `http:` base, and a release build with none | the red cases (each refused before turbo, `out/` untouched) |
| `pages.lowend.ts` "Detail · …" screen check (review Q1) | red with Detail opened on a wrong code (`/drop/?code=DR-ZZZZZ`: the URL check failed) |
| smoke, the cancel and win steps' token refresh (review Q2/L1) | red with the access token thrown away and the refresh removed (the cancel step's first signed-in read got the 401); green with it (the final run above) |
| `lowend.test.ts` (review Q3) | red before (150 ms, 204,800 and 93,750 B/s), green with Lighthouse's DevTools figures |
| `nginx-syntax.test.mjs` the CLI's `--require` and failed-render tests, and the daemon-down reason (Q5, Q6, Q7) | each red before its fix (exit 0 with test origins; two `drop-nginx-*` dirs left; "pull the image"), green after |
| `api-mode.test.mjs` "checkApiMode --release" (review SEC2) | red before (no option); then a real `build:release` (https base) passed the check and the plain build failed it |

## Journeys on drop-backend (AC 1)
`DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke`, right after `make seed-drop MINUTES=2`, with fresh numbers (never +251900000005).
- **Final run, at 4bfcfa8's smoke:** the access token was thrown away at the start of the cancel and the win steps, as an expired one would be. That's review Q2's green proof: the refresh recovers it. **22 passed, 1 skipped** (F32b, the seeded winner: no seeded award, and it signs in +251900000005), 5.3 min:
  - `joined live Seed phone in the app for 0 santim (max 15800 shown), then bid 1 for 200; balance 98800 santim`
  - `cancelled DR-RS41H after a bid: 1200 santim back (entry 1000 + bid 200); the result, H1 and H2 show it`
  - `won DR-K1CGZ and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown`
- **The run before the fixes** (dd75d02) passed the same way, and its live join was a paid one: `for 1000 santim (max 16800 shown)`.

Earlier runs, and what each found:
1. The room's socket never opened (see the gaps): its bids moved to the API.
2. The claim's body isn't readable from Playwright, as F32b found; its keyed replay proves it instead.
3. The cancel's refund types (above).
4. An ECONNRESET while polling the close, when drop-backend's API reloaded (uvicorn `--reload`): the polls now treat a dropped request as "unreachable" and keep waiting.

## Budgets under the low-end profile (AC 2)
`DROP_PORT_BASE=4173 pnpm budgets` after `make seed-drop`, at 4bfcfa8's harness, with the verify lock free throughout:
- **Profile:** 4× CPU at 360 × 800. The network is DevTools' Slow 3G (2,000 ms, 400 kbit/s: the budget) or Lighthouse's mobileSlow4G as it throttles through DevTools (562.5 ms, 1,474.56 / 675 kbit/s; review Q3).
- **Runs:** 3 cold loads per page, each with a fresh session (POST /auth/refresh). Each run must land on its own screen (Q1).
- **TTI:** Lighthouse's observed definition (`e2e/tti.ts`).
- **When:** the pages ran 11:01–11:05 EAT and the room 10:41–11:00. The first pages run (10:41) had stale re-seeded sessions; the screen checks caught it and it was rerun.

| page | build, server | Slow 3G (the budget) | Lighthouse mobile |
|---|---|---|---|
| Home | live, nginx 1.27 (gzip), drop-backend | TTI **11.3 s** (11.3, 11.3, 11.3), FCP 5.4 s | TTI **3.13 s** (3.13, 3.18, 3.12), FCP 1.5 s |
| Detail | live, nginx 1.27, drop-backend | TTI **15.9 s**, FCP 15.9 s | TTI **4.52 s**, FCP 4.52 s |
| Live room | mock + fake live server | TTI **19.8 s**, FCP 9.0 s | TTI **8.87 s**, FCP 2.5 s |
| Room: Bid's input-to-spinner | mock + fake live | median **58 ms**, worst **152 ms** (152, 58, 58) | median **58 ms**, worst **209 ms** (209, 58, 57) |

**Where it meets the budget:**
- Home's TTI on Lighthouse mobile.
- The room's input-to-spinner in the median of each profile.

**Where it misses:** every TTI on Slow 3G; Detail and the room on Lighthouse mobile; and the first tap after a cold load in both profiles (152 and 209 ms against 100). The second and third taps were 57–58 ms.

**The causes,** from a waterfall of the same build (Slow 3G, 4× CPU):
- **Bytes:** about 345 KB goes over the wire: 282 KB of first-load JS, the 48 KB woff2 on the critical path and 13 KB of CSS. At 50 KB/s that is about 7 s of transfer alone.
- **Round trips, chained at 2,000 ms each:**
  - the document (2.1 s);
  - the first chunk wave (to 8.9 s);
  - two more waves found only as the earlier ones run (to 18.6 s);
  - the API reads, which start only after boot (11.6 s).
- **Detail** paints nothing contentful until a second sequential read answers: `by-code`, then the drop by id (FCP = TTI on both profiles). That second read is why Detail misses on Lighthouse mobile while Home passes.
- **The room on the mock build** includes MSW's worker start and leaves out the API's network. It's an upper bound for the JS, not a live-build figure.
- **The first tap** comes while the cold page is still settling (long tasks after the room shows its bar). Later taps are well under 100 ms.

None of these is fixable here without an app or bundle change. They are follow-ups below.

## Self-review
- **Server is right:** no app code changed. Every smoke step asserts the server's answer (the 201, `/drops/{id}/me`, `/wallet`, the ledger) before or beside the screen that shows it.
- **Money:** every amount is the server's: maxSpendSantim, the ladder, the 201s, the balance and the refund rows. `formatEtb` and `cumulativeSpend` (core-ts) appear only in the assertions. The refund equals the server's entry plus the bid fee, row by row (ENTRY_FEE_REFUND, DROP_CANCEL_REFUND).
- **Clock:** the waits poll the server's status up to its own deadline, never a fixed sleep. No core-ts change.
- **Idempotency:** one v4 key per tap, checked in the request. The join's and the claim's replays reuse the app's key and body and get the stored answer. Each admin call has its own key.
- **Async tests:** each assertion waits for the response or the server state it checks.
- **Static export, boundaries:** no app or package change.
- **Privacy:** H5 shows the user's own number (allowed there), H6 the mask, and `main` doesn't contain the digits. Traces are off in the smoke and the budgets. Admin tokens come only from env and are never logged.
- **Copy:** no strings added (the journeys read en from `packages/i18n`).
- **Docs:** the plan's Files list and its "Changed while building" match the code.

## Automated gate (lean at 2b09c4c; after the fixes, below)
| check | result |
|---|---|
| `pnpm check` | PASS. The first run's root tests hit ENOSPC (the disk was full for a moment while lane B's verify ran); `scripts/sync-contracts.test.mjs` then passed alone (44), and the steps after it passed (root tests 238, i18n, generated types, format, static export). Turbo: 30/30. |
| `pnpm build` (live) | PASS (`api base: http://localhost:8000/v1`) |
| `pnpm size` | PASS: largest `/drop/live` 284.55, `/drop` 284.31, `/` 282.65 kB gzipped (limit 290; no app change since F41) |
| `playwright test --project=live` | PASS, 65 |
| `pnpm predeploy` | since 4bfcfa8 it needs `pnpm build:release` and the four DROP_ origins (the build that ships): `check --expect live --release` passed on a release build with an https base and failed on the plain build (the local base); `nginx -t --require` refuses test origins |
| `pnpm predeploy` on the mock build | FAILS as it must (the red case) |
| `pnpm smoke` (real backend) | 22 passed, 1 skipped (F32b) |
| `pnpm budgets` | the numbers above: Home passes on Lighthouse mobile; every page misses on Slow 3G; Detail and the room miss on Lighthouse mobile; the first tap misses 100 ms (the gap named above) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `pnpm smoke`: the live join, the cancel and the win and claim all pass on drop-backend, each seen red first. The claim step is the account's own award, so it no longer skips. The room's bids go through the API (see the gaps). |
| 2 | PASS (with the gaps named) | the budgets table: the numbers, each miss with its cause (bytes, chained round trips, Detail's second read, the cold first tap), as follow-ups |
| 3 | PASS | `nginx-syntax.test.mjs` (a bad conf), `predeploy` (a mock build), `resolveApiBase` and `build:release` (an `http:` base), the sim marker (a build with the sim): each runs from a script, each with its red case |
| 4 | PASS | F12b's spec lists only devices, telebirr and the room over `wss:` (312eec5, 41bda98); the final `pnpm verify` green at f02fe59 (below); no BLOCKER or MAJOR open |

## Gaps
- **The live room on the real backend:** not proven here.
  - drop-backend's dev gateway hands out `ws://localhost:8001` tickets, and a live build takes `wss:` only (F12d SEC2, kept, agreed with the PM). So the smoke's bids go through the API, and the room's budgets run on the mock build.
  - The room's own bid and spinner on drop-backend wait for a `wss:` dev gateway (waiting on drop-backend) or staging (F12b).
- **The cancel needs the dev admin key in drop-backend's running `make dev`.** Its PM restarted the stack with `ADMIN_JWT_PUBLIC_KEY_PATH` on 30 Nov. That lives only in the running stack: a restart without it brings back 401 (the step then skips, with that reason) until the owner adds the line to drop-backend's `.env`.
- **The budgets are a laptop's emulation (CDP)**, not a low-end Android. F12b keeps the device run.
- **The room's TTI is the mock build's** (MSW, no API network).
- **A failed smoke step can print the run's bearer token** in Playwright's request log (an `apiRequestContext` error shows the headers). It's a dev token, 15 minutes, in a local log only; this was already so before F12e.
- **The full disk** (ENOSPC once in `pnpm check`): the machine is at 99%.

## Review findings
Panel: spec-verifier, quality, money, live-clock, security and contract. Fixes in 4bfcfa8 and the commit after it. Not re-reviewed (fixes are proven red then green instead).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | The page budgets never checked the screen they measured (a sign-in or error page would count as Home or Detail) | fixed: each run must land on Home (a drop card) or Detail (its product's h1); red with Detail opened on a wrong code |
| Q2 | quality (live-clock L1, contract C3) | MAJOR | The token refresh came after the long waits that send the token: an access token past 15 min fails them | fixed: `statusOf` reads the public drop; refreshes before and after the waits; red with the token thrown away at the cancel step and the refresh removed (401 → fail), green with it (the final smoke) |
| Q3 | quality | MAJOR | "Lighthouse mobile" used the simulated profile's raw figures, not Lighthouse's DevTools throttling | fixed: 562.5 ms, 1474.56 / 675 kbit/s (×1024/8); `lowend.test.ts` red then green; the column re-measured (Home 2.05 → 3.13 s, Detail 2.58 → 4.52 s) |
| M1 | money | MINOR | The Join button, the entry row and the refund amounts matched by substring | fixed: exact name, anchored rows, no digit after the refund |
| M2 | money | MINOR | The bid back compared the fee with `/me` only | fixed: against the drop's ladder, the balance after and `spentSantim`; red with the fee off by one |
| M3, Q12, L6 | money, quality, live-clock | MINOR | The live join's title said "Bid in the room"; the room was checked by its URL only | fixed: retitled; the room shows no bar without its socket |
| M4, C4 | money, contract | MINOR | The bid replay rebuilt its body | fixed: one body for the bid and its replay |
| C1 | contract | MINOR | `GET /admin/drops?limit=1`: the operation has no query | fixed |
| C2 | contract | MINOR | The refund rows' types are drop-backend's, implied by the contract, not stated in it | fixed (the comment says so); an optional one-line contract clarification is a follow-up |
| C5 | contract | MINOR | NAME_REQUIRED was named, not proven | fixed: a claim without a name is 422 NAME_REQUIRED and changes nothing |
| C6 | contract | MINOR | The `wss:` dev-gateway ask wasn't written down | the PM raised it with drop-backend (30 Nov); follow-up below, waiting on drop-backend |
| C7 | contract | MINOR | `/healthz` is outside the contract | no change: the smoke's existing dev liveness probe |
| SEC1 | security | MINOR | A failed request's Playwright call log prints its headers (the bearer, the admin tokens) to the terminal and `test-results/` | the comment corrected; a redacting request helper is a follow-up (dev tokens, 15 min, git-ignored output) |
| SEC2 | security | MINOR | predeploy didn't check the API base the build ships with | fixed: `check --expect live --release` fails on the local base; a `build:release` with an https base passed, the plain build failed |
| SEC3 | security | MINOR | Random `+2519…` numbers could be texted if pointed at a real backend | fixed: the smoke and the page budgets sign up only against this machine |
| Q4 | quality | MINOR | `pnpm budgets` stopped before the room when the pages missed | fixed: both run; it fails if either did |
| Q5 | quality | MINOR | `--require` passed with the test origins | fixed: the deployment's origins or a failure; red then green |
| Q6 | quality | MINOR | A failed render leaked its temp dir | fixed: removed on error; red then green (the leaked dirs, mine, removed) |
| Q7 | quality | MINOR | A stopped Docker daemon read as "pull the image" | fixed: told apart; red then green |
| Q8 | quality | MINOR | `observe`'s init script wasn't awaited | fixed |
| Q9 | quality | MINOR | A request starting after the observation's end | no change: every request is clamped to the end, so a late one can't hold more than 2 in flight past it; a unit case pins it (green before and after) |
| Q10 | quality | MINOR | Comments named `e2e/budgets.lowend.ts` | fixed |
| Q11 | quality | MINOR | A local `status()` duplicated `statusOf()` | fixed |
| Q13 | quality | MINOR | `pages.lowend.ts` re-implements the smoke's sign-up and session helpers | follow-up: a shared `e2e/backend-session.ts` (the smoke's helpers live in a `.smoke.ts` file) |
| Q14 | quality | MINOR | The room's Bid was found by implementation attributes | fixed: by its role and name |
| L2 | live-clock | MINOR | A null deadline made the wait NaN | fixed |
| L3 | live-clock | MINOR | A slow load could tap the fake drop after its 52 s clock ran out | fixed: the button must still be ready at the tap, with that reason |
| L4 | live-clock | MINOR | The median hid a first tap over 100 ms | fixed: the worst tap is reported and held to the budget |
| L5 | live-clock | MINOR | A mouse click, not a touch | fixed: `tap()`; the figure is an upper bound |
| S1, S2 | spec-verifier | MINOR | The budgets and gate sections predated 4bfcfa8 | fixed: re-measured and rewritten |
| S3 | spec-verifier | MINOR | README's predeploy line predated `--release` and `--require` | fixed |
| S4 | spec-verifier | MINOR | F12b's body still said it depends on F11 | fixed: F12a, F12c, F12e |
| S5 | spec-verifier | MINOR | The room over `wss:` moved to F12b without a plan line | fixed: in "Changed while building", and F12b says F12e's smoke takes it back once the gateway exists |
| S6 | spec-verifier | MINOR | The board row says `todo` | the PM's board (lane mode): the spec says `verifying` |
| S7 | spec-verifier | MINOR | `e2e/lowend.test.ts` missing from the plan's Files | fixed |
| (pages) | the Q1 check itself | — | The first pages run after Q1 re-seeded one session into every cold run; once its access token expired, the app rotated the refresh token and later runs were signed out (Detail's h1 check failed 13 min in) | fixed: a fresh pair per run (POST /auth/refresh); rerun clean |
Notes: money's worked checks (16,800 max spend, the balance trace, the 1,200 refund) agree with the logged runs. Live-clock confirms the room shows no bar without a socket, so the spinner measure is valid on the mock build. Contract: by-code then by-id is fixable on our side (seed the drop's cache from the by-code answer), with no request needed.

## Follow-ups
- **The live room on drop-backend over `wss:`:** waiting on drop-backend's dev gateway (raised by the PM, 30 Nov), or staging, which is F12b's. Then the smoke's bids move into the room, and the room's budgets move to the live build.
- **The Slow 3G budget** (TTI < 4 s): a bundle change. Smaller first-load JS and fewer chunk waves (BACKLOG §4's bundle-splitting rows), the 48 KB font off the critical path, and the boot's API reads earlier.
- **Detail's second read:** seed the drop's query from `GET /drops/by-code/{code}`'s full answer, so `use-drop-id` doesn't read `/drops/{id}` again. That saves a round trip before Detail's first paint.
- **The room's first tap after a cold load** misses 100 ms (152 and 209 ms; the next taps 57–58 ms): what the page still runs then (the long tasks after the bar shows), and on a real device (F12b).
- **Detail and the room on Lighthouse mobile** (4.52 s, 8.87 s): Detail's second read below; the room's figure again once it runs on the live build.
- **SEC1:** a request helper that redacts Playwright's call log for the smoke and the budgets.
- **Q13:** the shared `e2e/backend-session.ts`.
- **C2:** optionally, ask drop-backend for one line in `LedgerEntry.type` (a cancel gives the entry back as ENTRY_FEE_REFUND).
- **drop-backend's `.env`:** the owner adds `ADMIN_JWT_PUBLIC_KEY_PATH` there, so the cancel step survives a restart of `make dev`.
