# F29b — report (the waiting room, C5)

## Review brief
- **The screen** (`features/wait/wait-screen.tsx`, rewritten): V1's gate kept (who waits here, the sticky way out, the
  resync, `noSession` / `notFound` / `replaced`), on `useDropId()`; the V2 look: BackBar + WalletChip, PrizeCard, the
  countdown card, Get ready, the pinned disabled "Starts in" button (kit StickyActionBar). The top-up sheet is lazy and
  only with `flags.topup` (D8).
- **Get ready** (`components/get-ready.tsx`, the board's rows, not the kit's ChecklistCard: D3): entry paid
  (`entryPaidSantim`), "covers N of M" (`readiness.ts` with `maxBids`, D4; ok when all, amber when short), the fees, the
  clock rule, the SMS line only while `smsReminders` is on; `demoLow` only when N = 0 in phase 1; "Top up ›" only with
  `flags.topup`.
- **The countdown** (`components/start-boxes.tsx`): core-ts `remainingMs` + `countdownParts` on the shared ticker with
  the socket's offset; placeholders until it is known (D5).
- **Postponed** (the owner's answer 1, D2): `live.moved` (B25) → the new start wins over the snapshot and REST, the
  approved moved banner; a drop read with `postponedFromStartAt` → the same banner; a postpone without a new start or a
  cancel → the drop, its `me` and the wallet invalidated, then the result. `leave-for.ts`: postponed → the result, every
  link by code (`dropHref`).
- **Copy**: `waitingRoom` from the handoff and money-copy by script (`c.0`–`c.2` existing, `c.4` and `moved` approved,
  `demoLow` = `money.demoLow`).
- **Where the risk is**: N of M vs the server's numbers; the moved start against a stale read; the hand-over to the room
  (no reload, no flash); a refund promise on a V2 postpone.
- **Not done**: Practise once more (F35); the SMS switch (Settings); the 0.13.16 sync (F30c).

## Automated gate (lean, before review) — 43476ea + smoke
| check | result |
|---|---|
| `pnpm check` | PASS (miniapp 1,408 tests) |
| `pnpm build` + static export | PASS (in `pnpm smoke`) |
| `pnpm size` | PASS: `/drop/wait` **275.61 kB** (278 before: the top-up sheet lazy), `/drop/live` 282.11, `/drop/result` 274.35 |
| `pnpm build:mock`, then `playwright --project=static` wait-room, topup, routes, live-demo, live-room, detail, my-drops | 274/276, then PASS: the demo journey's V1 selector fixed (rerun green); `live-joined-toast` failed under load (load avg 15) and in parallel repeats (they share one fake-live scope), passed alone and 6/6 serially — a flake, untouched by this branch (watched in the final verify) |
| `pnpm smoke` (drop-backend :8000, `make seed-drop` first, `DROP_PORT_BASE=4173`) | PASS 10/10: the waiting room of the drop the app joined — the entry paid and "covers 10 of 10" from drop-backend's numbers, no countdown from the phone's clock |

**Final `pnpm verify` under the lock** (the review fixes 51f2c6d and main f7ab2af merged in: F30c, contract 0.13.16):
PASS on the second run — check (turbo 30/30, scripts 181), build and static export, size-limit (`/drop/wait` **275.84 kB**,
`/drop/live` 282.2 kB, `/drop/result` 274.44 kB: all under 290), Playwright static 751 passed, live 36, dev 2. The first run
had 750 passed and one failure: `live-room › live-joined-toast-en` stayed on Detail after the join (F28a's recorded load
flake in F27b's flow; this branch doesn't touch it; Gaps). The smoke before it: 12/12 on drop-backend (fresh
`make seed-drop`), the waiting-room step included. drop-backend's PM was told before each run.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `e2e/wait-room.spec.ts`: 13 states × en, am (ready, short, none, sms-off, postponed, days, checking, ready-error, loading, offline, error, not-found, replaced); "not registered: … Detail, by the drop's code" |
| 2 | PASS | `e2e/wait-room.spec.ts` › "a phone clock off by minutes …" (7 min fast; ± 1 s) |
| 3 | PASS | `e2e/wait-room.spec.ts` › "started opens the live room once …": `window.__sameDocument` survives, replaced once, no flash |
| 4 | PASS | `wait-room.test.tsx` › postponed (2 tests), › the funding gate's postpone; `leave-for.test.ts` |
| 5 | PASS | `readiness.test.ts` › N of M (3 tests) |
| 6 | PASS | `rg "useV1DropId\|data-readiness" apps/miniapp/src/features/wait` → none; `/drop/wait` 275.61 kB |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| readiness › M from maxBids … (AC5) | `total` from the ladder's length → 1 failed |
| leave-for › an end event decides … (postponed → the result) | postponed → Detail (V1) → 1 failed |
| screen › the product, the countdown … Get ready (AC1) | the demo line whenever top-ups are off → 1 failed; the SMS line always → 1 failed; Top up without the flag → 1 failed |
| screen › a later you moves the line … | the cover row always amber → 1 failed |
| screen › postponed › a postpone with a new start … | REST's start first → 1 failed; no moved banner → 1 failed |
| screen › postponed › a drop read with postponedFromStartAt | the REST field ignored → 1 failed |
| screen › the funding gate's postpone … the drop marked stale, me and the wallet once each (Q2, Q3) | the screen's own me/wallet invalidation back → 1 failed (read twice); before the fix: no drop invalidation → 1 failed |
| screen › moved twice, the second move in a fresh snapshot (L1) | the move before the snapshot → 1 failed |
| screen › numbers outside the contract cost Get ready only (Q1) | Get ready out of the room's boundary → 1 failed (a first version with `bidsUsed: 11` stayed green: the validator drops it; rewritten with a negative balance, which the contract doesn't bound) |
| screen › a postpone with a new start: the drop marked stale (C2) | stale on an end only → 1 failed |
| screen › a prize without the server's price (M1) | the prize card with ETB 0 → 1 failed |
| screen › … Most this drop can cost · ETB 168 (M2, S1) | the row missing → 1 failed |
| screen › the socket says LIVE before the drop's read answers: one way out (L3) | the guard by the whole link (id, then code) → 1 failed |
| V1's ported tests (the gate, started, registration, 0.13 socket rules, edge states) | unchanged logic; their expectations moved to code links and V2 copy |

## Self-review
- Server is right: N of M, the entry and the balance only from `you` / REST answered for this page (V1's guards); nothing
  charges; after an end or a move the drop is marked stale for the next page and the live provider re-reads `me` and the
  wallet (spread), never patched.
- Money: santim end to end; `formatEtb` at render; the ladder's first and top fee from the drop; no literal fee.
- Clock: core-ts `remainingMs` / `countdownParts` with the socket's offset on the shared ticker; no per-component interval.
- Idempotency: no chargeable action (the top-up sheet keeps its own, F07b).
- Static export: `useDropId()` in `<Suspense>`; the sheet lazy.
- Copy: every string from `waitingRoom`, `wait`, `common`, `detail`, `states`, `live`; money lines approved or existing.

## Screens
`e2e/screenshots/wait-<state>-<en|am>.png` at 360 × 800 (not committed), 13 states above.

## Review findings
Six reviewers on 110d15a: contract-keeper PASS; spec-verifier, quality, design-match, money, live-clock FAIL (3 BLOCKER,
5 MAJOR). Fixes in 51f2c6d, each with a test that fails without it (Tests proven); nobody re-reviewed them.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | BLOCKER | the move's start before the snapshot's: a second move in a fresh snapshot lost to the stale first one | fixed 51f2c6d: the snapshot first |
| M1 = C1 | money, contract | BLOCKER / MINOR | a null reference price showed "Prize worth ETB 0" | fixed: no prize line without the price (the live room's rule) |
| S1 = M2 | spec, money | BLOCKER / MAJOR | rule 7: the most the drop can cost wasn't shown before the first bid (V1 had it) | fixed: Get ready's row with `join.sheet.maxL` and `maxSpendSantim` (plan D11); owner ask below |
| Q1 | quality | MAJOR | `readiness` ran outside the room's boundary: a throw blanked the screen and the hand-over | fixed: under the boundary (plan D12) |
| Q2 = C2 | quality, contract | MAJOR / MINOR | the screen re-read me and the wallet itself on an end (doubled, unspread); nothing on a move | fixed: the drop marked stale on an end or a move; me and the wallet the provider's |
| D1 | design-match | MAJOR | the Amharic title cut beside a four-digit balance | fixed: the board's 20/26 bar, wrapping (plan D7) |
| D2 | design-match | MAJOR | Try again edge to edge on error, offline, replaced | fixed: the page's gutter |
| Q3 | quality | MINOR | the re-read asserts passed on the provider's refetch | fixed: exact counts |
| Q4 | quality | MINOR | the minute tick re-rendered the whole room | fixed: the when line and the banner tick alone |
| Q5 | quality | MINOR | the top-up sheet unmounted on close | fixed: kept mounted once opened |
| Q6 | quality | MINOR | the smoke's placeholder check passed at first paint | fixed: after the ticket's refusal |
| Q7 | quality | MINOR | V1 `wait` lines unused | kept for F36's V1 cleanup (plan D10) |
| L2 | live-clock | MINOR | day words from the phone's clock | fixed: the server's time once known |
| L3 | live-clock | MINOR | the id-then-code single replace untested | test added |
| D3 | design-match | MINOR | the prize card met the bar; content jumped 8 px on load | fixed: `pt-s-2`, a paper bar |
| D6 | design-match | MINOR | the chip's arrival moved the title | fixed: its room held |
| D4 | design-match | MINOR | the when line wraps (the Ethiopian year) | follow-up: a year-less `dateLine` (packages/i18n) |
| D5 | design-match | MINOR | "moved to Tomorrow" capitalised | follow-up: a sentence-case day word (packages/i18n) |
| S3 | spec | MINOR | the route row named V1's frame | fixed |
| S4 | spec | MINOR | the short e2e state didn't assert no Top up | fixed |
| S5 | spec | MINOR | AC4's "no refund wording" vs the approved line | fixed: reworded |
| S6 | spec | MINOR | F29a's smoke race fix not in the plan | fixed: noted |
| C3 | contract | MINOR | comments cited 0.13.16 as current | fixed: marked F30c's |
| M3 | money | MINOR | a free entry would read "Entry paid · ETB 0" | owner ask (as F29a's M6) |
| S2 | spec | MINOR | the README row | rejected: lane mode, the PM's |

Notes:
- Two reviewers ran short Playwright jobs on the existing build during the PM's hold (launched before it); told the PM.
- The chip's amber is now "the balance can't pay the next fee" (the room's rule), not N = 0 computed outside the boundary.

## Gaps
- **Flaky:** `live-room › live-joined-toast-<en|am>` stays on Detail after the live join when the join's answer comes
  late under load (F28a's Gaps; F27b's flow): failed in this task's lean gate and the first final run, passed alone,
  serially 6/6 and in the second final run. A follow-up for the join flow, not this screen.
- **The socket on drop-backend:** the live build opens `wss:` tickets only and drop-backend here serves `ws:`, so the
  smoke can't see the countdown on the server's clock (it checks the placeholder stays); the socket's path is the mock
  e2e's (fake live server).
- "This drop moved to Tomorrow, …": `dateLine`'s capitalised day word mid-sentence (the format's).
- The when line carries the Ethiopian year (`dateLine` has no year-less form; the board's "Hidar 16"): it wraps at 360.

## Owner asks
- **Rule 7 in the waiting room** (D11): "Most this drop can cost · ETB 168" in Get ready, the join sheet's approved label;
  the board has no row for it. Keep, move, or reword?
- **Free entry** (M3): a drop with entry ETB 0 would read "Entry paid · ETB 0".
- F25b's AC 2 half (the postponed countdown e2e) is done here: strike it from F25b (the PM).
