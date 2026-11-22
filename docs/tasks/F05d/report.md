# F05d — report

**Later (22 Nov 2026): merged while blocked, then partly fixed by F05e. See spec.md's last note and
[F05e's report](../F05e/report.md); L1 and L3 are in F05f.**

**BLOCKED, do not merge (22 Nov 2026).** Six of the seven reviewers failed this branch, and two blockers exist on main
too. The gate and "Tests proven" below are true as run, and not enough: see "Review findings".

## Review brief
- **Diff:** `git diff task/F05c-live-close...HEAD`. F05c isn't merged, so don't review `main...HEAD`.
- **Bounds (H1, `session.ts`):** refresh and exchange 20 s, then NETWORK; `getAuthCode` 60 s, then the sign-in error.
  `within()` races and aborts.
- **Spent refresh token (H2, `session.ts`):** out of storage when sent. Back only with a new session, a 429 or a 503
  with `Retry-After`. Otherwise the next 401 signs in (a hand-over). It replaces F02b's rule, which reused the token.
- **Session wait (H3, H4):** `waitForSession` in `packages/live/src/client.ts`, wired to `session.pending()` in
  `live.tsx`: when the ticket's 10 s fire during session work, wait, then a fresh 10 s.
- **The user's decisions:** "spend it, defer login", 60 s for `getAuthCode`, and the plan approved.
- **Risk:** a token replayed or lost, a join sent for the next identity, a timer outliving teardown, more telebirr
  sign-ins.
- **Not done:** timeouts for other requests, the 429/503 automatic retry, `loadBridge`, the real bridge.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Gate before the review | PASS | `pnpm verify` |
| Unit tests | 1,571 passed: api 425, ui 427, miniapp 249, core-ts 140 (the golden CSVs), live 138, root 113, config 47, i18n 17, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright | 401 passed: live 14, static 165, dev 2, stories 220 | `pnpm e2e` |
| size-limit (gzip, first load) | `/` 255.27 kB (F05c 255.01), `/drop` 259.37 kB (F05c 259.11), `/welcome` 246.37 kB (F05c 246.11), every other route 242.35–242.53 kB, of 300 kB | `size-limit` |
| stderr | five "not wrapped in act" warnings, the same as in F05c's run (identity and Sheet tests) | |

## Self-review
- **Server is right:** nothing optimistic. A failed refresh fails the request as before.
- **Money:** no amounts touched. A join whose refresh got no answer isn't sent for the next sign-in (tested).
- **Clock:** no clock maths. The new timers are timeouts.
- **Idempotency:** re-sends keep their key; nothing new is re-sent.
- **New values:** `refreshSpent` is set before the send, reset by `adopt` or an answer that didn't use the token, and
  read by `write` and `refresh`. `pending()` is read only through `createAppLive`.
- **Async tests:** fake timers to the bound − 1 ms, then the bound; MSW tests wait for the request or the snapshot.
- **Static export, boundaries:** client-only; `packages/live` gets the wait as an option and imports nothing new.
- **Privacy:** no token or code is logged; `TelebirrError` carries its reason only.
- **Copy and screens:** none; existing states.
- **Docs:** the READMEs, frontend-patterns, contract request 001, F12 and the plan match the code.

## Tests proven
Each break was applied alone to the final code with Vitest's disk cache off, seen failing, and restored.

| What was broken | Failing tests |
| --- | --- |
| `getAuthCode` / the exchange / the refresh unbounded | 2 / 2 / 1 |
| `within`: abort only, no race / race only, no abort / timer never cleared | 5 / 3 / 1 |
| The token never spent / left in storage while sent | 8 / 8 |
| `write` ignores the spent flag | 1 |
| No sign-in for a spent token / `adopt` keeps it spent | 7 / 2 |
| 429 counts as used / 503 with `Retry-After` counts as used / any 429 or 503 counts as unused | 2 / 1 / 2 |
| An unused token not stored again / stored without the consent flag | 3 / 1 |
| `getToken` doesn't wait / D9 removed | 6 / 12 |
| `pending()` always null / the app doesn't wire the wait | 2 / 2 |
| The client never waits / never re-arms / aborts right after the wait / re-arms only on resolve | 5 / 2 / 4 / 1 |
| No `settled` guard / no `aborted` guard | 1 / 1 |

A reset of the flag in `clear()` changed nothing observable and was removed.

**Outside Vitest (one-off, not committed):** the real session, API client and live client on real timers with a fake
network, telebirr and socket. Before this task all six cases of the plan's table failed as listed there. On the final
code: 1a and 1b end in the sign-in error at 60 and 20 s, 1c is live on a new sign-in at 21.5 s, 2a and 2b are live at
13.0 and 12.0 s with no `offline`, and case 3 sends the refresh token once.

## Acceptance criteria
| AC | Status | Why |
| --- | --- | --- |
| 1 | WEAK | The bounds work, but no test pins 20 s and 60 s (S1) |
| 2 | NOT MET | A 2xx without a session body un-spends the token, which is then sent again (C1) |
| 3 | NOT MET | A token that arrives at about 7–10 s still shows `offline` (L1); the idle 10 s is unpinned through the app (S2) |
| 4 | NOT MET | An automatic join resend crosses a hand-over and is charged (M1) |
| 5 | NOT MET | The gate passes, but the rewritten `a bare 500` test lost assertions beyond the superseded rule (S4) |

## Reproduced on main `f791860`
An export of main, run by the author through `renderDetail` with the real session and MSW (one mock account, so "next
user" means the new sign-in's token and identity):

| Case | Steps | Result |
| --- | --- | --- |
| A | Pay, 429 with `Retry-After: 1`, a refused refresh during the wait | resend with `mock-access-2` at identity 1: 201, 1000 santim charged |
| B | Top up, a refused refresh while polling, tap again | no stored order; 2 orders, 2 telebirr sheets |
| C | Top up, unmount (Back) while polling, open again, tap | no hand-over; no stored order; 2 orders, 2 telebirr sheets |

Origins: A is the join's automatic resend (F04b, `1510a5f`), which F02d D9 and F02e E6 don't cover because they check
each attempt rather than the tap. B is reached through F02e's keyed remount (`7fe3d8d`). C is F04b (`2080998`): the
order is stored in `mutate()`'s per-call callback after the last poll, which doesn't run once unmounted.

## Review findings
Panel: perf PASS; spec, quality, money, live-clock, security and contract FAIL. **Nothing below is fixed yet.**
Reviewer IDs: C contract, L live-clock, M money, P/N perf, Q quality, S spec, SEC security.

| ID | Also raised as | Severity | Summary | Proposed fix |
| --- | --- | --- | --- | --- |
| M1 | SEC1 | BLOCKER, also on main | An automatic resend runs as the next identity: join charged | Bind each action to the identity at the tap; refuse at send time; every retrying write |
| M2 | | BLOCKER, also on main | A top-up interrupted by unmount loses its order: second payment | Store the order after create, before `pay()`; clear on a terminal answer; nothing continues for a changed identity |
| M3 | | MAJOR | The re-join after a top-up loses its key on a 401 and drops silently | Keep the key; give the step back, never auto-send |
| M4 | | MAJOR | A committed join whose resend gets 401 is reported as refused | An unknown outcome stays unknown and keeps its key |
| C1 | SEC2, Q1 | MAJOR | An empty, null or malformed 2xx replays the refresh token | Validate the session before `adopt` changes anything |
| L1 | S3, P1, Q2 | MAJOR | Work ending just before 10 s counts as network silence | Count down only while the session is idle (1 s slices) |
| S1 | | MAJOR | No test pins the 20 s and 60 s values | Literal assertions |
| S2 | | MAJOR | An always-busy `pending()` passes every test | A hung ticket through the app: abandoned at 10 s |
| S4 | | MAJOR | The rewritten 500 test no longer catches a re-send | Restore the sends and code assertions |
| L2 | N3 | MINOR | A hung ticket is extended by unrelated session work | Cap idle time at 10 s in total; document work + 10 s in the spec and README |
| SEC3 | P2 | MINOR, decision | Deferred login can loop: about 24 sign-ins a minute in an outage | Limit automatic sign-ins; put to the user with "defer login" |
| SEC4 | | MINOR | A 401 already in flight starts the deferred login while offline | Only a request sent after the failure may start it |
| SEC5 | C6, SEC8 | MINOR | A restored or duplicated document can replay the token | Compare with storage before send and write; F12 |
| SEC6 | C3 | MINOR | "Not used" ignores the status and media type | Require 429, or 503 with `Retry-After`, as problem+json |
| C2 | | MINOR | Cross-origin, `Retry-After` is unreadable, so a busy 503 spends the token | Amend contract request 010 |
| C4 | | MINOR | A kept token is resent at once and without limit | Record exactly under F04's follow-up, login's 429 too |
| C5 | | MINOR | The fake 429 lacks `Retry-After` | A conforming row |
| Q3 | | MINOR | A spent token's failed sign-in is untested | Test error, null token, empty storage |
| Q4 | | MINOR | Two end-to-end assertions accept wrong outcomes | Assert `live`, the spectator ticket, no bearer |
| Q5 | S7 | MINOR | The skill says 20 s; a wait can be 80–100 s | Correct the skill and interface |
| S5 | | MINOR | Four lists of hand-over triggers omit the spent token | Add it |
| S6 | | MINOR | F02b's plan states the old rule as current | Mark superseded |
| S8 | M6 | MINOR | F06 would inherit the lost key and the resend | A note in F06's spec |

Notes, to handle or hand over with the fixes:
- L3: a deferred login closes a healthy socket and blanks the room, up to 80 s. The plan gate didn't state this cost.
- L4, N2, SEC7: frozen timers and a second telebirr prompt after 60 s (F12, the bridge follow-up).
- M5: `query-client.ts` wrongly says a locked write can't fire later (retries pause while hidden).
- M7 (F07): a return's key and recovery across a hand-over.
- SEC9: consent and top-up polls also outlive a hand-over.
- C7: deferred logins land on the per-IP login limit behind carrier NAT (F12).
- C8: drop-backend's local main has contract 0.6.0; a sync PR is due.
- L5, Q6, Q7: hidden/online wait tests, one `signInAgain()`, "never rejects" untested.
- N1, N4: the accepted request cost of a spent token and of a reload during a refresh.

## Gaps
- The money and security reviewers' reads of the contract were denied; the top-up operations' wording for another
  user's order is unverified.
- Nothing ran on a device or in a frozen WebView.
- `--no-fsModuleCache` doesn't stop Vitest writing its results cache under `node_modules/.vite`.
