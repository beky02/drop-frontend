# F02 — plan

Branch `task/F02-core-ts`. F02 is **split** (see Sub-tasks): this plan covers **F02a** (`packages/core-ts`
against the golden CSVs) in full. F02b and F02c get their own plans when `/task F02b` and `/task F02c` run.

## Understanding

F02 gives every later task its foundations: the shared domain maths, the copy, the telebirr bridge and the
signed-in session with its first-visit consent screen. Those are four unrelated areas, and the last one can't be
built yet (no A1 copy or frames, no tokens before F03), so F02 is split three ways. F02a ports the backend's pure
rules — clock and phases, fees and ladders, limits, phone masking, ETB formatting — to `packages/core-ts`, and
proves them against the same golden CSVs the backend's B02 uses, row for row. Nothing here is visible; it is what
the countdown, phase badge, next-fee hint, fee table and every amount on screen will be computed with.

## Doc conflicts and decisions

**Plan gate (20 Nov 2026): approved** as written — the split into F02a / F02b / F02c, and decisions 2–10.

**Conflicts:** none between sources for F02a. Two gaps are settled by decisions 3 and 4 and are yours to veto.

**Decisions (no source conflict; listed so you can veto):**

1. **Split F02 into F02a / F02b / F02c** (Sub-tasks). F02 is done when all three are (the F01 precedent).
2. **Names and argument order follow drop-backend B02** (`fee_for(bid_number)`, `next_fee(bids_used)`,
   `max_spend(entry, ladder)`, `new_deadline(…) -> (reset_s, deadline)`, `limit_check(…)`, `mask_msisdn`,
   `format_etb`) in camelCase. Functions with several same-typed numbers take one object, so santim and ms can't
   be swapped silently (`limitCheck({ … })`, `newDeadline({ … })`).
3. **`validateLadder` takes santim** (the admin API's `ladderSantim` / `entryFeeSantim`, CLAUDE.md rule 3), not
   ETB like the backend's `validate_ladder(ladder_etb, entry_etb)`; the test converts the golden ETB values.
   The guardrails read "fee 1..50 ETB", but the only too-low code is `FEE_NOT_POSITIVE`: a fee of 1–99 santim
   returns it too. Checks run in this order, each over the whole ladder — **partly fixed by the golden rows**
   with several faults (both fee checks before the step check: `zero_fee`, `doubling_proposal`; the fee cap before
   the total), the rest our choice (review M2): `LADDER_LENGTH` →
   `FEE_NOT_POSITIVE` → `FEE_ABOVE_50` → `NOT_NON_DECREASING` → `STEP_ABOVE_1_7X` → `ENTRY_OUT_OF_RANGE` →
   `TOTAL_ABOVE_200`. The 1.7× step is compared in integers (`next × 10 ≤ prev × 17`). The server still decides
   (`422 LADDER_INVALID`); the admin form (F11) uses this as a preview.
4. **`formatEtb(santim, locale)`** → `ETB 1,250` in both am and en (the design copy writes "ETB 1,250" in both
   languages); whole birr with no decimals, otherwise two (`ETB 1,250.50`); negative `−ETB 8` with U+2212 (the
   F1 ledger rows); integer arithmetic only (`santim % 100`), no floats, no `toFixed`. The locale picks the
   separators from a table (`,` and `.` for both today). It throws on a non-integer or unsafe amount rather than
   show a wrong one. *Heads-up for F02b:* the copy embeds "ETB" (`"Bid · ETB {fee}"`), so seeding must drop it
   or pass an amount-only value — recorded in F02b's spec.
5. **Countdown helpers added** beyond the spec's list, because CLAUDE.md rule 4 puts all clock maths in
   `core-ts` and F03's `ClockCapsule` "renders m:ss (uses core-ts)": `remainingMs({ deadlineMs, clientNowMs,
   serverOffsetMs })` = `max(0, deadline − (clientNow + offset))` (TDD §6.3) and `formatCountdown(ms)` →
   `m:ss`, or `h:mm:ss` from one hour (`5:14:30`). It **rounds up** to the second: TDD §6.3 shows `0:00` only at
   `remaining ≤ 0`, and a 30 s reset reads `0:30`, not `0:29`. Also exported: `elapsedMs` and `hardStop` (B02
   has `hard_stop`), and `cumulativeSpend` (the golden `cumulative_with_entry_santim` column; A3's fee-table
   totals).
6. **Before the first phase** (negative elapsed from clock skew before the start) `phaseIndex` is 0; phases must
   be non-empty with ascending `fromS`. `nextPhaseAt` is the absolute ms of the next phase while the drop runs, or
   `null` in the last phase.
7. **Bad input throws `RangeError`** (non-integer ms or santim, a bid number below 1, an empty ladder or
   phases): a wrong amount on screen is worse than an error boundary. `feeFor` past the ladder returns `null`
   (there is no such bid), so does `nextFee` after the last bid (the golden's empty `next_fee_santim`).
8. **`maskMsisdn` returns `null`** for a number it can't read (it may be a typed contact phone, E1), and
   accepts `+251…`, `251…`, `0…` or the 9-digit national number with spaces or dashes. Output keeps the first
   national digit and the last two (design-spec §8.4): `+251 9•• ••• •42` (U+2022). Screens still show only the
   API's `phoneMask` for other users (CLAUDE.md rule 9).
9. **Golden parameters come from each CSV's `#` line** (phases and `max_duration_s` in `clock_cases`; ladder and
   entry in `fee_ladder_cases`), parsed strictly — a changed comment fails the test instead of testing against
   stale constants. `phase_cases` has no parameters in its comment and uses `clock_cases`' phases (TDD §5.1's
   defaults). The `#` line is never a data row (spec).
10. **`limitCheck` returns the contract's codes** (`"OK" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY"`),
    daily before monthly, a charge that lands exactly on the limit allowed (`exactly_daily`). It is for display;
    the server decides every charge.

## Design

No contract operation, query hook, MSW handler, route or string: `packages/core-ts` is pure functions with no
imports (ESLint: no React, network, storage, `Date.now()`, `new Date()`). Callers pass `now`.

| Module | Exports | Golden |
| --- | --- | --- |
| `clock.ts` | `type Phase = { fromS; resetS }` (the contract's `Phase`), `elapsedMs`, `phaseIndex`, `resetSeconds`, `hardStop`, `newDeadline → { resetS, deadlineMs }`, `nextPhaseAt`, `serverNowMs`, `remainingMs`, `formatCountdown` | `clock_cases` (11), `phase_cases` (9) |
| `fees.ts` | `feeFor`, `nextFee`, `cumulativeSpend`, `maxSpend`, `validateLadder`, `type LadderCheck`, `LADDER_RULES` | `fee_ladder_cases` (10), `ladder_validation_cases` (13) |
| `limits.ts` | `limitCheck`, `type LimitCheck` | `limits_cases` (6) |
| `money.ts` | `formatEtb`, `type MoneyLocale = "am" \| "en"` | — |
| `phone.ts` | `maskMsisdn` | — |
| `guards.ts` | `assertSafeInteger`, `assertNonNegativeInteger`, `assertIntegers` (internal) | — |

- `newDeadline = min(max(currentDeadline, now + resetS × 1000), hardStop)`, `hardStop = startedAt +
  pausedTotal + maxDurationS × 1000`, `elapsed = now − startedAt − pausedTotal` (TDD §5.1). Phase lookup compares
  `elapsedMs ≥ fromS × 1000` (the golden's `1199999 → 0`, `1200000 → 1`).
- Test helpers in `packages/core-ts/test/` (not in `src`, never exported): `golden.ts` reads
  `contracts/golden/<name>.csv` (quoted fields allowed), skips the `#` line and returns it separately, and
  **requires the header to equal the columns the test checks** — a column the backend adds fails the test until
  we check it; `random.ts` is a seeded PRNG for the property tests (no new dependency).
- Money: santim in, santim out; only `formatEtb` turns santim into text. Fees, max spend and limits are never
  literals in the functions: guardrails live in one `LADDER_RULES` constant mirroring the golden comment.
- i18n keys: none. ETB amounts shown: none (the functions feed later screens). Idempotency: n/a.

## Screens and states

None — F02a has no UI. (A1 is F02c.)

## Files

- `packages/core-ts/src/clock.ts`, `clock.test.ts` — clock and phase maths; golden + unit + property tests.
- `packages/core-ts/src/fees.ts`, `fees.test.ts` — ladder fees, spend, guardrails; golden + unit + properties.
- `packages/core-ts/src/limits.ts`, `limits.test.ts` — daily/monthly check; golden + unit tests.
- `packages/core-ts/src/money.ts`, `money.test.ts` — `formatEtb`.
- `packages/core-ts/src/phone.ts`, `phone.test.ts` — `maskMsisdn`.
- `packages/core-ts/src/guards.ts` — shared integer guards (`assertSafeInteger`, `assertNonNegativeInteger`,
  `assertIntegers`; internal, not exported).
- `packages/core-ts/src/index.test.ts` — the public API is exactly the domain functions (no guard or test helper
  leaks out).
- `packages/core-ts/src/index.ts` — public exports.
- `packages/core-ts/test/golden.ts`, `golden.test.ts` — CSV reader and its own tests (quotes, comment, header
  mismatch, row count); `eachGoldenRow` fails a row whose checked column the test never read.
- `packages/core-ts/test/random.ts` — seeded PRNG for property tests.
- `packages/core-ts/tsconfig.json` — include `test`.
- `packages/core-ts/package.json` — `"sideEffects": false` (review P1).
- `packages/config/eslint.mjs`, `eslint.test.ts` — core-ts `src` imports only `./` modules (an allowlist) and
  can't call `Math.random()`; added in review round 1 (Q2/SEC1/S1: the denylist let `node:fs` and npm packages
  through, so AC 4 wasn't enforced).
- `packages/core-ts/README.md` — the API table and rules.
- `.claude/skills/frontend-patterns/SKILL.md` — "Money, numbers" and "Tests" point at the real `core-ts`
  functions (the skill asks the task that builds a layer to do this; the hook asks you first).
- `docs/tasks/F02/{spec,plan,report}.md`, `docs/tasks/F02a|F02b|F02c/spec.md`, `docs/tasks/README.md` — split
  and status.

## Acceptance criteria → tests

| AC | Test file › test name | How it proves it |
| --- | --- | --- |
| F02 #1, F02a #1 | `clock.test.ts › clock_cases.csv › <case>` (11) | `newDeadline` gives `expected_reset_s` and `expected_new_deadline_ms`; `resetSeconds(elapsedMs(…))` the same reset |
| F02 #1, F02a #1 | `clock.test.ts › phase_cases.csv › elapsed <ms>` (9) | `phaseIndex` and `resetSeconds` per row |
| F02 #1, F02a #1 | `fees.test.ts › fee_ladder_cases.csv › bid <n>` (10) | `feeFor`, `nextFee` (empty → `null`), `cumulativeSpend`; last row = `maxSpend` |
| F02 #1, F02a #1 | `fees.test.ts › ladder_validation_cases.csv › <case>` (13) | `validateLadder` returns the expected code |
| F02 #1, F02a #1 | `limits.test.ts › limits_cases.csv › <case>` (6) | `limitCheck` returns the expected code |
| F02a #1 | `golden.test.ts › rejects a header that differs from the checked columns`, `› <file> has <n> data rows`, `› fails a row whose checked column the test never read`; `readGolden`'s row-count check | a new or renamed column, a dropped row, or a column no assertion reads, fails |
| F02a #2 | `clock.test.ts › properties › a bid never shortens the deadline / never passes the hard stop / resets by a phase reset` (500 seeded cases each) | invariants of TDD §5.1 |
| F02a #2 | `fees.test.ts › properties › cumulative spend never exceeds maxSpend and never decreases` | invariant of B02 |
| F02a #3 | `money.test.ts › formats santim as ETB with grouping in am and en`, `› throws on a non-integer amount` | `125000` → `ETB 1,250`; `-800` → `−ETB 8`; `125050` → `ETB 1,250.50`; `12.5` throws |
| F02a #3 | `phone.test.ts › masks all but the first and last two digits`, `› returns null for an unreadable number` | `+251912345142` → `+251 9•• ••• •42` in every accepted form |
| F02a #3 | `clock.test.ts › formatCountdown › rounds up to the second` | `52000` → `0:52`, `29999` → `0:30`, `0`/negative → `0:00`, `18870000` → `5:14:30` |
| F02a #4 | `packages/config/eslint.test.ts › packages/core-ts is pure` (in `pnpm check`) | `Date.now()`, `new Date()`, `Math.random()`, `fetch`, storage, or any non-`./` import in `src` (`node:fs`, `axios`, `../test/golden`, `@drop/i18n`) fails lint; tests may import vitest and the golden reader |

## Risks

- **Money:** a float or a swapped argument shows a wrong amount. Integer-only code paths, `RangeError` on
  non-integers, object parameters for same-typed numbers, exact-string tests (`ETB 1,250`). money-reviewer.
- **Clock:** ms vs seconds, `>` vs `≥` at a phase boundary, rounding of the displayed second, pauses moving the
  hard stop. Golden boundary rows (`heating_boundary`, `1199999/1200000`, `hard_stop_with_pause`) plus property
  tests; "Tests proven" breaks each once. live-clock-reviewer.
- **Golden drift:** a backend sync that adds rows or columns. The header must match the checked columns; turbo
  already hashes `contracts/**` into every task, so a sync re-runs these tests.
- **Privacy:** `maskMsisdn` keeps exactly the first national digit and the last two. security-reviewer.
- **Bundle:** a few hundred bytes, tree-shaken, no dependency; size-limit in `pnpm verify` unchanged
  (perf-budget).
- Accessibility, static export: not touched.

## Out of scope

- F02b (i18n seeding, key check, `useT`, locale from `/me`, telebirr bridge, session) and F02c (A1).
- `refund_alloc_cases.csv` (returns are allocated by the backend) and `hash_chain_cases.csv` (a fairness
  verifier, if F10 wants one).
- The server-offset estimate from the lowest-RTT pong (F05), the shared `useNow` ticker (F03), the C11 / C9c
  thresholds (F06), Addis day/month keys (backend only).

## Sub-tasks

F02 is four unrelated areas — pure maths, copy, the telebirr bridge and session, and a screen — and well over
~1,500 lines together. A1 also can't match its frame yet: there is no A1 copy in `docs/design/copy/`, no exported
frames, and no tokens or components before F03.

| Sub-task | Scope | ACs | Depends on |
| --- | --- | --- | --- |
| [F02a](../F02a/spec.md) | `packages/core-ts` + golden tests | F02 #1 | F01 |
| [F02b](../F02b/spec.md) | i18n seeding, key check, `useT`, locale from `/me`; telebirr bridge + mock; session and refresh; consent routing | toward F02 #2, #3 | F01 |
| [F02c](../F02c/spec.md) | A1 Welcome, consent, the language switch | F02 #2, #3, #4 | F02b, F03 |

Downstream specs keep `depends_on: F02`: F04 and F05 start once F02 (all three) is done, which fits the KICKOFF
order (F03 runs between). Each sub-task's spec lists the open points its plan gate must settle; the long-lead one
is the A1 copy — **exporting the frames into `docs/design/frames/` before F02c** settles most of them.
