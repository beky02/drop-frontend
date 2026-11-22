# F04c — report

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
- **Server is right:** nothing optimistic; the balance and "Joined" still come from refetches. A 401 or a 403 after an
  unanswered attempt is shown as unknown.
- **Money:** no amount, fee or formatting code changed. Santim pass through as they came.
- **Clock and live:** not touched. `Date.now()` in `runTopup` is the existing polling deadline.
- **Idempotency:** keys are created where they were. Resends and "Try again" reuse the variables (key and identity).
  Asserted on the headers sent (J3, J4, T2).
- **New values:** `acting` goes to every write (grepped `POST(`/`PATCH(`: six, plus the session's own auth calls and
  the live ticket, which aren't user actions). `topup.running` replaces `topup.isPending` in the one busy state.
- **Async tests:** "nothing was sent" is asserted after the held request was released or the mutation settled.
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
| 1 | MET | `money-actions.test.tsx` J1, J2, T1, T5, T6, T10; `acting-as.test.tsx` (each write hook); `use-topup.test.ts` (create, poll, check) |
| 2 | MET | T1–T4, T11–T16; `use-topup.test.ts` › "runTopup keeps the order telebirr may pay (F04c K1, K3)"; `pending-topup.test.ts` |
| 3 | MET | T7, T8 (Back), T9, T17 |
| 4 | MET | J3–J8 |
| 5 | MET, one setup edit | the 229 earlier mini-app tests pass; one changed as approved; `use-topup.test.ts`'s setup gained the two new required arguments, no assertion changed |
| 6 | MET | the gate above |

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
  3. The final commit: see below.

## Gaps
- The mock has one account: "the next identity" is the next sign-in's token. No Playwright run of a hand-over.
- telebirr's real sheet, WebView reloads and relaunches can't be exercised.
- Still open, by the plan: an app restart or a second WebView can't see a pending order; "cancelled = no PIN" is
  trusted; a sheet that never answers stays busy until a reload; after Back during a create the label can read
  "Top up" while the tap only checks; no message after a hand-over.
