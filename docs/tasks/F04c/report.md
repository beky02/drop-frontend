# F04c — report

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes main's wrong-person charge. **Split at the user's decision:** the double
  top-up is F04d and is main's behaviour here, unchanged.
- **K1** `lib/acting-as.ts` and the six writes; the top-up's create, sheet, polls and check follow the tap's identity.
- **K4** `features/drop/detail-screen.tsx`: main's handler plus `here()` after the check and the wallet read.
- **K5** `features/join/{use-join,join-key,join-view}.ts`: "may have charged" is stored with the key as the send leaves.
- **K6** `lib/query-client.ts`, `use-change-locale.ts`, `use-accept-consent.ts`: late answers stay their identity's.
- **Where the risk is:** K5's clearing and marking (a key lost, a refusal shown, a key kept for good); anything here
  that makes main's open top-up bugs worse.
- **The user's decisions:** the first gate's approval; "Fix on 0.5.0"; "Yes, split" after round 1.
- **Not done:** everything in `docs/tasks/F04d/spec.md`, B2–B4 (F07), bids (F06), refresh rules (F05d).

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Round 2, `dc34f89` | PASS: 1,593 unit tests (api 425, ui 427, miniapp 287, core-ts 140 with the golden CSVs, live 122, root 113, config 47, i18n 17, telebirr 15), 401 Playwright tests (live 14, static 165, dev 2, stories 220), no retries | `pnpm verify` |
| size-limit | `/drop` 259.76 kB (main 259.04), `/` 255.19 kB (main 254.95), `/welcome` 246.31 kB (main 246.05), every other route 242.24–242.42 kB, of 300 kB | `size-limit` |
| Reviewers' probes, against main | 34 probes (money 22, security crossing 12): worse than main on none, better on 9; the 13 still failing fail with main's own values (all F04d's) | the probe files named by round 1, on an export |

## Self-review
- **Server is right:** nothing optimistic. A 401, or a 403 after a send that may have charged, is shown as unknown.
- **Money:** no amount, fee or formatting code changed. The top-up's store and busy state are byte for byte or in
  effect main's.
- **Clock and live:** not touched.
- **Idempotency:** keys are created where they were; the mark is written only when a request leaves.
- **New values:** `acting` goes to the six writes; `sent`/`markSent` only to `useJoin`.
- **Async tests:** the negative assertions wait for the answer or for the mutation to settle (R10).
- **Static export, boundaries:** no route, config or package change. The stored mark is a random id.
- **Copy and screens:** no string and no new state.
- **Docs:** they say the double top-up is still open and point to F04d.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | MET | J1, J2, T1, T5, T6, T10; `acting-as.test.tsx`; `use-topup.test.ts` › "runTopup speaks only for the tap's identity (F04c K1)" |
| 2 | MET | `acting-as.test.tsx`'s late-answer tests; J11; probes P1, P2, P4 |
| 3 | MET | T6, T7, T8, T9, T17 |
| 4 | MET | J3–J14; probes R7, R8, R14 |
| 5 | MET | the existing suites pass with no assertion changed (one setup argument); the 34 probes against main above |
| 6 | MET | the gate above |

## Tests proven
- **On main `f791860`:** 26 of `money-actions.test.tsx`'s 39 tests fail. The 13 that pass guard what main already did
  and this change could break: J10 (2), J14, T11, T13 (4), T14, T15 (2), T17, and T8's hand-over variant (a hand-over
  cancels the wallet read by itself; T9 is the test of that check).
- **Each fix of round 1 was seen failing first:** nine join tests before 70b8f4d, three late-answer tests before
  5286570.
- **The 13 guards added after round 1, broken alone:** 11 caught at first. The two that weren't matter only when
  storage refuses the mark; J15 was added and all 13 are caught.
- **Round 1's lesson:** breaking the author's own list of guards caught all 54 and still missed three blockers. The
  reviewers' own probes are the evidence here.

## Screens
No new screen or state. Playwright re-ran the existing ones.

## Review findings
Round 1 ran on `cf097ca` (spec, quality, money, security and contract failed; performance passed). "Regression" means
main didn't do it. The decisions below are round 2's.

| ID | Reviewers | Severity | Summary | On main | Decision |
| --- | --- | --- | --- | --- | --- |
| R1 | money M1, spec S1, quality Q1, security SEC1 | BLOCKER | "Check again" (no price) creates an order and opens telebirr once the kept order is released or 404s; after a hand-over with the previous identity's amount | regression on the new paths; the 404 create is F04b's | regression removed in fa64297; the 404 create and the stale note are main's → F04d |
| R2 | money M2 | BLOCKER | after Back the busy or stale button says ETB 50 while ETB 200 is ordered | regression | regression removed in fa64297; main's stale amount → F04d |
| R3 | money M3, security SEC2 | BLOCKER | A, B, A: B's 404 forgets A's payable order, so A can pay twice | yes | F04d, by the user's split (main unchanged) |
| R4 | contract C2, spec S2, money M5, quality Q4 | MAJOR | "may have charged" lives for one tap: a later 403 with the same key reads as a refusal | yes | fixed in 70b8f4d (J9, seen failing first) |
| R5 | money M4, security SEC5 | MAJOR | another identity's answer clears a join key whose outcome is unknown | yes | fixed in 70b8f4d (J11, J13); the next identity's own success clearing the key → F04d (owner) |
| R6 | money M6 | MAJOR | Back during the create still opens telebirr's sheet, against AC 3 and the approved change (K4 and T3 say otherwise) | yes | F04d, by the user's split |
| R7 | money M7 | MAJOR | "Check again" answered PAID charges the entry from a button with no amount | yes, on more paths here | F04d, by the user's split |
| R8 | money M8, perf P1, quality Q6 | MAJOR | a poll that never answers locks every top-up until a reload | regression | regression removed in fa64297; the time limit → F04d |
| R9 | contract C1 | MAJOR | drop-backend's unmerged 0.7.0: FAILED and EXPIRED can still become PAID; the retry and "You weren't charged" may be wrong | yes | F04d's plan gate, with its contract request |
| R10 | quality Q2 | MAJOR | negative assertions after fixed sleeps pass vacuously; T14 passes without its tap | new tests | fixed in fa64297 |
| R11 | quality Q3 | MAJOR | two guards untested: a check releases only its own order; the failed-payment retry unlocks | new code | the failed-payment retry tested in fa64297 (T15); release by order → F04d (main's store) |
| R12 | money M11, quality Q8 | MINOR | more breaks survive: the kept amount, the key without storage, a 422, 429 then 403, the lock's scope | - | J10, J14 in 70b8f4d; the lock is gone; the kept amount → F04d |
| R13 | money M9, M10 | MINOR | failing storage: a paid order is never released; a silent or throwing store loses the order or the key | M9 regression, M10 yes | regression removed in fa64297; the rest → F04d |
| R14 | contract C3 | MINOR | a 404 means "not this user's order", not "can't be paid"; link contract request 007 | yes | fixed in dc34f89; linked below |
| R15 | security SEC3 | MINOR | a late CONSENT_REQUIRED sends the next identity to A1 | yes | fixed in 5286570, seen failing first |
| R16 | security SEC4, quality Q5 | MINOR | a late language answer sets, and can save, the next identity's language | yes | fixed in 5286570, seen failing first |
| R17 | contract C4, C5 | MINOR | tests fake answers the contract doesn't allow | new tests | fixed in fa64297, 70b8f4d, 5286570 |
| R18 | contract C6 | MINOR | frontend-patterns says to clear the key on a 429 | new wording | fixed in dc34f89 |
| R19 | contract C7 | MINOR | a failed create gets a new key even when its outcome is unknown | yes | F04d |
| R20 | spec S3 | MINOR | F02d's report still has the false claim and "clear on any 4xx" | yes | fixed in dc34f89 |
| R21 | spec S4 | MINOR | the third break run wasn't recorded | - | fixed in 65fde82 |
| R22 | quality Q7 | MINOR | thin timing margins in the money tests | new tests | fixed in fa64297 |
| R23 | quality Q9 | MINOR | misleading or dense comments on the store and the handler | new wording | the dense comments went with fa64297; the rest fixed in dc34f89 |

Notes:
- Security: a consent tapped on A1 while the next sign-in runs goes out as whoever signs in. Pre-existing, by design.
- Contract: 0.7.0's PAID can come with `notCreditedReason`, so PAID won't always mean credited (F07).
- The money reviewer had one command denied by permissions (it named `.env.example` by mistake). It didn't run and
  wasn't retried.

## Gaps
- The mock has one account: "the next identity" is the next sign-in's token. No Playwright run of a hand-over.
- telebirr's real sheet, WebView reloads and relaunches can't be exercised.
- **Main still isn't safe for real top-ups** (F04d).
- Conservative by K5: once a send may have charged, a 403 reads "couldn't confirm" in that tab until a 200/201, also
  for the next identity, which shares the key per drop.
- A join key doesn't survive refused storage plus a remount (F04d; the contract's 200 ALREADY_JOINED prevents a second
  charge).
- After a hand-over the polling stops, so a payment that lands later shows on the next wallet read. The top-up button
  reads the wallet before it orders.

## What changed
- Every write is sent only as the identity that tapped, resends, polls and continuations included.
- A handler whose screen is gone, or whose identity handed over, doesn't go on to order or join.
- A join that may have charged keeps its key and isn't shown as refused, across taps, Back and reloads.
- A previous identity's late answer doesn't change the next one's consent, language or open join.

## Deviations from the design
None.

## Contract requests
None new. Relied on: [007](../../contract-requests/007-not-found-and-forbidden.md) (the 404 on another user's order).
F04d's plan gate decides a request on when a top-up can no longer be paid.

## Follow-ups
- **F04d:** the double top-up and its four open decisions.
- **F07:** now depends on F04d.
