# F07b — report

## Review brief

- **B2–B4 + G4** (`features/topup/topup-sheet.tsx`, `use-topup-flow.ts`, `amounts.ts`): chips within
  `Wallet.topupRoomSantim` + whole-birr custom amount, the no-return note, "Pay ETB 100 with telebirr"; B4 only on a
  credited PAID (the order's amounts); G4 on FAILED/EXPIRED, Change amount → B2; Check again for a kept order.
  Built on `useTopup`/`runTopup` and the owner's one record (F04d), like A4b, without the join.
- **B1** (`features/wait/wait-screen.tsx`): the card's "Top up with telebirr" opens B2 with the need; PAID → `resync()`.
- **Shared top-up code** (`use-topup.ts`, `pending-topup.ts`; A4b uses it too): a 409 keeps the create's key (only a
  422 ends it, 0.12.1); the polls end on a 404 or once the order was released elsewhere (`released()`).
- **A4b** (`detail-screen.tsx`, `join-sheets.tsx`, `join-view.ts`): chips within the room, one amount for label and
  tap; BALANCE_CAP says what fits; no chip fits → no top-up offered.
- **Kit/copy/e2e:** four `AmountChips` wrap 2 × 2 (`@container`); `topup.*` + `wait.topup` (am drafts); 13 states.
- **Risk:** money (keys, release rules, amount shown = amount ordered) in code A4b shares; the B2 flow duplicates
  Detail's top-up/check logic (A4b's move onto it was not taken, gate Q4 d).
- **User's decisions (gate):** copy approved; card opens B2 with the need (Q1); G4 copy unchanged (Q3, F04e B3); Q4 a,
  b, c taken, d not.
- **Not done:** G4's copy, payableUntil/reopen (F04e part B), polling pause while hidden, app restart, A4b on B2's flow.

## Self-review

- Server is right: B4 and "added" only from a PAID order with `notCreditedReason: null`; the wallet is invalidated
  (`useTopup` onSettled), never patched; B1's card moves on the socket's re-sub answer. ✓
- Money: santim end to end; `formatEtb` at render, `noBreak` in wrapping text; typed birr → `wholeEtbToSantim`
  (integer `* 100`); presets from the design, bounds from the contract, the room from the API. ✓
- Clock: nothing new. ✓
- Idempotency: one key per tap from `begin()`; the same after no answer and after a 409; a new one after G4's retry;
  asserted on the requests sent. ✓
- New values: `topupRoomSantim` feeds chips, range, cap line (B2 and A4b); balance row = `Wallet.balanceSantim`; B4 =
  `order.amountSantim`/`balanceAfterSantim`. ✓
- Async tests: each waits for the answer it asserts (held polls, `findBy` after the server's change). ✓
- Static export: no new route, no server features (`check-static-export` OK). ✓
- Boundaries/privacy: no package boundary crossed (features import `limits/limit-input` inside the app); no phone. ✓
- Copy: every string in am and en; no banned words; "Or type an amount in ETB" became "Or type your own amount" (the
  i18n check forbids "ETB" in a message). ✓
- Screens: 13 states × am/en plus B1's card, looked at. ✓
- Docs: plan's Files and AC→tests updated with what was added while building. ✓

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit, golden, i18n keys, contract types, format, static export (source) | PASS | `pnpm check` |
| static export build, size-limit, Playwright e2e, axe | PASS | `pnpm verify` (final run on `729cd48`, exit 0) |
| flaky tests | none | no test passed only on retry |
| contract drift | WARN | `pnpm contract:sync --check`: join 503 wording only (not top-ups); own PR on your word |

Final `pnpm verify`: unit — config 57, api 1,254, telebirr 15, core-ts 164 (golden CSVs), i18n 19, live 221, ui 495,
miniapp 1,033, scripts 118 (3,376 passed); Playwright — 425 + 256 + 14 + 2 passed (screens, axe, flows, stories).
The first run (on `779f8be`) failed 2 axe tests of A4b's `low-error` state (it reached "couldn't start" through
BALANCE_CAP, which now has its own line): fixed in `22865ac`, green since (runs on `22865ac` and `729cd48`).

Size-limit (first load, gzipped, budget 300 kB; vs F06h): `/drop/wait` 271.35 (+6.05), `/drop` 273.34 (+0.14),
`/drop/live` 274.19 (+0.55), `/` 265.56, `/claim` 265.47, `/drop/result` 265.86, `/settings` 263.76,
`/settings/fairness` 265.40, `/settings/limits` 264.47, `/settings/how` 258.23, `/welcome` 256.29, `/practice` 252.35,
`/settings/help` 252.37, `/wallet` 252.33 (≈ +0.54 on every route: the new strings, both locales ship).

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `use-topup.test.ts` › "a create answered 409 BALANCE_CAP / FLAG_OFF / ON_BREAK / EXCLUDED / TOPUP_CLOSED_FINAL_PHASE keeps its key (R19)" | the code before the fix (`endsCreate` ended every coded answer but 401/403): 5 failures, `pending.opening()` was null |
| `use-topup.test.ts` › "a poll answered 404 ends the polling and keeps it" | the code before the fix: 60 polls, not 1 |
| `use-topup.test.ts` › "the polling ends once another screen released the order (F04e A6)" | the code before the fix: 60 polls, not 1 |
| `pending-topup.test.ts` › "released: only when storage says the order is gone — never when it can't say" | `released()` without the `record !== undefined` guard (a failed read counted as released) |
| `topup-sheet.test.tsx` › "still PENDING after the polls: Check again with no amount, never 'added'" (and "a cancelled sheet the server hasn't ended → B2") | `stepFor` reading PENDING as B4 |
| `topup-sheet.test.tsx` › "PAID but waiting for room (notCreditedReason): no 'added', the waiting line" | B4 for every PAID, without the `notCreditedReason`/`balanceAfterSantim` check |
| `topup-sheet.test.tsx` › "the server's FAILED → G4 …", "EXPIRED → G4 too", "one key per tap …" | FAILED/EXPIRED leading back to B2 instead of G4 |
| `topup-sheet.test.tsx` › "one key per tap: the same on a retry after no answer, a new one after G4's Try again" | `topups.abandon(key)` on every create error (a new key on the retry) |
| `topup-sheet.test.tsx` › "chips and the typed amount stay within the server's room (plan D4)" | chips filtered by the contract's maximum instead of the room |
| `topup-sheet.test.tsx` › "Change amount → B2 with the failed order's amount, also when it isn't the chip this opening chose" | `setChip(state.amountSantim)` removed from "Change amount" (the first G4 test stayed green against it: rewritten with a kept order of another amount) |
| `wait-room.test.tsx` › "Top up opens B2 with what is missing; the server's PAID asks the socket again and the card follows" | `onPaid={() => {}}` instead of `resync`: 1 sub, not 2, and the card kept ETB 75 |
| `topup-sheet.test.tsx` › "each opening reads the room again: it moved while the screen under it stayed open" | the refetch on opening removed |
| `join.test.tsx` › "F07b: A4b's chips stay within the server's room; the tap orders the amount the button shows" | the tap ordering `view.amountSantim` (ETB 200) instead of the button's amount; and, separately, chips not capped |
| `join.test.tsx` › "F07b: no chip fits the room: A4b offers no top-up and says so" | chips not capped by the room |
| `join.test.tsx` › "a refused top-up (BALANCE_CAP) says what fits in A4b …" | BALANCE_CAP read as "couldn't start" |
| `wait-room.test.tsx` › "L1: the server's PAID after started routed the user on still asks the socket again" | `paid()` moved after the `here()` check (as `mutate()`'s callbacks behaved): 1 sub, not 2 |
| `wait-room.test.tsx` › "A1: after Done, focus goes to the card, whose Top up button the new balance removed" | `returnFocus` not passed (first version stayed green: the fake replayed ETB 75, so the button never went; rewritten with a second sub reply of ETB 175) |
| `topup-sheet.test.tsx` › "BALANCE_CAP says the room the server says after the refusal, never the cached one (review Q1)" | the cap note built from the cached wallet: "ETB 915", not "ETB 75" |
| `topup-sheet.test.tsx` › "BALANCE_CAP whose wallet read gets no answer: no room is stated (review M1)" | a failed read giving the contract maximum as the room |
| `topup-sheet.test.tsx` › "M1: before /wallet answers, a typed amount over ETB 1,000 says the contract's range, not a room" | the "over" line without the `roomKnown` guard |
| `topup-sheet.test.tsx` › "Q2: a Check again that ends the order reads the wallet again" | the wallet invalidated only on PAID |
| `kept-order.test.tsx` › "a Check again that answers FAILED reads the wallet again before G4's retry" | A4b's FAILED/EXPIRED invalidation removed (and F04d's "a PAID check reads the wallet once" caught a first version that read twice) |
| `topup-sheet.test.tsx` › "Q3: Change amount → B2 with a typed amount kept from an earlier opening" | the typed amount not restored |
| `topup-sheet.test.tsx` › "Q4: without a valid amount the button is disabled, and a tap orders nothing" · `Sheet.test.tsx` › "a disabled primary says so and ignores taps" | `disabled: false` in the sheet; `disabled` not passed to `Button` in the kit |
| `topup-sheet.test.tsx` › "A3: a room under the smallest chip shows no empty chip group" | the group rendered when `chips` is empty |
| `topup-sheet.test.tsx` › "the final phase: top-ups are paused, and nothing beside it offers one (review D3)" | `offer` ignoring `paused` |
| `topup-sheet.test.tsx` › "S6: a Check again answered 404 releases the order and gives back the priced button" | a 404 not releasing the order |
| `topup-sheet.test.tsx` › "SEC1: the screen gone during the create: no telebirr sheet, the create's key kept" | `onScreen: () => true` |
| `use-topup.test.ts` › "no poll answered: the result is the created order without its payload (review SEC2)" | the payload kept in the result (first version asserted after a poll answer, which never carries one: rewritten with no poll answered) |
| `join.test.tsx` › "F07b (review M2): a room under the shortfall offers no top-up, though a chip would fit the room" | the `roomSantim < shortfall` guard removed |
| `topup-sheet.test.tsx` › "M6: a 409 keeps the create's key: the same chip again sends the same Idempotency-Key" | `endsCreate` ending on every coded answer but 401 |

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F07 AC 1 — mock bridge success → balance updates only after the server says PAID | MET | `topup-sheet.test.tsx` › "B4 and the balance only after the server's PAID", "still PENDING after the polls …", "PAID but waiting for room …"; `wait-room.test.tsx` › "Top up opens B2 … the card follows", "L1: the server's PAID after started …" — all pass |
| F07 AC 2 — bridge cancel/failure → G4; "Change amount" returns to B2 (read through plan D1: G4 on the server's FAILED/EXPIRED) | MET | `topup-sheet.test.tsx` › "the server's FAILED → G4 …", "Change amount → B2 with the failed order's amount …", "Q3: … a typed amount …", "EXPIRED → G4 too", "a cancelled sheet the server hasn't ended → B2 … never G4" — all pass; screenshots `topup-failed-{am,en}` |
| Scope — chips + custom within the room, BALANCE_CAP's message, return to the originating screen | MET | room/refusal/kept-order tests in `topup-sheet.test.tsx`; A4b's in `join.test.tsx`; B1's return and resync in `wait-room.test.tsx`; screens below |
| Gate Q4 a, b, c | MET | `use-topup.test.ts` (409s keep the key, 404/release end the polls), `pending-topup.test.ts` (`released`), `join.test.tsx` (A4b's chips, BALANCE_CAP line, room under the shortfall) |

## Screens

All at 360 × 800, `e2e/screenshots/<name>-{am,en}.png`, retaken after the review fixes (`pnpm screens --grep "topup-|wait-ready-some|join-low"`, 48 passed).

| Frame | State | am | en | Matches design-spec? |
| --- | --- | --- | --- | --- |
| B1 | `wait-ready-some` (card with Top up) | ✓ | ✓ | yes, button without an amount (Deviations) |
| B2 | `topup-pick`, `topup-custom`, `topup-custom-over`, `topup-capped`, `topup-full`, `topup-large-font` | ✓ | ✓ | yes; 2 × 2 chips at 1.3× |
| B2/B3 | `topup-busy` (telebirr's sheet open), `topup-pending` (Check again) | ✓ | ✓ | yes |
| B2 | `topup-cap` (room shrank: ETB 85, chips ETB 50, repriced), `topup-final` (no offer), `topup-error` | ✓ | ✓ | yes |
| B4 | `topup-done` | ✓ | ✓ | yes ("ETB 100 added. Balance ETB 175"; the card behind reads ETB 75: Gaps) |
| G4 | `topup-failed` | ✓ | ✓ | yes (copy unchanged, gate Q3) |
| A4b | `join-low-error` (FLAG_OFF), `join-low-cap`, `join-low-full` | ✓ | ✓ | yes |

## Review findings

One review pass on `22865ac` (nine reviewers). Fixes in `729cd48`, each proven by a test (Tests proven); **not
re-reviewed** (the user's rule, 22 Nov 2026: no new review for a bug fix).

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| M1 | money (contract C2) | BLOCKER | without a wallet answer, B2 stated the contract maximum as the room | fixed in `729cd48` |
| L1 | live-clock | MAJOR | PAID after `started` routed away never re-subbed (`mutate()` callbacks dropped on unmount) | fixed in `729cd48` (`mutateAsync`) |
| A1 | a11y-i18n | MAJOR | focus fell to the page when the sheet closed after its opener went | fixed in `729cd48` (`returnFocus` → the card) |
| Q1 | quality (money M4, contract C2, design D4) | MAJOR | after BALANCE_CAP the cap line showed the room the refusal had just disproved | fixed in `729cd48` (a fresh read first; tests move the room, Q5) |
| M2 | money (contract C1) | MAJOR | A4b offered a top-up that can't cover the shortfall when the room is under it | fixed in `729cd48` |
| D1 | design (spec S1, a11y note) | MAJOR | screenshots older than the `topup.custom` change | fixed: all retaken after `729cd48` |
| SEC1 | security | MINOR | B2's own "screen gone" guard untested | fixed (test) |
| SEC2 | security | MINOR | the payload stayed in the cached result | fixed |
| Q2 | quality | MINOR | a check that ends an order didn't re-read the room | fixed (B2 and A4b) |
| Q3 | quality (spec S5) | MINOR | Change amount lost a typed amount | fixed |
| Q4 | quality (design D2, a11y A3) | MINOR | an enabled primary that does nothing | fixed (kit `Sheet` `primary.disabled`) |
| Q5 | quality | MINOR | BALANCE_CAP tests didn't move the room; a timing-dependent read count | fixed (tests rewritten) |
| D3 | design | MINOR | final-phase refusal beside a priced offer | fixed (offer hidden) |
| D4 | design | MINOR | the cap and full screens contradicted themselves | cap fixed (real room change); full kept: B1's card shows only when short, so a balance near the cap can't reach B2 from B1 — the room is full of waiting payments there |
| D5 | design | MINOR | `topup.custom` reworded after approval | your call (Phase 4); the i18n check forbids "ETB" in a message |
| D6 | design | MINOR | at 1.3× the sheet's grabber scrolls away | follow-up (kit `Sheet`, not in this diff) |
| D7 | design | MINOR | no screenshot of A4b's "no top-up" | fixed (`join-low-full`) |
| A2 | a11y-i18n | MINOR | chip label read twice | fixed |
| A3 | a11y-i18n | MINOR | empty chip group announced | fixed |
| A4 | a11y-i18n | MINOR | cap line announced twice | fixed |
| A5 | a11y-i18n | MINOR | new am drafts not on the copywriter list | fixed (`packages/i18n/README.md`) |
| S2, S4 | spec | MINOR | plan drift (429 line, Files, keys, AC row) | fixed in plan.md; backlog ticked |
| S3 | spec | MINOR | busy screen reached by stalling the create | fixed (telebirr's sheet held) |
| S6 | spec | MINOR | Check again → 404 untested | fixed (test) |
| C3 | contract | MINOR | ON_BREAK/EXCLUDED/429 read "couldn't start. Please try again." | follow-up (copy, G6 from a sheet) |
| C4 | contract (money M5) | MINOR | "paid, waiting" promises a credit a telebirr-refunded order never gets | follow-up: contract request + copy (your call) |
| C5 | contract | MINOR | G4's Try again opens telebirr without the no-return note on screen | follow-up with F04e B3 (G4's copy) |
| C6 | contract | MINOR | a kept key past `payableUntil` costs one "couldn't start" | follow-up (F04e B4) |
| C7 | contract | MINOR | a test wallet's room comment | fixed |
| C8 | contract | MINOR | contract drift (join 503 wording; B09l now merged in drop-backend) | your call: `contracts: sync 0.12.1` PR |
| M3 | money | MINOR | room under the smallest chip but over the shortfall: A4b says "can't take a top-up" | follow-up (product: offer the shortfall or open B2) |
| M6 | money | MINOR | 409 key reuse asserted on the record, not the header | fixed (test) |
| L2 | live-clock | MINOR | `resync()` does nothing while a sub awaits | follow-up (`packages/live`, F07a's) |
| P1 | perf | MINOR | the sheet ships with B1's first load (+5.2 kB) | follow-up (lazy, or F12) |
| P2 | perf | MINOR | new strings on every route (both locales) | follow-up (backlog's one-locale row) |
| P3 | perf | MINOR | polls don't pause while hidden | follow-up (already "Not done") |

Notes: G4's "You weren't charged" (gate Q3, F04e B3). B1's card button has no amount (Deviations). Detail joins on any
PAID, also with `notCreditedReason` (money, before this diff: F04e B5).

## Gaps

- The e2e fake live server answers a re-sub with the same `you`, so B4's background card reads ETB 75; the unit test
  (`wait-room.test.tsx`) proves the card follows the server's re-sub answer.
- PAID with `notCreditedReason` has no mock path: unit-tested only, no screenshot.
- 1.3× font is checked with a 130 % root font size, not Android's font scale on a device.
- Real top-ups are not cleared: F04e part B (request 014) and telebirr's bridge names.
- The review fixes (one blocker, five majors) were proven by tests, not re-reviewed.

## What changed

- **B2–B4 and G4:** `TopupSheet` (chips within `Wallet.topupRoomSantim`, a whole-birr custom amount, the no-return note,
  "Pay ETB 100 with telebirr"; B4 only on a credited PAID; G4 on FAILED/EXPIRED with Change amount back to B2; Check
  again for a kept order), built on `useTopup` and the owner's record through `useTopupFlow`.
- **B1:** the readiness card's "Top up with telebirr" opens it with what is missing; the server's PAID re-subscribes
  the socket (also after `started` routed the user on) and focus returns to the card.
- **Shared top-up code (A4b too):** a 409 keeps the create's key (0.12.1); the polls end on a 404 or a release
  elsewhere; the cached result carries no payload.
- **A4b:** chips within the room, one amount for the label and the tap, BALANCE_CAP says what fits, no top-up when the
  room is under the shortfall or no chip fits.
- **Kit and copy:** four `AmountChips` wrap 2 × 2; `Sheet`'s primary can be disabled; `topup.*` and `wait.topup` in en
  and am (drafts on the copywriter list).

## Deviations from the design

- B1's card button reads "Top up with telebirr" without an amount (design-spec §4 B1: "top up ETB 100"): it opens B2
  and charges nothing (gate Q1); the price is on B2's button. Source: CLAUDE.md rule 7.
- `topup.custom` reads "Or type your own amount", not the approved "Or type an amount in ETB": messages may not write
  "ETB" (`packages/i18n` check, F02b C2). The range line under it gives the unit.
- With no valid amount, B2's primary is shown disabled ("Choose an amount") rather than tappable (review Q4).
- A final-phase refusal hides B2's chips, field and priced button beside "Top-ups are paused in the final phase"
  (design-spec §8.6's rule for C9a, applied here; review D3).

## Contract requests

None written. One is needed (review C4/M5): `TopupOrder.notCreditedReason` / `Wallet.waitingTopupSantim` can't tell a
payment waiting for room from one telebirr refunded (never credited). Written up on your yes (`/contract-request`).

## Follow-ups

In `docs/tasks/BACKLOG.md` under "From F07b": F06c reuses the sheet (final phase, focus); the notCreditedReason
contract request and `topup.paidWaiting` copy; copy for ON_BREAK/EXCLUDED/429 refusals; A4b's room between the
shortfall and the smallest chip; G4's retry note and the post-`payableUntil` key (with F04e); `resync()` while a sub
awaits; the kit `Sheet` at 1.3×; lazy-loading the sheet. Also: A4b onto B2's flow (gate Q4 d), pausing polls while
hidden, one locale's messages per route.
