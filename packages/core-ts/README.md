# @drop/core-ts

The backend's pure domain rules (drop-backend `app/core`, B02), re-implemented in TypeScript and proven against
the same `contracts/golden/*.csv` rows (ADR-F03), so the countdown, phase badge, next-fee hint, fee table and
every amount match the server. Integer ms and santim only.

| Export | What | Golden |
| --- | --- | --- |
| `serverNowMs({ clientNowMs, serverOffsetMs })` | the server's clock: the `nowMs` every function below takes (TDD §6.3) | |
| `elapsedMs({ startedAtMs, pausedTotalMs, nowMs })` | running time, pauses excluded | |
| `phaseIndex(elapsedMs, phases)`, `resetSeconds(elapsedMs, phases)` | the phase a running time is in (from `fromS`, inclusive; the first phase before the start) and its reset | `phase_cases` |
| `hardStop({ startedAtMs, pausedTotalMs, maxDurationS })` | the safety stop; pauses push it later | `clock_cases` |
| `newDeadline({ …clock, currentDeadlineMs, phases, maxDurationS })` | `{ resetS, deadlineMs }` after an **accepted** bid: `min(max(current, now + reset), hardStop)` — never shorter, never past the stop. A bid at or after the deadline is `TOO_LATE`; check that first (the practice engine) | `clock_cases` |
| `nextPhaseAt({ …clock, phases })` | absolute ms the next phase starts, `null` in the last | |
| `remainingMs({ deadlineMs, clientNowMs, serverOffsetMs })` | time left on the server's clock (TDD §6.3), never below 0. All three integer ms: round the offset estimate (half an RTT can be `.5`) | |
| `formatCountdown(ms)` | `0:52`, `5:14:30`; rounds **up**, so `0:00` only at the deadline and a 30 s reset reads `0:30` | |
| `countdownParts(ms)` | `{ days, clock }` for long countdowns (G6 breaks): whole days, then `h:mm:ss` (hours always shown once there are days; under a day `formatCountdown`). Rounds up like `formatCountdown`. Display only, F03c | |
| `agoParts({ atMs, clientNowMs, serverOffsetMs })` | `{ minutes, seconds }` since a server time (a feed row's "6 s ago"): whole, rounded **down**, never below 0 (a time a few ms ahead of the offset estimate is now). Display only, F03b | |
| `feeFor(bidNumber, ladderSantim)` | fee of bid n (1-based), `null` past the ladder | `fee_ladder_cases` |
| `nextFee(bidsUsed, ladderSantim)` | fee of the next bid, `null` when all are used | `fee_ladder_cases` |
| `cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim })`, `maxSpend(entryFeeSantim, ladderSantim)` | entry + the first n fees (A3's totals); entry + the whole ladder. Worst case: a free-token bid costs less — the live room shows the server's `spent` | `fee_ladder_cases` |
| `validateLadder(ladderSantim, entryFeeSantim)`, `LADDER_RULES` | `"OK"` or the first guardrail broken (length → fee < ETB 1 → fee > ETB 50 → decreasing → step > 1.7× → entry → total > ETB 200). The golden rows fix only part of that order; returns a code for out-of-range values, throws only on non-integers. A preview: the server decides | `ladder_validation_cases` |
| `limitCheck({ dailyLimitSantim, todaySpentSantim, monthlyLimitSantim, monthSpentSantim, chargeSantim })` | `"OK"`, `"LIMIT_REACHED_DAILY"` (checked first) or `"LIMIT_REACHED_MONTHLY"`; landing exactly on a limit is allowed. `chargeSantim` is what the action adds to the spend counters; whether a free-token bid counts is the server's rule. Display only | `limits_cases` |
| `formatEtb(santim, locale)` | `ETB 1,250`, `ETB 1,250.50`, `−ETB 8` — the only place santim becomes text. `am` and `en` only (map `om` first). Callers: a free entry reads "Free" (design-spec §8.5), never `formatEtb(0)`; a credit's "+" goes in the message, for an amount > 0 | |
| `maskMsisdn(msisdn)` | `+251 9•• ••• •42` (first national digit + last two), `null` if unreadable — then show "number hidden", never the input. Only for the user's own number; other users' masks come from the API (`phoneMask`) | |

**Built in:** F02a. Tests: `src/*.test.ts`, parametrised over the five golden CSVs the frontend needs (every row,
every column: `test/golden.ts` fails when the header changes, a data line isn't parsed, or a test never reads a checked column) plus seeded property tests (`test/random.ts`).
`hash_chain_cases.csv` and `daily_root_cases.csv` (0.12.0) are backend-only for now: no screen recomputes a hash. F4
Fairness checks only that a drop's final hash is in its day's published list and points to the verifiers (F10b plan D3);
a screen that recomputes a chain or a root must first reproduce every row of both (contract 0.8.0 removed
`refund_alloc_cases.csv`).

**Clock inputs:** every `nowMs` is server time (`serverNowMs`), all integer ms — round the offset estimate (half
an RTT can be `.5`). While a drop is PAUSED its clock stands still and `pausedTotalMs` counts only ended pauses:
pass the pause's server time (the `paused` event's `serverTime`) as now, and freeze `remainingMs` the same way.

**Rules:** Pure TypeScript that imports only its own modules — no packages, Node built-ins or test helpers, no
`Date.now()`, `new Date()`, `Math.random()`, fetch or storage (callers pass `now`); lint enforces it with an
allowlist. Bad input to the maths (a non-integer amount or time, a negative amount, fee or duration, a bid number
below 1, empty phases or ladder, an unknown locale) throws `RangeError`: a wrong amount on screen is worse than an
error. `validateLadder` is a validator: it returns a code for out-of-range values and throws only on non-integers.
