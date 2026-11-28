# F29a — report (the result, G4)

## Review brief
- **The view-model (AC2):** `features/result/result-view.ts`: lost / won (`next: claim | status`, `forfeited`) /
  cancelled (`postponed: true` for POSTPONED: the refund, no reason; the owner's answer 2) / noWinner / pending
  (`running`, `paused`). Won only from `mine.won`; amounts only from `DropResult` (plan D1, D2).
- **The screen (AC1, AC4):** `result-screen.tsx` rewritten on `useDropId()`: Hero, LostBody (`components/share-card.tsx`
  with Copy link only, `components/how-it-was-won.tsx`, Your result from `mine` with `resultStates.lostSummary`), WonBody
  (four rows incl. "Extra to pay for the prize ETB 0", the claim or its status), RefundBody (cancelled and POSTPONED:
  `+ETB x`, Balance now, `result.refunded`), NoWinnerBody (the approved `noBody`, no refund line), PendingBody (paused
  → `live.pausedStatus`; the re-read 3 s for 30 s, then 10 s + jitter), SupportRow (the code on the clipboard, `/help`).
- **The reads:** `packages/api` `latestBidsQuery` (`GET /drops/{id}/bids?order=desc&limit=3`, spectator, D7) beside
  `dropQuery`, `resultQuery`, `walletQuery`, `meQuery`. Refetched, never patched; no chargeable action here.
- **Copy:** `result` and `resultStates` from the handoff by script (samples → placeholders); money lines only `approved`
  or `existing` (D9). Amharic counts wrapped as ICU plurals by script, the text untouched.
- **Where the risk is:** a refund line on no winner; the user's spend from anything but `mine`; the winner's mask (only
  `winnerPhoneMask` through MaskedPhone); "How it was won"'s seconds (a duration from two server instants, D7).
- **Not done:** Share (F31's sheet), the bid log (F31), the claim screens (F32), the FORFEITED explanation line (owner
  wording), the last bid's time in Your result (B23b), the waiting room (F29b).

## Automated gate (lean, before review) — d067cbd (e2e and smoke on 3abbf09)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` + static export | PASS |
| `pnpm size` | PASS: `/drop/result` **273.41 kB** (under 290), `/drop/live` 281.8 kB, `/` 278.69 kB |
| `pnpm build:mock`, then `playwright --project=static` result, live-demo, fairness, detail, live-room | PASS, 184/184 |
| `pnpm smoke` (drop-backend on :8000, `make seed-drop` first; `DROP_PORT_BASE=4173` so the live build is served on the origin drop-backend's CORS allows) | PASS, 9/9: the new F29a step opened a real AWARDED drop's result without a session (the winner, Won for ETB 2, the winning beat, latest bids 200, no claim) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `e2e/result.spec.ts`: 14 states × en, am with `checkScreen()`, 28/28 |
| 2 | PASS | `result-view.test.ts` (8 tests) |
| 3 | PASS | `how-it-was-won.test.tsx` (4 tests) |
| 4 | PASS | `result.test.tsx` › result-support (the AC names `result-support.test.tsx`: the test lives in the screen's suite, on the app's real wiring) |
| 5 | PASS | `rg "features/result" apps/miniapp/src` → only the V2 screen; the V1 lines gone from `packages/ui/src/v1-files.txt`; `/drop/result` 273.41 kB |
| 6 | PASS (lean) | the gate above; the final `pnpm verify` after the review fixes |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| result-view › POSTPONED → the cancelled view with its refund, no reason (AC2) | the reason kept → 1 failed |
| result-view › FORFEITED flagged on won and lost (AC2) | `forfeited` always false → 2 failed |
| bids › latestBids asks the newest three, unauthenticated | `order: "asc"` → 1 failed |
| HowItWasWon › oldest first … 30 seconds; the bid before is the highest seq under the winning one (AC3) | `<=` in `bidBefore` → 3 failed |
| result › won: the four rows … Extra to pay ETB 0 | 100 santim → 1 failed |
| result › pending … asked again until decided | no `refetchInterval` → 1 failed |
| result-view › pending: CLOSED and AWARDED are `ended` (plan D8); result › pending after the drop closed: Drop ended · result coming | red before the fix (3abbf09) |
| result › POSTPONED: no reason | the screen showing the reason stayed green: the view-model already nulls it, so the guard is result-view's test (above) |

## Self-review
- Server is right: won only from `mine.won`; every amount from `DropResult`, the drop or the wallet; refetched, never patched.
- Money: santim end to end; `formatEtb` at render only; "ETB 0" is `formatEtb(0)` (approved line); no refund line on no winner.
- Clock: no countdown here; "How it was won"'s seconds are `closedAt − acceptedAt` of two server instants (D7); the ended
  line uses the shared minute ticker (no `Date.now()` in render); the pending re-read's back-off reads the time in
  `refetchInterval`, not in render.
- Idempotency: no chargeable action on this screen.
- Privacy: the winner's mask only from `winnerPhoneMask` through MaskedPhone, else "Verified · number hidden".
- Static export: `useDropId()` in `<Suspense>`; one HTML for `/drop/result`.
- Copy: every string from `result`, `resultStates`, `live`, `claim`, `common`; money lines `approved` or `existing`.

## Screens
`e2e/screenshots/result-<state>-<en|am>.png` at 360 × 800 (not committed), 14 states: lost, lost-mask, won-claim,
won-claimed, won-forfeited, lost-forfeited, cancelled, postponed, no-winner, pending, paused, loading, error, offline.

## Review findings

## Gaps
- The share card's Share and the app bar's Share wait for F31's sheet (the owner's answer 8); Copy link copies only an
  https url from `GET /drops/{id}/share`.
- The demo journey (`e2e/live-demo.spec.ts`) walks the phone's back to Home: the V2 result's Back goes to My drops, still
  a placeholder until F30b.
- The cancelled sample shows the mock's `[CANCEL REASON]` (ops' free text, PRD §8): the screen prints the server's
  reason as is.
- `features/README.md`'s result row still describes V1 (outside F29a's owns; a one-line follow-up for the PM).

## Owner asks
- **FORFEITED** (the owner's answer 3): the won and lost views ship without an explanation line; it needs wording in en
  and am (money-copy).
- **Amharic review:** `resultStates`' approved lines keep their TODO(am-review) in money-copy; `result.cardFoot` and
  `result.howText` take ICU plurals around the handoff's own Amharic text.
- The handoff's `resultStates.wonSub` isn't used (the board's won view has no sub-line).
