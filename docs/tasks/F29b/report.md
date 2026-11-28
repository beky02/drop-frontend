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
| screen › the funding gate's postpone … read again, then the result | no invalidation → 1 failed |
| V1's ported tests (the gate, started, registration, 0.13 socket rules, edge states) | unchanged logic; their expectations moved to code links and V2 copy |

## Self-review
- Server is right: N of M, the entry and the balance only from `you` / REST answered for this page (V1's guards); nothing
  charges; after an end the drop, `me` and the wallet are read again, never patched.
- Money: santim end to end; `formatEtb` at render; the ladder's first and top fee from the drop; no literal fee.
- Clock: core-ts `remainingMs` / `countdownParts` with the socket's offset on the shared ticker; no per-component interval.
- Idempotency: no chargeable action (the top-up sheet keeps its own, F07b).
- Static export: `useDropId()` in `<Suspense>`; the sheet lazy.
- Copy: every string from `waitingRoom`, `wait`, `common`, `detail`, `states`, `live`; money lines approved or existing.

## Screens
`e2e/screenshots/wait-<state>-<en|am>.png` at 360 × 800 (not committed), 13 states above.

## Review findings

## Gaps
- **The socket on drop-backend:** the live build opens `wss:` tickets only and drop-backend here serves `ws:`, so the
  smoke can't see the countdown on the server's clock (it checks the placeholder stays); the socket's path is the mock
  e2e's (fake live server).
- "This drop moved to Tomorrow, …": `dateLine`'s capitalised day word mid-sentence (the format's).
- The when line carries the Ethiopian year (`dateLine` has no year-less form; the board's "Hidar 16"): it wraps at 360.

## Owner asks
- None new. F25b's AC 2 half (the postponed countdown e2e) is done here: strike it from F25b (the PM).
