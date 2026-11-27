# F27b — report

## Review brief
- **Split** at the plan gate (the lead: ~4.5–5 h): C4 You're in and the real-backend join flow → F27c (plan D1).
- **Detail** (`features/drop/drop-detail.tsx`, `detail-stage.tsx`, `detail-bar.tsx`; route `app/drop/page.tsx`):
  `useDropId()` (`?code=` / `?id=`), the stage (the lobby clock and phase for a running drop, the countdown for an
  upcoming one, on the server's now from the socket's offset), the cost card, About, SupportRow; the sticky bar is F27a's
  `detailBar` (the drop's fee on every priced button; phase 1's demo line when low; `joinClosed` dropped when the drop is
  read again or its opening passes).
- **C1b** (`features/drop/components/bid-prices-sheet.tsx`): the drop's own ladder and totals; the load error when they
  don't add up to `maxSpendSantim`.
- **C2** (`features/join/join-sheet.tsx`): pay and live (the red-tinted warning and the max row), the tick (also when
  the server asks for it), the limit meter only with `flags.saferPlay`, refusal views without a "not charged" line; the
  join is F27a's `useJoin` owned by the Detail; a live join → `/drop/live/?id=` with the 201's amount in the toast.
- **Links:** `dropHref` by `?code=` when the drop has one (`lib/links.ts`, signature unchanged).
- **Copy** (D3): every money line copied from money-copy.md by a script (no retyping); twins in F27b's namespaces.
- **Kept unrouted** (the PM's call): V1 Detail and its join sheets, the top-up tests' hosts; their helper
  (`src/test/detail.tsx`, outside owns) mounts them with V1's copy set.
- **Risk:** money (the tick, the toast's amount, `closedBody` only when nothing may have charged), live (the server's
  now, the lobby only for a non-player), the bundle (`/drop`).

## Self-review
- Server is right: no "joined", lower balance or charge before the answer; the bar and the sheet's button are busy
  through the join and its Retry-After hold; a live join's toast says the 201's `entryFeeSantim` (a fee changed after
  the page read it is the 201's, test); F27a's join refetches the wallet, the lists, the drop and `/me`.
- Money: every amount from the API through `useFormatEtb()` (with `noBreak` so "ETB 168" never splits); the bar's fee is
  `detailBar`'s (the drop's); the sheet's "before → after" is the wallet's balance and the drop's fee, shown before
  paying as the preview the board draws; no literal fee.
- Clock: the countdown and `detailBar`'s now are the shared ticker's `useNow()` plus the socket's `serverOffsetMs`; the
  lobby clock is `LiveDrop.remainingMs` (core-ts); no `Date.now()` during render (lint).
- Idempotency: F27a's `useJoin` (one key per tap, kept with its tick), owned by the Detail, so a sheet closed and
  reopened keeps the same join.
- New values: `mayHaveCharged` read from the failed tap's variables in `onError`; `closedBody` only when it holds.
- Async tests: each waits on the answer (`run()` on fake timers) before asserting the push, the toast or the view.
- Static export: `useSearchParams` inside `<Suspense>`; sheets by `?sheet=` with `router.replace`; no dynamic segment.
- Privacy: no phone number shown.
- Copy: every string via `dropDetail`, `bidPricesSheet`, `join` (en and am) — money lines copied by script (list below).
- Screens: every Screens-and-states row in en and am (`e2e/detail.spec.ts`); checked by eye against the boards.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (after the V2 type names: `tokens.test.ts` refused V1's `text-body` in V2 files) | `pnpm check` |
| build, size | PASS; `/drop` 277.27 kB (V1 Detail's was 277.7), largest route 285.07 kB | `pnpm build`, `pnpm size` |
| e2e | PASS: live 37, static 663/663 (Detail, C1b, C2 in en and am; the Sheet check; the demo journey) | `playwright test --project=live`, `--project=static` |
| final `pnpm verify` | pending | under the lock |

## Acceptance criteria (the parent's, F27b's part)
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/detail.spec.ts`: detail-{enough, low, joined, live, live-joined, paused, ended, moved, moved-joined, loading, notfound, error, offline, prices, prices-error} and join-{tick, pay, live, closed, ack, failed}, en and am, `checkScreen()` |
| 3 | PASS | `bid-prices-sheet.test.tsx` (4) |
| 4 (screen) | PASS | `drop-detail.test.tsx` › the tick gates Pay; ticked, the body reaches the server (the mock records the tick) |
| 5 (views) | PASS | `drop-detail.test.tsx` › FLAG_OFF / EXCLUDED / no answer (no "charged"), ENTRY_FEE_ACK_REQUIRED (the tick), INSUFFICIENT_FUNDS (the demo line, no Pay), JOIN_CLOSED (the sheet closes) |
| 7 | PASS | `drop-detail.test.tsx` › a live join lands in the room with the 201's amount (a fee changed after the read) and no sheet; e2e journey |
| 8 | PASS | `drop-detail.test.tsx` › no limit meter while safer play is off; with it on |
| 10 | PASS | `e2e/detail.spec.ts` › the Sheet holds focus, closes on Escape and gives focus back (C1b, C2), en and am |
| 11 | PASS | the key-to-line list below; `/drop` 277.27 kB |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| bid-prices › a mismatch shows the error | the rows returned whatever the total | failed; restored |
| drop-detail › the live toast is the 201's amount | the page's fee in the toast | failed; restored |
| drop-detail › the tick gates Pay (and ENTRY_FEE_ACK_REQUIRED) | Pay not gated by the tick | 2 failed; restored |
| drop-detail › the server asks for the tick | the tick only from `/me` | failed; restored |
| drop-detail › the limit meter only with safer play | the meter always | failed; restored |

## Key-to-line list (F27 AC 11)
| Key | Line (money-copy.md row, or source) | Status there |
|---|---|---|
| `dropDetail.balLabel` | `common.balLabel` | existing |
| `dropDetail.join` | `dropDetail.join` · `dropCard.join` | existing |
| `dropDetail.joinLive` | `dropCard.joinLive` | existing |
| `dropDetail.noteOk` | `dropDetail.noteOk` | existing |
| `dropDetail.noteIn` / `noteInQuiet` | `dropDetail.noteIn` (quiet: its own text without "· we'll remind you", as the row says when alerts are off) | existing |
| `dropDetail.liveWarn`, `join.sheet.liveWarn` | `join.liveWarn` | existing |
| `dropDetail.costTitle`, `costLine` | `dropDetail.costTitle`, `dropDetail.costLine` | existing |
| `dropDetail.demoLow`, `join.sheet.demoLow` | `money.demoLow` | approved 27 Nov |
| `dropDetail.movedOpen` | `dropCard.movedOpen` | approved 27 Nov |
| `dropDetail.noteMoved` | `dropCard.moved` (the row names `dropDetail.noteMoved` as the same text) | approved 27 Nov |
| `bidPricesSheet.colTotal`, `sheetSub`, `sheetNote`, `closes` | the same keys | existing |
| `join.sheet.entry`, `from`, `during`, `firstBid`, `consentOnce`, `pay`, `payLive`, `footPay` | the same `join.*` keys | existing |
| `join.sheet.consent` | `join.consent` (O27, no amount) | approved 27 Nov |
| `join.sheet.moved` | `join.moved` | approved 27 Nov |
| `join.sheet.limitL`, `limitV`, `limitOk` | `join.limitL` · `limitV` · `limitOk` | hidden (shown only with `flags.saferPlay`, AC 8) |
| `join.sheet.closedBody` | `states.closedBody` (States board) | existing |
| `join.sheet.toastTitle`, `toastBody` | `liveRoom.toastT` · `liveRoom.toastB` | existing |
| `join.sheet.maxL` | today's `live.sheetMax` "Most this drop can cost" — the owner's 27 Nov approval of the live sheet's max row with "the existing max-spend copy" | approved (the row) |
| `join.errorBody`, `join.failed`, `join.limitFallback` | today's lines (V1 keys, unchanged) | existing (`join.errorBody` in money-copy) |
| `dropDetail.paused` | today's `live.pausedStatus` (no money claim) | — |
| `join.sheet.flagOff` | today's `live.flagOffTitle` (no money claim) | — |
| Not shipped | `join.notCharged` (pending), `dropDetail.topJoin` / `noteLow` (hidden, phase 2), the reminder chips (removed) | — |

## Contract
F27b is built and reviewed on contract 0.13.5 (the PM's call, 27 Nov 2026): drop-backend's main has since reached 0.13.8
(0.13.7's B19a serves drop codes, `GET /drops/by-code/{code}`, product categories and image sizes). That sync, the
typed-code normalisation before by-code and request 012's image sizes go to lane B's next task (F29) as its first
commit. `dropHref` already links by `?code=` on 0.13.5's `code` field where a drop has one. **Deploy note:** the server
that sends codes must ship with (or after) our 0.13.7+ sync: an older mini-app can't open a `?code=` share link.
