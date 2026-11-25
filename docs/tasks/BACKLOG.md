# Backlog

Every open follow-up across tasks, in one place. A task's `report.md` keeps its own list; this file is where those
lists meet, so nothing is lost between tasks. Rules for using it: [README § Backlog](README.md#backlog).

Built on 23 Nov 2026 from the follow-ups and review findings of all 23 reports (main `b7ce59e`). Each item names
its source as `task id` (for example `F06a L3` = F06's report, finding L3). Items already in a future task's spec are
not repeated here. They are listed under "Already in its spec" only so the plan gate knows they exist.

## 1. Fixes nobody re-reviewed

The user's rule (22 Nov 2026): one review pass per task, and each fix is proven by a test that fails before it and
passes after it. Not reviewed again is not the same as passed review. Before real users (telebirr UAT or F12), run
**one combined review pass** over these areas: money, live-clock and security reviewers on the files these fixes
touch. Proposed for F12. Not decided yet.

| Task | Review pass on | Verdicts then | Fixes not re-reviewed |
| --- | --- | --- | --- |
| F04d | `f5229fa` | money FAIL (2 blockers), security not cleared | everything after `f5229fa` |
| F05d | — | merged while still blocked (`7635d24`) | M1 and M2 don't reproduce on the merge. L3, SEC4, C4 and CK1 accepted by the user in F05f |
| F05e | `1d875a9` | money, live-clock, quality, spec FAIL | the safe core up to `f73f6a9` |
| F05f | `4836bec` | spec, live-clock FAIL | `0f227e4` |
| F06a | `b87b452` / `4e1000a` | blocker A1 + majors, fixed | `448305a` and the other fixes |
| F06b | `3a064e9` | spec, quality, live-clock, a11y FAIL | `b5a4295`, `fe39cdc` (blocker L1 + 5 majors) |
| F06d | `ec59e09` | money, quality, a11y FAIL | `4ec3937`, `a840992` (moot: F13 removed the ask, ADR-F09) |
| F06e | `1e79324` | all PASS (minors only) | `81e7e61` |
| F05g | `51917d7` | — | `deeee13` |
| contracts 0.10.0 sync | never reviewed | — | `5c7ae76` (`fromSeq` gap rule, wallet mocks) |
| F07a | `bd5fd3a` | money FAIL (blocker M1, fixed and confirmed), quality, live-clock, design FAIL (majors) | `3e4ef23`: Q1 (REST only after a successful answer since mount), L1 (a bid on SCHEDULED is a gap, in `packages/live`), D1, D2 and the minors |
| F08a | `1e4cd4d` | seven PASS; design FAIL (major D1, fixed) | `9f3f6dd`: D1 (no thanks for a watcher), M1 (the refund line without a breakdown), Q1, D2, D3, S4, Q3, D6 |
| F10a | `2fa500b` | six PASS; quality FAIL (Q1), a11y FAIL (A1), design FAIL (blocker D1) | `7c0bdae` (Q1: `/me`'s data before its error, keeping a lost answer's key), `dc9c528` (A1: `Sheet` `focusOnClose`; D1: the save failure above the nav), `48c9d29` (minors) |
| F10b | `b9f8f2d` | design, security, perf, contract PASS; spec FAIL (S1), quality FAIL (Q1, Q2), a11y FAIL (A1) | `c895e08` (S1/S4 copy, Q1 data first, Q2 tests, A1 focus, SEC1/C2 commands only when anchored, P1, the minors) |
| F13 | `4b8a329` (code `f732f76`) | all eight PASS (minors only) | `2aa87bc` (Q1 C1 state, L2 confirm past 0:00, Q2 header, tests, comments) |
| F07b | `22865ac` | security, perf, spec, contract PASS; money FAIL (blocker M1), live-clock (L1), a11y (A1), quality (Q1), design (D1) FAIL on majors | `729cd48` (M1 no stated room without the server's, L1 PAID re-sub after leaving, A1 focus, Q1 fresh room after BALANCE_CAP, M2 A4b room under the shortfall, minors) |
| F06c | `5e571be` | spec, quality, live-clock, perf, contract PASS; money FAIL (major M1), a11y FAIL (major A1); design PASS on `d8ef897` | `d8ef897` (M1 no priced G4 retry in the final phase, A1 focus to B2's title when paused, A4 focus when the chips go, M4 only a covering chip, L1 one `isFinalPhase`, minors) |

## 2. Waiting on someone outside this repo

- [ ] **drop-backend, request 014** (top-up final status): blocks F04e part B, which blocks real top-ups. More urgent
  since 24 Nov 2026: every bid is paid from the balance (ADR-F09).
- [ ] **drop-backend, request [018](../contract-requests/018-paid-bids-only.md)** (paid bids only: stop granting free
  tokens, deprecate the token fields), written 24 Nov 2026. F13 doesn't wait for it.
- [ ] **drop-backend, request [019](../contract-requests/019-join-while-live.md)** (join while LIVE, `joinOpen`),
  written 24 Nov 2026. F14 is blocked on it. Open: a cut-off before the end, joining while PAUSED.
- [ ] **drop-backend, the F7 reality-check field:** request
  [015](../contract-requests/015-reality-check-flag.md), written 23 Nov 2026. F7 moved from F06c to **F06i** (blocked on
  it) at F06c's plan gate, 25 Nov 2026.
- [ ] **The user: the `FLAG_OFF` contract request** (which flag is off) (`F06b C3`). Its free-token half is moot since
  24 Nov 2026 (ADR-F09); paid bidding or top-ups being off still need their own copy.
- [ ] **The user / drop-backend: F02's golden rows** for `validate_ladder`'s check order, whole-ETB fees,
  `format_etb_cases.csv` and `phone_mask_cases.csv` (`F02` follow-up 1). Never decided.
- [ ] **drop-backend, request 017** (the caller's bid receipts in `GET /drops/{id}/me`, `DropResult.endedAt`): F10d's
  "Report a problem" sends no receipts and F4 can't show a cancelled drop's day hash until it lands (`F10b` D2, D6).
- [ ] **drop-backend: where the public gets the verifier scripts** (B11 follow-up 9). F4 names them without a link
  (`F10b` D7).
- [ ] **Ethio Telecom:** telebirr's real JS bridge names (`docs/telebirr.md` Q1/Q2). Until then a live build has no
  session (`F02b`). Also: does telebirr reload or relaunch the WebView (`F01b M3`), and does a cancel mean no PIN was
  taken (`F04b G3`)?
- [ ] **Native Amharic copywriter:** every `TODO(am)` and the drafts listed in `packages/i18n/README.md` (F02b–F06d,
  at least 16 live-room strings). Also the am phase banner's ICU `select` (`F06a A4`) and plural forms for `{count}`
  strings (`F02b A6`).
- [ ] **Design:** export the Claude Design frames into `docs/design/frames/` (empty today). Then re-check F03's chosen
  values and F03c's stories with design-match (`F03`, `F03c`), and settle the final ring's pink and disabled greys
  (`F03b`).
- [ ] **Product copy and rules:**
  - G4's "You weren't charged" (`F04e B3`) and the "can't be returned to telebirr" line (PRD S6).
  - A screen for a suspended account (`FORBIDDEN`, `F05b D4`), and whether a long `Retry-After` is capped
    (`F05b L3`).
  - An `AGE_RESTRICTED` screen at sign-in (design-spec §6 has none) (`F02c`).
  - G6 copy for an operations exclusion and the 6-month self-exclusion (`F03c`, also in F10's spec). *F10a: the
    exclusion's English ("Your account is paused") approved at its plan gate; the 6-month self-exclusion keeps the break
    copy (`/me` can't tell it from a break); Amharic drafted for the copywriter.*
  - D3's refund ledger label (`F01c M8`).
  - Amharic time-of-day and date wording (`F04a A6`, `F04b`).

## 3. Contracts

- [ ] `contracts: sync 0.10.2` as its own PR. 0.10.1 and 0.10.2 are wording only, with nothing to change
  (`F05g C4`; drop-backend's changelog).
- [ ] Update the statuses of contract requests 001–013: all but 004 still say `proposed`, though syncs answered some
  (009 partly in 0.2.0, 001 mostly in 0.1.3, 005's pause time in 0.6.0+).
- [ ] A request for what a repeat of a key gets while the first is still running, for `POST /wallet/topups` and the
  join (`F04e A10`, after the user's yes).
- [ ] Requests 012 (product image sizes) and 013 (share URL scheme): raise them in drop-backend (`F04b`).

- [ ] **Product decision (0.12.0):** `mine.won` is also true on a FORFEITED drop, and drop-backend's changelog says to
  check `status` before showing "You won". F08a's D1 shows "You won" with a link to the prize's status for FORFEITED
  (`resultView` `next: "status"`). Decide the forfeited copy (request 016's 0.12.0 note).
- [x] `contracts: sync 0.12.0` (24 Nov 2026): mocks in the new shapes; a result for a drop that isn't over is 409
  `INVALID_STATE`, so `resultQuery` gives `null` and the result screen takes "running" from the drop; 007 and 016
  marked synced.

## 4. Open follow-ups by the task that should take them

### F13, F06h, F14 — the 24 Nov 2026 product changes and walk-through
Specs hold their scope. Rows here are the ones they should check at their plan gate:
- [x] **F13:** F06d's unreviewed fixes (§1) went with the code it removed; `packages/i18n/README.md` lost its
  free-bid drafts; the frontend-patterns skill had none (24 Nov 2026).
- [ ] **F06h:** whether the connected demo needs the mock to answer `LIMIT_REACHED_*` (today only a scenario does;
  `F13 M1`).
- [ ] **F06h:** F06g's gaps C5 (the mock's result at the close) and D9 (the mock's TOO_LATE), "a reload stops the
  bots", F06g L6 (tests for the bot-timer flush and the last-100 ms re-arm), the "Demo" pill over the leader row at
  360 px.
- [ ] **F14:** A3's "Joining closes at…" line and the join sheet's closing note need product copy (am and en).

### F07b — top-up sheet and telebirr hand-off (on the critical path since 24 Nov 2026)
F07 was split on 23 Nov 2026: these rows are F07b's. F07a (the waiting room) takes only the re-`sub` row.
Already in its spec: chips locked during a top-up, the 1.3× font row, G4 only on `FAILED`, building on `use-topup.ts`
and the pending store, the app restart, pausing polls while hidden, "Leave drop" clearing the join's key.
Not in its spec yet:
- [ ] Extract `useJoinFlow` from `DropDetail` before building B2–B4 (`F04b Q9`), with F04e's `useTopupButton()` in
  `features/topup/` (`F04e A12`). *Not taken by F07b (gate Q4 d): B2's flow is `features/topup/use-topup-flow.ts`;
  moving A4b onto it is its own task (the two copies already differ, F07b review M2/M3).*
- [x] Cap the chips at `topupRoomSantim` (`F04b C4`; 0.10.0 audit: uncovered today). **F07b** (B2 and A4b).
- [x] A 409 on a top-up shouldn't always drop its key (0.10.0 audit: uncovered today). **F07b** (only a 422 ends it).
- [ ] Opt the top-up into `shouldRetryMutation` only where the contract documents replay (`F01b M4`). *Not taken by
  F07b: the top-up is still never retried on its own; 0.12.1 documents the replay, so this can move to F04e.*
- [x] Re-`sub` after joining while watching (0.10.0 audit). **F07a:** `LiveClient.resync` / `useLiveResync`, called once per visit by the waiting room when the socket says spectator and REST says joined.
- [ ] From F04e part A, because F07b rewrites the same code: A3 (`bridge.pay` "unavailable"), ~~A6 (polls for a released
  order, a 404 asked every second)~~. *A6 done by **F07b**; A3 left to F04e (it needs the reopen with the kept key,
  part B4).*

### From F07b — the top-up sheet (25 Nov 2026)
- [x] **F06c:** C9a reuses `TopupSheet`; keep the final-phase refusal hiding the offer (design-spec §8.6) and pass
  `returnFocus` (F07b review D3, A1). **F06c** (`finalPhase`, `returnFocus` to the bar's button).
- [ ] Contract request: `notCreditedReason: BALANCE_CAP` can't tell "paid, waiting for room" from "refunded by
  telebirr, never credited"; then product copy for `topup.paidWaiting` (F07b review C4, M5).
- [ ] Copy: a top-up refused ON_BREAK / EXCLUDED / 429 reads "couldn't start. Please try again." — G6 from a sheet, or
  words without "try again" (F07b review C3).
- [ ] Product: A4b (and, since F06c, C9a) with a room under the smallest chip but over the shortfall says "can't take
  a top-up" — offer the shortfall, or open B2 (F07b review M3, F06c review M2).
- [ ] With F04e B3: G4's Try again opens telebirr without the no-return note on screen (F07b review C5); with F04e B4:
  a kept key past `payableUntil` costs one "couldn't start" (C6).
- [x] `packages/live`: `resync()` does nothing while a sub awaits; a PAID's re-sub can be lost to it (F07b review L2).
  **F06c** (`resyncAgain`: one more `sub` after the awaited answer).
- [ ] Kit: at 1.3× the `Sheet`'s grabber and top radius scroll away with its content (F07b review D6).
- [ ] Perf: lazy-load `TopupSheet` on the first "Top up" tap, in B1 and (since F06c) the live room's C9a (+5.2 kB on
  `/drop/wait`, an estimated +5.8 kB on `/drop/live`; F07b review P1, F06c review P1).

### From F07a — the waiting room (23 Nov 2026)
- [ ] Copywriter: am `wait.title` / `join.toWaiting` ("መጠባበቂያ ክፍል" may read "reserve room") and `one` plural branches
  for a one-bid ladder in `wait.*` (`F07a A1`, `A2`).
- [ ] Product: should B1's readiness card say when the daily or monthly limit, not the balance, is what stops the user
  (`F07a M4`)?
- [ ] Design: the card's shortfall colour, a skeleton holding its space while checking, a start-aligned text button, and
  whether B1 shows a lost socket (`F07a D3`, `D4`, `D6`, `Q6`).
- [ ] Kit: `Switch` takes an error id for `aria-describedby` (`F07a A4`; F04b's join sheet has the same gap).
- [ ] One `isDropId` in `src/lib/` instead of five UUID regex copies (Detail, live room, top-up, waiting room, result;
  `F07a Q8`, `F08a Q2`), and one shared "not available" state (three local copies). *F10b: `src/lib/drop-id.ts`, used
  by the result screen and F4; Detail, live room, top-up and waiting room keep their copies.*
- [ ] A waiting-room test for the anonymous way out, with an outside-telebirr session in the harness (`F07a Q5`).
- [ ] Load only the active locale's messages: both ship on every route (~11 kB gz each; `F07a P4`).
- [ ] A `pnpm dev` fake-live script for the LG TV so B1's countdown reaches `started` in dev. **→ F06h** (the demo drop
  is scheduled from Upcoming and B1 moves to live at its start).

### From F06c — C9a's top-up (25 Nov 2026)
- [ ] Kit: an action mode for `AmountChips` (C9a's chips open a sheet, yet announce as toggles) (`F06c A2`).
- [ ] Kit: `BidButton` takes `aria-describedby`, so a locked "Top up to bid" says why (the hint) (`F06c A3`).
- [ ] `packages/live`: tests for a resync asked while a sub awaits, then the socket drops / NOT_FOUND (traced correct);
  skip the extra `sub` when the awaited snapshot already shows an end (`F06c L2`, `L4`).
- [ ] `useRoomUser` returns `topupRoomSantim`, so the bar doesn't read `/wallet` a second time (`F06c Q4`).
- [ ] A room-level test of a kept PENDING order in C9a ("Check again" from the bar) (`F06c S2`).
- [ ] Product: copy for C9a's `full` hint (today B2's sentence `topup.full`, with a full stop) (`F06c D1`).
- [ ] Design: should B2 opened from the live room show the time left (it covers the clock) (`F06c D2`)?

### F06c — C9a top-up (F7: F06i)
- [x] The chip amounts also capped at `topupRoomSantim` (as in F07b). **F06c.**
- [ ] F7's contract request (section 2) moved with F7 to **F06i**.

### F04e — top-up and join leftovers
Its spec holds its list (part A: A1–A14, part B: B1–B5). Take A3, A6 and A12 in F07b (above). The rest stays here.

### Live room polish
[F06f](F06f/spec.md) takes L2, SEC1, C1's label and the Amharic layout. The other rows wait for a task that touches
their code.
- [x] **F06f — L2:** a 4409 or not-found while a bid is in flight replaces the room before its 201/409
  toast. Honour F06b's `hold` before the stopped screens (`F05g L2`).
- [x] **F06f —** C1 closes, or keeps its label, when the free bid it named stops being free under it (`F06d M2/L3`). A double
  tap on the first-bid bar can land on C1's "Got it" (`F06d`).
- [ ] Amharic feed rows for "(እርስዎ)" wrap the time onto its own line (~72 px, not 46): give `#seq` and the time a
  `shrink-0 whitespace-nowrap` slot and let the handle truncate (`F13 D4`).
- [ ] Clear `hush()`'s timers on unmount (a no-op setState today; `F13 L3`).
- [ ] The clock read 1:01 right after a reset into a 1:00 phase in two screenshots: check rounding plus the server
  offset can't show more than the reset (`F13` design note).
- [ ] If the double tap after C1's "Got it" ever sends twice on a device (a stale `pending`), `hush()` in `onConfirm`
  or an in-flight ref in `bid()` (`F13 L1`; not reproducible in jsdom).
- [ ] G6 before a tap, from `you.breakUntil` / `/me.excludedUntil` (`F06b`).
- [ ] A fresh `you` after a 409 the state doesn't show, or rely on 0.10.0's unasked snapshots (`F06b`).
- [ ] An unknown drop id or a refused ticket shows G1 for good (`F06a Q8`). A client whose only drop is not-found
  keeps its socket (`F05g L3`). Revisiting an unknown drop asks again (`F05g C3`).
- [ ] Focus lost when a part's error boundary shows (`F06a A5`). Offline "Try again" after 4409 gives no feedback
  (`F05g A3`).
- [ ] `/me` not refetched for the month line (`F06a M3`).
- [ ] The paused + stale look, the banner keyed on the raw `at` (`F06a L3`, `L4`). `useUntil` shows an old toast for
  one render when its deadline jumps into the past (`F06b L4`).
- [x] **F06f —** Amharic layout: the feed handle cut, the app bar subtitle wrapping, the ended room's header still "Live"
  (`F06b D4`, `F06d`).
- [x] **F06f —** a test for a hand-over mid-bid (`F06b SEC1`).
- [ ] Tests: `sending` over C10 while settling (`F06b L5`); the banner offset and
  the fake server's resubscribe (`F06a L5`, `L6`); exact-string room tests (`F06a M4`); R5's two scenarios in one
  `it` (`F05g Q7/S3`).
- [ ] Clean-ups: `BidSheet` props as a union on `step` (`F06d Q4`); one owner for the pause-time rule (`F05g Q2`);
  `connection` documented as meaningless once `stopped` (`F05g Q4`); `TOO_MANY_SUBSCRIPTIONS` replacing the socket
  at 5 s (`F05g Q6`).
- [ ] From F06f's review: one owner for the room's "over" in `Room`, without the effect hop (`F06f Q1/P1`); a stopped
  room's own hint while the bid's toast shows, new copy (`F06f L4`); a short Amharic feed age so the user's rows stay
  on two lines, copywriter (`F06f D2`); "Leading now" over an ended drop (`F06f D4`); an ended app-bar title, if
  wanted, copy (`F06f D3`).

### F08 — results and practice
F08 was split on 23 Nov 2026: F08a (the result screen, done) and F08b (the practice drop, next).
- [x] Settle the live-room polish above first, since practice reuses the room. **F06f.**
- [ ] D3's refund ledger label (section 2): the wallet's history row for a cancelled drop's refund, not the result
  screen (F08a shows `refundedSantim`). Moved to F10's wallet.

### From F08a — the result screen (24 Nov 2026)
- [ ] Focus to the content after Try again or a re-read swaps the body (Home's pattern; `F08a A1`).
- [ ] Start D2's upcoming read with the result's; back off the 3 s re-read after ~30 s, with jitter (`F08a P1`, `P2`).
- [ ] Copywriter: D1's "It's yours, free" beside "delivery" (free delivery only in Addis, PRD §4.5) and the Amharic
  drafts of `result.*` (`F08a M2`).
- [x] The final hash and a bid-log page on F10's Fairness screen, F4 (`F08a` gate Q2, `S1`). **F10b.**
- [ ] G3's "Wi-Fi" breaks at the hyphen in English: a non-breaking hyphen in `states.offBody` (`F08a D5`).
- [ ] drop-backend: contract request 016 (the result's errors, `mine`, `refundedSantim`, `cancelReason`'s language);
  then sync and revisit the refund line and "You spent".

### F10 — wallet and settings
Already in its spec: G6's server offset, `EXCLUDED` → `excludedUntil`, no returns (0.8.0).
- [ ] D3's refund ledger label: the history row for a cancelled drop's refund (`F01c M8`, moved from F08).
- [x] The language row: `ToggleGroup` with full names against design-spec F2's "አማ/EN". Update one of them; the
  design-spec asks first (`F02c`). **F10a** (full names, as A1; design-spec left as is, a deviation in its report).
- [ ] Terms and Privacy links once request 009 gives URLs (`F02c`).
- [x] G6 with the break's end as a date (`F04b C2`). **F10a** (no server clock outside the live room).
- [ ] Drop as obsolete: the return's debit timing and returns in `shouldRetryMutation` (`F01b`, `F01c`). 0.8.0
  removed `POST /wallet/returns`.

### From F10a — Settings, My limits, G6 (24 Nov 2026)
- [ ] **The user's call (money M2):** with a break and an exclusion both running, G6 shows the exclusion's end even
  when the break ends later (plan D3); show the later of the two ends instead?
- [ ] With request 010: a G6 countdown and an end event outside the live room (`F10a L1`).
- [ ] Hide the exclusion's end line until the `/me` re-read lands (`F10a L2`).
- [ ] The limit sheet's error tied to its input, shown on confirm rather than per keystroke (`F10a A2`); a spoken busy
  text in `Switch` (`F10a A5`); one failure per switch, not one alert for three (`F10a Q5`).
- [ ] Error copy by code on F2/F5 writes (FORBIDDEN, a long 429, 5xx), with product copy for a suspended account
  (`F10a Q3`, `S3`); the range message only for a VALIDATION on the limit fields (`F10a C4`).
- [ ] The saved status line from the mutation or `/me`, not a copy (`F10a Q4`).
- [ ] Copywriter: "with your pending raise" should say the pending value is replaced (`F10a M3`); the Amharic notes in
  F10a's report (`breakStart`, `dailyUsed`, `{time}` without "በ", `excludedEndsAt`, question forms).
- [ ] Mocks: the limit maximums checked against openapi.yaml (`F10a M4`); the 6 months in Addis calendar months
  (`F10a C3`).
- [ ] Design: a caution cue on the self-exclusion sheet (`F10a D5`). Amharic dates need a day/time separator
  ("ዲሴም 1 8:00", `F10a D3`; with the Amharic date row in §2).
- [ ] F10b: `SettingsRow`'s external links (`https:` only, never `//host`) for Terms/Privacy (`F10a SEC1`).
- [ ] Idea: load the inactive locale on demand; both are bundled on every route today (`F10a P1`, ~6–7 kB gz).
  *F10b added +3.29 kB gz to every route this way (`F10b P4`).*

### From F10b — How it works, Fairness (24 Nov 2026)
- [ ] Start F4's bid-log read with the result's (one 3G round trip, `F10b P2`); memoised bid rows and
  `content-visibility` on long logs (`F10b P3`).
- [ ] The limits screen's header through `BackHeader` (`F10b Q8`).
- [ ] Copy: `how.bidding.2` "You have up to 10 bids in a drop" names a number the API decides; word it without the
  number or pass `{count}` (product copy, am and en; `F13 M2`).
- [ ] Mocks: a cancelled-after-start drop in its cancel day's root (a cancel time kept in the store only) and a genesis
  row in `log.csv` for a live drop with no bids (`F10b C1`, `C3`).
- [ ] F4 in telebirr's WebView: what a tap on the CSV/JSON links does, and Back (plan D11).
- [ ] F4: a CLOSED drop's result is 409, so it reads "hasn't ended" until AWARDED; a running drop's log grows only on a
  re-read; bid rows show the time without a date if a drop crosses midnight (review notes).
- [ ] Copywriter (F3/F4 Amharic drafts): "ቤቱ አይጫረትም" (also `settings.fairSub`) → "DROP ራሱ አይጫረትም"?; "ያውም ተደብቆ" →
  "ከፊሉ ተደብቆ"; "እራስዎ" → "ራስዎ"; "የ{date} ሃሽ" → "የ{date} ቀን ሃሽ"; singular noun after numerals ("412 ቢድ"); 12-hour
  times vs the Ethiopian clock for `time`/`startsAt` (`F10b` a11y notes).

### F11 — admin
- [ ] Security headers and CSP before login (`F01 SEC2`).
- [ ] Admin copy and titles through i18n (`F01 A3`).
- [ ] Cancel with `BALANCE_CAP` (0.10.0 audit).

### F12 — hardening
Already in its spec: focus after a hand-over, `LocaleSync` after a hand-over, HTTP/2, the device checks from F05c–F05e.
- [ ] Section 1's combined review pass.
- [ ] `node scripts/api-mode.mjs check apps/miniapp --expect live` right before any deploy (`F01d`).
- [ ] Require an `https:` `NEXT_PUBLIC_API_BASE_URL` for a production live build (`F01d Q8/SEC4`). F4's public links follow that base
  (`F10b SEC2`); build them where a bad base fails at start, not in F4's render (`F10b Q5`).
- [ ] Amharic rendering on real Android and iPhone (`F01`, ADR-F07).
- [ ] Bundle: lazy-load the live client on routes that never follow a drop (`F05b P3`); load only the current
  language's catalogue (`F01 P3`, `F02b P2`, `F02c P2`, `F03c P6`); prefetch `/welcome` during a first sign-in
  (`F02c P1`).
- [ ] Per-screen localised `<title>`s and the cached-locale flash (`F01 A2`, `A5`).
- [ ] Consolidate the live client's timers and handle clock jumps (`F05b D7/P3`, `Q5`, `L6`; `F05 L10`).
- [ ] Cap the fake server's scopes and frame logs (`F05b SEC3`); a typecheck for `e2e/` (`F05b`).

### Tooling and tests (small chores, no task)
- [ ] **A run id in `scopeFor()`** (`e2e/live.ts:15`): `pnpm verify` goes red while a `pnpm dev` fake live server
  holds :4175 (`F05e`, `F05f`). Still open on main.
- [ ] Fake timers instead of real waits: `kept-order.test.tsx`, over two minutes of every `pnpm check` (`F04e A11`);
  `welcome.test.tsx` (`F02c Q2`); the join tests (`F04b Q8`).
- [ ] The session: a throwing listener skips the others (`F05e Q6`); `retry()` during a refresh (`F05e Q5`); a test
  for a settled ticket's timer (`F05e LC8/Q8`); drop `attemptGen` for `ticketAbort` (`F05c Q6`).
- [ ] The demo panel's mock (**F06h** folds in what touches its files): fold pushes into the fake server's reply (`F06e L1`); refund on `cancelled`
  (`F06e C2`); clock and limit rules in the mock's bid handler (`F06e C4`); an observable instead of the fixed
  `healthyAfterMs` wait (`F06e Q6`); share the panel's off key with e2e (`F06e Q10`).
- [ ] The frontend-patterns skill: a live-room section (`F06`) and F04e A14's one line. Editing `.claude/` asks
  first.

### Not checked: older items aimed at tasks that are now done
These come from the F01–F04b reports and name a task that has since finished. Nobody confirmed they were done. Check
each at the next plan gate that touches its code, then tick it or move it above.
- [ ] `parseId()` for `?id=` with the contract's format (`F01 SEC3`, `F01b`). No `parseId` in the code today.
- [ ] An ESLint rule banning a raw `"Idempotency-Key"` header outside `packages/api` (`F01b M5`).
- [ ] A lint ban on `@drop/api/mocks*` and `msw*` in the mini-app outside the mock-mode import (`F01c P2`).
- [ ] "Try again" waits for `Retry-After` after a long 429 or a 503 (`F04b C3`, `F04 C7`).
- [ ] A busy label for the sign-in retry, "Signing you in…" (`F02b A2`).
- [ ] A "return to" deep link after consent (`F02c`).
- [ ] `phase.soon` / `paused` / `closed` arriving during a resync reconciled with its snapshot (`F05 L5`).
- [ ] Home: one chip height and a steady header across languages (`F04 D6`); `BalanceChip` and G2's practice button
  as links (`F04 A5`); a polite announcement when a tab's first load fails (`F04 A8`).
