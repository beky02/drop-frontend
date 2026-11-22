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

## Contract requests
- [014: say when a top-up order can no longer be paid](../../contract-requests/014-topup-final-status.md), approved by
  the user at the plan gate (Q4). It needs a drop-backend task. Until it is answered, a late-paid FAILED, EXPIRED or
  cancelled order is an open double-payment risk.
