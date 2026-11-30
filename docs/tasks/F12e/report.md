# F12e — report (F12b's part without a device)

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

## Journeys on drop-backend (AC 1)
`DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke`, right after `make seed-drop MINUTES=2`, fresh numbers (never +251900000005). The fifth run, at dd75d02's code: **22 passed, 1 skipped** (F32b, the seeded winner: no seeded award, and it signs in +251900000005), 5.2 min:
- `joined live Seed phone in the app for 1000 santim (max 16800 shown), then bid 1 for 200; balance 97800 santim`
- `cancelled DR-QZ9J4 after a bid: 1200 santim back (entry 1000 + bid 200); the result, H1 and H2 show it`
- `won DR-QS7G7 and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown`

Earlier runs, and what each found:
1. The room's socket never opened (see the gaps): its bids moved to the API.
2. The claim's body isn't readable from Playwright, as F32b found; its keyed replay proves it instead.
3. The cancel's refund types (above).
4. An ECONNRESET while polling the close, when drop-backend's API reloaded (uvicorn `--reload`): the polls now treat a dropped request as "unreachable" and keep waiting.

## Budgets under the low-end profile (AC 2)
`DROP_PORT_BASE=4173 pnpm budgets` after `make seed-drop`. Settings: 4× CPU, 360 × 800, 3 cold loads per page (medians). TTI is Lighthouse's observed definition (`e2e/tti.ts`). Run 10:17–10:22 EAT with the verify lock free (lane B's verify had finished). An earlier Home run beside lane B's verify gave the same figure (11.3 s).

| page | build, server | Slow 3G (DevTools; the budget) | Lighthouse mobile |
|---|---|---|---|
| Home | live, nginx 1.27 (gzip), drop-backend | TTI **11.3 s** (8.9, 11.3, 11.3), FCP 5.4 s | TTI **2.05 s**, FCP 0.8 s |
| Detail | live, nginx 1.27, drop-backend | TTI **15.9 s**, FCP 15.9 s | TTI **2.58 s**, FCP 2.6 s |
| Live room | mock + fake live server | TTI **20.0 s**, FCP 9.0 s | TTI **7.2 s**, FCP 1.7 s |
| Room: Bid's input-to-spinner | mock + fake live | **39 ms** median (137, 38, 39) | **93 ms** median (151, 93, 45) |

**The gap, and its cause.** Lighthouse's mobile profile passes for Home and Detail, and the room's input-to-spinner median is under 100 ms in both profiles. DevTools' Slow 3G misses 4 s everywhere. A waterfall of the same build (Slow 3G, 4× CPU) shows why:
- **Bytes:** about 345 KB goes over the wire: 282 KB of first-load JS, the 48 KB woff2 on the critical path and 13 KB of CSS. At 50 KB/s that is about 7 s of transfer alone, which is why the plan expected this.
- **Chained round trips at 2,000 ms each:**
  - the document (2.1 s);
  - the first chunk wave (to 8.9 s);
  - two more chunk waves found only as the earlier ones run (to 18.6 s);
  - the API reads, which start only after boot (11.6 s).
- **Detail** paints nothing contentful until a second sequential read answers: `by-code`, then the drop by id (FCP 15.8 s, the moment that read lands).
- **The room on the mock build:** its TTI includes MSW's worker start and leaves out the API's network. It's an upper bound for the JS, not a live-build figure.
- **The first tap of a cold browser** was 137–151 ms in both profiles; the next taps were 38–93 ms.

None of these is fixable here without a bundle change. They are follow-ups below.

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

## Automated gate (lean, HEAD 2b09c4c)
| check | result |
|---|---|
| `pnpm check` | PASS. The first run's root tests hit ENOSPC (the disk was full for a moment while lane B's verify ran); `scripts/sync-contracts.test.mjs` then passed alone (44), and the steps after it passed (root tests 238, i18n, generated types, format, static export). Turbo: 30/30. |
| `pnpm build` (live) | PASS (`api base: http://localhost:8000/v1`) |
| `pnpm size` | PASS: largest `/drop/live` 284.55, `/drop` 284.31, `/` 282.65 kB gzipped (limit 290; no app change since F41) |
| `playwright test --project=live` | PASS, 65 |
| `pnpm predeploy` on the live build | PASS (`api-mode check --expect live`, then `nginx -t` OK) |
| `pnpm predeploy` on the mock build | FAILS as it must (the red case) |
| `pnpm smoke` (real backend) | 22 passed, 1 skipped (F32b) |
| `pnpm budgets` | the numbers above. Home and Detail pass on Lighthouse mobile and miss on Slow 3G; the room is red on Slow 3G's TTI (the gap named above) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `pnpm smoke`: the live join, the cancel and the win and claim all pass on drop-backend, each seen red first. The claim step is the account's own award, so it no longer skips. The room's bids go through the API (see the gaps). |
| 2 | PASS (with the gap named) | the budgets table: the numbers in report.md; Slow 3G's gap with its cause (bytes, chained round trips, Detail's second read), as follow-ups |
| 3 | PASS | `nginx-syntax.test.mjs` (a bad conf), `predeploy` (a mock build), `resolveApiBase` and `build:release` (an `http:` base), the sim marker (a build with the sim): each runs from a script, each with its red case |
| 4 | in progress | F12b's spec lists only devices and telebirr (312eec5); `pnpm verify` after the panel |

## Gaps
- **The live room on the real backend:** not proven here.
  - drop-backend's dev gateway hands out `ws://localhost:8001` tickets, and a live build takes `wss:` only (F12d SEC2, kept, agreed with the PM). So the smoke's bids go through the API, and the room's budgets run on the mock build.
  - The room's own bid and spinner on drop-backend wait for a `wss:` dev gateway (waiting on drop-backend) or staging (F12b).
- **The cancel needs the dev admin key in drop-backend's running `make dev`.** Its PM restarted the stack with `ADMIN_JWT_PUBLIC_KEY_PATH` on 30 Nov. That lives only in the running stack: a restart without it brings back 401 (the step then skips, with that reason) until the owner adds the line to drop-backend's `.env`.
- **The budgets are a laptop's emulation (CDP)**, not a low-end Android. F12b keeps the device run.
- **The room's TTI is the mock build's** (MSW, no API network).
- **A failed smoke step can print the run's bearer token** in Playwright's request log (an `apiRequestContext` error shows the headers). It's a dev token, 15 minutes, in a local log only; this was already so before F12e.
- **The full disk** (ENOSPC once in `pnpm check`): the machine is at 99%.
