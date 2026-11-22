# F04c — plan

**Plan gate (22 Nov 2026): approved**, then **revised at the user's decision "Yes, split"** after the review of
`cf097ca`: the identity and join fixes stay, the top-up half is F04d. The other gate answer stands: fix on contract
0.5.0, no sync here. The first plan is at `091adca`.

## Understanding
A TanStack mutation and an async handler both outlive the screen that started them. F02d and F02e protect each HTTP
attempt, not the tap: a resend or a continuation is a new attempt, and it speaks for whoever holds the session then.
The fix gives each action the identity of the render that was tapped, stops a departed screen's handler before it
orders or joins, ignores a previous identity's late answers, and stores "may have charged" with the join's key.

Reproduced on main through the real Detail screen, session, hooks and MSW:

| # | Path | Main | After F04c |
| --- | --- | --- | --- |
| J1 | join waits out a 429, hand-over | charged as the next identity | not sent |
| J2 | join resend paused while hidden, hand-over | sent again as the next identity | not sent |
| J3 | re-join after the top-up gets a 401 | key lost | key kept |
| J4 | join charged, its resend gets a 401 or 403 | "We couldn't add you" | "couldn't confirm", key kept |
| J9 | join charged, Back or reload, the new tap gets a 403 | "We couldn't add you" | "couldn't confirm", key kept |
| T5 | order answered after a hand-over | sheet opens for the previous identity's order | no sheet |
| T6 | "Check again" answers PAID after a hand-over | joins | doesn't join |
| T7 | "Check again" answers PAID after Back | joins by itself | doesn't join |
| T8 | Back during the wallet check | order and sheet open later | neither |

The double top-up paths (T1–T4) stay as on main until F04d.

## Doc conflicts and decisions
Conflicts:
- **F02e and frontend-patterns** said "a tap is its identity's". It is false on main; corrected.
- **F07's note** said to clear the pending order on any 4xx but 429; corrected to 404 only.
- **`query-client.ts`** said a locked write can't fire later; a retry pauses while hidden. Corrected.
- **F04b decision 4** clears the join's key on every coded refusal. The contract runs the session and consent checks
  before the replay, so a 401 or 403 says nothing about an earlier attempt with that key (K5).
- **Found by the review, now F04d's:** rule 7 against two of F04b's behaviours, K4 against "no sheet after Back", and
  0.7.0's "FAILED and EXPIRED can still become PAID".

Decisions:
- **K1 — the render's identity goes with the action.** Each write puts `useActingAs(session)` in its variables and
  passes its middleware, which runs after the token is taken and doesn't send if the identity moved. The top-up's
  create, sheet and polls follow it.
- **K4 — a handler whose screen is gone goes no further.** `topUpAndJoin` returns after the check and after the
  wallet read when unmounted or handed over. What the check said about the kept order is still recorded, as on main.
- **K5 — unknown stays unknown.**
  - The key is also kept on 401 and 403. `UNAUTHENTICATED` shows "couldn't confirm".
  - The key's store also keeps every open send: its id is written as the request leaves and removed by that send's
    own coded answer or the contract's busy 503 (round 2: keeping only the last one left marks stuck and hid
    refusals).
  - While a send is open, a 403 `FORBIDDEN` reads as unknown and a refusal, a 422 included, doesn't clear the key. A
    200/201 of the identity on screen ends them all; a previous identity's ends the key only if no other send is open.
    A first 403, or one after only 409s, 429s or busy 503s, is still a refusal.
- **K6 — late answers belong to their identity:** a consent 204, a `CONSENT_REQUIRED` and a language answer that land
  after a hand-over change nothing for the next identity.
- **K7 — no copy, no new state, no contract or package API change.**
- **K2, K3 are out (F04d).** The top-up's store and its per-screen busy state are main's, unchanged.

What the user will see differently (approved at the first gate):
- After a hand-over mid-action the page is back at "Join drop · ETB 10"; nothing joins by itself.
- After Back, a top-up check or wallet read doesn't go on to order or join.
- A 401, or a 403 after a send that may have charged, reads "couldn't confirm" rather than "couldn't add you".

## Design
- `lib/acting-as.ts`; the six write hooks put `as` in their variables.
- `use-topup.ts`: main's, plus `as` on the create, before the sheet and on each poll and check.
- `detail-screen.tsx`: main's, plus the session, `as` and the `here()` checks, and two rules K4 makes necessary (round
  2): a PAID check refreshes the wallet even when its screen is gone, and a "Check again" whose order was released
  meanwhile only shows the priced button.
- `join-key.ts`: `openSends`, `markSent`, `unmarkSent`, next to the key (`drop.join.sent.<dropId>`). The key's own format is
  unchanged.
- `use-join.ts`, `join-view.ts`: K5. `lib/query-client.ts`, `use-change-locale.ts`: K6.

## Screens and states
Existing only: A3, A4, A4b, the generic join error. The component tests record them; Playwright re-runs the screens.

## Files
| File (`apps/miniapp/src/` unless rooted) | Why |
| --- | --- |
| `lib/acting-as.ts`, `lib/acting-as.test.tsx` (new) | K1, K6 through the hooks |
| `features/join/{use-join,join-view,join-key}.ts` | K1, K5 |
| `features/topup/use-topup.ts`, its test | K1 |
| `features/drop/detail-screen.tsx` | K1, K4 |
| `features/home/use-home.ts`, `features/join/use-sms-reminders.ts` | K1 |
| `features/locale/use-change-locale.ts`, `features/welcome/use-accept-consent.ts`, `lib/query-client.ts` | K1, K6 |
| `features/join/money-actions.test.tsx` (new), `test/{app.ts,detail.tsx}` | the paths |
| `packages/api/src/query-client.ts`, `packages/api/README.md` | words only |
| `features/README.md`, `lib/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the rule for every write |
| `docs/tasks/{F06,F07}/spec.md`, `docs/tasks/{F02d,F02e,F04b}/report.md` | notes, F07 now depends on F04d, corrected claims |
| `docs/tasks/F04c/*`, `docs/tasks/F04d/spec.md`, `docs/tasks/README.md` | the split |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `money-actions.test.tsx` J1, J2, T1, T5, T6, T10; `acting-as.test.tsx`; `use-topup.test.ts` › "runTopup speaks only for the tap's identity (F04c K1)" | every request's bearer and count, the sheet count |
| 2 | `acting-as.test.tsx` › the late-answer tests; `money-actions.test.tsx` J11 | what the next identity has afterwards |
| 3 | T6, T7, T8, T9, T17, T18, T19 | no join, order or sheet, and no unpriced button left that can pay |
| 4 | J3–J22 | the key, the copy, one charge |
| 5 | all existing suites; T11, T13–T16; the 34 probes on main and here | compared failure by failure |
| 6 | `pnpm verify` | the gate |

`use-topup.test.ts`'s setup gains the required `as` argument; no existing assertion changes. The tests of K2 and K3
(T2–T4, T12, the store's) move to F04d with that behaviour; they are at `cf097ca`.

## Risks
- **Money, still open after this task:** the double top-up, the unpriced "Check again", late-paid FAILED orders
  (all F04d). Main has each of them.
- **Join:** keys are per drop, so the next identity's own success clears the previous one's key (no second charge by
  the contract; F04d).
- **Security:** a refused request sends nothing and logs nothing. The new stored value is a random id.
- **Bundle:** under 1 kB; recorded.

## Out of scope
As the spec's Out list.

## Sub-tasks
F04d (split from this task).

## Steps
1. Return K2 and K3 to main's behaviour.
2. K5 across taps, test first.
3. K6's late answers, test first; the weak tests.
4. Docs, `pnpm verify`, the probes against main, the re-reviews. The merge is offered only after money and security
   pass.
