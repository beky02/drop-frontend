# F04d — report

## Review brief
- **Diff:** `git diff main...HEAD`. It fixes the double top-up: an order telebirr may pay was forgotten by Back, a hand-over or a reload.
- **D1** `features/topup/{pending-topup,use-topup}.ts`, `lib/tab-store.ts`: one record per `Me.userId`; written and read back before the sheet.
- **D2, D3** `features/drop/detail-screen.tsx`, `features/join/join-{view,sheets}`: label, amount and handler from the record or the running create.
- **D4** `lib/answer-by.ts`: the top-up's waits on the server end after 60 s, and nothing is released by a timeout.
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
| Dev project | that run reused the main checkout's server on :3000: see the branch's own run below | `playwright --project=dev` |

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
- **Privacy:** storage gains the user id in two key names. No token, payload, phone number or name.
- **Copy:** no string added or changed.
- **Screens:** every changed state shot in am and en and looked at.
- **Docs:** the two READMEs, F07's note and frontend-patterns (the user's yes) say what the code does.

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

## Screens
360 × 800, `e2e/screenshots/`, against design-spec §4 A4b and §6 (no frames are exported).

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| A4 | Pay | `join-pay-am` | `join-pay-en` | yes, unchanged |
| A4b | priced | `join-low-am` | `join-low-en` | yes, unchanged |
| A4b | busy with the ordered amount, chips locked | `join-low-busy-am` | `join-low-busy-en` | yes |
| A4b | "Check again", a kept ETB 200 picked, chips locked | `join-low-pending-am` | `join-low-pending-en` | yes, with F04b's pending note |
| A4b | couldn't start (new shot) | `join-low-error-am` | `join-low-error-en` | yes, with F04b's copy in the warning colour |
| G4 | payment failed | `join-payment-failed-am` | `join-payment-failed-en` | yes, unchanged |

## Contract requests
- [014: say when a top-up order can no longer be paid](../../contract-requests/014-topup-final-status.md), approved by
  the user at the plan gate (Q4). It needs a drop-backend task. Until it is answered, a late-paid FAILED, EXPIRED or
  cancelled order is an open double-payment risk.
