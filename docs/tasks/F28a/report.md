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
Re-run on resume at 700b3fa (main merged in), 28 Nov:

| check | result |
|---|---|
| `pnpm check` | PASS (miniapp 80 files, 1,319 tests; warnings only, from before this task) |
| `pnpm build` (live) + static export | PASS |
| `pnpm size` | PASS; `/drop/live` **280.1 kB** (under the 290 kB line), `/drop/wait` 277.03 kB, `/` 278.08 kB |
| `pnpm build:mock`, then `playwright test --project=static e2e/live-room.spec.ts e2e/live-demo.spec.ts` | PASS, 57/57 (46 + 11), no retry |

Before the pause (81a8116): the same checks, `e2e/live-room.spec.ts` 46/46, `/drop/live` 280.11 kB.

**Final `pnpm verify`** (after the review fixes, main d5da9db merged in at 724b83b, under the lanes' lock 14:01–14:07):
**PASS** in 318 s, no retry needed (no flaky test). Unit: miniapp 80 files / 1,330 tests, `@drop/live` 237, the rest
green; golden CSVs in `pnpm check`. e2e: live 36, static 683, dev 2. Sizes: `/drop/live` **280.21 kB**, `/drop/wait`
277.03 kB, `/` 278.08 kB, `/me` 270.25 kB (every route under 300 kB; `/drop/live` under the 290 kB line). Static is 17
fewer than main's 700: main's V1 room spec ran 34 states × 2 + 3 = 71 tests, the V2 one runs 54 (22 states × 2, 4 flows,
6 "fit above the bar"); `live-demo.spec.ts` is 11 on both.

Between the fixes and the final run, with lane B's verify on the machine (load average up to 271): `pnpm check` timed
out two files this task doesn't touch (`drops-screen`, `claim`: 48/48 alone) and `live-joined-toast-am` once stayed on
Detail after the join (the join's answer came late, so the sheet confirmed it by a re-read and didn't move into the
room: F27b's flow under load, in Gaps). Both passed in the final run.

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
| 1 | PASS | `e2e/live-room.spec.ts` › `live-<state>-<en\|am>`: 22 states × 2 locales, each ending in `checkScreen()`. The states: joined, **joined-toast** (the live join from Detail's sheet into the room with "You're in.", no bounce back to the sheet: review S1/D3), outbid, leading, placing, checking, placed, too-late, final, last-call, banner-final, banner-last, demo-low, all-used (also the max reached, D7), reconnecting, paused, ended, loading, syncing, offline, not-found-socket, replaced. Plus "the three latest bids fit above the bar" (outbid, leading, final × en, am: review D1). |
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
| e2e/live-demo.spec.ts (D17), in a throwaway worktree, each break built into the mock app | **B1** safer play ignored → "every room state" fails at `daily`; the placed toast's bid number off by 100 → "a bid after choosing", "every next-bid answer" (lost answer), "collapsed, the tab" (the toast) and the journey fail at their toast; the banner never before FINAL → "every event" fails at the banner. **B2** the today line from 90 % → fails at `near-limit`; the pill 60 px wide at the bar → "collapsed, the tab" fails at the button overlap. **B3** a lobby not sent away → fails at `lobby` (no join-sheet URL). **B4** the room always dimmed → "a reload mid-drop" fails at `[data-stale]`. |
| room-bid › an answer's toast is pushed once: a remount while it shows (M1/Q1/L2) | red before the fix (two "Bid #5 placed."), green after |
| room-bid › a remount after the toast's window shows no old toast (M1/Q1/L2) | red before the fix (the old toast pushed again), green after |
| room › the user's leading `you` before their own public bid: locked, no outbid line (L1) | red before the fix (`back`, tappable); the rule removed → it and the room-state case fail |
| e2e › the three latest bids fit above the bar (D1) | red before the fix in am (row 3 ends at 555, the bar at 538), green after |
| leader-feed › the user leads: "You · Selam_42", en and am (D2) | red before the fix ("Selam_42 (you)"), green after |
| room-state › the final phase with top-ups on: no top-up (S4) | the final-phase check removed → 1 failed |
| room-state › a bid in flight stays locked over offline, 0:00, a pause (Q8) | the lock skipped when off → 1 failed |
| room › no leaderPhoneMask and the newest row isn't the leader's (Q7) | the fallback ignores whose row → 1 failed |
| leader-feed › the demo-low line takes the info icon (D7) | red before the fix (the arrow), green after |
| sim › the lobby keeps a phase's kind; five phases never repeat one (C1/L6) | red before the fix |

## Screens
All in `e2e/screenshots/live-<state>-<en|am>.png` (360 × 800, not committed). I opened them next to the boards. In every state the bar is pinned with the clock, the phase line, the spend line, one priced button and the hint. There is no BottomNav, and the Amharic is readable with nothing truncated.

| board | state | en | am | matches? |
|---|---|---|---|---|
| V2LiveJoined | joined | ✓ | ✓ | yes |
| V2LiveJoined | joined-toast | ✓ | ✓ | yes: "You're in." / "ገብተዋል።" in the kit's ToastHost (D9: top, not the board's bottom toast) |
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
- **No security-reviewer run:** the PM named the six reviewers; the masks only come from the API through the kit's `MaskedPhone`, and `checkScreen()` runs its full-number check in every state.
- **Masks by eye:** the mock sends no masks, so every row reads "Verified · number hidden" on screen; the masks are proven by the unit tests only (design-match's note).
- **F27c's You're in (C4):** when it lands, the demo journey's step after a scheduled join changes (C4 before the waiting room). `e2e/live-demo.spec.ts` is now F28a's (then F28b's); the PM should tell lane B.
- **A late join answer:** under heavy load the live join was once confirmed by the sheet's re-read, and Detail stayed
  (registered, "Go to the live drop") instead of moving into the room with the toast. That's F27b's join flow, a follow-up
  for F27c: after a join confirmed late, go on into the room too.
- **Real backend:** `make dev` is down, so there was no run against drop-backend (PM's note). B26's `kind` is `x-implemented: false`: until it is served, the real room shows no phase word, no red and no banner (D3, by design). The live mocks' SAMPLE_PHASES have no kind, so in the mock flow the kind comes from the REST detail; the demo panel and the sim now add the contract's kinds (D19).
- **L3 (live-clock, read from the code):** not reproduced. The live join's e2e (joined-toast) records every URL after Pay: the room once, never `sheet=join`. The live client asks for the room when a room listener follows a lifecycle-only channel (F23a). Not covered: a join while Detail's channel already followed the room.
- **Moved to F28b:** haptics and sound, the demo panel's V2 states, reduced motion.
- **Toast tests:** the kit's toast store is read directly in unit tests, because the harness doesn't mount ToastHost. The e2e covers the rendered toasts.
- **Language scope:** the PM's language-scope note doesn't apply (no language switch in the room).

## Owner asks
1. **Refusal reasons:** the per-code 409 reason lines (FEE_CHANGED, NO_BIDS_LEFT, FORBIDDEN…). Today every definite refusal shows the approved `liveRoom.refused` (D6).
2. **Banner wording:** "Last call phase in 1:00. The clock drops to 0:10." (`live.phaseBanner`, which money-copy says to reuse) against the spec's drafted "Last call in 1:00".

## Resumed (28 Nov)
Paused on 27 Nov before the panel; the owner had main take the branch, main's `pnpm verify` failed 11 tests in
`e2e/live-demo.spec.ts` (V1 markers), and the merge was reverted. Resumed in lane A: main merged in (D18), the spec
ported (D17), the panel's leads done (D16), then the six-reviewer panel and its fixes below.

## Review findings
Six reviewers on 700b3fa (spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer,
contract-keeper). No BLOCKER. Every fix below has a test that failed without it (Tests proven); nobody re-reviewed them.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 = Q1 = L2 | money, quality, live-clock | MAJOR | a bid answer's toast was pushed again on every room remount (a per-mount ref; the mutation lives for the page) | fixed 7b247ee: pushed from `bidding.toast` (its window), marked by the mutation's result in a module WeakSet |
| S1 = D3 | spec-verifier, design-match | MAJOR | AC1's "just joined with the toast" had no state and no screenshot | fixed 72223ca: `live-joined-toast-<en\|am>` through Detail's live join sheet |
| D1 | design-match | MAJOR | in am the third bid row sat under the bar (the "Full bid log" link's 48 px box grew the header) | fixed 2bcd5b8: `py-4 -my-4`, the target its own box; e2e "fit above the bar" |
| D2 | design-match | MAJOR | the leader block named the user "Selam_42 (you)", the board "You · Selam_42" | fixed 2bcd5b8: `liveRoom.meName` (en and am from the handoff, `{handle}`) |
| L1 | live-clock | MAJOR (from V1) | the user's leading `you` before their own public `bid`: "outbid" announced and a tappable Bid back for up to 200 ms | fixed 2bcd5b8: `youAhead` → locked (`syncing`), no line |
| L3 | live-clock | MAJOR (not reproduced) | the lobby channel lingering after a live join could bounce the room to the join sheet | not reproduced: the joined-toast e2e records the URLs, no `sheet=join` (Gaps) |
| C1 = L6 | contract-keeper, live-clock | MINOR | the sim's lobby ignored a phase's own kind; five kind-less phases repeated HOT | fixed 72223ca |
| S2 | spec-verifier | MINOR | the journey's result URL took any `code=DR-…` | fixed 72223ca: the drop's own `dropCode` |
| S3 | spec-verifier | MINOR | the am banner check matched the bare Final word | fixed 72223ca: `live.phaseBanner`'s own words, in the live region |
| S4 | spec-verifier | MINOR | "no top-up in the final phase" had lost its test | fixed 72223ca: room-state case |
| Q7 | quality | MINOR | the absent-`leaderPhoneMask` fallback untested | fixed 72223ca: both cases |
| Q8 | quality | MINOR | `sending` over off, 0:00 and paused untested | fixed 72223ca |
| D7 | design-match | MINOR | the demo-low line had the "bid back" arrow | fixed 72223ca: the info icon |
| Q2 | quality | MINOR | the toasts store hides every toast at 4 s; the money toasts were 8 s (A3) and `hold` still waits 8 s | follow-up: a duration per push (`state/toasts.ts`, F24b's) |
| Q3 = L5 | quality, live-clock | MINOR | "Still checking" flips on `Date.now()`, the resend on the two-clock `checkBy` | follow-up |
| Q4 | quality | MINOR | a 201 after the ceiling: "Still checking" → "Placing bid…" while settling | follow-up |
| Q5 | quality | MINOR | not joined and `GET /drops/{id}` failed: loading for good | follow-up |
| Q6 | quality | MINOR | use-bid's double-tap test can pass by timing | follow-up |
| L4 | live-clock | MINOR | a remount within the minute announces the same `phase.soon` again | follow-up |
| M2 | money | MINOR | the spend line's "of 168" strips "ETB " from `formatEtb`'s output | follow-up: an amount-only formatter (core-ts/i18n) |
| D4 | design-match | MINOR | the top toast covers the room bar and the ended banner | follow-up (the kit's ToastHost, D9) |
| D5 | design-match | MINOR | at 0:00 the LIVE pill and the reset clause stay until the redirect | follow-up |
| D6 | design-match | MINOR | the joined line has the info icon, the board coins (the kit has none) | follow-up |
| S5 | spec-verifier | MINOR | `liveRoom.toastT` / `toastB` unused (the join toast reads `join.sheet.*`) | follow-up: one key pair for the toast (F27's call) |
| S6 | spec-verifier | MINOR | the README row and the report's paused section | report updated; the README is the PM's |
| C2 | contract-keeper | MINOR | contracts 0.13.9 vs drop-backend 0.13.12 | not this task's: its own sync PR |

Notes:
- Non-409 refusals (404/422/429/503 with Retry-After) show "You weren't charged": contract-keeper and money confirm the contract never stores them (design-spec §2.14 "definite refusal"). No change.
- The leader block's count is the drop's total `bidCount` (the board's); a per-leader count would need a contract request (none raised).
- The demo panel never shows LAST: F28b's sim state.
- A short 429's hold reads "Still checking… Slow network" (money's note): a copy question for F28b or the owner.
- The today line stays amber when the fee, not today's spend, passes the limit (the button says "Daily limit reached"): D15 as written.
- `use-bid.ts:258`'s comment about `useFreeToken` being required is stale (0.13.2 made it optional; `false` stays, rule 11).

## What changed
- `/drop/live` is the V2 room on the kit (F1): app bar, prize, the leader block with the user's tone line, the three latest bids, the pinned bid bar (clock, phase by kind, spend line, priced button, hint).
- The send keeps one key per tap and the lock until 201/409, and says "Still checking your bid…" past the decision ceiling + 1 s with the one same-key resend; "not charged" only after a definite refusal.
- Nobody unpaid sees the room (lobby → the live join sheet, or Detail); the V1 screen, the first-bid sheet and their tests are gone; `/drop/live` 280.1 kB.
- On resume: the demo panel's e2e on the V2 room, the demo's phase kinds, the today line with safer play on, the leader's mask from `leaderPhoneMask`, and the panel's fixes above.

## Deviations from the design
- The kit's ToastHost (top) for the board's bottom toast; WalletChip, StatusPill, PrizeCard and Avatar at kit sizes; "Placing bid…" on mint with the spinner (D9; design-spec v2 order of truth: the kit).
- The banner reuses `live.phaseBanner` ("Final phase in 1:00. The clock drops to 0:30."), as money-copy §3 says (D4).
- The leader block's bid count is the drop's total (D11; no per-leader count in the contract).

## Contract requests
None.

## Follow-ups
- Q2: a duration per toast push (the money toasts 8 s, A3), so the room's hold and the toast agree.
- Q3/L5: "Still checking" from the same two-clock `Deadline` as the resend.
- Q4: keep "Still checking" until a late 201 settles.
- Q5: an error with Try again when not joined and the drop read fails.
- Q6: use-bid's double-tap test asserts after the answer.
- L4: one `phase.soon` announcement per drop across remounts.
- M2: an amount-only money formatter for "of 168".
- D4, D5, D6: the toast over the room bar; the ended room's pill and reset clause; the coins icon.
- S5: one key pair for the live-join toast (`liveRoom.toastT/B` or `join.sheet.toast*`).
- F27c: a live join confirmed late (by the sheet's re-read) goes on into the room, as a 201 does.
- F27c / F28b: the demo journey's step after a scheduled join changes with C4; `e2e/live-demo.spec.ts` is F28a's, then F28b's.
