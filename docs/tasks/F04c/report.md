# F04c — report

> **Review failed (22 Nov 2026, `cf097ca`): do not merge.** Spec, quality, money, security and contract failed;
> performance passed. 3 blockers and 8 majors, none fixed. The change also adds regressions to main. See "Review
> findings" and "Decision pending".

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes main's money bugs (a join charged to the next identity, two top-up orders).
- **K1** `lib/acting-as.ts` and the six writes: the tap's identity is in the variables, checked before every send.
- **K2, K3** `features/topup/{use-topup,pending-topup}.ts`: one top-up at a time; the action stores the order before
  telebirr's sheet and releases it by the server's answer.
- **K4** `features/drop/detail-screen.tsx` › `topUpAndJoin`: `here()` after each await.
- **K5** `features/join/{use-join,join-view}.ts`: a 401/403 keeps the key; an unknown outcome is never shown refused.
- **Where the risk is:** a release or a continuation that allows a second payable order or join; a lock that never opens.
- **The user's decisions:** "Approve plan" with its three visible changes; "Fix on 0.5.0" (no contract sync here).
- **Not done:** B2–B4, app restart / second WebView (F07), bids (F06), refresh rules (F05d, blocked).
- **Don't trust the break list below: write your own.**

## Self-review
- **Server is right:** nothing optimistic; the balance and "Joined" still come from refetches. A 403 after an
  unanswered attempt is shown as unknown only within one tap (review R4: false across taps).
- **Money:** no amount, fee or formatting code changed. Santim pass through as they came.
- **Clock and live:** not touched. `Date.now()` in `runTopup` is the existing polling deadline.
- **Idempotency:** keys are created where they were. Resends and "Try again" reuse the variables (key and identity).
  Asserted on the headers sent (J3, J4, T2).
- **New values:** `acting` goes to every write (grepped `POST(`/`PATCH(`: six, plus the session's own auth calls and
  the live ticket, which aren't user actions). `topup.running` replaces `topup.isPending` in the one busy state.
- **Async tests:** wrong, by the review (R10): several "nothing was sent" assertions follow a fixed sleep and can
  pass without proving anything.
- **Static export:** no route, config or build change.
- **Boundaries and privacy:** nothing new is logged or persisted. The kept order is still an id and an amount.
- **Copy and screens:** no string and no new state.
- **Docs:** the false claims in F02e, F04b, frontend-patterns and `query-client.ts` are corrected; F06 and F07 noted.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Before the review | PASS: 1,592 unit tests (api 425, ui 427, miniapp 286, core-ts 140 with the golden CSVs, live 122, root 113, config 47, i18n 17, telebirr 15), 401 Playwright tests (live 14, static 165, dev 2, stories 220), no retries | `pnpm verify` |
| size-limit | `/drop` 259.94 kB (main 259.04), `/` 255.14 kB (main 254.95), `/welcome` 246.26 kB (main 246.05), every other route 242.19–242.37 kB, of 300 kB | `size-limit` |

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | Holds for tokens, to re-verify after the fix | no write went out with another identity's token in the money and security sweeps; the previous identity's kept amount and late answers do cross (R1, R15, R16) |
| 2 | NOT MET | R1, R3, R8, R13 |
| 3 | NOT MET | R6: telebirr's sheet opens after Back during the create |
| 4 | NOT MET | R4, R5 |
| 5 | NOT MET | the suites pass, but the normal flow regressed (R1, R2, R8), and R1's fix needs a second existing test changed |
| 6 | MET at `cf097ca` | the gate above; to run again after any fix |

## Tests proven
- **On main `f791860`:** 21 of `money-actions.test.tsx`'s 32 tests fail, all 12 paths of the plan's table among them.
  The 11 that pass there guard behaviour main already had, which this change could have broken: T11, T13 (5), T14,
  T15 (2), T17, and T8's hand-over variant.
- **T8's hand-over variant proves nothing by itself:** a hand-over cancels the wallet read (`forgetPreviousUser`), so
  main is safe there too. T9 is the test of that check.
- **Two test bugs of mine, fixed:** the release tests' fake storage was recreated on each read, so "releases it" passed
  whatever the code did; two queries didn't allow for a busy button's "Please wait…".
- **Each guard broken alone**, in a scratch export, three runs:
  1. 12 of 53 breaks survived. One was a bug: a cancelled sheet released its order when the hand-over came while its
     poll waited for the token. It was fixed test-first. One was a duplicate check, merged away. The others got tests
     (J8, T9, T11–T17, the poll and check middleware).
  2. Two survived: `here()` without the identity (T9 was rewritten) and polling that runs on after a hand-over (its
     test was added). Each was then seen failing against its break.
  3. On `cf097ca`: all 54 caught. This proves only the guards the author listed: the money reviewer's own breaks left
     4 of 11 uncaught and the quality reviewer's 8 of 26 (R11, R12).

## Gaps
- The mock has one account: "the next identity" is the next sign-in's token. No Playwright run of a hand-over.
- telebirr's real sheet, WebView reloads and relaunches can't be exercised.
- Still open, by the plan: an app restart or a second WebView can't see a pending order; "cancelled = no PIN" is
  trusted; a sheet that never answers stays busy until a reload; after Back during a create the label can read
  "Top up" while the tap only checks; no message after a hand-over.

## Review findings
Round 1 on `cf097ca`. "Regression" means main doesn't do it. The money (22) and security crossing (12) probes were
re-run by the author on `cf097ca`: 19 and 9 fail.

| ID | Reviewers | Severity | Summary | On main | Decision |
| --- | --- | --- | --- | --- | --- |
| R1 | money M1, spec S1, quality Q1, security SEC1 | BLOCKER | "Check again" (no price) creates an order and opens telebirr once the kept order is released or 404s; after a hand-over with the previous identity's amount | regression on the new paths; the 404 create is F04b's | open |
| R2 | money M2 | BLOCKER | after Back the busy or stale button says ETB 50 while ETB 200 is ordered | regression | open |
| R3 | money M3, security SEC2 | BLOCKER | A, B, A: B's 404 forgets A's payable order, so A can pay twice | yes | open |
| R4 | contract C2, spec S2, money M5, quality Q4 | MAJOR | "may have charged" lives for one tap: a later 403 with the same key reads as a refusal | yes | open |
| R5 | money M4, security SEC5 | MAJOR | another identity's answer clears a join key whose outcome is unknown | yes | open |
| R6 | money M6 | MAJOR | Back during the create still opens telebirr's sheet, against AC 3 and the approved change (K4 and T3 say otherwise) | yes | open, plan conflict |
| R7 | money M7 | MAJOR | "Check again" answered PAID charges the entry from a button with no amount | yes, on more paths here | open, needs the user |
| R8 | money M8, perf P1, quality Q6 | MAJOR | a poll that never answers locks every top-up until a reload | regression | open |
| R9 | contract C1 | MAJOR | drop-backend's unmerged 0.7.0: FAILED and EXPIRED can still become PAID; the retry and "You weren't charged" may be wrong | yes | open, needs the user and a contract request |
| R10 | quality Q2 | MAJOR | negative assertions after fixed sleeps pass vacuously; T14 passes without its tap | new tests | open |
| R11 | quality Q3 | MAJOR | two guards untested: a check releases only its own order; the failed-payment retry unlocks | new code | open |
| R12 | money M11, quality Q8 | MINOR | more breaks survive: the kept amount, the key without storage, a 422, 429 then 403, the lock's scope | - | open |
| R13 | money M9, M10 | MINOR | failing storage: a paid order is never released; a silent or throwing store loses the order or the key | M9 regression, M10 yes | open |
| R14 | contract C3 | MINOR | a 404 means "not this user's order", not "can't be paid"; link contract request 007 | yes | open |
| R15 | security SEC3 | MINOR | a late CONSENT_REQUIRED sends the next identity to A1 | yes | open |
| R16 | security SEC4, quality Q5 | MINOR | a late language answer sets, and can save, the next identity's language | yes | open |
| R17 | contract C4, C5 | MINOR | tests fake answers the contract doesn't allow | new tests | open |
| R18 | contract C6 | MINOR | frontend-patterns says to clear the key on a 429 | new wording | open |
| R19 | contract C7 | MINOR | a failed create gets a new key even when its outcome is unknown | yes | open |
| R20 | spec S3 | MINOR | F02d's report still has the false claim and "clear on any 4xx" | yes | open |
| R21 | spec S4 | MINOR | the third break run wasn't recorded | - | fixed in this commit |
| R22 | quality Q7 | MINOR | thin timing margins in the money tests | new tests | open |
| R23 | quality Q9 | MINOR | misleading or dense comments on the store and the handler | new wording | open |

Notes:
- Security: a consent tapped on A1 while the next sign-in runs goes out as whoever signs in. Pre-existing, by design.
- Contract: 0.7.0's PAID can come with `notCreditedReason`, so PAID won't always mean credited (F07).
- The money reviewer had one command denied by permissions (it named `.env.example` by mistake). It didn't run and
  wasn't retried.

## Decision pending
- **Split, tested in scratch:** keep the identity binding and the join work here; return the top-up's early store (K3)
  and app-wide lock (K2) to main's behaviour and redesign them as F04d. On the 34 money and security probes that copy
  is worse than main on none, better on two, and fails the rest with main's own values. The double top-up stays open
  on main until F04d.
- **Or fix all of it here:** needs a revised plan and the user's answers on R6, R7, R9 and the second existing test.
