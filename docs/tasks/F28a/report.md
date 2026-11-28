# F28a — report

## Review brief
- **What:** `/drop/live` is the V2 room. The V1 screen, the first-bid sheet, `bid-prompts` and their tests are gone (AC9).
- **Access:** `room-access.ts` `roomExit`: lobby → the live join sheet, or Detail when `joinOpen` is false; SCHEDULED → wait; over → result. Rule 11: nobody unpaid sees the room.
- **Room state:** `room-state.ts` (rewritten) covers §6b's buttons, tones, hints and the spend line against `you.maxBids`. Limits only with `flags.saferPlay`; with `flags.topup` off the button is the demo-low one (D8).
- **The send:** `use-bid.ts` gains the decision ceiling. "Placing bid…" until `config.bid.decisionCeilingMs` + 1 s, then "Still checking your bid…" with the same-key resend; one bid per double tap. It keeps F27a's key per tap and the lock until 201/409 (rule 2).
- **Components (`features/live/components/`):** `phase-line` (kind from the snapshot, else REST; red only for FINAL/LAST; the `phase.soon` banner only before FINAL/LAST, read once, 3 s), `leader-block`, `bid-feed` (3 rows, newest first, masks from the API, "(you)" by handle), `bid-button`, `bid-bar`, `room-bar`.
- **`room-screen.tsx`:** toasts go to the kit's store; the placed toast is title and fee only (no "you're leading", rule 2). The phase-2 top-up sheet is lazy and stays out of the first load.
- **Copy:** `liveRoom` comes from the handoff and money-copy's approved lines, pasted (D10). The `live` sheet keys are removed.
- **Kit:** PrizeCard's Details link: its own box is the 48 px target (D13).
- **Where the risk is:**
  - `use-bid.ts` timing: ceiling, resend, the 15 s window, the double-tap guard;
  - the room-state precedence;
  - the phase kind fallback (B26 `kind` not served yet).
- **Owner's calls:** the approved lines in the PM's message (`checking`, `hCheck`, `refused`, the LAST line, `demoLowBtn` with `money.demoLow`). Everything else was auto-approved (D1–D14).
- **Resumed 28 Nov (since the pause):** main merged in (fast-forward, then the revert d9b42c2 reverted: plan D18);
  `e2e/live-demo.spec.ts` ported to the V2 room's markers (D17: the demo panel's rooms, events and answers, the journey,
  the reload, the panel's screens); the today line with safer play on (D15); the leader's mask from `leaderPhoneMask`
  (D16, contract-keeper's lead); the demo panel's rooms and the sim's snapshots carry the contract's phase kinds (D19,
  `lib/live-demo/phase-kinds.ts`, mock build only). Files: `room-state.ts`, `components/bid-bar.tsx`, `room-screen.tsx`,
  `lib/live-demo/{phase-kinds,demo,sim}.ts`, their tests, `e2e/live-demo.spec.ts`.
- **Not done (F28b):** haptics and sound (AC8), the demo panel's V2 states, the reduced-motion checks. No per-409 reason lines (not in money-copy; owner ask). No mock edits (F23b owns them).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (after a Prettier fix to `e2e/live-room.ts`, 81a8116); warnings only, from before this task |
| `node scripts/check-static-export.mjs --source` + `pnpm build` | PASS (static export writes `out/drop/live/index.html`) |
| `pnpm size` | PASS; every route under 300 kB, `/drop/live` 280.11 kB (table below) |
| `npx playwright test --project=static e2e/live-room.spec.ts` | PASS, 46/46 |
| full static e2e (`pnpm build:mock`, then `--project=static`) | running alongside the panel; result recorded in the final gate |

## Size: before and after
| route | before (main 4be8e0c, F30a merged) | after (81a8116) |
|---|---|---|
| `/drop/live` | 285.91 kB | **280.11 kB** (−5.80) |
| `/drop/wait` | 278.84 kB | 277.20 kB |
| shared base (a placeholder route) | 256.8 kB | 256.4 kB (`/practice`, `/story`) |

`features/topup` is not in `/drop/live`'s first load (AC9). None of the 17 first-load chunks in `out/drop/live/index.html` contains the sheet's own keys (`paidWaiting`, `topupCheck`, `doneTitle`, `topupPending`); 2 lazy chunks do.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS (one state differs, see Gaps) | `e2e/live-room.spec.ts` › `live-<state>-<en\|am>`: 21 states × 2 locales, each ending in `checkScreen()`, 42 tests passing. The states: joined, outbid, leading, placing, checking, placed, too-late, final, last-call, banner-final, banner-last, demo-low, all-used (also the max reached, D7), reconnecting, paused, ended, loading, syncing, offline, not-found-socket, replaced. "Just joined with the toast": the e2e shows the joined room without F27b's join toast (Gaps). |
| 2 | PASS | `room-access.test.ts` (8 tests). `room.test.tsx` › the lobby → the live join sheet; the lobby with joining closed → Detail; closed, cancelled or over → the result; postponed → Detail; not started → wait. e2e: "the lobby (not paid): never the room — the live join sheet" and "a closed drop sends the room to its result". |
| 3 | PASS | `room-state.test.ts` (14 tests): each §6b state with its price and hint; the spend line with and without `maxBids`; safer play off gives no limit state; top-ups off gives the demo button and line. |
| 4 | PASS | `use-bid.test.ts` (5 tests, fake timers, the ceiling from the mock `/config`): Still checking exactly at ceiling + 1 s; the same-key resend; a double tap sends one bid; "not charged" only on a 409, never after a lost answer; locked throughout. `room-bid.test.tsx` (F06b/F27a's, adapted). |
| 5 | PASS | `phase-line.test.tsx` (12 tests): each kind's word and reset; red only for FINAL and LAST; no word without a kind; the banner only before FINAL and LAST, with the next phase's reset; read once; gone after 3 s. One announcement per banner: the banner sits in the room's one polite region, keyed per announcement (`room.test.tsx` › "two phase.soon within 3 s each show 3 s", "a malformed phase.soon loses the banner, not the room"). |
| 6 | PASS | `components/leader-feed.test.tsx` (11 tests; one file for the spec's `leader-block`/`bid-feed` tests): the mask only from the API, else "Verified · number hidden"; "(you)" on the user's own rows; three rows, newest first; ages on the server's clock; no full number. `checkScreen()` runs in every e2e state. |
| 7 | PASS | e2e "AC7: the clock matches deadlineAt − serverNow within 250 ms, the phone's clock 5 minutes fast" (whole seconds on the dial: ≤ 1,250 ms), and `room.test.tsx` › "the clock reads deadlineAt − serverNow within 250 ms". |
| 8 | → F28b | split (D1) |
| 9 | PASS | `rg "bid-sheet\|bid-prompts\|sheetTitle\|sheetEntry\|sheetBids\|sheetBody\|sheetOk"` finds only Detail's own `bidPricesSheet.sheetTitle` and F03b's history note in `packages/i18n/README.md`. `live.sheetMax` stays: the V1 `Sheet` story in `packages/ui` reads it, and that goes with F38. The top-up sheet is not in the first load (above). `/drop/live` is 280.11 kB. |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| roomExit › the lobby → the join sheet (AC2) | the not-joined check removed → 2 failed |
| roomExit › joining closed → Detail (AC2) | the join sheet always → 1 failed |
| roomState › safer play off: no limit state (AC3) | the safer-play gate removed → 1 failed |
| roomState › top-ups off: the demo button (AC3) | the top-up offered in phase 1 → 1 failed |
| roomState › past the ceiling: Still checking (AC3/AC4) | no checking state → 1 failed |
| roomState › the spend line against maxBids (AC3) | maxBids ignored → 1 failed |
| useBid › Placing until ceiling + 1 s, Still checking exactly then, the same-key resend (AC4) | the first try waits the whole window → 1 failed; checking at the ceiling, not + 1 s → 1 failed |
| useBid › a double tap sends one bid (AC4) | the in-flight guard removed → 1 failed |
| PhaseLine › red only for FINAL and LAST (AC5) | LAST not red → 1 failed |
| PhaseBanner › only before FINAL and LAST (AC5) | a banner before any phase → 1 failed |
| PhaseBanner › the time read once, as announced (AC5) | the time recomputed on each render → 1 failed |
| PhaseBanner › the time on the server's clock (AC5) | the offset ignored → 1 failed |
| BidFeed › the newest three, newest first (AC6) | oldest first → 2 failed |
| BidFeed › "(you)" on the user's own rows (AC6) | no "(you)" → 1 failed |
| LeaderBlock › the mask the API gave (AC6) | the mask dropped → 1 failed |
| e2e › live-banner-last | (a flake found, not a break) the push went out before the room subscribed; now waits for the room |
| roomState › the today line: near from 80 %, at from 100 %, none below or with safer play off (D15) | 80 % exclusive (`>`) → 1 failed; safer play ignored → 1 failed |
| BidBar › the today line: near amber, at red, the am line, none without one (D15) | the colours swapped → 2 failed; the line not rendered → 3 failed |
| room › the leader's mask is the snapshot's leaderPhoneMask, both cases (D16) | red before the fix (the row's mask shown both times), green after |
| sim › the snapshot's phases carry the contract's kinds, the last FINAL (D19) | the kinds not added → 1 failed |
| panel › a room: the reply's snapshot with the kinds (D19) | the panel's kinds not added → 1 failed |

## Screens
All in `e2e/screenshots/live-<state>-<en|am>.png` (360 × 800, not committed). I opened them next to the boards. In every state the bar is pinned with the clock, the phase line, the spend line, one priced button and the hint. There is no BottomNav, and the Amharic is readable with nothing truncated.

| board | state | en | am | matches? |
|---|---|---|---|---|
| V2LiveJoined | joined | ✓ | ✓ | yes (no join toast in e2e: Gaps) |
| V2Live | outbid | ✓ | ✓ | yes: amber card, "Bid back · ETB 10", "Then ETB 15" |
| V2LiveLeading | leading | ✓ | ✓ | yes: green card and border, locked "You're leading" |
| V2LiveLoading | placing / checking | ✓ | ✓ | yes: mint with spinner; Still checking with hCheck |
| — | placed / too-late | ✓ | ✓ | toasts in the kit's ToastHost (D9) |
| V2LiveFinal | final / last-call | ✓ | ✓ | yes: red clock and red phase line (FINAL, LAST) |
| — | banner-final / banner-last | ✓ | ✓ | `live.phaseBanner` (D4): "Final phase in 1:00…" / "Last call phase in 1:00…" |
| V2LiveLowBal | demo-low | ✓ | ✓ | phase 1: "Not enough demo balance" disabled, `money.demoLow`, balance · next bid |
| — | all-used, reconnecting, paused, ended, loading, syncing, offline, not-found-socket, replaced | ✓ | ✓ | the room's §6 states (no V2 board; kit Banner and States) |

## Self-review
- **Server is right:** leading, spend, bids left and balance come only from `you` / `GET /drops/{id}/me`. The button locks until 201/409. The placed toast doesn't claim the lead. After an answer the user state is refetched, never patched.
- **Money:** santim end to end. `formatEtb` at render only (`amountOnly` for the spend line's "of 168"). Fees and the ladder come from `you` and the drop, never a literal. The one `/ 100` is `lateByMs` to tenths of a second.
- **Clock:** the countdown, ages and the banner time go through core-ts (`remainingMs`, `agoParts`, `formatCountdown`) with the socket's offset and the shared `useNow`. No `setInterval`. `Date.now()` is used only for tap windows and timers.
- **Idempotency:** one key per tap (F27a). The resend reuses it (`use-bid.test.ts`, `room-bid.test.tsx` › one key per tap).
- **New values:** `maxBids` is read only by the spend line and the hint; `decisionCeilingMs` only by `use-bid`; `kind` only by `phaseKindOf`.
- **Async tests:** each waits for its data (`run()`, `findBy…`, e2e `toHaveAttribute`). The e2e banner-last state now waits for the room before its push (a push before the subscription reached no one).
- **Static export:** query params via `useDropId` in `<Suspense>`; the build writes `out/drop/live/index.html`.
- **Privacy:** masks come only from the API through the kit's `MaskedPhone`; `checkScreen()` runs its full-number check in every state.
- **Copy:** every string is in `liveRoom` / `live` (en and am). `liveRoom.checking` and `hCheck` keep their TODO(am-review) marks as approved.
- **Screens:** every AC1 state has en and am screenshots.
- **Docs:** plan D13 now names the PrizeCard change. The spec's `leader-block.test.tsx` / `bid-feed.test.tsx` are one file, `leader-feed.test.tsx`.

## Gaps
- **The join toast:** "Just joined with the toast" (AC1): the e2e reaches the joined room, but the join toast is F27b's (the join sheet's). The room's e2e opens directly, so no toast shows. Its unit test is F27b's.
- **Real backend:** `make dev` is down, so there was no run against drop-backend (PM's note). B26's `kind` is `x-implemented: false`. The live mocks' SAMPLE_PHASES have no kind, so in the mock flow the kind comes from the REST detail.
- **Moved to F28b:** haptics and sound, the demo panel's V2 states, reduced motion.
- **Toast tests:** the kit's toast store is read directly in unit tests, because the harness doesn't mount ToastHost. The e2e covers the rendered toasts.
- **Language scope:** the PM's language-scope note doesn't apply (no language switch in the room).

## Owner asks
1. **Refusal reasons:** the per-code 409 reason lines (FEE_CHANGED, NO_BIDS_LEFT, FORBIDDEN…). Today every definite refusal shows the approved `liveRoom.refused` (D6).
2. **Banner wording:** "Last call phase in 1:00. The clock drops to 0:10." (`live.phaseBanner`, which money-copy says to reuse) against the spec's drafted "Last call in 1:00".

## Paused (27 Nov, the owner tests main)
The PM paused F28a here; nothing was merged and verify didn't run. To resume from this commit:
- **Reviews:** the six-reviewer panel was stopped before any report. Launch it again (spec-verifier, quality-reviewer, design-match, money-reviewer with F27a's L1/M1–M3, live-clock-reviewer, contract-keeper).
- **A lead from contract-keeper before it was stopped:** the snapshot defines `leaderPhoneMask`, but plan D11 says it has no leader mask field. Check it, and if it holds, read the leader's mask from it instead of the newest row.
- **Full static e2e:** stopped mid-run. Run `pnpm build:mock` first, because `pnpm build` leaves the live build in `out/`, then `playwright test --project=static`.
- **Then:** fix the findings, merge main (F23b may have landed by then), run the final `pnpm verify` under the lock, and set done.

## Review findings
_(the panel's findings go here)_
