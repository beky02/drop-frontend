# F29a — plan (the result, G4)

**Auto-approved** (chain mode, lane A, 28 Nov 2026). Split from F29 at its plan gate (the lead: L, ~5–6 h → F29a
~3 h, then F29b). The owner's answers (28 Nov) are in the spec. Board notes: `docs/tasks/F29/boards.md` (§2 G4 lost,
§3 the V1-era won / cancelled / no-winner views, §4.2 the kit, §6 money-copy, §7 ambiguities).

**Files outside F29's first owns** (now in F29a's spec): `packages/api/src/mocks/areas/drops/**` (the result states'
fixtures: F25b's area, not in flight), `e2e/live-backend.smoke.ts` (the result step), `lib/page-messages.ts` (the row), `packages/api/src/queries.test.ts`
(its exhaustive key table gains `latestBids`, one line), `e2e/live-demo.spec.ts` (F28b's demo journey: after the V2
result its Back goes to My drops, the board's target, so the journey walks the phone's back to Home; no other edit).

## Understanding
After a drop, every player opens one honest result at `/drop/result?code=`: who won and how (the winner's handle, the
mask only if they opted in, what the win cost, the last beats before 0:00), what it cost the player, and what happens to
their money (a refund on cancel, none on no winner). A winner gets the claim. The server decides everything: won only
from `mine.won`, amounts only from `DropResult`. A result not decided yet says so and asks again, more slowly over time.
The V1 screen goes; the V2 kit's look applies to every variant, the V1-era boards included.

## Doc conflicts and decisions
- **D1 Variants** (`result-view.ts`): `lost` / `won` (`next: claim | status`, `forfeited`), `cancelled`
  (`postponed: true` for a POSTPONED result: the owner's answer 2, `result.refunded`, no reason), `noWinner`, `pending`
  (`running`, `paused`). No postponed kind of its own.
- **D2 FORFEITED**: the won or lost view without an explanation line (the owner's answer 3); the won view's next is
  the claim status. Report lists the wording ask.
- **D3 Won rows**: four rows, entry · your bids · you spent · "Extra to pay for the prize ETB 0" (the spec and 04-screens;
  D1's board draws three). "See full bid log" → `/drop/bids?code=` (F31's route), not the V1 fairness screen.
- **D4 No winner**: the approved `resultStates.noBody` ("… Entry fees aren't refunded.") is the body; no refund amount or
  line (O7); no "Tell me when it drops again" (O22). The spec's "no refund line" = no "back in your balance" line.
- **D5 Your result**: `resultStates.lostSummary` (the owner's answer 7) without the last bid's time; the pill "Not this
  time"; "See next drops" → `/drops`.
- **D6 Share**: Copy link only (the owner's answer 8): the share card's Share button and the app bar's Share wait for
  F31's sheet. Copy link uses `useShareDrop`'s copy.
- **D7 How it was won**: the beats from `GET /drops/{id}/bids?order=desc&limit=3` (newest first, drawn oldest first): the
  bid before the winning one, the winning bid (green), then 0:00 at `closedAt`. The sentence's seconds =
  `closedAt − winningBid.acceptedAt` (whole seconds, core-ts free maths: a duration, not a clock). Only the winning beat
  when the log fails or has fewer rows. Handles without masks (the board).
- **D8 Pending**: `result.pendingTitle` with, under it, "Drop ended · result coming" (the existing `live.endedStatus`,
  boards.md §7) once the drop is over (CLOSED, or ended between the two reads), `result.pendingLive` while it runs, the
  drop's PAUSED status → `live.pausedStatus` (the owner's answer 4). The re-read every 3 s backs off after ~30 s with jitter (backlog F08a P2); a 409 INVALID_STATE
  on a LIVE drop past its deadline or CLOSED is pending (backlog F10b).
- **D9 Copy**: `result` and `resultStates` from the handoff (`docs/handoff/i18n`), the samples replaced by placeholders by
  script (never retyped); money lines only `approved` or `existing` in money-copy. `result.pendingScheduled` stays (the
  fairness screen reads it). Every "ETB {x}" takes the full `formatEtb` amount.
- **D10 The V2 look for D1/D3/D4** (boards.md §7.2): BackBar "Result" for every variant (the V1 capsule and × go).

## Design
- Route: `app/drop/result/page.tsx` → `ResultRoute`: `useDropId()` in `<Suspense>`; not found / error / offline from the
  kit's States.
- Reads: `dropQuery` (product, code, status, `entryFeeSantim`, `referencePriceSantim`, dates), `resultQuery` (DropResult
  0.13.x), `latestBidsQuery` (new in `queries/bids.ts`: `order=desc&limit=3`, public), `walletQuery` (cancelled's
  "Balance now"). Refetched, never patched.
- Components (`features/result/components/`): `share-card.tsx`, `how-it-was-won.tsx`, `your-result.tsx`,
  `won-body.tsx`, `refund-body.tsx` (cancelled and postponed), `no-winner-body.tsx`, `result-support.tsx` (SupportRow).
- Amounts: `winnerSpentSantim`, `referencePriceSantim`, `entryFeeSantim`, `mine.spentSantim`, `refundedSantim`, the
  wallet's balance; "Extra to pay ETB 0" is a literal zero formatted with `formatEtb(0)` (approved copy).

## Screens and states
`e2e/result.spec.ts`, mock fixtures (`areas/drops`), each en + am, `checkScreen()`: lost · lost-mask · won-claim ·
won-claimed · won-forfeited · lost-forfeited · cancelled · postponed · no-winner · pending · paused · loading · error ·
offline. Screenshots `result-<state>-<locale>.png`.

## Files
`app/drop/result/page.tsx`; `features/result/**` (result-screen rewritten, result-view + test, components + tests, the
V1 test deleted); `queries/bids.ts`; `i18n/messages/{result,resultStates}/*`; `lib/page-messages.ts` (the row);
`mocks/areas/drops/**` (fixtures); `e2e/result.ts`, `e2e/result.spec.ts`; `e2e/live-backend.smoke.ts`;
`packages/ui/src/v1-files.txt`; `docs/tasks/F29a/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `e2e/result.spec.ts` | the 14 states, en + am, `checkScreen()` |
| 2 | `result-view.test.ts` | won only from `mine.won`; NO_WINNER no refund; FORFEITED; POSTPONED → cancelled + refund |
| 3 | `how-it-was-won.test.tsx` | the beats, oldest first; the seconds; only the winning beat on a failed or short log |
| 4 | `result-support.test.tsx` | the code on the clipboard, then `/help` |
| 5 | `rg` + `pnpm size` | no V1 result screen; `/drop/result` < 290 kB |
| 6 | `pnpm verify` | plan §4 |

## Risks
- Money: a refund line on no winner, a made-up "won for", the user's spend from anything but `mine` — the view-model's
  tests; amounts only at render.
- Live: the pending re-read and its back-off; a running drop never shows a result.
- Privacy: the winner's mask only from `winnerPhoneMask` through MaskedPhone; `checkScreen()`'s full-number check.
- Bundle: `/drop/result` stays under 290 kB.

## Out of scope
The share sheet and the bid log (F31); the claim screens (F32); the waiting room (F29b); the FORFEITED line's wording.

## Sub-tasks
None (F29a is the split's first half).
