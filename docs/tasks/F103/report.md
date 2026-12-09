# F103 — Report

## Review brief
- **What:** the public Winner page `/winner/?code=DR-…` (static route, query param in `<Suspense>`), phone at 360 and a lazy desktop chunk from 1024 px, from the owner's six Winner detail boards without the Clock column (that is F103b).
- **Phone:** `features/winner/winner-screen.tsx` (route, lookup, layout switch, phone body), `parts.tsx` (the reads, the page state and every hook both layouts share: tiles, rows shown, Show all / Load earlier, checks, share), `winner-view.ts` (pure: outcome, delivery, silence N, the entry + bids line, locked at, More winners), `winner.module.css`.
- **Desktop:** `features/winner/desktop/{desktop-winner.tsx, desktop.module.css, desktop-winner-lazy.tsx}` (lazy) and `winner-skeleton.tsx` + `skeleton.module.css` (first load). The table: # · Server time (ms) · Player · Bid; Download CSV; Share beside Find your next drop.
- **Data (no new endpoint):** the by-code lookup, `resultQuery`, `bidPagesQuery` (only once the result has bids), `winnersQuery` (Home's key), all token-less; new `readLogCsv` in `packages/api/src/queries/public.ts` for `GET /public/drops/{dropId}/log.csv` (plan D7).
- **Links (D12):** `lib/result-href.ts` → `/winner/?code=…`, and every public result link through it: Winners (hero, rows, desktop card: the href only), Home's winner card and hero slide, Just ended (phone, desktop), WINNER_ANNOUNCED; Fairness already used it.
- **Shell:** `/winner` shows the BottomNav with Winners current but no tab header (`NAV_ONLY` in `app-shell.tsx`); the top bar marks Winners current (`SECTION_OF` in `top-bar.tsx`).
- **Copy:** new `winner` namespace (en + am from the boards; generic am endings, D3); money lines in money-copy §17; "Cancelled · all refunded" reuses the approved `fairness.logCancelled`.
- **Outside owns** (listed in plan.md Files): `app-shell` + test, `top-bar` + test, `packages/api` public query + test, the link call sites and their tests, the `placeholder` messages (the route row's title), `routes.test.ts` (three-digit ids), money-copy §17, the relinked e2e specs.
- **Risk:** rule 9 (masks only when sent), the silence maths (floor, never negative), a row's fee (`ladderSantim[bidNumber − 1]`), `/` at 296.91 of 300.
- **Decisions:** auto-approved plan (D1–D12) on the spec's Decided list. **Not done:** the Clock column (F103b), dates in Getting the prize (private), a staff claim.

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), on `ec5b6960` + the test and format commits:
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; warnings only in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS: miniapp 254/254 (17 files, incl. winner 17 + winner-view 10, result-href), api 6/6 (`public.test.ts`), i18n 37/37 | `pnpm vitest run …` per package |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `npx prettier --check …` |
| mock build | PASS | `pnpm build:mock` |
| the winner e2e | PASS 40/40: `winner` 19, `desktop-winner` 21 | `pnpm exec playwright test e2e/winner.spec.ts e2e/desktop-winner.spec.ts --project=static` |
| the linked e2e (every spec the diff touches, and the areas that link here) | PASS 437/437: winner, desktop-winner, desktop-winners, winners, how-fairness, desktop-info, back, desktop-off-phone, routes, drops, desktop-drops, notifications, shell, old-links, home, home-signed-in | same, with those files |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Not run here (not served by the static e2e project): `live-demo.spec.ts` and `live-backend.smoke.ts` (only their expected Home/Fairness hrefs changed to `/winner/?code=`); the PM's full verify and smoke on main cover them.

Size-limit (kB gzipped; F101's final in brackets): `/` 296.91 (296.79) · `/drop` 295.14 (295.07) · `/drops` 294.08 (294.01) · `/drop/live` 291.91 · `/drop/wait` 290.61 · `/me` 289.49 · `/drop/result` 287.97 · **`/winner` 286.27 (new)** · `/practice/live` 286.24 · `/drop/joined` 285.83 · `/drop/bids` 284.58 · `/me/drops` 283.42 · `/winners` 282.62 (282.56) · `/legal/terms` 282.26 · `/claim` 280.76 · `/how-it-works` 279.95 · `/claim/status` 279.79 · `/legal/privacy` 279.61 · `/help` 279.54 · `/me/notifications` 278.15 · `/claim/called` 278.05 · `/me/transactions` 277.78 · `/me/wallet` 277.04 · `/me/limits` 276.73 · `/fairness` 276.64 · `/practice` 275.65 · `/practice/quiz` 275.63 · `/practice/done` 275.32 · `/story` 273.6 · `/welcome` 272.86 · `/drop/joining` 270.02 · `/login/code` 267.27 · `/signup` 267.25 · `/login` 267.25. Every route +~0.07–0.13 kB (the route table row, the winner messages' registration, the shell's `NAV_ONLY`).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 All six boards, no Clock column, 360 + 1440/1280/1024, en + am, guest + signed in, `checkScreen` | PASS | `e2e/winner.spec.ts` `winner-{won,guest,delivered,cancelled,pending,loading,notfound}-{en,am}` + `winner-all-{en,am}`; `e2e/desktop-winner.spec.ts` `desk-winner-{won,guest}-{1440,1280,1024}-{en,am}` + `desk-winner-{cancelled,pending,loading,delivered}-1440-{en,am}`: 40/40 with `checkScreen` (overflow, 48 px targets, Amharic ≥ 13 px / 1.5, axe) |
| 2 "Nobody bid in N seconds" and the end row from `closedAt − winningBid.acceptedAt` | PASS | `winner-view.test.ts` "whole seconds, rounded down", "never negative; null when a time is missing…"; `winner.test.tsx` "AC2: … rounded down" (10.9 s → 10, line and end row) and the desktop table's wide end row "no new bid in 30 seconds" |
| 3 Show all pages newest first, the end row on top (e2e) | PASS | `e2e/winner.spec.ts` "AC3: Show all pages the log newest first, the end row always on top"; `winner.test.tsx` "AC3: …" (6 → 50 → 100, `beforeSeq` 363, descending, end row first, each row's fee) |
| 4 Won ✓ + Delivered ✓ / On its way, no dates, no We called; cancelled card | PASS | `winner.test.tsx` "AC4: Getting the prize is Won ✓ and On its way, no dates and no We called; delivered: ✓ and the chip", "a forfeited prize: Won ✓ only…", "AC4: a cancelled drop: Cancelled · all refunded…"; `winner-view.test.ts` "delivery: …". Wording "all refunded" (approved) vs the spec's "everyone refunded": an ask below |
| 5 Masks only when sent, winner and bidders (unit) | PASS | `winner.test.tsx` "AC5: the winner's mask only when sent, else Verified · number hidden", "AC5: a bidder's mask only when sent; nothing for one without" |
| 6 Every result link opens `/winner/?code=…` (e2e from Winners, Home, Fairness) | PASS | `e2e/winner.spec.ts` "AC6: Winners' hero and rows open the Winner page", "AC6: Home's They tapped last opens the Winner page"; `e2e/how-fairness.spec.ts` (Fairness' results, href and URL); `e2e/desktop-winners.spec.ts` AC4 (desktop card); `e2e/back.spec.ts` "Winners → Winner"; unit: `result-href.test.ts`, winners, desktop-winners, home strip + hero, drops (phone, desktop), notification-row |
| 7 Every route < 300 kB | PASS | `pnpm size` above: largest `/` 296.91, `/winner` 286.27 |
| 8 The task gate green, small tests only | PASS | the table above |

## Tests proven
Each broken once, seen red, restored:
| Test | What was broken |
|---|---|
| winner-view "whole seconds, rounded down"; winner "AC2: … rounded down" | `silenceSeconds` with `Math.round` instead of `Math.floor` |
| winner "AC5: a bidder's mask only when sent…" | a row's mask shown whether sent or not |
| winner "AC5: the winner's mask only when sent…" | the winner card's mask hard-coded |
| winner "AC4: … no dates …", "a forfeited prize …" | `closedAt` printed beside Won |
| winner "AC3: …", "AC4: a cancelled drop …" | Show all never shown |
| winner-view "cancelled …"; winner "AC4: a cancelled drop …" | a CANCELLED result read as no winner |
| result-href "opens the Winner page …", notification-row, desktop-winners AC4, winners hero | `resultHref` back to `/drop/result` |
| winner (desktop) "Download CSV … `<code>-bid-log.csv`" | the file saved as `bid-log.csv` |
| winner (desktop) "the table: … the wide end row on top …" | the end row without its seconds |
| winner "AC3: …" (phone) and the desktop table test | a row's fee read as `ladderSantim[bidNumber]` (off by one). First stayed green: the tests now set `bidNumber`s and assert the fee |

## Self-review
- Server is right: read-only page; nothing is computed in place of a server figure (the spend tile is `winnerSpentSantim`; the entry + bids line shows only when it adds up to it, D5).
- Money: santim end to end, `formatEtb` at render only; no `/ 100`, `toFixed`, `parseFloat`; fees from `drop.ladderSantim`, no literals.
- Clock: no countdown; the silence is from the result's two server times (`Date.parse`), no `Date.now()`, no timers.
- Idempotency: no chargeable action on the page.
- New values: `resultHref` grepped at every result link (D12 list); the participant's own paths unchanged (spec item 9).
- Async tests: `found()` / `findBy…` / `waitFor` on the data asserted; e2e waits for the result or the mocks before checks.
- Static export: one HTML for `/winner`; `useSearchParams` inside `<Suspense>`; no server features.
- Boundaries and privacy: `phoneMask` / `winnerPhoneMask` only from the API, else "Verified · number hidden" (winner) or nothing (rows); the CSV is read through the API client, the href carries no data.
- Copy: all via `packages/i18n`, en + am; check-i18n green.
- Screens: every state has en + am at 360, and desktop at 1440 / 1280 / 1024 (won, guest) plus the other states at 1440.
- Docs: plan Files and AC → tests updated to the code.

## Screens
`e2e/screenshots/` (not committed):
| Board | State | en | am | Matches? |
|---|---|---|---|---|
| Winner (phone) | won, signed in | `winner-won-en.png` | `winner-won-am.png` | yes (no Clock column, no dates in the steps) |
| Winner (phone) | guest | `winner-guest-en.png` | `winner-guest-am.png` | yes |
| Winner (phone) | delivered | `winner-delivered-en.png` | `winner-delivered-am.png` | yes (the chip on the prize, Delivered ✓) |
| Winner (phone) | cancelled | `winner-cancelled-en.png` | `winner-cancelled-am.png` | yes (no board: the handover's card) |
| Winner (phone) | pending (409) | `winner-pending-en.png` | `winner-pending-am.png` | yes (handover) |
| Winner (phone) | loading | `winner-loading-en.png` | `winner-loading-am.png` | yes |
| Winner (phone) | not found | `winner-notfound-en.png` | `winner-notfound-am.png` | yes (the app's not-found) |
| Winner (phone) | Show all | `winner-all-en.png` | `winner-all-am.png` | yes |
| Winner (desktop) | won, 1440 / 1280 / 1024 | `desk-winner-won-{1440,1280,1024}-en.png` | `…-am.png` | yes (4 tiles across from 1280, 2 × 2 at 1024) |
| Winner (desktop) | guest, 1440 / 1280 / 1024 | `desk-winner-guest-{1440,1280,1024}-en.png` | `…-am.png` | yes (Verified · number hidden) |
| Winner (desktop) | delivered / cancelled / pending / loading, 1440 | `desk-winner-{delivered,cancelled,pending,loading}-1440-en.png` | `…-am.png` | yes |

Deviations (all from the plan): no Clock column (F103b); no dates and no "We called" in Getting the prize (spec); the two steps fill the board's three columns (Delivery spans two); the paper phone header (BackBar on paper, D8); Amharic headings at line-height 1.5 (the boards' pixel heights are under it); a long prize worth ("ETB 150,000") widens its tile's column rather than being cut.

## Gaps and follow-ups
- **Copy asks for the PM** (not blocking; plan D3): "Cancelled · all refunded" (approved line) vs the spec's "everyone refunded" (would need am); the generic am endings instead of the boards' feminine ones (native review); "On its way" am "በመንገድ ላይ ነው"; FORFEITED shows Won ✓ only; NO_WINNER uses `resultStates.noTitle`.
- **Kit:** the BottomNav marks Winners `aria-current="page"` on `/winner` (the top bar says `"true"`); a `current` value prop on the kit's nav would fix it (small, `packages/ui`).
- **Mock data:** the mock's log numbers bids per handle in its own way, so Abel_77's winning bid (seq 412) shows ETB 2 while the spend line says 6 bids up to ETB 15. Mock only (the server's `bidNumber` is the player's own count); fixing `packages/api` mocks is outside owns.
- `live-demo.spec.ts` / `live-backend.smoke.ts`: only expected hrefs changed; run on main by the PM.

## Contract requests
None (request 029 → F103b, already raised by the PM).
