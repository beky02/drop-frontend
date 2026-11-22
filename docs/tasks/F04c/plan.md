# F04c — plan

**Plan gate (22 Nov 2026): approved** as written, the three visible changes included. The user's other answer: fix on
contract 0.5.0; the sync stays its own change, from drop-backend's main.

## Conflicts found by the review (22 Nov 2026, awaiting the user)
- **K2, K3** add regressions (report R1, R2, R8, R13), and "Stale label: no second order" under Risks is false. "Stuck
  busy … as today" is false too: on main Back frees the button.
- **K3's 404 release** forgets another identity's payable order (R3).
- **K4 and T3** ("a top-up already sent carries on") contradict AC 3 and the approved "nothing new opens" (R6).
- **Rule 7** contradicts two of F04b's behaviours and their tests: a 404 on "Check again" creates an order, and a PAID
  on it joins at once (R1, R7).
- **"Nothing here needs the sync"** is false against drop-backend's unmerged 0.7.0: FAILED and EXPIRED aren't final (R9).

## Understanding
A TanStack mutation and an async handler both outlive the screen that started them. F02d and F02e protect each HTTP
attempt, not the tap: a resend or a continuation is a new attempt, and it speaks for whoever holds the session then.
The top-up's order is stored by a per-call callback after its last poll, which never runs once the screen is gone.
The fix gives each action the identity of the render that was tapped, stores the order in the action itself, shares
"a top-up is running" through the QueryClient, and stops a departed screen's handler at each await.

Measured through the real Detail screen, session, hooks and MSW on an export of main, then on a throwaway prototype
of this plan (TypeScript clean):

| # | Path | Main | Prototype |
| --- | --- | --- | --- |
| J1 | join waits out a 429, hand-over | charged as the next identity | not sent |
| J2 | join resend paused while hidden, hand-over | sent again as the next identity | not sent |
| J3 | re-join after the top-up gets a 401 | key lost | key kept |
| J4 | join charged, its resend gets a 401 | "We couldn't add you" | "couldn't confirm", key kept |
| T1 | hand-over while polling | order forgotten, polled on | order kept, polling stops |
| T2 | Back while polling | order forgotten | order kept, button busy |
| T3 | Back while the order is being created | second create | one create |
| T4 | reload with telebirr's sheet open | order forgotten | "Check again" |
| T5 | order answered after a hand-over | sheet opens for the previous identity's order | no sheet |
| T6 | "Check again" answers PAID after a hand-over | joins | doesn't join |
| T7 | "Check again" answers PAID after Back | joins by itself | doesn't join |
| T8 | Back during the wallet check | order and sheet open later | neither |

J1 and T1 are the review's M1 and M2, T2 is its Back variant, J3 and J4 are M3 and M4. The other seven were found
while planning.

## Doc conflicts and decisions
Conflicts:
- **F02e and frontend-patterns** say "a tap is its identity's". It is false on main; both are corrected.
- **F07's note (from F02d/F02e)** says to clear the pending order on any 4xx but 429. A 401 or 403 says nothing about
  the order, so that would allow a second payment. Corrected to **404 only**.
- **`query-client.ts`** says a locked write can't fire later. A retry pauses while the page is hidden whatever the
  network mode. The comment is corrected.
- **F04b decision 4** clears the join's key on every coded refusal. The contract runs the session and consent checks
  before the replay, so a 401 or 403 says nothing about an earlier attempt with that key (K5).
- **Contract:** our copy is 0.5.0; drop-backend's checkout is 0.7.0 on its unmerged `task/B09`. Nothing here needs
  the sync; its 404 "no such order of this user" matches K3. The user chose 0.5.0 at the plan gate.

Decisions:
- **K1 — the render's identity goes with the action.** `useActingAs(session)` gives the rendered identity. Each
  write puts it in its variables and passes its per-request middleware. That middleware runs after the token is
  taken and refuses to send if the identity moved, so a request that passes carries that identity's token, and D9
  already covers it from there. "Try again" reuses the variables.
- **K2 — one top-up at a time, per app.** The mutation has a key and `useIsMutating` gives the busy state, so a
  remounted page stays busy while an earlier one creates, waits for the sheet or polls.
- **K3 — the order is stored by the action.**
  - Set after the create, before `pay()`. An order answered after a hand-over is not stored and opens no sheet: it
    can't be paid.
  - Cleared on PAID, FAILED, EXPIRED, or a cancelled sheet after its poll (F04b G3); "Check again" also clears on a
    404. A cancelled sheet releases only while the tap's identity still holds the session: otherwise its poll may
    never have been sent (found while breaking the guards).
  - Polling stops at a hand-over and keeps the order.
  - Refused storage falls back to memory, which lasts until a reload.
- **K4 — a screen that is gone starts nothing new.** `topUpAndJoin` stops after each await once unmounted or handed
  over. A top-up already sent carries on (Back). Its PAID then shows as balance, and the user taps "Pay" (same key).
- **K5 — unknown stays unknown.**
  - The key is also kept on 401 and 403 (`UNAUTHENTICATED`, `CONSENT_REQUIRED`, `FORBIDDEN`): keys are per user and
    a repeat is always safe.
  - `UNAUTHENTICATED` shows the existing "We couldn't confirm that you joined…" with Try again and the price.
  - `FORBIDDEN` does so only when an earlier attempt of the same action got no answer. `CONSENT_REQUIRED` still
    goes to A1.
- **K6 — consent belongs to its identity:** a late 204 doesn't mark the next identity consented.
- **K7 — no copy, no new state, no contract or package API change.**

What the user will see differently (for approval):
- After a hand-over mid-action the page is back at "Join drop · ETB 10" with the key kept. Nothing joins by itself
  and no message says so (copy would be F07's).
- After Back during a top-up nothing new opens or joins; on return the button is busy until that top-up ends.
- A 401 on a join reads "couldn't confirm" rather than "couldn't add you".

## Design
- `apps/miniapp/src/lib/acting-as.ts`: `actingAs(session, identity)` → `{ current(), middleware }`,
  `useActingAs(session)`.
- The six write hooks put `as` in their variables and pass `as.middleware`.
- `use-topup.ts`: `runTopup` takes `as` and `pending` (K1, K3); `useTopup` takes `pending` and returns `running` (K2),
  and `isRunning()` for the tap itself, which can come before the render that shows it busy.
- `detail-screen.tsx`: passes the session and store; `running` in the busy state; the `here()` checks (K4).
- `use-join.ts`, `join-view.ts`: K5. `pending-topup.ts`: the memory fallback, and `release(orderId)`, so a late answer
  about one order can't forget a newer one.
- Amounts, formatting and fee code are untouched. Keys are created where they are today.

## Screens and states
Existing only: A3, A4, A4b (busy, "Check again"), the generic join error. The component tests record them; Playwright
re-runs the existing screens.

## Files
| File (`apps/miniapp/src/` unless rooted) | Why |
| --- | --- |
| `lib/acting-as.ts`, `lib/acting-as.test.tsx` (new) | K1, and K6 and the other writes through their hooks (one suite, not an edit to each feature's) |
| `features/join/{use-join,join-view}.ts` | K1, K5 |
| `features/topup/{use-topup,pending-topup}.ts` and their tests | K1–K3 |
| `features/drop/detail-screen.tsx` | K2, K4 |
| `features/home/use-home.ts`, `features/join/use-sms-reminders.ts`, `features/locale/use-change-locale.ts`, `features/welcome/use-accept-consent.ts` | K1, K6 |
| `features/join/money-actions.test.tsx` (new), `test/detail.tsx` (`leave`, `back`, `strict`), `test/app.ts` (`revocableSession`) | the 12 paths |
| `packages/api/src/query-client.ts`, `packages/api/README.md` | the false comment and its README row (words only) |
| `features/README.md`, `lib/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the rule for every write |
| `docs/tasks/{F06,F07}/spec.md`, `docs/tasks/{F02e,F04b}/report.md` | the bid and return notes, the corrected claims |
| `docs/tasks/F04c/*`, `docs/tasks/README.md` | the task's files and status |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `money-actions.test.tsx` › "J1 a join waiting out a 429 is never sent for the next identity"; "J2 a join resend paused while hidden is never sent for the next identity"; "T1 a hand-over while polling keeps the order, stops polling, and the next tap only checks it"; "T5 an order answered after a hand-over opens no sheet and isn't kept"; "T10 a hand-over while telebirr's sheet is open: the order is kept and never polled for the next identity"; "T6 Check again that answers PAID after a hand-over doesn't join" | every request's bearer and count, the balance, the sheet count |
| 1 | `acting-as.test.tsx` › the two `actingAs` tests; "%s: a tap on the previous identity's screen sends nothing" (join, both switches, consent, language); "%s: a resend after a 429 never goes out for the next identity"; "consent: a 204 that lands after a hand-over doesn't mark the next identity consented" | a write whose identity moved isn't sent; a late 204 marks nobody |
| 2 | T1, "T2 Back while polling: the order is kept, the button busy, then Pay joins with the first key"; "T3 Back while the order is being created: the button stays busy, one create, one sheet"; "T4 a reload while telebirr's sheet is open: Check again, one order, no second sheet"; `use-topup.test.ts` › "runTopup keeps the order telebirr may pay (F04c K1, K3)"; `pending-topup.test.ts` › "without storage (or one that throws) the order is kept until a reload, and nothing throws (F04c K3)"; "T11 Check again that still says PENDING keeps the order, for every tap after it"; "T12 a tap that beats the render showing another top-up running starts none"; "T13 Check again answered %s keeps the order"; "T14 Check again without an answer keeps the order"; "T15 Check again that answers %s releases the order"; "T16 a 404 releases the order, also when its screen is gone" | one create, one sheet, each release rule |
| 3 | T6, "T7 Check again that answers PAID after Back doesn't join by itself"; "T8 %s during the wallet check opens no order or sheet later"; "T9 Check again that answers PAID before a hand-over is rendered doesn't start the join"; "T17 under StrictMode's double mount the top-up still runs and joins" | no join, order or sheet after leaving |
| 4 | "J3 a re-join that 401s after the top-up keeps its key: nothing joins by itself, the next tap sends it"; "J4 a join that was charged and whose resend gets %s: couldn't confirm, the same key, one charge"; "J5 a first answer of 401 says couldn't confirm, with the price, and keeps the key"; "J6 a first answer of 403 FORBIDDEN is still a refusal, and keeps the key"; "J7 403 CONSENT_REQUIRED after a lost answer goes to A1 and keeps the key"; "J8 403 on Try again after an answer without a code: still couldn't confirm" | the key, the copy, one charge |
| 5 | all existing suites | unchanged but the one below |
| 6 | `pnpm verify` | the gate |

**The existing test that changes** (measured: 1 of the mini-app's 229): `pending-topup.test.ts` › "without storage
(or one that throws) nothing is kept and nothing throws". It asserts that refused storage keeps nothing; with K3 the
order is kept in memory until a reload. Playwright wasn't run on the prototype.

While implementing, the first suite of `use-topup.test.ts` needed the two new required arguments (`as`, `pending`) in
its shared setup and in the two cases that don't use it. No assertion or title changed.

Tests use literals (amounts, counts), each is seen failing on main first, and each guard is broken alone afterwards.
The reviewers are asked to write their own breaks, not to trust that list.

## Risks
- **Money, still open after this task:**
  - an app restart that loses sessionStorage, or a second WebView, can't see a pending order (F07);
  - "cancelled means no PIN was taken" is still trusted (F04b G3);
  - the server stays the only guard against two orders from two devices.
- **Stuck busy:** a telebirr sheet that never answers keeps the button busy until a reload, as today. After the
  reload the order is checked.
- **Stale label:** after Back during a create, A4b can still read "Top up" while the tap only checks the kept order.
  No second order.
- **Security:** a refused request sends nothing and logs nothing.
- **Bundle:** a few hundred bytes; recorded.

## Out of scope
As the spec's Out list.

## Sub-tasks
None (≈ 700 lines, mostly tests): the rules must be reviewed together.

## Steps
1. The failing money tests and the harness.
2. K1 and the six writes, K6.
3. K2–K4.
4. K5.
5. Docs, self-review, `pnpm verify`, the panel (spec, quality, money, security, contract, perf). A blocker's fix
   goes back to the reviewer who raised it. The merge is offered only after money and security pass.
