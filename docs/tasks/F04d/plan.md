# F04d — plan

**Plan gate (22 Nov 2026): approved by the user, with Q1–Q7 all answered as proposed.** Q1 show the priced button ·
Q2 show A4 · Q3 no sheet after Back · Q4 write request 014 and keep the retry on 0.5.0's meaning · Q5 no save, no
sheet · Q6 AC 3 is the top-up's waits · Q7 adapt 22 probes, 6 recorded exceptions. The approval covers the 11 changed
tests and the regressions W1–W10. Every "measured"
comes from a throwaway prototype on an export of main `308fa65`. None of that code is on this branch.

## Understanding
Main remembers a top-up order only from the mutation's callback, after the polling, on a screen that is still mounted.
Back, a hand-over or a reload before that forgets an order telebirr may still take, and the next tap opens a second
payable order and sheet. The fix writes the order down for its owner (`Me.userId`) before the sheet can open, and won't
open the sheet unless it was written. A4b's label, amount and handler derive from that record or the running create, so
an unpriced button has no code path that can create, open a sheet or join. Join keys and open sends get the same owner,
and every wait of the top-up on the server gets a deadline.

Reproduced on main with 30 probes through the real Detail screen, session, hooks and MSW. **Main fails 29, the
prototype passes 30 (five runs in a row).** The one that passes on main guards a regression of `cf097ca` (a hung poll
locking the next screen).

## Doc conflicts and decisions

### The user's questions
| # | Question | Today on main | Proposed | If the answer is different |
| --- | --- | --- | --- | --- |
| Q1 | A 404 on "Check again" | the same unpriced tap creates an order and opens telebirr | release it and show the priced button | keeps main's behaviour, and AC 2 can't be met as written |
| Q2 | PAID on "Check again" | joins at once and takes ETB 10 from a button with no amount | show A4 "Pay ETB 10 & join" | keeps main's behaviour, and AC 2 ("or charges") can't be met as written |
| Q3 | Back during the create | telebirr's sheet opens over whatever screen is next | no sheet. The order was never payable, and the same amount reuses its key | the sheet opens, the order being kept first. AC 1 still holds |
| Q4 | FAILED and EXPIRED | final: "You weren't charged", and the retry orders again | write contract request 014 and keep 0.5.0's meaning until it is answered | no request: the risk stays and is only recorded |
| Q5 | Storage can't save the order | pays, and a reload forgets the order | no create and no sheet: "We couldn't start the top-up" | pay with the order in memory. AC 1 fails for failing storage plus a reload |
| Q6 | What AC 3 covers | every wait is unbounded | the top-up's waits. The join's own request stays locked until the server answers (rule 2) | the join also ends at 60 s on G3, with the same key |
| Q7 | How AC 5 is measured | 52 of 659 probe cases fail | the classification under "Acceptance criteria → tests" | name the probes that must pass as written. Some contradict Q1–Q5 or each other |

Q1–Q4 are the spec's. Q5–Q7 were found while planning.

### Conflicts
- **Rule 7 and AC 2 against F04b's tested behaviour** (404, PAID): Q1, Q2.
- **0.5.0 against drop-backend's unmerged 0.7.0:** 0.7.0 says FAILED and EXPIRED can still become PAID, adds
  `payableUntil` (15 minutes), and lets an unpaid order stay PENDING for up to 24 hours. Under it AC 1 isn't true after
  a retry from G4, and "You weren't charged" may be false: Q4. The contract is not synced here.
- **F04b G3, "a cancelled sheet took no PIN":** the user's earlier decision, still unconfirmed by telebirr (F07's
  note). AC 1 rests on it. Request 014 would ask this too.
- **Spec "failing storage" against "top-ups keep working without storage":** Q5.
- **Rule 2 against a literal AC 3:** Q6.
- **AC 5 against AC 1, AC 2 and F04c's own tests:** some probes expect the stale label or a second order, N5
  contradicts J20, and R3 contradicts R5: Q7.
- **frontend-patterns "never keep a user's data outside the query cache":** the record must outlive a hand-over, so it
  is scoped by owner instead. It holds a user id, order id, amount and key, never a token, payload or phone number.
- **design-spec §8:** none of the corrections applies. §8.6 (no top-up in the final phase) is C9a's, in F06 and F07.

### Assumptions
- A1. An order can be paid only once its `telebirrPayload` has gone to `bridge.pay`. A created order whose payload was
  dropped isn't payable.
- A2. `Me.userId` never changes within one identity of the session.
- A3. "Per owner and tab": a second WebView, an app restart and cleared storage are F07's.
- A4. An order amount that differs from the requested one opens no sheet.
- A5. No migration of main's storage names: `findNativeBridge()` returns none, so no build has taken a real top-up.

## Design

### Operations
| Operation | Code | Mock | Key |
| --- | --- | --- | --- |
| `GET /me` | `meQuery`, `lib/owner.ts` | as is, plus a second user in tests | — |
| `GET /wallet` | `walletQuery`, read again before any order | as is | — |
| `POST /wallet/topups` | `useTopup` → `runTopup` | as is | made at the priced tap, stored before it is sent |
| `GET /wallet/topups/{orderId}` | the polls, `checkTopup` | as is | — |
| `POST /drops/{dropId}/registrations` | `useJoin` | as is | F04c's rules, per owner and drop |

No route, query key, package API, string or fixture field changes.

### D1 — one record per owner
`sessionStorage["drop.topup.pending.<userId>"]` holds one of:
- `{ key, amountSantim }`: a create. Not payable.
- `{ orderId, amountSantim }`: an order telebirr may pay.

The store makes a second order impossible, whatever the screen does:
- `begin()` refuses while there is an order, or when storage can't be read or written back (Q5). The same amount gets
  the same key (R19). Another amount is a new action with a new key.
- `open()` turns a create into an order only for the same key and only if the write reads back. It runs before
  `bridge.pay`, synchronously. False means no sheet.
- `release(orderId)` forgets that order only. `abandon(key)` forgets that create only, and only for a definitive
  refusal of the identity that tapped.

| What happened to an order | Record |
| --- | --- |
| PAID, FAILED, EXPIRED (a poll or a check) | released, also when the screen is gone |
| 404 on its owner's check | released (contract request 007) |
| cancelled sheet, then its one poll, same identity | released, whatever that poll got (F04b G3) |
| cancelled sheet, but a hand-over stopped the poll | kept |
| PENDING, no answer, 401, 403, 429, 5xx, a status this build doesn't know | kept, but for the row above |
| Back, a hand-over, a reload | kept |

`lib/tab-store.ts` is under both money stores: it reads back each write, keeps a refused write in memory for the page,
and releases through `setItem` when `removeItem` is refused.

### D2 — the button is derived
- `useSyncExternalStore` on the owner's record. `note: "pending"` and the amount are no longer copied into `JoinView`.
- What shows, in order: this screen's running action, this identity's running create, the kept order, the chip picked.
- Two handlers, chosen by what was rendered. `checkAgain` has no create, sheet or join in it. `topUpAndJoin(amount)`
  orders exactly that amount or nothing. An order that appeared since the render turns it into "Check again".
- G4's "Try again · ETB 50" is the priced handler.
- A tap on an auto-covered A4 sets the view to A4 first (M22).

### D3 — one at a time, without an app-wide lock
Only a running **create** of the current identity makes another screen's button busy. From the sheet on, the kept
order is the guard and "Check again" stays usable, so a hung poll or sheet can't lock the app.

### D4 — deadlines
60 s from the tap for `/me`, the wallet, the check, the bridge's load and the create together. 60 s from the sheet's
close for all polls, each poll's answer within 10 s of them (review). A late request is aborted and reads as no
answer, so nothing is released by it, except after a cancelled sheet (G3). telebirr's sheet
isn't the server and has no deadline (F07).

### D5 — join keys and open sends per owner
- `drop.join.<userId>.<dropId>` and `drop.join.sent.<userId>.<dropId>`. F04c's rules are unchanged within an owner.
- A send that was stored open and is gone when its 403 arrives reads as unknown (M19).
- FLAG_OFF and 404 with another send open read as unknown, like 403 (N7).
- A join tapped before `/me` answers waits for it and sends nothing without an owner.

### Errors
| Where | Answer | What shows |
| --- | --- | --- |
| check | PAID | A4 (Q2), or the priced A4b if the balance is still short |
| check | 404 | the priced A4b (Q1) |
| check, poll | FAILED, EXPIRED | G4 on that screen. A screen opened since shows the priced button |
| check | anything else | "Check again" with the pending note |
| `/me` or wallet before a top-up, create, storage | failure or deadline | A4b's `join.topupError`, no sheet |
| `/me` before a join | NETWORK or deadline / any other | G3 / "couldn't confirm", both priced, nothing sent |
| join | as F04c | plus D5's two rows |

### Amounts
| Shown | Source |
| --- | --- |
| entry fee | `drop.entryFeeSantim` |
| balance | `GET /wallet` |
| shortfall | the 409's `shortfallSantim` |
| "Top up ETB X & join" | the running create, else the chip of this identity's screen |
| chips behind "Check again" | that owner's kept order |
| G4 | that order's amount |

i18n keys added: none.

### Carried notes
| Note | Here |
| --- | --- |
| R1, R2, R3, R6, R7, R8, R13, R19 | fixed (D1–D4, Q1–Q3, Q5) |
| R5's rest, SEC6, SEC7, M14, R28, R34, R38 | fixed by the owner (D5) |
| SEC8 | fixed: no amount is copied from an order (D2) |
| M16 | the storage half is fixed. A 401 whose refresh got no answer stays conservative |
| M17 | improved: "Check again" finds the PAID order |
| M19, M22, N7 | fixed |
| N5 (a 422 keeps the key) | stays, as F04c's J20 requires |
| R14 | unchanged: only the owner's own check can now get that 404 |
| T18, T19 | kept. T18 no longer has a stale button to tap |
| R9 | Q4 |
| M20 (free drop, leave) | F07's "Leave drop" |

### Order of work
1. `tab-store`, the top-up record and its unit tests (test first).
2. `runTopup` and `useTopup`: keep before the sheet, deadlines, tests from `cf097ca` (test first).
3. The screen: derived button, two handlers, Q1–Q3 (test first).
4. Join keys by owner, M19, N7 (test first).
5. e2e seed and screenshots, docs, request 014 if approved.
6. Break each guard, `pnpm verify`, the panel. Money and security write their own probes against the final code.

## Screens and states
All at 360 × 800, am and en, `e2e/screenshots/<name>-{am,en}.png`.

| Frame | Route or sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| A4 | sheet on `/drop?id=` | Pay, also after a PAID check | tap join / component test | `join-pay` |
| A4b | sheet | priced | balance ETB 6 | `join-low` |
| A4b | sheet | busy with the ordered amount | status request held | `join-low-busy` |
| A4b | sheet | busy after Back during the create | component test (same visual as busy) | `join-low-busy` |
| A4b | sheet | "Check again", a kept ETB 200 picked, chips locked | seed the owner's record | `join-low-pending` |
| A4b | sheet | couldn't start | `topup:BALANCE_CAP` | `join-low-error` (new) |
| G4 | sheet | FAILED or EXPIRED | `topupOutcome = "FAILED"` | `join-payment-failed` |
| G3 | page | `/me` gave no answer before a join | component test (same visual) | `join-offline` |
| — | page | `/me` failed before a join | component test (same visual) | `join-error` |

No frames are exported, so design-match compares with the design-spec.

## Files
`apps/miniapp/src/` unless rooted.

| File | Why |
| --- | --- |
| `lib/tab-store.ts` + test (new) | read-back writes, memory for refused ones |
| `lib/answer-by.ts` + test (new) | one deadline that aborts |
| `lib/owner.ts` + test (new) | the tap's `Me.userId`, never the next identity's |
| `features/topup/pending-topup.ts` + test | D1 |
| `features/topup/use-topup.ts` + test | keep before the sheet, release, deadlines, running create |
| `features/drop/detail-screen.tsx` | D2, D3, Q1–Q3 |
| `features/join/{join-key,use-join}.ts` + key test | D5 |
| `features/join/{join-view.ts,join-sheets.tsx}` | pending is no longer view state |
| `features/topup/kept-order.test.tsx` (new) | AC 1–4 through the screen |
| `features/join/{join,money-actions}.test.tsx`, `lib/acting-as.test.tsx` | the changed tests listed below, setup |
| `test/detail.tsx` | owner-scoped harness (the second user lives in `kept-order.test.tsx`) |
| `e2e/detail.ts` | the owner's seed, `join-low-error` |
| `features/README.md`, `lib/README.md` | what is fixed and what is still assumed |
| `.claude/skills/frontend-patterns/SKILL.md` | remove "don't copy it", state the rule (asks before editing) |
| `docs/tasks/F07/spec.md` | the store it builds on |
| `docs/contract-requests/014-topup-final-status.md` | only if Q4 is yes |
| `docs/tasks/F04d/*`, `docs/tasks/README.md` | the task's record |

## Acceptance criteria → tests
Each is written first, seen failing on main's code, then broken once after it is green.

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `kept-order` › 1a Back, 1b hand-over, 1c reload, each during the sheet and the polling | one payable order, one sheet. Main: two and two |
| 1 | `kept-order` › 1d A, B, A | B never reads A's order, and A's check asks for A's order id |
| 1 | `kept-order` › 1e storage throws, drops, can't be read, then a reload | at most one sheet. Main: two |
| 1 | `kept-order` › 1f a second screen during the create; 1g a create without an answer | one create; the same key and one order |
| 1 | `pending-topup` › begin, open, release, abandon; `use-topup` › kept before the sheet, each release rule, only its own order | the invariant under the screen |
| 2 | `kept-order` › 2a 404, 2b PAID | no create, sheet or join from "Check again" |
| 2 | `kept-order` › 2c Back during the create; 2d its busy amount; 2e the label after a FAILED behind Back | no sheet; ETB 200 shown while 200 is ordered; the label's amount is the body's |
| 2 | `kept-order` › 2f M22; a tap that beats the render; two taps in one batch | the handler does what the label said, once |
| 3 | `kept-order` › 3a check, wallet, create and poll never answer; 3b a hung poll and a hand-over | idle by the deadline; no lock on the next screen |
| 3 | `answer-by` › the deadline aborts; `owner` › a hung `/me` | bounded, and nothing late is sent |
| 4 | `kept-order` › 4a B's button and chips; 4b SEC8 | B sees ETB 50, never A's 200, also when the wallet read fails |
| 4 | `kept-order` › 5a SEC6, 5b SEC7, 5c M19, 5d M16, 5e R13, 5f N7 | keys, open sends and refusals are the owner's |
| 5 | `pnpm verify`; F04c's probes as Q7 says; the reviewers' new probes | recorded case by case against main |

### Existing tests that must change
Measured: with exactly these 11 changes all 302 mini-app tests pass on the prototype.

| Test | Change | Why |
| --- | --- | --- |
| `join` › a kept order the server doesn't know (404)… the tap tops up again | priced button, no order | **Q1** |
| `join` › the pending order turns PAID: Check again joins… | A4, then Pay with the first key | **Q2** |
| `money-actions` › T18, two cases (404, FAILED) | the priced label appears without tapping a stale "Check again" | D2 |
| `join` › before /me answers, no promise to remind and no switch | the join waits and sends nothing | D5 |
| `join-key` › without storage… nothing is kept | kept until a reload | R13 |
| `pending-topup` › without storage… nothing is kept | kept until a reload, and `begin` refuses | R13, Q5 |
| `join-key` › keeps a key per drop…; a stored value that isn't a UUID v4… | storage name only | owner |
| `join` › a reload during the top-up keeps the key | storage name only | owner |
| `pending-topup` › a stored value that isn't an order id… | storage name only | owner |

Setup only, no assertion: `use-topup.test.ts`, `acting-as.test.tsx`, `test/detail.tsx`, and the seed in `e2e/detail.ts`.
Q3 changes no existing test.

### F04c's probes (Q7)
The files are in the group's notes folder under `F04c-probes/`. On the prototype their storage names and constructors
were adapted, never an assertion. **659 cases: main fails 52, the prototype 28. 12 of the 28 pass on main, and all 12
are in groups A and B.**

| Group | Cases | Probes | Proposed for AC 5 |
| --- | --- | --- | --- |
| A. They wait for or expect the stale label that AC 2 removes | 10 | M1a, M1b, R3b, X5 (2), X6 (2), Y3 (3) | same intent on the derived label: nothing from an unpriced tap, amount shown = amount ordered |
| B. They expect the behaviour a question changes | 5 | X9 (Q2), R3's second half (Q3), X7, R13, P3m (Q5) | assert the answer given |
| C. "The next person" has the same `userId` in the fixture | 5 | N8, N14, X2, R10, P3c | run with two users. All five pass so, measured (R10 and P3c also had to read A's order while A held the phone, and P3c to hand back to A) |
| D. Broken by their own harness | 2 | R12 (taps after it joined; R12b covers it), sec-diff X1 (passes alone, a leak from the previous case) | run in isolation, or their covering probe |
| E. **Still failing, each also on main. Needs an explicit yes** | 6 | N2b and X4 (leave a free drop, F07), N5 (against J20), N6 (conservative 401), two join fuzzers | recorded exceptions |

- The join fuzzer's violations go from 468 to 17 in 7,000 schedules (measured before N7's fix). Left: a key kept after its 201, the same-account
  form of group C, one key replaced during a token wait and one known charge shown refused. All four are on main,
  and the contract's 200 ALREADY_JOINED prevents a second charge.
- The differential probe (306 schedules): two sheets in 103 runs on main and 43 on the prototype. All 43 follow a
  FAILED order (23, Q4) or a cancelled sheet (20, F04b G3). Unpriced taps that created: 19 → 0. A label that differed
  from the amount ordered: 19 → 0.

## After the review (the user's decisions, 22 Nov 2026)
- 0.7.0 was merged in drop-backend (partial, not for sync) while Q4 was being answered: FAILED, EXPIRED and a cancel
  still release here, and real top-ups aren't cleared until request 014 is answered.
- A4b's "the ETB 10 entry is taken" shows only where this screen's top-up goes on to join.
- A 12th changed test is accepted: `pending-topup` › keeps the order id and amount…, on begin/open/release.
- "before /me answers…" has F04b's assertions back, with the join already out when /me goes.
- No new review for a bug fix: each fix's test fails without it, then the gate runs once.

## Risks

### Regressions against main, measured
| # | Case | Main | With this plan |
| --- | --- | --- | --- |
| W1 | `/me` fails when Join is tapped before it ever answered | joins | nothing sent: "couldn't confirm" with "Try again · ETB 10" |
| W2 | `/me` never answers, same tap | joins | busy up to 60 s, then G3 |
| W3 | storage can't save the order (Q5) | tops up | **can't top up in that WebView** |
| W4 | a reload or hand-over while the sheet is open, then the user cancels | can top up again (the bug's other side) | **"Check again" until the server ends the order: undefined in 0.5.0, up to 24 h in the 0.7.0 draft** |
| W5 | a sheet that never answers, then Back | can top up again | "Check again" only |
| W6 | a create without an answer, then Back | a second order can start | busy with that amount, up to 60 s, the sheet not dismissable meanwhile |
| W7 | Back during the create (Q3) | the sheet opens later | no sheet, and the chip is back at the preset |
| W8 | PAID or 404 on "Check again" (Q1, Q2) | one tap | one more tap, on a priced button |
| W9 | the order ends while A4b is open after Back | stale "Check again" | the label turns priced by itself. A tap then opens telebirr's sheet for that amount, which still needs a PIN |
| W10 | the same amount again after an unanswered create | new order | the stored order is replayed. If its payload expired, the sheet fails and W4's wait applies |

W4 is the one to weigh: if telebirr reloads the WebView on every return, which is still unconfirmed, every cancelled
payment waits like that. Request 014 asks for what would end the wait safely.

### Covered how
- **Money:** D1's invariant is in the store, not in a screen. What remains is Q4, F04b G3 and A1.
- **Security and privacy:** records are read by owner only. A previous identity's answer can write only its owner's
  record. The user id in sessionStorage is new, so security reviews it.
- **Live and clock:** untouched. The deadlines are the phone's durations, not countdowns.
- **Accessibility:** roles and focus are unchanged. Labels that change by themselves go to a11y (W9). axe on the 118
  static a11y cases passed on the prototype.
- **Bundle:** `/drop` 259.89 → 261.46 kB gzipped, of 300.
- **Merging:** F05c and F05d touch none of these source files (F05d also edits `lib/README.md`). F05d must be probed
  against this before it is unblocked.
- **The gate's environment:** this branch is in a worktree. Playwright's dev project reuses whatever is on :3000, which
  is the main checkout's server, so that project's result must come from a server of this branch. The disk had
  1.4–2.9 GB free while planning, and `pnpm verify` needs about 1.5 GB.

## Out of scope
- B2–B4, custom amounts, BALANCE_CAP's own copy, the app-restart and second-WebView cases, "Leave drop" (F07).
- A contract sync, `payableUntil`, `notCreditedReason`.
- Copy changes, including "You weren't charged" (Q4's answer comes first).
- Bids (F06), refresh rules (F05d), a deadline on telebirr's sheet.

## Sub-tasks
None. Planned at about 470 source lines and 600 of tests. Built at about 700 and 2,400, over the 1,500 guide: not
split, because the store, the sheet and the button are one invariant, and most of the excess is its tests.
