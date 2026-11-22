# F04c — report

> **Review finished (22 Nov 2026, code `5418d85`):** money and security passed, and spec confirmed both blockers fixed.
> No blocker or major of F04c's is open. **AC 2, 4 and 5 aren't met as written. The user accepted all three, the six
> minor regressions under AC 5 and AC 4's narrowed wording ("Merge, accept them", 22 Nov 2026).** Main stays unsafe for
> real top-ups until F04d.

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes main's wrong-person charge. **Split at the user's decision:** the double
  top-up is F04d and is main's behaviour here, unchanged.
- **K1** `lib/acting-as.ts` and the six writes; the top-up's create, sheet, polls and check follow the tap's identity.
- **K4** `features/drop/detail-screen.tsx`: main's handler plus `here()`, the wallet refresh on PAID and the stale-note guard.
- **K5** `features/join/{use-join,join-key,join-view}.ts`: every send still open is stored with the key.
- **K6** `lib/query-client.ts`, `use-change-locale.ts`, `use-accept-consent.ts`: late answers stay their identity's.
- **Where the risk is:** K5's clearing and marking (a key lost, a refusal shown, a key kept for good); anything here
  that makes main's open top-up bugs worse.
- **The user's decisions:** the first gate's approval; "Fix on 0.5.0"; "Yes, split" after round 1.
- **Not done:** everything in `docs/tasks/F04d/spec.md`, B2–B4 (F07), bids (F06), refresh rules (F05d).

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Round 2, `dc34f89` | PASS: 1,593 unit tests (api 425, ui 427, miniapp 287, core-ts 140 with the golden CSVs, live 122, root 113, config 47, i18n 17, telebirr 15), 401 Playwright tests (live 14, static 165, dev 2, stories 220), no retries | `pnpm verify` |
| Round 3, `5418d85` | PASS: 1,608 unit tests (miniapp 302, the rest as above), 401 Playwright tests, no retries | `pnpm verify` |
| Final, `99d5a16` (code = `5418d85`) | PASS: 1,608 unit tests, 401 Playwright tests, no retries; largest route `/drop` 259.89 kB | `pnpm verify` |
| size-limit, `5418d85` | `/drop` 259.89 kB (main 259.04), `/` 255.19 kB (main 254.95), `/welcome` 246.31 kB (main 246.05), every other route 242.24–242.42 kB, of 300 kB | `size-limit` |
| Round 1's probes, against main | 34 probes (money 22, security crossing 12): worse than main on none; 11 still fail, as on main (all F04d's) | the probe files named by round 1, on an export |
| Round 2's money probes, against main | 32 fail here, 54 on main; five fail only here (N3, N5, N6, N11, N14; see AC 5) | probe-join, -extra, -hidden, -sweep on an export |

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
| 2 | **NOT MET as written** (security SEC7, round 3) | consent, consent-required and language hold (`acting-as.test.tsx`, probes P1, P2). A previous identity's late 201 still deletes the next one's join key when that send has closed (409, 403, 429) or couldn't be marked (storage full). Main does the same; the contract's 200 ALREADY_JOINED prevents a second charge. Accepted by the user at the merge |
| 3 | MET | T6, T7, T8, T9, T17, T18, T19 |
| 4 | **NOT MET, even as narrowed** (money M19, round 3) | the key is kept, and J3–J22 pass; but with two sends open, if the older's 201 lands first, the newer's 403 shows a refusal although ETB 10 was taken (X3, as on main). AC 4's narrowed wording (spec note) and this exception were accepted by the user at the merge |
| 5 | **NOT MET as written** | no existing assertion changed, and round 1's 34 probes are worse on none. Six later probes fail here and not on main, all minor, none a wrong or second charge: N14, N3 and N6 (a real refusal reads "couldn't confirm"), N5 (a 422 keeps the key), N11 (after a hand-over the label waits for the next wallet read), X4 (a free drop's kept key replays "You're in!" after leaving; no leave button exists yet). Accepted by the user at the merge |
| 6 | MET | the gate above |

## Tests proven
- **On main `f791860`:** 35 of `money-actions.test.tsx`'s 54 tests fail. The 19 that pass guard what main already did
  and this change could break: J10 (2), J14, J17 (2), J18, J19, J21, J22, T11, T13 (4), T14, T15 (2), T17, and T8's hand-over variant (a hand-over
  cancels the wallet read by itself; T9 is the test of that check).
- **Each fix of round 1 was seen failing first:** nine join tests before 70b8f4d, three late-answer tests before
  5286570.
- **The 13 guards added after round 1, broken alone:** 11 caught at first. The two that weren't matter only when
  storage refuses the mark; J15 was added and all 13 are caught.
- **Round 2's fixes, each seen failing first:** T18, T19, J16 (2 each), J17 (2), J18, J19, J21. J22 and J20 guard
  what the fix could break.
- **Round 2's 12 guards, broken alone:** all caught.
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

## Review findings, round 2
Round 2 ran on `3ddf1ff` and `f75b2f8` (the same app code). Security passed. Money failed, and the spec re-check found
a second path to R1. Quality confirmed R1 fixed and named one more path. All fixes are in `5418d85`; round 3 confirms
that commit.

| ID | Reviewers | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| R24 | spec S1 (second path) | BLOCKER | a check answered PAID after Back left an unpriced "Check again" that could order and charge | fixed: the wallet refresh, T19 |
| R25 | quality Q1 (second path) | note for money | the same after a 404 or FAILED | fixed: the stale-note guard, T18 |
| R26 | money M12 | MAJOR | a joined key was kept and could replay "You're in!" after leaving a free drop | fixed: every open send stored, J18, J21 |
| R27 | money M13 | MAJOR | a mark that never cleared hid real refusals | fixed: each send closes itself, J17, J19 |
| R28 | security SEC7 | MINOR | a previous identity's late answer cleared the next one's key | partly fixed (J16): its refusals never clear; its 201 still can, as on main → F04d (owner) |
| R29 | security SEC6, money M14 | MINOR | the next identity's own 403 reads "couldn't confirm" | F04d (needs the owner) |
| R30 | money M15 | MINOR | a 422 "key used for a different request" locks the key in that tab | rejected: the reviewer's own fuzzer then found lost and replaced keys with an unknown outcome and a possible charge shown refused; this app never reuses a key for another request (J20) |
| R31 | money M16 | MINOR | a mark that can't be removed, or a 401 whose refresh got no answer, hides a later refusal | F04d (conservative) |
| R32 | money M17 | MINOR | after a hand-over the label waits for the next wallet read | F04d (the tap creates nothing) |
| R33 | money M18 | MINOR | AC 4's wording was wider than the code | fixed: the spec's note |

## Review findings, round 3
Round 3 ran on `5418d85`. Spec confirmed R1 and R24 fixed. Security and money passed. Money agreed with R30's rejection.

| ID | Reviewers | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| R34 | security SEC7 | MINOR | R28's rest: a previous identity's 201 can delete the key the next one uses | F04d (owner); the one-line fix would bring R26 back |
| R35 | security SEC8 | MINOR | when the wallet read fails, a released order's amount becomes the next identity's priced top-up (ETB 200 for ETB 50), as on main | F04d AC 4 |
| R36 | money M19 | MINOR | two sends open: the older's 201 lands first, then the newer's 403 shows a refusal after a known charge | F04d (as on main; tried fix in the reviewer's scratch) |
| R37 | money M20 | MINOR | after a hand-over a finished free join's key can replay after leaving (worse than main) | F07's "Leave drop" must clear the key and the sends |
| R38 | money M21 | MINOR | the same as R34, seen by money | F04d (owner) |
| R39 | money M22 | MINOR | while an auto-covered A4's Pay is sending, the sheet flips back to a busy A4b | F04d (as on main) |

## Gaps
- The mock has one account: "the next identity" is the next sign-in's token. No Playwright run of a hand-over.
- telebirr's real sheet, WebView reloads and relaunches can't be exercised.
- **Main still isn't safe for real top-ups** (F04d).
- Conservative by K5: once a send may have charged, a 403 reads "couldn't confirm" in that tab until
  that send is answered or a 200/201 ends the join, also for the next identity, which shares the key per drop.
- A join key doesn't survive refused storage plus a remount (F04d; the contract's 200 ALREADY_JOINED prevents a second
  charge).
- After a hand-over the polling stops, so a payment that lands later shows on the next wallet read. The top-up button
  reads the wallet before it orders.

## What changed
- Every write is sent only as the identity that tapped, resends, polls and continuations included.
- A handler whose screen is gone, or whose identity handed over, doesn't go on to order or join.
- A join that may have charged keeps its key and isn't shown as refused, across taps, Back and reloads (but see R36).
- A previous identity's late answer doesn't change the next one's consent or language, and its refusal doesn't clear
  the next one's join key (its 201 still can: R34).

## Deviations from the design
None.

## Contract requests
None new. Relied on: [007](../../contract-requests/007-not-found-and-forbidden.md) (the 404 on another user's order).
F04d's plan gate decides a request on when a top-up can no longer be paid.

## Follow-ups
- **F04d:** the double top-up and its four open decisions.
- **F07:** now depends on F04d.
