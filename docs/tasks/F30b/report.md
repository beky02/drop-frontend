# F30b report: My drops (G2)

## Review brief
- **G2** (`app/me/drops/page.tsx` → `features/my-drops/my-drops-screen.tsx`, `components/my-drops-tabs.tsx`):
  - Active: live cards follow their drop (the cards' slots: clock plus fresh `you`), showing the outbid line,
    "N of M bids used", "Spent ETB X of Y" and **Bid back · ETB `nextFeeSantim`**, else "Enter live drop".
  - Upcoming and moved rows go to the waiting room.
  - Finished, from `status` first: won → Claim, or Prize status once claimed; a FORFEITED win → Ended + result; lost
    and no winner → result; cancelled → transactions.
  - Empty: Find a drop, plus the open live drop at its own fee (the owner).
  - Show more pages the list; live mode shows "Coming soon" (B22 unbuilt).
- **Tabs:** built here (the only Tabs is V1): ←/→ wrap, Home, End, a roving tabindex, `?tab=` in the URL, 48 px.
- **Mocks and query** (`packages/api`): pages of 20 with a tab-bound cursor (422 otherwise); `claimStatus` from the
  claim (F26a C3); `myDropsPagesQuery`.
- **Copy:** `myDrops` en + am, built by script from money-copy.md (existing or approved lines only), the handoff's
  `myDrops`/`claimStatus`, the board's two chips, and `me.soon` / `fairness.showMore`.
- **Owner:** answers 1–3 are applied. Items 4–5 were approved on 28 Nov and shipped (`01efe4a`). Two lines are still
  pending (a no-bids cancel's, a no-winner row's) and stay out (plan D3/D4, settled).
- **Split:** the handle change is F30c (`docs/tasks/F30c/spec.md`).
- **Risk:** stale numbers on a live card (fresh `you` over the row), amounts from the wrong field, a FORFEITED win
  shown as claimable.
- **Not done:** the handle change (F30c); the pending lines; tab counts and "Reminder on" (the owner).

## Self-review
- **Server is right / money:** every amount comes from the row (`nextFeeSantim`, `spentSantim`, `maxSpendSantim`) or
  the live drop (`entryFeeSantim`), through `useFormatEtb()`. There is no Bid back without a fee, and nothing is
  written.
- **Clock:** the live cards' clock is `LiveClockText` on the shared slots (core-ts, server offset); the dates use
  `useNow(60_000)`.
- **Static export:** `useSearchParams` inside `<Suspense>`; the page is a server component.
- **Boundaries / privacy:** no phone number; `leaderHandle` only.
- **Copy:** all through `myDrops`; no pending line ships (`rg "spent ETB"` in the test).
- **Screens:** 11 states in en and am.

## Automated gate (lean, before review; at `f706634` + the tabs' token fix)
| check | result | command |
| --- | --- | --- |
| check | PASS (miniapp 1,358, api 1,562, ui 785, live 237, root 181) | `pnpm check` |
| build + size-limit | PASS: `/me/drops` 269.57 kB, the largest route 280.52 kB | `pnpm build && pnpm size` |
| area e2e | PASS 221/221 (my-drops, me, home, routes, messages) | `playwright test --project=static …` |

## Tests proven
Each `my-drops.test.tsx` test was green, then failed with the behaviour broken, then green again:
- Bid back at a constant ETB 10 → "the fee is the row's own…" fails;
- spent from the max → "a live outbid card…" fails;
- Bid back without a fee → "no Bid back when every bid is used…" fails;
- the join price constant → "the open live drop with its own entry fee…" fails;
- the live row without `joinOpen` → "no live row when no live drop is open" fails;
- won before status → "a FORFEITED win…" fails;
- claimed ignored → "claimed: Prize status…" fails;
- live mode as the empty state → "live mode before B22…" fails;
- no paging → "Show more fetches the next page…" fails.

## Screens
| frame | state | am | en | matches? |
| --- | --- | --- | --- | --- |
| V2MyDrops | active (live outbid + upcoming) | ✓ | ✓ | yes, minus the tab counts and "Reminder on" (the owner), the upcoming label (pending) and the bottom nav (D13) |
| — | leading, moved | ✓ | ✓ | not drawn; built per spec |
| V2MyDropsFinished | finished (lost, won, cancelled) | ✓ | ✓ | yes, minus the result lines (pending, D3) |
| — | finished-more (claimed, no winner), forfeited | ✓ | ✓ | not drawn (D4, D10) |
| V2MyDropsEmpty | empty with a live drop, empty | ✓ | ✓ | yes; the join pill carries its price (the owner) |
| — | loading, error, offline | ✓ | ✓ | the kit's states |

## Final `pnpm verify`
- **On `0c534d4` (main `48f88a0` merged in, under the lock): PASS on the first run.**
  - `pnpm check`: miniapp 1,398, api 1,562, ui 785, live 237, core-ts 179, root 181.
  - size-limit 36/36: `/me/drops` 270.3 kB, the largest route 281.33 kB.
  - e2e: live 36, static 721, dev 2. None flaky.
  - The lock is released.

## Acceptance criteria
| AC | status | evidence |
| --- | --- | --- |
| 1 | PASS (but "Coming soon": D15) | `e2e/my-drops.spec.ts` my-drops-{active, leading, zero-bid, moved, finished, finished-more, forfeited, empty-live, empty, loading, error, offline}-{en,am}, `checkScreen()` |
| 2 | PASS | `e2e/my-drops.spec.ts` "move with ←/→ (wrapping), Home and End; one tab in the tab order; the tab in the URL" |
| 3 | PASS | `my-drops.test.tsx` 21/21, each proven: the row's amounts, no Bid back without a fee, the room's `you` over the row, the join price the live drop's own (Free at 0), no counts or Reminder, paging keeps the tab and shows a failure, Coming soon in live mode, every finished outcome with the owner's lines, the pending lines out |
| 4 | PASS | `checkScreen()`'s 48 px check in every state |
| 5 | PASS | the final `pnpm verify` above |

## Review findings
Panel on `461e9dd`–`01efe4a` (HEAD moved during the review: the owner's lines landed). Verdicts:
- contract-keeper PASS;
- spec-verifier FAIL (S1, S2 MAJOR);
- quality-reviewer FAIL (Q1 MAJOR);
- design-match FAIL (D1 BLOCKER, D2/D3 MAJOR);
- money-reviewer FAIL (M1, M2 MAJOR);
- live-clock-reviewer FAIL (L1 MAJOR).

Every BLOCKER and MAJOR is fixed in `01efe4a` or `2ca5a0f`, each proven red then green. design-match re-checked D1
alone: CONFIRMED on `2ca5a0f`. Nothing else is re-reviewed.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| D1 | design | BLOCKER | the empty state's priced join pill squeezed the name and covered the clock (am) | fixed in `2ca5a0f`: its own full-width line; e2e `expectJoinRowFits` (red on the old build); re-checked: CONFIRMED |
| S1 | spec (+ design D2/D3) | MAJOR | the approved lines weren't shown; a cancelled row read "ENDED" next to "Ended" | fixed in `01efe4a` (the owner's lines) and fresh screenshots |
| S2 | spec (+ design D4) | MAJOR | no zero-bid state; no "Coming soon" screenshot | zero-bid state added (`2ca5a0f`); "Coming soon" is a recorded deviation (plan D15) |
| Q1 | quality (+ money M2, live-clock L5) | MAJOR | nothing tested the room's `you` over the row | fixed in `2ca5a0f`: the room's numbers win, leading hides Bid back (fake live server) |
| M1 | money | MAJOR | a free live drop would read "Join live · ETB 0" | fixed in `2ca5a0f`: "Join · Free" (`home.joinFree`, the drop card's rule) |
| L1 | live-clock (+ quality Q4) | MAJOR | a card kept Bid back and a self-outbid line after its drop ended | fixed in `2ca5a0f`: the result button, no outbid line, `myDrops` re-read |
| L2 | live-clock | MINOR | the empty state's row stayed after joining closed | fixed: the live list is re-read on an end or a closed join |
| L3 | live-clock | MINOR | the snapshot's leader mixed with the row's numbers | fixed: the snapshot's leader only with a fresh `you` |
| L4 | live-clock | MINOR | dates on the phone's clock | fixed: `serverNowMs` with the slots' offset |
| L6 | live-clock | MINOR | a PAUSED drop's chip reads LIVE | follow-up (Home's LiveBadge has the same) |
| Q2 | quality | MINOR | a failed Show more said nothing | fixed: an alert, Show more stays |
| Q3 | quality | MINOR | signed out, or an empty Finished tab, shows "No drops yet" | follow-up: the signed-out page is F33's; an empty Finished tab's line is the owner's |
| Q5–Q7 | quality | MINOR | tab switch via the router; the fallback tab; `liveMeta` built by a split | follow-up |
| Q8 | quality | MINOR | the paging test proved less than it said | fixed: Drop 0 and Drop 22, 23 rows |
| M3 | money | MINOR | `bare()` strips "ETB " by regex | follow-up: the bare-amount formatter (backlog row) |
| M4 | money | MINOR | a POSTPONED row in Finished shows "Ended" | follow-up: B25 (POSTPONED no longer produced) |
| C1 | contract | MINOR | drop-backend is at 0.13.15 | follow-up: its own `contracts: sync` |
| C2 | contract | MINOR | a finished card's date has no "closed at" field | follow-up: an optional contract request (`MyDropRow.closedAt`) |
| C3 | contract | MINOR | FORBIDDEN offers Try again | follow-up |
| D5, D6 | design | MINOR | a moved row's time twice; no chevron | fixed |
| D7–D9 | design | MINOR | no empty icon (the kit has no ticket); finished dates with a time; the skeleton's shape | recorded deviations, follow-ups |
| S3, S4 | spec | MINOR | README rows; report sections | README is the PM's; report completed here |

### Tests proven (fixes)
Each test was green, then failed with its fix undone, then green again:
- the room's `you` → the row's numbers: both `you` tests fail;
- the end ignored: "the drop closes while the page is open…" fails;
- a free drop priced ETB 0: "a free live drop says Free…" fails;
- a failed Show more silent: "says so, and Show more stays…" fails;
- a moved row's time twice: "says its new time once…" fails;
- D1: `expectJoinRowFits` failed on the old build ("the product name is cut short") and passes now;
- the owner's lines (`01efe4a`): spent from the max, the refund from the spend, a no-bids cancel's line shown, no
  upcoming label, forfeited as won: each fails its test.

## Gaps
- **G2 runs on mocks only.** drop-backend doesn't serve `GET /me/drops` (B22, `x-implemented: false`), so live mode
  shows "Coming soon", and there is no smoke step.
- **"Coming soon" has no screenshot** (plan D15): unit-tested only.
- **TODO(am-review):** the owner's approved lines' Amharic (`wonLine`, `lostLine`, `cancelledChip`, `cancelledLine`,
  `noWinnerChip`, `soonH`, `forfeitLine`) goes to the native copywriter.
- **"1 bids"**: the approved lines have no plural form (the owner's text, as approved).

## Deviations from the design
- No tab counts, no "Reminder on" (the owner).
- The join pill is priced and on its own line (the owner's price, D14).
- No bottom nav on an inner screen (D13).
- 48 px tabs and buttons where the board draws 40 and 36 px (D6, rule 10).
- No empty-state icon: the kit has no ticket icon.
- Finished dates carry a time (`useDateLine`).
- "Coming soon" in live mode (D5).

## Contract requests
None raised. An optional `MyDropRow.closedAt` (or a description of `deadlineAt` for finished rows) is a follow-up
(C2).

## Follow-ups
- A PAUSED chip for live cards (L6).
- The signed-out page and an empty Finished tab's line (Q3; F33, the owner).
- Tabs via `history.replaceState`, a tab-less fallback, `t.rich` for `liveMeta` (Q5–Q7).
- The bare-amount formatter (M3).
- A POSTPONED row in Finished (M4, B25).
- `contracts: sync 0.13.15` (C1).
- `MyDropRow.closedAt` (C2).
- FORBIDDEN without Try again (C3).
- A ticket icon in the kit, Ethiopian-calendar dates on finished cards, the skeleton's shape (D7–D9).
- The two pending lines once their Amharic is in.
- F30c: the handle change.

## What changed
- G2 My drops (`/me/drops?tab=`) replaces the placeholder:
  - live cards on the drop's own clock, with the room's numbers over the row's;
  - upcoming and moved rows;
  - finished cards by outcome with the owner's lines;
  - the empty state with the open live drop at its own fee;
  - paging, and "Coming soon" in live mode.
- Tabs with ←/→, Home and End, built in the feature.
- The mock pages `GET /me/drops` by 20 with a tab-bound cursor; `claimStatus` comes from the claim, and a cancel's
  refund is the user's spend.
- `myDrops` copy in en and am, every line from money-copy.md (existing or approved), the handoff, the board or an
  existing app line.
- Split: the handle change is F30c (`docs/tasks/F30c/spec.md`).
