# @drop/core-ts

The backend's pure domain rules (drop-backend `app/core`, B02), re-implemented in TypeScript and proven against
the same `contracts/golden/*.csv` rows (ADR-F03), so the countdown, phase badge, next-fee hint, fee table and
every amount match the server. Integer ms and santim only.

| Export | What | Golden |
| --- | --- | --- |
| `elapsedMs({ startedAtMs, pausedTotalMs, nowMs })` | running time, pauses excluded | |
| `phaseIndex(elapsedMs, phases)`, `resetSeconds(elapsedMs, phases)` | the phase a running time is in (from `fromS`, inclusive; the first phase before the start) and its reset | `phase_cases` |
| `hardStop({ startedAtMs, pausedTotalMs, maxDurationS })` | the safety stop; pauses push it later | `clock_cases` |
| `newDeadline({ …clock, currentDeadlineMs, phases, maxDurationS })` | `{ resetS, deadlineMs }` after an accepted bid: `min(max(current, now + reset), hardStop)` — never shorter, never past the stop | `clock_cases` |
| `nextPhaseAt({ …clock, phases })` | absolute ms the next phase starts, `null` in the last | |
| `remainingMs({ deadlineMs, clientNowMs, serverOffsetMs })` | time left on the server's clock (TDD §6.3), never below 0. All three integer ms: round the offset estimate (half an RTT can be `.5`) | |
| `formatCountdown(ms)` | `0:52`, `5:14:30`; rounds **up**, so `0:00` only at the deadline and a 30 s reset reads `0:30` | |
| `feeFor(bidNumber, ladderSantim)` | fee of bid n (1-based), `null` past the ladder | `fee_ladder_cases` |
| `nextFee(bidsUsed, ladderSantim)` | fee of the next bid, `null` when all are used | `fee_ladder_cases` |
| `cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim })`, `maxSpend(entryFeeSantim, ladderSantim)` | entry + the first n fees (A3's totals); entry + the whole ladder. Worst case: a free-token bid costs less — the live room shows the server's `spent` | `fee_ladder_cases` |
| `validateLadder(ladderSantim, entryFeeSantim)`, `LADDER_RULES` | `"OK"` or the first guardrail broken (length → fee < ETB 1 → fee > ETB 50 → decreasing → step > 1.7× → entry → total > ETB 200); a preview, the server decides | `ladder_validation_cases` |
| `limitCheck({ dailyLimitSantim, todaySpentSantim, monthlyLimitSantim, monthSpentSantim, chargeSantim })` | `"OK"`, `"LIMIT_REACHED_DAILY"` (checked first) or `"LIMIT_REACHED_MONTHLY"`; landing exactly on a limit is allowed | `limits_cases` |
| `formatEtb(santim, locale)` | `ETB 1,250`, `ETB 1,250.50`, `−ETB 8` — the only place santim becomes text | |
| `maskMsisdn(msisdn)` | `+251 9•• ••• •42` (first national digit + last two), `null` if unreadable. Other users' masks come from the API (`phoneMask`) | |

**Built in:** F02a. Tests: `src/*.test.ts`, parametrised over the five golden CSVs the frontend needs (every row,
every column: `test/golden.ts` fails when the header changes) plus seeded property tests (`test/random.ts`).
`refund_alloc_cases.csv` and `hash_chain_cases.csv` are backend-only for now.

**Rules:** Pure TypeScript with no imports: no React, no fetch, no storage, no `Date.now()` or `new Date()`
(callers pass `now`) — lint enforces it. Bad input (a non-integer amount or time, a bid number below 1, empty
phases or ladder) throws `RangeError`: a wrong amount on screen is worse than an error.
