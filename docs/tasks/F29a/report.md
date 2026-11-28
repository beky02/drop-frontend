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

**Final `pnpm verify` under the lock** (after the review fixes c630c46, ea8fce2 and main d0e8cda merged in, F30b
included): PASS — check (turbo 30/30, scripts 181), build and static export, size-limit (`/drop/result` **274.37 kB**,
`/drop/live` 282.08 kB, `/drop/wait` 278 kB: all under 290), Playwright 723 passed (static) + 36 + 2, no failures. The
smoke before it: 9/9 on drop-backend (fresh `make seed-drop`), the result step on a real 3-bid drop with all three beats.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `e2e/result.spec.ts`: 14 states × en, am with `checkScreen()`, 28/28 |
| 2 | PASS | `result-view.test.ts` (8 tests) |
| 3 | PASS | `how-it-was-won.test.tsx` (4 tests) |
| 4 | PASS | `result.test.tsx` › result-support (the AC names `result-support.test.tsx`: the test lives in the screen's suite, on the app's real wiring) |
| 5 | PASS | `rg "features/result" apps/miniapp/src` → only the V2 screen; the V1 lines gone from `packages/ui/src/v1-files.txt`; `/drop/result` 273.41 kB |
| 6 | PASS | the final `pnpm verify` above |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| result-view › POSTPONED → the cancelled view with its refund, no reason (AC2) | the reason kept → 1 failed |
| result-view › FORFEITED flagged on won and lost (AC2) | `forfeited` always false → 2 failed |
| bids › latestBids asks the newest three, unauthenticated | `order: "asc"` → 1 failed |
| HowItWasWon › oldest first … 30 seconds; the bid before is exactly the one before the winning seq (AC3) | `<=` in `bidBefore` → 3 failed; the old "highest seq below" rule → 1 failed (L3) |
| result › won: the four rows … Extra to pay ETB 0 | 100 santim → 1 failed |
| result › pending … asked again until decided | no `refetchInterval` → 1 failed |
| result-view › pending: CLOSED and AWARDED are `ended` (plan D8); result › pending after the drop closed: Drop ended · result coming | red before the fix (3abbf09) |
| result › POSTPONED: no reason | the screen showing the reason stayed green: the view-model already nulls it, so the guard is result-view's test (above) |
| result › pending follows the drop's own status … paused, resumed, closed (L1) | the drop's `refetchInterval` removed → 1 failed |
| result › a well-formed id of no drop (404): not available (Q1) | the NOT_FOUND/VALIDATION line removed → 1 failed |
| result › pending … once the server decides it, shown and never asked again (Q3) | polling never stops → 1 failed |
| result › pending past half a minute: every 10 s plus the jitter (Q3, L5) | the fast phase kept → 1 failed |
| result › Copy link copies the share page … signed out too (C1) | no Copy link without a link → 1 failed |
| result › cancelled with nothing refunded to this user: no refund block (M1) | `refundedSantim !== null` alone → 1 failed |
| result › won: the four rows (M2) | your bids = the whole spend → 1 failed; the latest bids read for a winner → 1 failed (Q4) |
| result › lost: … Your result (M2) | the bid spend = the whole spend → 1 failed |
| result › the outcome is announced (V1's live region) | no `announce` → 1 failed |
| result-view › bidSpendSantim (M3) | new: an inconsistent pair is null |
| result › Balance now from a wallet read after mount (M4) | not proven: the harness starts with an empty cache, so a stale figure can't be staged; the guard is `isFetchedAfterMount` |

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
`e2e/screenshots/result-<state>-<en|am>.png` at 360 × 800 (not committed), 15 states: lost, lost-end (scrolled to Your
result and the support row: review D8), lost-mask, won-claim, won-claimed, won-forfeited, lost-forfeited, cancelled,
postponed, no-winner, pending, paused, loading, error, offline. After the review: the share card carries the DROP mark,
code chip, crown and the winner's initial (D1); cancelled, postponed and no winner open with the product's hero (D2);
the ENDED pill is the board's dark one (D3); the beats' times stay on one line in Amharic (D4); D3 and D4 have their
icons and full-width CTAs (D6). **Deviation:** Your result's summary sits under its row at full width (the board puts
it beside the avatar): in Amharic at 360 px it ran a dozen lines next to the pill.

## Review findings
Six reviewers on 79a0b75 (spec-verifier PASS; quality, design-match, money, live-clock, contract FAIL). Fixes in
c630c46 and ea8fce2, each with a test that fails without it (Tests proven); nobody re-reviewed them.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 = Q2 | live-clock, quality | MAJOR | while pending only the result was read again: the paused / running / ended line kept the first drop status | fixed c630c46: the drop is read again with the result (one shared interval) |
| Q1 = C2 | quality, contract | MAJOR / MINOR | NOT_FOUND / VALIDATION showed a Try again that can't work | fixed c630c46: not available |
| Q3 = L4 | quality, live-clock | MAJOR / MINOR | the pending test never decided the result, nor proved the back-off; V1's error tests gone | fixed c630c46: flip-and-stop with exact counts, back-off, offline, 403 and 404 tests |
| C1 = Q5 | contract, quality | MAJOR / MINOR | Copy link read the deprecated, session-only `/share`: always failed signed out | fixed c630c46: `https://<links.shareHost>/d/<code>` from `/config`, https only, for everyone |
| D1 | design-match | MAJOR | the share card lacked the DROP mark, the crown and the 60 px winner avatar | fixed c630c46 |
| D2 | design-match | MAJOR | cancelled / postponed / no winner said nothing of which drop | fixed c630c46: the hero, name and ended line on every variant |
| M1 | money | MAJOR | a refund block reading "+ETB 0" for a signed-in user who never joined (the contract's 0) | fixed c630c46: only when more than 0 |
| M2 = M5 | money | MAJOR / MINOR | the won rows, the bid spend and the balance weren't asserted; expectations by float division | fixed c630c46: exact literal strings |
| Q4 | quality, live-clock | MINOR | the latest bids read for winners, who don't see them | fixed c630c46: the lost view only |
| Q6 | quality, contract | MINOR | `latestBids` under the infinite log's `bidLog` prefix | fixed c630c46: its own root (a spectator root) |
| Q7 | quality | MINOR | the mask test checked only "number hidden"; a loose paused match; a stray reset | fixed c630c46 |
| Q8 | quality | MINOR | e2e `ready` didn't wait for the beats or the balance | fixed c630c46 |
| Q9 | quality | MINOR | the smoke didn't check the beats against drop-backend's log | fixed c630c46: three beats when the log has the bid before, else one |
| Q10 | quality | MINOR | offline lost its busy state; Try again read both queries | fixed c630c46 |
| L2 | live-clock | MINOR | the quiet seconds count a pause after the winning bid | caveat recorded in plan D7 (`DropResult` has no pauses; rare); follow-up if it matters |
| L3 | live-clock | MINOR | "the bid before" could be an older bid on a lagging read | fixed c630c46: exactly `seq − 1`, else the single beat |
| L5 | live-clock | MINOR | the jitter was redrawn on every render | fixed c630c46: once per screen |
| L6 | live-clock | MINOR | `running` meant "polled" | fixed c630c46: renamed `polling` |
| M3 | money | MINOR | the bid spend clamped at 0 | fixed c630c46: `bidSpendSantim`, null (shown "—") on an inconsistent pair |
| M4 | money | MINOR | "Balance now" could show a cached figure before the refund | fixed c630c46: only after a read since the screen opened |
| M7 = C4 | money, contract | MINOR | the cancelled e2e fixture: 3 bids for ETB 18 (it's 4); the wallet without the refund | fixed c630c46: 4 bids, ETB 113 |
| C3 | contract | MINOR | the postponed e2e fixture kept an end, a hash, bids and no `mine` | fixed c630c46 |
| D3 | design-match | MINOR | the kit's grey ENDED pill | fixed c630c46: the board's dark pill with the flag (boards §7.1.9 settled for the board) |
| D4 | design-match | MINOR | Amharic beat times wrapped | fixed c630c46 |
| D5 | design-match | MINOR | the report said the won board has no sub-line | corrected below (owner asks) |
| D6 | design-match | MINOR | D3/D4 icons, the no-winner CTA inset, "What happened?" | fixed c630c46; "What happened?" = the support row (plan D10) |
| D7 | design-match | MINOR | the winner badge top left, no confetti | kept: the V2 pill place (plan D3) |
| D8 | design-match | MINOR | the lost view's lower half in no screenshot | fixed c630c46: the `lost-end` state |
| S2 | spec | MINOR | the plan's components, files, D6 and AC 4 row didn't match the build | fixed: plan updated |
| S3 | spec | MINOR | claim links by id undocumented | fixed: plan D3 |
| S4 | spec | MINOR | no test opened `?code=` | fixed c630c46 |
| S1 | spec | MINOR | no F29a/F29b rows in the README table | rejected: lane mode, the PM adds them with the merge |
| M6 | money | MINOR | a free drop (entry 0) would read "Entry fee ETB 0" | owner ask (below) |

Notes:
- The winning beat now numbers the winner's `winnerBidsUsed` (the card's foot), as the board does; the mock's log had
  "bid #1" for a 6-bid winner.
- `lostSummary` takes an ICU plural for its bid count ("1 bid"), wrapped by script in en and am.
- The decided outcome is announced again (V1's polite region, a11y note from quality).

## Gaps
- The share card's Share and the app bar's Share wait for F31's sheet (the owner's answer 8); Copy link copies the
  https share page built from `/config`.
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
- **`resultStates.wonSub`:** D1's board draws a sub-line under "You won …", but its text names the phone and assumes
  the claim flow; it ships without it until the owner gives a line that fits any prize (review D5).
- **No-winner title:** `noTitle` ("No bids were placed") repeats the start of the approved `noBody`; money-copy suggests
  "No winner" (boards §7.1.12).
- **Free entry (M6):** a drop with entry ETB 0 would read "Entry fee ETB 0" and "ETB 0 entry + …"; the wording, if any.
- **POSTPONED's title:** the cancelled view's "This drop was cancelled" (the owner's answer 2) on a postponed drop; to
  confirm once B25's postpone lands.
