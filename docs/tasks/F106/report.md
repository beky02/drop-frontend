# F106 — Report

## Review brief
- **What:** from 1024 px `/drop/live` draws the owner's Desktop row 4 boards (outbid, leading, final phase) in the
  shell's desktop chrome (Drops current in the top bar, the footer): the room's notices across the top, the stage card
  (LIVE, "Live clock", the big clock, the phase pill, who leads, the product line) and the bid log card on the left,
  the action column on the right (the banner, the two-line bid button, Spent / Bids left / the bar, the ladder grid,
  the charge note, Leave). Below 1024 px nothing changes.
- **One model, two layouts:** `live/use-room.ts` (new) holds today's `Room` body moved verbatim (`useRoom` → `RoomModel`);
  `room-screen.tsx` = the hook + the layout switch (LazyBoundary, phone room as fallback) + the one top-up sheet;
  `PhoneRoom` is the old JSX. `room-notices.tsx` (moved). The phone components export their words and the lock
  (`useBidLabel`, `useBidTap`, `useHintText`, `useToneText`, `usePhaseText`, `latestBids`, `Age`): no copies.
- **Desktop chunk:** `live/desktop/{desktop-room,desktop-room-lazy,stage,bid-log,action-column,room-skeleton}.tsx` +
  `desktop.module.css`, `skeleton.module.css` (F98 first paint). Copy in the empty `liveRoomEdgeCases` namespace, added
  by the chunk (`WithMessages`): the phone payload and `page-messages.ts` are unchanged.
- **Outside owns (plan D18):** `shell/desktop-pages.test.ts`, `shell/app-shell.test.tsx`, `shell/desktop/top-bar.tsx`,
  `e2e/desktop-off-phone.spec.ts`, `docs/v2/money-copy.md` §19. Lane B (F107) touches the first four too.
- **Risk:** the extraction (regression of the phone room: its 300+ tests stay green unchanged), the lock and the
  clock at desktop width, the money figures, `/` near the 300 kB gate. **Decisions:** auto-approved plan D1–D18.
  **Not done:** the fee per log row (D1: `#seq` instead; owner ask below), a "Full bid log" link (not on the board).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task) on `f6ad977f` (main at `35706b8e`, docs only since the
branch point):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 326/326 (`live/**` with the new `desktop-room.test.tsx` 9/9 and the phone room's own files unchanged, `shell/desktop-pages`, `shell/app-shell`, `shell/desktop/*`) | `pnpm exec vitest run src/features/live src/shell/desktop-pages.test.ts src/shell/app-shell.test.tsx src/shell/desktop` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier on the diff, static export (source) | PASS | `pnpm exec prettier --check …`, `node scripts/check-static-export.mjs --source` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 267/267, no retries: desktop-live 40, desktop-loading 61, desktop-off-phone 15, live-room 60, live-demo 16, connection-room 18, live-socket 3, shell 20, back 34 | `pnpm exec playwright test e2e/desktop-live.spec.ts e2e/desktop-off-phone.spec.ts e2e/desktop-loading.spec.ts e2e/live-room.spec.ts e2e/live-demo.spec.ts e2e/connection-room.spec.ts e2e/live-socket.spec.ts e2e/shell.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; main's, F104's report, in brackets): `/` 297.36 (298.16) · `/drop` 296.39 (296.38) ·
**`/drop/live` 295.97 (293.15)** · `/drops` 295.34 (295.33) · `/me` 294.35 (294.34) · `/drop/wait` 291.87 ·
`/drop/result` 289.23 · `/me/drops` 288.57 · `/winner` 288.23 · `/practice/live` 287.61 · `/drop/joined` 287.08 ·
`/drop/bids` 285.84 · `/me/wallet` 285.52 · `/me/transactions` 284.86 · `/winners` 284.52 · `/legal/terms` 283.65 ·
`/claim/status` 282.13 · `/claim` 282.02 · `/how-it-works` 281.21 · `/legal/privacy` 281.01 · `/help` 280.80 ·
`/me/notifications` 279.41 · `/claim/called` 279.31 · `/me/limits` 277.98 · `/fairness` 277.90 · `/practice` 276.91 ·
`/practice/quiz` 276.89 · `/practice/done` 276.58 · `/story` 274.86 · `/welcome` 274.12 · `/drop/joining` 271.28 ·
`/login/code` 268.52 · `/login` 268.50 · `/signup` 268.50.
- `/drop/live` +2.82: the desktop switch (LazyBoundary, use-desktop, desktop-pages, the skeleton shapes) and the room's
  skeleton with its CSS module join the first load (F98's CSS-decided first paint); the desktop room, its copy and its
  stylesheet are a lazy chunk. `/` −0.80 (Turbopack regrouped a shared chunk; nothing of the room is in `/`).
- One fix on the way: the first desktop run failed `desk-live-placing-1440-en` (the overflow check counted the turning
  spinner's box against its wrapper span; motion is on in en only). The desktop button draws the spinner unwrapped
  (it is `aria-hidden` itself); the run above is after it.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 The three boards at 1440/1280/1024 in en and am, `checkScreen` | PASS | e2e `desk-live-{outbid,leading,final}-{1440,1280,1024}-{en,am}` (18, each: Drops current, one Main landmark, no bottom bar, the action column right of the stage at 468/380 px, ten ladder cells, nothing overflows, checkScreen full page); the other states at 1440 (22); screenshots compared with the boards (Screens) |
| 2 No optimistic leading; locked until 201/409 (unit + desktop e2e) | PASS | desktop-room.test "a tap locks the button until the 201; leading only from the server's you, never before"; e2e `desk-live-placing-1440-{en,am}` (`aria-busy`, `aria-disabled`, no leader pill, no "You're leading") |
| 3 Clock through core-ts with the offset; red only in FINAL/LAST (unit) | PASS | desktop-room.test "the clock reads deadlineAt − serverNow on the server's clock within 250 ms, through core-ts", "red only in FINAL and LAST", "final phase and leading: the amber banner counts the clock's own seconds"; e2e outbid without `data-final`, final with it |
| 4 Price = `nextFeeSantim` via `formatEtb`; Spent, max and ladder are the API's (unit, a non-board ladder) | PASS | desktop-room.test "every amount is the server's: a ladder and max that aren't the board's…" (ETB 7, ETB 13 of ETB 51, 3 / 4, ✓ 3 · 7 · 11 · 20, the bar's share) and the outbid board test (ETB 10, ETB 28 of ETB 168, 6 / 10) |
| 5 Phase 1: no top-up, no telebirr | PASS | desktop-room.test "phase 1: a low balance shows the demo line, no top-up and no telebirr anywhere"; e2e `desk-live-demo-low-1440-en` (no "top up" / "telebirr" in the room) |
| 6 The phone unchanged below 1024 | PASS | desktop-room.test "narrower than 1024 px: the phone room, unchanged", "a desktop chunk that fails: the phone room"; room.test, room-bid.test, bid-bar, leader-feed, phase-line unchanged and green; e2e live-room 60/60, live-demo 16/16, connection-room 18/18, back 34/34 at 360 px |
| 7 Every route < 300 kB | PASS | `pnpm size`: the largest `/` 297.36, `/drop/live` 295.97 |
| 8 The task gate | PASS | Automated gate above |

## Tests proven
Each new acceptance test was broken once and seen red, then restored (`desktop-room.test.tsx`):
| test | what was broken | red with |
|---|---|---|
| a tap locks the button until the 201… (AC 2) | the button reads "You're leading" while the bid is `sending` (optimistic) | `expected 'Live drop…' not to match /you're leading/i` |
| a tap locks the button until the 201… (AC 2) | `aria-disabled` dropped from the locked button | `toHaveAttribute("aria-disabled", "true")` |
| the clock reads deadlineAt − serverNow… (AC 3) | the digits a second ahead (`formatCountdown(remainingMs + 1_000)`) | `expected [ '0:53', '0:53' ] to include '0:54'` |
| red only in FINAL and LAST (AC 3) | `final` true for every phase kind | `not.toHaveAttribute("data-final")` |
| final phase and leading: the amber banner counts… (D8) | the banner's seconds floored instead of the clock's own | `expected '0:08' to be '0:09'` |
| every amount is the server's… (AC 4) | "of" the board's ETB 168 literal instead of `maxSpendSantim` | `'SpentETB 13of ETB 168'` vs `'… ETB 51'` |
| every amount is the server's… (AC 4) | the board's ladder literal instead of `snapshot.ladderSantim` | `[ 'paid', '✓ 2' ]` vs `[ 'paid', '✓ 3' ]` |
| every amount is the server's… (AC 4) | the button's price a literal ETB 10 instead of `button.feeSantim` | `'Bid · ETB 10…'` vs `'Bid · ETB 7…'` |
| phase 1: a low balance shows the demo line… (AC 5) | `topup: true` in the room model (phase 2's top-up in phase 1) | `toHaveAttribute("data-state", "demoLow")` |
| narrower than 1024 px: the phone room… (AC 6) | the desktop layout at every width | `expected <main data-desktop-room …> to be null` |
Two first tries stayed green and were replaced by the breaks above: calling `onBid` straight from the desktop button
(use-bid's own lock still refuses a second bid, so the count can't go red: the lock is proven by the state and
`aria-*` instead), and an outlined "next" cell from `bidsUsed` (equal to `nextBidNumber − 1` in that state).

## Screens
Compared side by side with `docs/tasks/F106/design/DeskLive*.png` (`e2e/screenshots/desk-live-*`, not committed):
| board | state | en | am | matches? |
|---|---|---|---|---|
| DeskLive | outbid 1440 / 1280 / 1024 | ✓ | ✓ | yes: layout, sizes, banner, button, tiles, bar, ladder, charge, Leave; deviations D1, D4, D6 |
| DeskLiveLeading | leading 1440 / 1280 / 1024 | ✓ | ✓ | yes: green banner, mint button with "Next bid: ETB 15, only if someone bids", the mint-ringed pill; D5 (am without the pronoun) |
| DeskLiveFinal | final + leading 1440 / 1280 / 1024 | ✓ | ✓ | yes: pink stage, red digits and pill, amber "Final phase · you're leading" with the ticking seconds; the reset is the fixture's 0:30 (the board's 0:10 is its LAST); D4 |
| (phone's states) | final + outbid, joined, placing, demo-low, all used, reconnecting, paused, ended 1440 | ✓ | ✓ | the phone's tone in the column's banner (D9), the hint as the button's sub-line; stale greys the stage and column |
| G1 / G3 / G2 | loading (skeleton), offline, error 1440 | ✓ | ✓ | the room's skeleton in the chrome; offline and error centred under the top bar (D16) |
At 1024 the log is one column (D2), the aside 380 px, the clock 104 px. In am at 1280–1440 a "(you)" row's name wraps
to two lines beside the longer Amharic ages (no truncation; checkScreen passes).

## Self-review
- **Server is right:** the desktop draws `RoomModel` only; "You're leading" (pill, banner, button) only from the
  server's `you` (room-state), the button locked (`sending`/`checking`, `aria-busy`, `aria-disabled`) until the 201/409
  (unit + e2e `desk-live-placing`).
- **Money:** integer santim; `formatEtb` at render only (`amountOnly` drops the prefix in the ladder, the phone's way);
  the bar's width is `spent × 100 / max` (display only, the server's two numbers); no literal fee or ladder.
- **Clock:** `useRoomClock` (core-ts `remainingMs` on `useNow(250)` with the server offset) for the digits and the final
  banner; the banner's seconds read back from `formatCountdown` so they never disagree with the digits.
- **Idempotency:** unchanged; both buttons call the one `onBid` (`useBid` creates the key at the tap).
- **New values:** each figure grepped to its slot (button fee = `button.feeSantim`, leading sub = `user.nextFeeSantim`,
  Spent = `spend.spentSantim`, of = `spend.maxSpendSantim`, ladder = `snapshot.ladderSantim`, prize = the product's).
- **Async tests:** each unit test runs the fake socket's reply (`run(50)`) and asserts the server's numbers after it; the
  e2e waits on the room's `data-state` / `data-phase` before it reads.
- **Static export:** no new route or segment; `/drop/live` keeps `useSearchParams` in its Suspense; the chunk is lazy.
- **Boundaries and privacy:** no masks in the log or the leader pill (D3); no new import across packages.
- **Copy:** every string via `packages/i18n` (en + am, the board's literal Amharic, copied by script); none of the
  banned words.
- **Docs:** plan's Files list updated (the final + leading helper lives in the spec; `e2e/live-room.ts` untouched).

## Findings
FINDINGS_PLACEHOLDER

## Deviations from the boards
- **D1** the log's fee slot shows `#seq` (the socket's `BidRow` has no bid number or fee).
- **D4** the phase pill reads today's phase line ("Final · each bid puts the clock back to 0:30"), not the board's
  "Final phase · …".
- **D5** reused lines: "You're leading" (am without the pronoun), the leading banner's "If nobody bids before 0:00, you
  win." (the board's "the phone is yours" names its prize), ages "now / 8 s ago" (not "2s").
- **D6** the outbid button reads the board's "Bid · ETB 10" (the phone says "Bid back · ETB 10").
- The board's muted grey (#8C8BA8) is `--c-text-3` (the contrast check).

## Gaps
GAPS_PLACEHOLDER

## Contract requests
None. **Owner ask:** a contract request for `BidRow.bidNumber` on the socket, so the desktop log can show each row's
fee as the board draws it (`ladderSantim[bidNumber − 1]`; plan D1). Not raised: the owner's call.

## Follow-ups
FOLLOWUPS_PLACEHOLDER
