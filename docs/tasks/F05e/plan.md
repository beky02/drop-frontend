# F05e — plan

**Plan gate (22 Nov 2026): approved by the user.** G1: A, "reset after sign-in". G2: 3 automatic sign-ins in any
15 minutes, then the sign-in error. The approval covers X1–X5, the triage, the one review pass, F06's dependency,
the note on contract request 010 and the skill edit. No push, merge or sync.

Everything called "measured" ran on `3bde0a6` (main `1f3fed2` plus the spec), or on throwaway copies of it outside
the repo, with fake timers, a fake network, a fake socket and the mock telebirr. Nothing ran on a device.

> **Amended after the review (22 Nov 2026, the user's choice "Safe core"):** G1 A, SEC4, C4 (X3), L1 and L2 (X2) are
> undone, because the first three allowed a second payable top-up order and the timer was incomplete and regressed
> after a freeze. They go to F05f. What stays: C1, G2, SEC6, the review's token and storage fixes, S1, S2, S4, Q3, Q4,
> Q7 and L5's tests. Where the sections below differ, this note and report.md win.

## Understanding

F05d stopped a spent refresh token being replayed by signing in again on "the next 401". That 401 is about a second
away, because the failed query retries itself, so one failed refresh closes a healthy live socket and resets the
screen, and nothing limits how often (L3, SEC3). A bad 2xx undoes the rule (C1), the ticket's timer still calls a
slow token a dead network (L1), and three test gaps let each guard be removed unnoticed (S1, S2, S4). This task
fixes those, shrinks L3 as far as it can go without touching the money code, and closes F05d's record. One order and
one charge through a hand-over must hold exactly as today.

## Doc conflicts and decisions

### G1 — "spend it, defer login", with its real cost (the user's decision)

The cost that F05d's plan gate didn't state, measured on a connected live room:

1. The access token lasts 15 minutes, so every user in a room refreshes several times a drop.
2. One refresh gets no answer. 1.0 s later the query's own retry gets a 401: that is all the "defer" there is.
3. At that moment the healthy socket closes, the route remounts, and the clock, `you`, open sheets and cached user
   data go. They return only after a telebirr sign-in, a ticket, a socket and a snapshot.
4. If telebirr doesn't answer, the room has no clock for 60 s, then "We couldn't sign you in" replaces it (up to
   80 s if the exchange hangs too).
5. If another request's 401 was already on its way, the sign-in starts at once while offline, and "You're offline"
   replaces the room (SEC4; measured at 100 ms).

This contradicts design-spec §6 (a network failure in the room is C10) and §1.3 (the clock never goes away). The
contract requires the spend and the new sign-in. It says nothing about when the app hands over.

| Option | Room after one failed refresh | Money probes | Contract 0.5.0 |
| --- | --- | --- | --- |
| **A. Spend it, hand over when the sign-in answers (recommended)** | clock and socket stay while telebirr works (3 s in the probe, 60 s if silent), then one reconnect and reset | same as today | follows it |
| B. As today, with the limit | blank from 1 s until the sign-in and reconnect end | same as today | follows it |
| C. No reset for the same person (compare `Me.userId`) | never resets | **needs money-code changes** | follows it |
| D. Reuse the token (`e81543f`) | no reset if the refresh never reached the server; the same reset if it did | not probed | **forbidden**: "never retry a refresh with the same token"; a reuse revokes the session |

- A doesn't remove L3. There is still one reset per failed refresh, and a tap made during the sign-in waits for it
  and is then not sent or gets its 401 (probed: no charge, no order, no sheet).
- C was prototyped twice. As a plain refresh, a join's automatic resend charges once where today it charges nothing
  (M1). With the actions from before ended, the join's "Try again" sends nothing, because its variables hold the old
  identity (F04c K1). It would be its own task, with money review.
- D needs drop-backend to allow a replay first (a contract request).

### G2 — the limit on automatic sign-ins (the user's decision)

**Recommended: 3 in any 15 minutes (one access token's lifetime). At the fourth, the existing "We couldn't sign you
in" screen with "Try again".**

- It counts sign-ins after a spent token and after a refused refresh: the second loops without a limit too
  (measured 10 of 10, also on `e81543f`).
- The first sign-in of a page load and the user's "Try again" don't count. "Try again" doesn't clear the count.
- A normal blip needs one sign-in per 15 minutes, so only an outage or a broken session reaches the limit.

### Conflicts

| # | Sources | Decision |
| --- | --- | --- |
| X1 | design-spec §6 and §1.3 against F02d D3 ("the previous identity's socket and data go when the hand-over begins") | G1. With A, D3 still holds for a refused refresh. After a spent token the hand-over begins when the sign-in answers |
| X2 | F05d's report (L2: "idle 10 s in total") against this spec's AC 4 | Not as proposed: measured, it calls a working slow network offline (401 at 6 s, 6 s refresh, 6 s resend: aborted at 17 s, where today connects). Instead 10 s per idle stretch and 20 s idle in all |
| X3 | The contract's "retry it once after that delay" against today's immediate, unlimited resend (C4) | No resend before `Retry-After`. Each "not used" answer allows one resend. The automatic timer stays F04's follow-up |
| X4 | F05d AC 5 ("suites unchanged except two") | Re-decided by approving this plan: the tests named under "Existing tests that change" |
| X5 | The workflow's contract check (drop-backend is at 0.8.0, marked not ready) | Stay on 0.5.0 (the user's brief). `/auth/refresh` and `/auth/telebirr` are identical in both |

design-spec §8's corrections don't apply: no screen is built.

### Assumptions

- A valid session is what the app uses and stores: two non-empty token strings and a boolean `consentRequired`.
  `expiresIn` is unused and isn't checked.
- `performance.now()` is the clock for the limit and `Retry-After`, so a phone clock set back can't stretch them.
  Both reset on a reload, which signs in or restores by itself.
- `getAuthCode()` may show a prompt each time (unconfirmed until the real bridge exists).

### Triage of every finding in F05d's report

| ID | On this code | Decision |
| --- | --- | --- |
| M1, M2 | don't reproduce (merge probe) | fixed by F04c and F04d; kept by AC 6 |
| M3, M4 | don't reproduce (F04c's J3 and J4 pass; probe M4: one charge) | fixed by F04c; F05d's note corrected |
| C1 | reproduced: empty and null sent 3 times; `{}` stored | fix |
| L1 | reproduced at 7 and 9.5 s | fix |
| L2 | would appear with L1's fix | fix as X2 |
| L3 | reproduced | G1 |
| SEC3 | reproduced: 10 of 10 | fix by G2 |
| S1 | 25 s and 45 s pass all 137 lib tests | fix |
| S2 | an always-busy `pending()` passes all 137 | fix |
| S4 | a re-send after a failed refresh passes all 137 | fix |
| SEC4 | reproduced: full-screen offline | fix: only a request sent after the failure may start the sign-in |
| SEC6 | reproduced: 500, or text/plain, counted as "not used" | fix: 429 `RATE_LIMITED`, or 503 `INTERNAL` with the header, as problem+json |
| C4 | reproduced: five sends at once inside a 30 s wait | fix as X3 |
| SEC5 | reproduced with two documents on one storage | F12: needs a device to know whether telebirr restores or duplicates documents |
| C2 | reproduced: a 503 without a readable header spends | one paragraph added to contract request 010; no code |
| C5 | fixed: the test 429 carries `Retry-After` since `70b8f4d` | none |
| Q3 | no test | add |
| Q4 | two end-to-end assertions accept wrong outcomes | assert `live`, a spectator's ticket, no bearer |
| Q5 | the skill says 20 s | correct the skill (asks at the edit) and the interface's comment |
| Q6 | two copies would appear with A | one `signInAgain()` and one code exchange |
| Q7, L5 | no test | add: `pending()` never rejects; hidden and `online` during a wait |
| S5 | four stale lists of hand-over triggers | correct all four |
| S6 | F02b's plan states the old rule | mark it superseded |
| S8, M6 | F06 has F04c's note; nothing about L3 | add the note, and F05e to F06's `depends_on` |
| M5 | fixed: the comment now says a paused retry can fire late | none |
| M7 | already in F07's notes | none |
| SEC9 | fixed by F04c (`Acting`; probe: no poll after a hand-over) | none |
| L4, N2, SEC7 | device and bridge questions | F12, and F02b's bridge follow-up |
| C7 | fewer sign-ins with G2; carrier NAT remains | F12 |
| C8 | contract drift | out: X5 |
| N1, N4 | a spent token's request cost | accepted with G1 |

## Design

Contract operations: `POST /auth/refresh`, `POST /auth/telebirr`, `POST /live/ticket`, all already called. No new
call, query key, mock field, idempotency key, amount, string or route.

**`apps/miniapp/src/lib/session.ts`**

- One guard for "is a session", used by the stored value, the refresh and the exchange. It runs before anything
  changes, so a bad 2xx leaves the token spent and unstored. A bad exchange is the "failed" sign-in error.
- "Not used" reads the response's status and media type as well as the problem. It stores the token again and
  notes the time before which no refresh is sent; until then a 401 comes back as it is.
- A count of failed refreshes, read before each send: a 401 for a request sent before the failure comes back
  without starting a sign-in (SEC4). One that arrives during the refresh still shares it.
- `signInAgain()` after a spent token (A):
  - It doesn't publish `signing-in` or hand over first. `pending()` covers it, so requests wait.
  - A session → `adopt(…, "new")`: the hand-over, in one publish. Waiting requests get their 401 (D9, E6).
  - No answer from the exchange → the screen stays and the token stays spent; a later 401 tries again, counted. The
    request that waited fails NETWORK, as after a refresh without an answer (C10 / G3).
  - No bridge → anonymous. Declined, refused or 60 s without a code → hand over and show the sign-in error.
- The limit is checked before every automatic sign-in: over it → hand over, clear, the sign-in error.
- A refused refresh still hands over first.

**`packages/live/src/client.ts`:** the ticket's timer runs in 1 s steps and doesn't count a step that ends during
session work. It waits for that work, then starts a fresh 10 s. It aborts at 10 s idle in a row or 20 s idle in all.
Without work it is exactly 10 s, as today. `close()` and a settled attempt leave no timer.

**Unchanged:** `acting-as.ts`, `live.tsx`'s rebuild, `query-client.ts`, `SessionGate`'s key and all money code. They
follow `identity`, which still changes once per hand-over.

| Answer | What the user gets |
| --- | --- |
| refresh: NETWORK or 20 s | the request fails NETWORK (G3 / C10); the token is spent |
| refresh: 5xx, 422, a bad 2xx, an unrecognised 429 or 503 | the request's own 401; the token is spent |
| refresh: 429 or 503 "not used" | the request's own 401; resend allowed after `Retry-After` |
| refresh: 401 | hand over, then sign in (counted) |
| next 401 after a spent token | sign in (counted) with the room in place, then hand over (G1 A) |
| over the limit | the existing sign-in error with "Try again" |

## Screens and states

No new state or copy, so no screenshots (`touches_ui: false`).

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| live room | any `useLiveDrop` screen | stays `live` during the deferred sign-in | token-wait: `getAuthCode` held 3 s | none |
| G1 | the same | `connecting` for the reconnect after the hand-over | token-wait: the sign-in answers | none |
| C10 / G3 | the same | `offline` after a real ticket timeout | token-wait: a hung ticket | none |
| sign-in error | any route | "failed" at the limit, or 60 s without a code | session-gate, token-wait | none |
| G3 | any route | "offline" when the first sign-in's exchange gets no answer | token-wait (existing) | none |

## Files

| File | Why |
| --- | --- |
| `apps/miniapp/src/lib/session.ts`, `session.test.ts` | C1, G1, G2, SEC4, SEC6, C4, Q3, Q6, Q7, S4 |
| `apps/miniapp/src/lib/token-wait.test.tsx` | L3, S1, S2, Q4 through the app |
| `apps/miniapp/src/lib/session-gate.test.tsx` | the limit's screen; S1's 60 s |
| `apps/miniapp/src/lib/identity.test.tsx` | A: the previous balance never renders for the next identity |
| `apps/miniapp/src/features/locale/locale.test.tsx` | A: F02e's consent rule without a `signing-in` publish |
| `apps/miniapp/src/features/topup/refresh-handover.test.tsx` (new) | the merge probe's money cases as regression tests |
| `packages/live/src/client.ts`, `client.test.ts`, `README.md` | L1, L2 |
| `packages/live/src/react.test.tsx` | L5 (added while implementing: `hidden` and `online` need jsdom, and `client.test.ts` runs in Node) |
| `apps/miniapp/src/lib/live.tsx`, `README.md` | comments and docs of the triggers (S5) |
| `.claude/skills/frontend-patterns/SKILL.md` | Q5, S5, the limit |
| `docs/contract-requests/010-server-time-on-rest.md` | C2 |
| `docs/tasks/F02b/plan.md` | S6 |
| `docs/tasks/F06/spec.md` | depends on F05e; a tap during the deferred sign-in |
| `docs/tasks/F12/spec.md` | SEC5, L4, C7 |
| `docs/tasks/F05d/{spec,report}.md`, `docs/tasks/F05e/*`, `docs/tasks/README.md` | status and records |

**Existing tests that change** (prototype of A with C1, the limit, SEC4, SEC6 and C4):

- "a refresh answered 429 / 503 … keeps the session and the token": the second send waits for `Retry-After` (X3).
- "a request made as the spent token's sign-in begins waits for it": there is no `signing-in` publish. The request
  waits and gets its own 401 (E6).
- By intent: the `a bare 500` rows get their assertions back (S4), the bounds become literals (S1), two assertions
  tighten (Q4).
- The other mini-app tests and all 138 live tests passed on the prototype. Playwright and the build weren't run.

## Acceptance criteria → tests

Each is written first, seen failing on this code, and broken once after it is green. Guards that already hold
(money) are proven by the mutation only.

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `token-wait` › "a spent token's sign-in keeps the room live until it answers, then hands over once" | 3 s code: the same socket and clock until 3 s, then one new identity |
| 1 | `token-wait` › "a silent telebirr keeps the room until 60 s, then the sign-in error" | live at 59,999 ms |
| 1 | `token-wait` › "a 401 already on its way starts no sign-in" | SEC4: zero codes, still live |
| 1 | `identity` › "a spent token's hand-over never renders the previous balance" | F02d |
| 1 | `locale` › "consent pending for the previous identity isn't the next one's after a spent token" | F02e |
| 2 | `session` › it.each "ten failed refreshes: three automatic sign-ins (%s)" | no answer, and refused |
| 2 | `session` › "the limit is a sliding 15 minutes; Try again is the user's and doesn't clear it" | 899,999 and 900,000 ms |
| 2 | `session-gate` › "at the limit the sign-in error shows with Try again" | the screen |
| 3 | `session` › it.each "a refresh answered 2xx %s spends the token and stores nothing" | 204, empty, null, `{}`, wrong types; then a reload |
| 3 | `session` › it.each "an exchange answered 2xx %s is the sign-in error" | nothing stored |
| 3 | `session` › it.each "only the contract's answers leave a token unused (%s)"; "never resent before Retry-After" | SEC6, C4 |
| 3 | `session` › "a spent token's failed sign-in stores nothing and has no token"; "pending() never rejects" | Q3, Q7 |
| 4 | `client` › it.each "session work that ends at %i ms, then 4 s of network, connects" | 1, 7, 9.5, 9.999, 10.5, 13 s |
| 4 | `client` › "a slow 401, refresh and resend connects"; "20 s idle in all ends an attempt" | X2 |
| 4 | `react` › "hidden, then online, during a session wait: one attempt, and it connects"; "hidden for 30 s during a session wait …" | L5 |
| 4 | `token-wait` › "a hung ticket is abandoned at 10 s through the app" | S2: not at 9,999 ms; yes at 10,000 |
| 5 | `token-wait`, `session-gate` › the bound tests with 19,999 / 20,000 and 59,999 / 60,000 | S1 |
| 5 | `session` › "a refresh answered %s: … spent" | S4: sends, code, no resend |
| 6 | `refresh-handover` › "a top-up, a blip during %s: one order, one sheet"; "a join waiting out a 429 isn't resent for the next identity"; "a committed join whose answer was lost: one key, one charge" | M2, M1, M4 |
| 6 | `refresh-handover` › it.each "a %s tapped during the deferred sign-in charges and orders nothing" | join, top-up |
| 6 | the existing D9, E6 and F05c teardown tests | unchanged |
| 7 | the triage table; F05d's spec and the README row | every ID has a row |
| 8 | `pnpm verify` | summary and size-limit figures in report.md |

F05d's criteria afterwards: 1 met (S1), 2 met (C1, SEC6), 3 met as re-decided by X2, 4 met (AC 6), 5 re-decided by
X4. F05d then becomes `done`, "resolved by F05e". If one isn't met it stays `blocked`, with that reason.

## Risks

- **Money:** A delays the identity change, so a tap can land during the sign-in. `getToken` returns the old token
  after the hand-over and `Acting` stops what follows. Both cases are probed and become tests. No money file changes.
- **Live and clock:** the socket outlives the access token until the hand-over, as it does today until the next
  ticket. No clock maths. The step timer runs only while a ticket is in flight.
- **Privacy and security:** during a deferred sign-in the same screen keeps showing the data it already showed. The
  next identity's token reaches no earlier request. No token or code is logged.
- **Behaviour:** a tap during the sign-in can spin for up to 80 s (F06's note). A slow ticket can now take up to
  20 s of idle time before `offline`, only when session work came in between.
- **Accessibility:** focus still falls to the page on the remount (F12's existing note); it now happens once, later.
- **Bundle:** no dependency. Not measured yet; the baseline is F05d's figures and F04c's 259.89 kB for `/drop`.

## Out of scope

A contract sync. Option C or D. F04e (A2's aborted resend included). The automatic resend after `Retry-After`, the
login's 503 included. The bridge itself. Timeouts for other requests. F06's screens and copy.

## Sub-tasks

None: one area, about 150 lines of code and 600 of tests and docs.

## Steps and review

1. C1, SEC6, C4, S4 in the session: tests, then code.
2. G2 and SEC4.
3. G1 with the money, identity and locale tests.
4. L1, L2, S1, S2, L5, Q4.
5. Docs and triage records, then `pnpm verify`.
6. **One review pass**, in parallel: spec, quality, money, live-clock, security, contract, perf (the panel the
   flags and the diff require). No re-review for a fix: each is shown red then green, then one final
   `pnpm verify`. The report says which fixes nobody re-reviewed.
