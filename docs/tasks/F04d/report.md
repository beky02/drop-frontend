# F04d — report

> **Finished 22 Nov 2026, code `c7cb9dc`. The user asked for the merge ("lets create a task that are not fixed and
> after that lets merge it main").** The double top-up through Back, a hand-over, a reload and failing storage is fixed
> on contract 0.5.0. **This code did not pass a money or security review:** the one pass was on `f5229fa`, where money
> failed and security didn't clear it. The fixes are proven by tests and were not re-reviewed, at the user's decision.
> **Real top-ups are not cleared** until [F04e](../F04e/spec.md) part B (FAILED, EXPIRED and cancelled orders under 0.7.0).

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes the double top-up: an order telebirr may pay was forgotten by Back, a hand-over or a reload.
- **D1** `features/topup/{pending-topup,use-topup}.ts`, `lib/tab-store.ts`: one record per `Me.userId`; written and read back before the sheet.
- **D2, D3** `features/drop/detail-screen.tsx`, `features/join/join-{view,sheets}`: label, amount and handler from the record or the running create.
- **D4** `lib/answer-by.ts`: the top-up's waits on the server end after 60 s. A timeout releases nothing, except after a cancelled sheet (G3).
- **D5** `features/join/{use-join,join-key}.ts`, `lib/owner.ts`: keys and open sends per owner; a join waits for `/me`; M19, N7.
- **Where the risk is:** any path to two payable orders; a label that isn't what the tap does; a key lost or crossing users; a lock.
- **The user's decisions (plan gate):** Q1 404 → priced button · Q2 PAID → A4 · Q3 no sheet after Back · Q4 request 014, 0.5.0's
  meaning meanwhile · Q5 not saved → no sheet · Q6 AC 3 is the top-up's waits · Q7 22 probes adapted, 6 exceptions ·
  the 11 changed tests and W1–W10. F04c's accepted exceptions don't carry over.
- **Not done:** B2–B4 and app restart (F07), a contract sync, copy, refresh rules (F05d), a deadline on telebirr's sheet.
- **Reviewers:** money and security write probes of their own. The author's broken-guard list is not evidence of completeness.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Baseline, main `308fa65` | PASS | `pnpm check` |
| Before the review, `bce8627` (later commits: report only) | PASS: 1,746 unit tests (api 425, miniapp 440, ui 427, core-ts 140 with the golden CSVs, live 122, root 113, config 47, i18n 17, telebirr 15), 403 Playwright tests (live 14, static 167, dev 2, stories 220) | `pnpm verify` |
| size-limit, `bce8627` | `/drop` 261.7 kB gzipped (main 259.89, +1.81) of 300 kB | `pnpm size` |
| Dev project | that run reused the main checkout's server on :3000. Run again on this branch's own servers (:3100, :3101, an export of `f5229fa`): 2 passed | `playwright --project=dev` |
| **Final, `c7cb9dc`** (later commits: docs only) | **PASS: 1,781 unit tests** (miniapp 475, the rest as above), **403 Playwright tests**, no retries | `pnpm verify` |
| size-limit, final | `/drop` 262.03 kB (main 259.89, +2.14), `/` 255.21, `/welcome` 246.32, of 300 kB | `pnpm size` |
| Screens, final | PASS: `join-low*` and `join-pay*`, am and en | `playwright --project=screens` |

## Self-review
- **Server is right:** nothing optimistic. The balance is refetched, PAID never patches it, and a join waits for its 201.
- **Money:** santim integers from the API and the preset table. No division, float, literal fee or amount in the diff.
- **Clock and live:** untouched. The deadlines are phone durations, not countdowns.
- **Idempotency:** the top-up's key is made at the priced tap, stored before sending and reused for the same amount
  until a definitive answer. The join's kept key is the owner's. Tests assert both in the requests.
- **New values:** `action.amountSantim` goes to A4b's label and chips, `checkOnly` to the label, note and lock, and
  the owner only to the two stores.
- **Async tests:** negatives wait for the answer, `settled` or idle. The screen suite ends each test's polls, because
  the mock reuses order ids.
- **Static export, boundaries:** no route, config, package or dependency change.
- **Privacy:** storage gains the user id in three key names. No token, payload, phone number or name.
- **Copy:** no string added or changed.
- **Screens:** every changed state shot in am and en and looked at.
- **Docs:** the two READMEs, F07's note and frontend-patterns (the user's yes) say what the code does.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 one payable order per owner and tab | MET on 0.5.0, with the user's Q4 and G3 and plan A1 | `kept-order` 1a–1i and "M1" (8 cases); `pending-topup`; `use-topup` "keeps the order telebirr may pay". Main opened two in 1a–1c and 1e. **Under 0.7.0 it isn't true after FAILED, EXPIRED or a cancel: F04e B1, B2** |
| 2 no amount, no payment; the amount shown is the amount ordered | MET | `kept-order` 2a–2j, "M2", "M5", "M6", "no promise to join where nothing will" |
| 3 no busy state outlives the limit | MET as Q6 reads it | `kept-order` 3a, 3b and "the app's own limit is a minute" (the literal 60,000 ms); `answer-by`; `owner` |
| 4 no other identity sees or reuses a kept amount | MET | `kept-order` 4a, 4b, 1d, 5a–5g; `pending-topup` and `join-key` "is its owner's" |
| 5 verify, and F04c's probes as Q7 says | MET as Q7 measures it, with a gap | verify above. On `f5229fa`: 653 of 659, the 6 failing are Q7's exceptions. On `c7cb9dc` the quick set: 347 of 351, the 4 failing are N2b, X4, N5, N6. The three long files (differential, two fuzzers) weren't re-run on the final code |

F04d's own reviewers' probes, replayed on `c7cb9dc` (no new review):

| Probe | Result |
| --- | --- |
| money directed, 19 cases | 14 pass (M1, M3 and M5 included). 4 expect a recomputed "You need": the fix drops the stale row instead, money's other offered fix. 1 is money-4, the user's G3 |
| money store, 5.3 million exhaustive and 500,000 random schedules | pass |
| security seed 1749 | pass (one run; the schedule is timing-dependent) |
| security corrupt storage, 146 runs | pass |
| security deadline | fails as reported (security-2, F04e A2); passes with the controllers pinned |

## Tests proven
- **Seen failing first on main's code (`308fa65`):** 48 of `kept-order.test.tsx`'s first 57 cases, each on the bug's
  own symptom: two payable orders, the wrong label, a join or create from "Check again", a sheet after Back, an endless
  busy, a key crossing users. Two use the new store's API (2g) and two the new harness option (3a), so those four fail
  there for that reason. The 9 that passed guard what main did right and this change could break (1g's other amount,
  2a covered, 2h, 2i (3), 2j, 3b, 4a busy).
- The unit tests of the three helpers, the store and `runTopup` were red before the code (68 of 69 in that run).
- **Then each guard was broken alone, in a copy (56 breaks, all caught):**

| Test | What was broken |
| --- | --- |
| `tab-store` › …silently… | storage write not read back |
| `tab-store` › …can't say… | unreadable storage reads as none |
| `tab-store` › …removeItem refused… | removeItem has no fallback |
| `kept-order` › …5e R13… | refused write not kept in memory |
| `answer-by` › …never sent… | deadline doesn't abort |
| `kept-order` › …3a a poll never… | deadline never fires |
| `answer-by` › …past the deadline… | a past deadline still starts |
| `owner` › …lands after a hand-over… | owner taken after a hand-over |
| `owner` › …someone else's… | cache read for a stale identity |
| `owner` › …doesn't cancel… | cancels the next identity's /me |
| `pending-topup` › …nothing begins… | begin replaces an order |
| `pending-topup` › …read that fails once… | begin on unreadable storage; survived at first, the test was strengthened |
| `kept-order` › …1e storage throws… | begin ignores a refused write |
| `kept-order` › …1g R19… | R19: always a new key |
| `pending-topup` › …R19… | same key for another amount |
| `kept-order` › …refuses only the order… | open ignores a refused write |
| `pending-topup` › …only the create… | any key opens |
| `use-topup` › …releases only its own… | release forgets any order |
| `kept-order` › …1d A, B, A… | one record for everyone |
| `kept-order` › …1a Back during the sheet… | not kept before the sheet |
| `use-topup` › …never sent… | create sent without a record |
| `kept-order` › …2c Back during… | sheet on a left screen (Q3) |
| `use-topup` › …a hand-over during the create… | sheet after a hand-over |
| `use-topup` › …another amount… | another amount is paid |
| `use-topup` › …cancelled sheet is open keeps it… | cancel releases after a hand-over |
| `use-topup` › …still PENDING after… | PENDING releases |
| `use-topup` › …PAID releases… | PAID doesn't release |
| `use-topup` › …401… | 401 ends the create |
| `use-topup` › …502… | unknown ends the create |
| `use-topup` › …lands after a hand-over leaves… | stale refusal abandons |
| `use-topup` › …a poll without an answer… | poll has no deadline |
| `use-topup` › …create without an answer ends… | create has no deadline |
| `kept-order` › …bridge never loads… | bridge load has no deadline |
| `kept-order` › …1h a hand-over… | any identity's create locks |
| `kept-order` › …1i a sheet… | any sending top-up locks |
| `kept-order` › …1f a second screen… | no lock while creating |
| `kept-order` › …2d ETB 200… | label ignores the running create |
| `kept-order` › …1a Back during the sheet… | label ignores the kept order |
| `kept-order` › …2e ETB 200… | chips ignore the kept amount |
| `kept-order` › …2a a 404 on… | 404 creates (Q1) |
| `kept-order` › …2b PAID on… | PAID joins (Q2) |
| `kept-order` › …still short… | PAID ignores a short balance |
| `kept-order` › …wallet can't be read… | PAID without a wallet stays A4b |
| `kept-order` › …3a the check never… | check has no deadline |
| `kept-order` › …3a the wallet read… | wallet has no deadline |
| `kept-order` › …never loaded… | hung wallet read not cancelled; survived at first, the test was strengthened |
| `kept-order` › …kept just before… | an unchecked priced tap over an order; survived at first, the test was strengthened |
| `kept-order` › …2f M22… | M22: auto-covered Pay |
| `kept-order` › …2j a kept… | G4 retries the preset |
| `kept-order` › …5b SEC7… | join keys without owner |
| `kept-order` › …5a SEC6… | open sends without owner |
| `kept-order` › …M19… | M19 not remembered |
| `kept-order` › …N7… | N7 only 403 |
| `kept-order` › …5f a join tapped… | join without the owner's kept key |
| `kept-order` › …5f /me never… | NotSent resent by itself; survived at first, the test was strengthened |
| `kept-order` › …5f /me refused… | /me refusal shown as refusal |

**The review's fixes:** every new test of `0175482`, `9f46021` and `c7cb9dc` was seen failing on the code before it.
Four exceptions: the literal-minute tests and the restored "before /me answers" test were each proven by breaking what
they guard, money-1's cases by failing on `f5229fa`, and money-6's passes on both (not reproduced).

## Screens
360 × 800, `e2e/screenshots/`, against design-spec §4 A4b and §6 (no frames are exported).

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| A4 | Pay | `join-pay-am` | `join-pay-en` | yes, unchanged |
| A4b | priced | `join-low-am` | `join-low-en` | yes, unchanged |
| A4b | busy with the ordered ETB 200, chips locked | `join-low-busy-am` | `join-low-busy-en` | yes, re-shot on `c7cb9dc` |
| A4b | "Check again", a kept ETB 200 picked, chips locked | `join-low-pending-am` | `join-low-pending-en` | yes, with F04b's pending note and without "the ETB 10 entry is taken" (the user's decision), re-shot |
| A4b | couldn't start (new shot) | `join-low-error-am` | `join-low-error-en` | yes, with F04b's copy in the warning colour |
| G4 | payment failed | `join-payment-failed-am` | `join-payment-failed-en` | yes, unchanged |

## Review findings
**One pass, on `f5229fa`.** During it the user decided (22 Nov 2026): "lets limit the review time, lets no do a new
review for a bug fix". So no reviewer saw the fixes (`0175482` and later): each is confirmed by its test failing
without it and passing with it, and by the final gate. This replaces "money and security must pass on the final code".
Money and security were asked to hand back what they had.

| Reviewer | Verdict on `f5229fa` |
| --- | --- |
| perf-budget | PASS |
| contract-keeper | PASS |
| spec-verifier | FAIL: one major (spec-1) |
| quality-reviewer | FAIL: one major (quality-1) |
| design-match | FAIL: one major (design-1) |
| a11y-i18n | FAIL: three majors (a11y-1 to 3) |
| security-reviewer | FAIL as "not cleared": cut short with one unexplained schedule. No confirmed blocker or major |
| money-reviewer | **FAIL: two blockers and one major**, cut short at the user's limit |

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| money-1 | money, contract-6 | BLOCKER | anything but PENDING released the order: an answer outside the enum led to a second order and sheet. Regression | fixed in 0175482 (allow-list), tested as money's eight cases in c7cb9dc (six fail on f5229fa) |
| money-2 | money | BLOCKER | after a newer balance the 409's old shortfall stayed beside it (ETB 3 with "ETB 4 more"). Regression on the PAID path | fixed in c7cb9dc, seen failing first: the row shows only while it holds |
| money-3 | money | MAJOR | after PAID the wallet read joined one that left before the credit: a priced second top-up was offered. Regression | fixed in c7cb9dc, seen failing first |
| money-4 | money | MINOR | a cancel releases also when its poll got no answer (as on main) | the user's decision kept (G3); stated in plan, READMEs and request 014 |
| money-5 | money | MINOR | a sheet opened after G5 replaced A4b (as on main) | fixed in c7cb9dc, seen failing first |
| money-6 | money | MINOR, unconfirmed | seed 1731: busy "ETB 50" while a create of ETB 100 was unanswered | not reproduced with deterministic holds: the ETB 100 create had passed its deadline and can open no sheet. The schedule is a test in c7cb9dc; money's fuzzer is replayed below |
| money-7 | money, quality-4 | MINOR, unconfirmed | unreadable storage read as "no key" | fixed within a page in 0175482. After a reload a failed first read is as on main (200 ALREADY_JOINED prevents a second charge): follow-up |
| money-8 | money | MINOR, unconfirmed | `pay` rejecting "unavailable" keeps an order that can't be paid | follow-up: live has no session without the bridge |
| spec-1 | spec | MAJOR | no test of the literal 60 s: an hour passed all 440 tests | fixed in 0175482: four tests on 60,000 ms, both of the reviewer's breaks caught |
| quality-1 | quality | MAJOR | a hung `/me` read could be left in the cache by a clock race and block every join and top-up until a reload | fixed in 0175482, seen failing first |
| design-1 | design, a11y-2 | MAJOR | "the ETB 10 entry is taken" beside "Check again" and another screen's create, untrue since Q2 and Q3 | fixed in 9f46021 at the user's decision (hidden there), seen failing first |
| a11y-1 | a11y | MAJOR | a label and amount that change by themselves aren't announced | fixed in 0175482 (four cases, seen failing first). Focus stays on the button rather than moving to the title |
| a11y-3 | a11y | MAJOR | a repeated outcome is silent, and a stale error stays up during the retry | fixed in 0175482, seen failing first |
| security-1 | security | MINOR, unconfirmed | seed 1749: A's open send closed without its answer, cause suspected in quality-4 | its suspected cause is fixed in 0175482 and the seed replays clean on c7cb9dc (one run, so not proof). The rest after a reload is F04e A1 |
| security-2 | security | MINOR | a 401's resend relies on `clone()` keeping the abort signal (lost to GC on Node, kept in Chromium): a create can leave late. No sheet follows | follow-up: `lib/session.ts` is F05d's |
| spec-2 | spec, contract-1 | MINOR | four docs said a timeout never releases, false after a cancel (G3) | fixed in 9f46021 and here |
| spec-3 | spec | MINOR | a 12th existing test changed | accepted by the user |
| spec-4 | spec | MINOR | F07's note contradicted itself | fixed in 9f46021 |
| spec-5 | spec | MINOR | two stale skill rules | fixed in 9f46021 at the user's yes |
| spec-6 | spec | MINOR | the plan's size and one file didn't match | recorded in plan.md |
| spec-7 | spec | MINOR | two false report claims | fixed here |
| quality-2 | quality | MINOR | one tap's deadline ended another tap's wait for `/me` | fixed in 0175482, seen failing first |
| quality-3 | quality, perf-3 | MINOR | one hung poll used the whole minute | fixed in 0175482 (10 s each), seen failing first |
| quality-4 | quality, security | MINOR | a failed read forgot an open send or a key | fixed in 0175482, seen failing first |
| quality-5 | quality, spec | MINOR | F04b's "before /me answers" assertions had become vacuous | restored in 0175482 |
| quality-6 | quality | MINOR | the screen suite runs in real time (about two minutes) | follow-up |
| quality-7 | quality | MINOR | the top-up button's logic lives in the screen | comment fixed. Follow-up for F07: a `useTopupButton()` |
| a11y-4 | a11y | MINOR | "couldn't start" after a 404 check, which starts nothing | fixed in 0175482, seen failing first |
| a11y-5 | a11y | MINOR | the status region remounted between A4 and A4b | fixed in 0175482, seen failing first |
| contract-2 | contract | MINOR | request 014 described 0.7.0 as unmerged, and incompletely | rewritten in 9f46021, checked against drop-backend `3345470` |
| contract-3 | contract | MINOR | `mayStillBePaid` was imprecise | fixed in 9f46021 |
| contract-4 | contract | MINOR | the check's 404 decides money and is undeclared | request 007 amended in 9f46021 |
| contract-5 | contract | MINOR | no open request for a same key while the first is running | follow-up: a request needs the user's yes |
| contract-6 | contract | MINOR | a status this build doesn't know released the order | fixed in 0175482, seen failing first |
| contract-7 | contract | MINOR | fakes of undeclared answers weren't labelled | fixed in 0175482 |
| perf-1 | perf | MINOR | a PAID check read the wallet twice | fixed in 0175482, seen failing first |
| perf-2 | perf | MINOR | timed-out `/me` and wallet reads aren't aborted | follow-up: `packages/api` queries would take the signal, which affects every screen |
| perf-4 | perf | MINOR | polls go on while hidden, as on main | F07's note, 9f46021 |
| design-2 | design | MINOR | the busy shot couldn't show the ordered amount | fixed in 0175482 |
| design-3 | design | MINOR | "Wi-Fi" breaks on G3 | follow-up, predates F04d |

## Gaps
- **No re-review of any fix**, money's two blockers included (the user's limit). Money and security were also cut
  short: money's "Check again" matrix was inconclusive (66 cases, judged its harness), and neither probed main fully.
- Not replayed on the final code: money's fuzzer and matrix, security's sweep and 4,000 random schedules, F04c's
  differential and two fuzz files.
- The mock has one account: two users are a test's fake `/me`. No Playwright run of a hand-over.
- telebirr's real sheet, bridge, WebView reload and storage can't be exercised. "A cancel took no PIN" and "no payload,
  not payable" (plan A1) are unconfirmed.
- TalkBack wasn't run; announcements are asserted on the live region.
- No exported frames: compared with the design-spec only.
- Size: about 3,700 added lines, most of them tests and records, over the 1,500 guide (plan, Sub-tasks).
- The old stores' names aren't migrated (plan A5: no build has taken a real top-up).

## What changed
- An order telebirr may pay is written down for its owner before the sheet opens and survives Back, a hand-over and
  a reload. Not saved: no sheet.
- "Check again" can only check. A priced button orders exactly its amount, and A4b's label, amount and announcements
  follow the order.
- The top-up's waits on the server end within a minute and don't lock another screen.
- Join keys and open sends belong to their user. A refusal while a send may have charged reads "couldn't confirm".

## Deviations from the design
- A4b hides "After paying you come back here and the ETB 10 entry is taken" where no join follows (the user's
  decision after design-match and a11y).
- A4b hides "You need …" when it no longer holds for the balance shown (money-2).

## Contract requests
- [014: say when a top-up order can no longer be paid](../../contract-requests/014-topup-final-status.md), approved by
  the user at the plan gate (Q4). It needs a drop-backend task. Until it is answered, a late-paid FAILED, EXPIRED or
  cancelled order is an open double-payment risk.
- [007](../../contract-requests/007-not-found-and-forbidden.md), amended: the top-up status 404 now decides money.

## Follow-ups
- **[F04e](../F04e/spec.md): everything the review left open.** Part B blocks real top-ups.
- F07: B2–B4, app restart, pausing while hidden, "Leave drop" clearing the key (N2b, X4).
- F05d: probe it against this before unblocking it (it edits `lib/session.ts`, F04e A2).
