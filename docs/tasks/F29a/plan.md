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
  (`polling`, `paused`, `ended`). No postponed kind of its own. Every variant opens with the product's hero, name and
  ended line (review D2); the ENDED pill is the board's dark one with the flag (boards.md §7.1.9, review D3).
- **D2 FORFEITED**: the won or lost view without an explanation line (the owner's answer 3); the won view's next is
  the claim status. Report lists the wording ask.
- **D3 Won rows**: four rows, entry · your bids · you spent · "Extra to pay for the prize ETB 0" (the spec and 04-screens;
  D1's board draws three). "See full bid log" → `/drop/bids?code=` (F31's route), not the V1 fairness screen. The claim
  links go by id (`/claim?id=`, `/claim/status?id=`) until F32's screens read `?code=` (review S3). The winner badge sits
  top left on the hero, the V2 pill place (no centred badge, no confetti: review D7).
- **D4 No winner**: the approved `resultStates.noBody` ("… Entry fees aren't refunded.") is the body; no refund amount or
  line (O7); no "Tell me when it drops again" (O22). The spec's "no refund line" = no "back in your balance" line.
- **D5 Your result**: `resultStates.lostSummary` (the owner's answer 7) without the last bid's time; the pill "Not this
  time"; "See next drops" → `/drops`.
- **D6 Share**: Copy link only (the owner's answer 8): the share card's Share button and the app bar's Share wait for
  F31's sheet. Copy link copies the share page the app builds, `https://<GET /config links.shareHost>/d/<code>`
  (contract 0.13.14: `GET /drops/{id}/share` is deprecated and needs a session; signed-out viewers copy too: review
  C1), https only. The card carries the board's DROP mark, code chip, crown and the winner's 60 px initial (review D1).
- **D7 How it was won**: the beats from `GET /drops/{id}/bids?order=desc&limit=3` (newest first, drawn oldest first): the
  bid before the winning one, the winning bid (green), then 0:00 at `closedAt`. The sentence's seconds =
  `closedAt − winningBid.acceptedAt` (whole seconds, core-ts free maths: a duration, not a clock). Only the winning beat
  when the log fails or lacks the bid just before the winning one (`seq` runs without gaps: exactly `winningSeq − 1`,
  review L3). Handles without masks (the board). The winning beat's number is the result's `winnerBidsUsed` (the card
  foot's, the board). **Caveat** (review L2): a pause after the winning bid counts in the seconds though the room's clock
  stood still; `DropResult` carries no pauses, so the line can overstate it in that rare case (a follow-up if it matters).
- **D8 Pending**: `result.pendingTitle` with, under it, "Drop ended · result coming" (the existing `live.endedStatus`,
  boards.md §7) once the drop is over (CLOSED, or ended between the two reads), `result.pendingLive` while it runs, the
  drop's PAUSED status → `live.pausedStatus` (the owner's answer 4). The result **and the drop** are read again (the line
  follows the drop: review L1) every 3 s, after ~30 s every 10 s plus a jitter picked once per screen (backlog F08a P2,
  review L5); a 409 INVALID_STATE on a LIVE drop past its deadline or CLOSED is pending (backlog F10b).
- **D9 Copy**: `result` and `resultStates` from the handoff (`docs/handoff/i18n`), the samples replaced by placeholders by
  script (never retyped); money lines only `approved` or `existing` in money-copy. `result.pendingScheduled` stays (the
  fairness screen reads it). Every "ETB {x}" takes the full `formatEtb` amount.
- **D10 The V2 look for D1/D3/D4** (boards.md §7.2): BackBar "Result" for every variant (the V1 capsule and × go); D3 and
  D4 in the kit's EmptyState with their icons (undo, stopwatch) in its grey circle; D3's "What happened?" is the support
  row ("Problem with this drop?", the same help with the code): review D6.
- **D11 Errors** (review Q1): NOT_FOUND or VALIDATION on either read → not available; NETWORK → offline; anything else →
  the generic error. Try again reads what failed. A refund block only when the server refunded this user more than 0
  (review M1); "Balance now" only from a wallet read after the screen opened (review M4).

## Design
- Route: `app/drop/result/page.tsx` → `ResultRoute`: `useDropId()` in `<Suspense>`; not found / error / offline from the
  kit's States.
- Reads: `dropQuery` (product, code, status, `entryFeeSantim`, `referencePriceSantim`, dates), `resultQuery` (DropResult
  0.13.x), `latestBidsQuery` (new in `queries/bids.ts`: `order=desc&limit=3`, public), `walletQuery` (cancelled's
  "Balance now"). Refetched, never patched.
- Components: `features/result/components/share-card.tsx` (the card, `dropShareUrl`, `copyDropLink`) and
  `how-it-was-won.tsx`; the bodies (Hero, LostBody, YourResult, WonBody, RefundBody, NoWinnerBody, PendingBody) and the
  kit's SupportRow live in `result-screen.tsx` (each small, one screen's: as built, review S2).
- Amounts: `winnerSpentSantim`, `referencePriceSantim`, `entryFeeSantim`, `mine.spentSantim`, `refundedSantim`, the
  wallet's balance; "Extra to pay ETB 0" is a literal zero formatted with `formatEtb(0)` (approved copy).

## Screens and states
`e2e/result.spec.ts`, each state set on the browser mock's db by `e2e/result.ts` (no fixture change), each en + am,
`checkScreen()`: lost · lost-end (scrolled to Your result) · lost-mask · won-claim ·
won-claimed · won-forfeited · lost-forfeited · cancelled · postponed · no-winner · pending · paused · loading · error ·
offline. Screenshots `result-<state>-<locale>.png`.

## Files
`app/drop/result/page.tsx`; `features/result/**` (result-screen rewritten, result-view + test, components + tests, the
V1 test deleted); `queries/bids.ts`; `i18n/messages/{result,resultStates}/*`; `lib/page-messages.ts` (the row);
`e2e/result.ts`, `e2e/result.spec.ts`; `e2e/live-backend.smoke.ts`; `e2e/live-demo.spec.ts` (the way home);
`packages/ui/src/v1-files.txt`; `docs/tasks/F29a/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `e2e/result.spec.ts` | the 14 states (and lost-end), en + am, `checkScreen()` |
| 2 | `result-view.test.ts` | won only from `mine.won`; NO_WINNER no refund; FORFEITED; POSTPONED → cancelled + refund |
| 3 | `how-it-was-won.test.tsx` | the beats, oldest first; the seconds; only the winning beat on a failed or short log |
| 4 | `result.test.tsx` › result-support | the code on the clipboard, then `/help` (in the screen's suite, on the app's wiring) |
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
