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
The task gate (the owner, 9 Dec 2026: small tests per task), first on `f6ad977f`, then the final run after the review
fixes and `git merge main` (main `35706b8e`, docs only) on `eac2190e`; the figures are the final run's:
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 329/329 (`live/**` with the new `desktop-room.test.tsx` 12/12 and the phone room's own files unchanged, `shell/desktop-pages`, `shell/app-shell`, `shell/desktop/*`) | `pnpm exec vitest run src/features/live src/shell/desktop-pages.test.ts src/shell/app-shell.test.tsx src/shell/desktop` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier on the diff, static export (source) | PASS | `pnpm exec prettier --check …`, `node scripts/check-static-export.mjs --source` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 267/267 on both runs, no retries: desktop-live 40, desktop-loading 61, desktop-off-phone 15, live-room 60, live-demo 16, connection-room 18, live-socket 3, shell 20, back 34 | `pnpm exec playwright test e2e/desktop-live.spec.ts e2e/desktop-off-phone.spec.ts e2e/desktop-loading.spec.ts e2e/live-room.spec.ts e2e/live-demo.spec.ts e2e/connection-room.spec.ts e2e/live-socket.spec.ts e2e/shell.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; main's, F104's report, in brackets): `/` 297.36 (298.16) · `/drop` 296.40 (296.38) ·
**`/drop/live` 295.99 (293.15)** · `/drops` 295.34 (295.33) · `/me` 294.35 (294.34) · `/drop/wait` 291.87 ·
`/drop/result` 289.23 · `/me/drops` 288.58 · `/winner` 288.23 · `/practice/live` 287.62 · `/drop/joined` 287.08 ·
`/drop/bids` 285.84 · `/me/wallet` 285.52 · `/me/transactions` 284.87 · `/winners` 284.52 · `/legal/terms` 283.66 ·
`/claim/status` 282.13 · `/claim` 282.02 · `/how-it-works` 281.21 · `/legal/privacy` 281.01 · `/help` 280.81 ·
`/me/notifications` 279.42 · `/claim/called` 279.32 · `/me/limits` 277.98 · `/fairness` 277.90 · `/practice` 276.91 ·
`/practice/quiz` 276.89 · `/practice/done` 276.58 · `/story` 274.86 · `/welcome` 274.12 · `/drop/joining` 271.28 ·
`/login/code` 268.53 · `/login` 268.51 · `/signup` 268.51. (The first run: the same within 0.02.)
- `/drop/live` +2.84: the desktop switch (LazyBoundary, use-desktop, desktop-pages, the skeleton shapes) and the room's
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
| 6 The phone unchanged below 1024 | PASS | desktop-room.test "narrower than 1024 px: the phone room, unchanged", "a desktop chunk that fails: the phone room" (and the shell's flag); room.test, room-bid.test, bid-bar, leader-feed, phase-line unchanged and green; e2e live-room 60/60, live-demo 16/16, connection-room 18/18, back 34/34 at 360 px |
| 7 Every route < 300 kB | PASS | `pnpm size`: the largest `/` 297.36, `/drop/live` 295.99 |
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
After the review (`eac2190e`):
| test | what was broken | red with |
|---|---|---|
| while the socket goes quiet / the drop is paused, the stage never says… (L1) | written before the fix: red on the pill's `leader.you`; after it, re-broken the same way | `toHaveAttribute("data-leader", "me")` |
| a desktop chunk that fails… (Q2) | `onFail` a no-op instead of `reportDesktopFailure` | `expected false to be true` |
| every amount is the server's… (S2) | the button reading the ladder's 700 instead of the server's 800 | `'Bid · ETB 7…'` vs `'Bid · ETB 8…'` |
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
At 1024 the log is one column (D2), the aside 380 px, the clock 104 px, the photo column 28 % (the phase pill on one
line). After the review fixes: am "(እርስዎ)" rows on one line; reconnecting, paused and ended read "You · Selam_42".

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
The panel (spec-verifier PASS, money-reviewer PASS, design-match PASS, live-clock-reviewer FAIL, quality-reviewer FAIL,
both on one MAJOR) on `db44f7a1`; fixes in `eac2190e` (one review pass: the fixes are not re-reviewed).
| # | sev | finding | outcome |
|---|---|---|---|
| L1 / Q1 | MAJOR | the stage pill said "You're leading" (mint ring) from `leader.you` alone: stale, stopped, paused and ended rooms too (F06f L1) | **fixed**: `RoomModel.leadingShown` (the room's leading tone) decides it; otherwise "You · Selam_42" (`liveRoom.meName`, the phone's). Tests red first: "while the socket goes quiet / the drop is paused, the stage never says…"; e2e reconnecting, paused, ended assert `data-leader="me"` |
| L3 | MINOR | between the user's own `bid` and their `you` the pill read "Selam_42 is leading" | fixed with L1 ("me"); step added to the lock test |
| L2 | MINOR | the desktop lock test scripts one order only | partly: the own-bid-before-`you` step added; other orders stay covered by room-bid.test on the shared model |
| Q2 | MINOR | the failed-chunk test passed without `onFail` | fixed: asserts `useDesktopFailed()`; proven red by dropping `onFail` |
| Q3 | MINOR | the 360 px live visit could pass before the room mounted | fixed: waits for the phone room's button |
| Q4 | MINOR | `DeskBidButton` repeats the lock's `aria-*` / `onClick` from `BidButton` | follow-up (`useBidTap` returning the button's props) |
| Q5 | MINOR | the final banner's seconds parse `formatCountdown`'s string | follow-up (a core-ts `countdownSeconds`, outside owns) |
| Q6 | MINOR | the final rule written inline in the column | fixed: the kit's `isFinalPhase` (a LAST banner case not added) |
| Q7 | MINOR | `/drop/live` isn't in desktop-loading's CASES (JS held, chunk held) | follow-up (outside owns; needs the socket in that spec) |
| Q8 | NIT | a comment named the layout switch as a remount | fixed |
| M1 | MINOR | on desktop the top bar's wallet chip keeps the shell's amber rule (cheapest open entry), not the room's "can't pay the next bid" | follow-up (shell chrome; the room's demo-low banner says it) |
| M2 | MINOR | no test of phase 2's top-up from the desktop button | fixed: "phase 2: short of the next fee, the desktop button tops up through the one sheet" |
| M3 | MINOR | the bar's share asserted with the code's own formula | fixed: exact "25" |
| S1 | MINOR | room-notices.tsx missing from the plan's Files | fixed |
| S2 | MINOR | the AC 4 price equalled the ladder entry | fixed: next fee 800 vs the ladder's 700; proven red with a ladder read |
| S3 | MINOR | the log's fee (board) vs `#seq` (D1) | the owner ask below |
| S4 | MINOR | phase 2's sheet opens in the live room (rule 7 says none), as the phone today (D17) | for the PM: the phase-2 owner decision |
| S5 | NIT | a test comment said the boards drew Hot red | fixed |
| D1 | MINOR | am "(እርስዎ)" names wrapped beside the longer ages at 1280–1440 | fixed: am rows 13 px with tighter gaps |
| D2 | MINOR | the phase pill wrapped at 1024 | fixed: the photo column 28 % below 1280 (38 % from 1280, the board's); balanced wrap as a fallback |
| D3 | MINOR | the am final banner title left "ነው" alone | fixed: balanced titles |
| D4 | MINOR | raw rgba in three shadows | fixed: `color-mix` of `--c-text` / `--c-mint` |
| D5–D9 | NIT | clock line-height rhythm, the placeholder's edge, kit avatar colours, LIVE under ended (the phone's too), tokens vs board hexes | left (D9's tokens noted under Deviations) |
| — | note | `::first-letter` didn't apply to the inline-flex phase pill | fixed: inline-block |

## Deviations from the boards
- **D1** the log's fee slot shows `#seq` (the socket's `BidRow` has no bid number or fee).
- **D4** the phase pill reads today's phase line ("Final · each bid puts the clock back to 0:30"), not the board's
  "Final phase · …".
- **D5** reused lines: "You're leading" (am without the pronoun), the leading banner's "If nobody bids before 0:00, you
  win." (the board's "the phone is yours" names its prize), ages "now / 8 s ago" (not "2s").
- **D6** the outbid button reads the board's "Bid · ETB 10" (the phone says "Bid back · ETB 10").
- The board's muted grey (#8C8BA8) is `--c-text-3` (the contrast check); the amber title, the Hot and Final stage ends
  are the tokens (`--c-amber-text`, `--c-stage`, `--c-red-tint`), a shade off the board's hexes.
- Below 1280 px the photo column is 28 % (the board's 38 % from 1280), so the phase pill keeps one line.
- Amharic log rows are 13 px with tighter gaps (the board's 14 px), so "(እርስዎ)" names keep one line beside the longer
  Amharic ages.
- While the room isn't live (stale, paused, ended) the user's lead reads "You · Selam_42", as the phone.

## Gaps
- Not re-reviewed: the fixes in `eac2190e` (one review pass, the owner's rule).
- The two loading moments of desktop-loading.spec (JS held, chunk held) don't cover `/drop/live` (Q7).
- No real-backend smoke for this task: the room's reads, socket and money paths are unchanged (one model, moved); the
  PM's full smoke on main covers the live room.

## Contract requests
None. **Owner ask:** a contract request for `BidRow.bidNumber` on the socket, so the desktop log can show each row's
fee as the board draws it (`ladderSantim[bidNumber − 1]`; plan D1). Not raised: the owner's call.

## Follow-ups
- **Owner ask:** a contract request for `BidRow.bidNumber` on the socket, so the desktop log shows each row's fee as the
  board does (plan D1, review S3).
- **PM, phase 2:** the live room's top-up sheet (phone and desktop) vs rule 7 "no sheet in the live room" (review S4).
- `useBidTap` returns the bid button's props so the phone and desktop buttons share the lock's attributes (Q4).
- A core-ts `countdownSeconds(ms)` (golden-tested) for the final banner's seconds (Q5).
- desktop-loading.spec: `/drop/live` with JS held and with the chunk held (Q7).
- The top bar's wallet chip on `/drop/live`: the room's "can't pay the next bid" amber (M1; shell).
- Preload the desktop room's chunk while the room waits for its socket (the live-clock reviewer's note: on slow 3G the
  skeleton stays until the chunk lands).
