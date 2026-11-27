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
