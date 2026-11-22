# F05d — plan

**Plan gate (22 Nov 2026): approved.** The user's answers: the refresh rule is "spend it, defer login" (H2 as
written), and `getAuthCode()` gets 60 seconds (H1 as written).

## Understanding
`getToken()` waits for whatever the session has in flight, and nothing in the session has a timeout, so one request
that never answers freezes every other one. The live client's 10 s timer runs during that wait, where its abort
can't act: the attempt either hangs or is dead when the token arrives. The root fix belongs in the session, which
must always settle. The live client then only has to stop counting session work as network silence. Ending a refresh
without an answer also needs the contract's rule for that case, which the session doesn't follow today.

Measured on the current code with the real session, API client and live client (fake network, telebirr and socket;
real timers), then with a throwaway prototype of this plan:

| Case | Today | Prototype |
| --- | --- | --- |
| 1a `getAuthCode()` never answers | all requests pending, `connecting` at 34 s; `online` and visible do nothing | sign-in error at 60 s; requests settle |
| 1b `POST /auth/telebirr` never answers | the same | sign-in error (offline) at 20 s |
| 1c `POST /auth/refresh` never answers | `connecting` at 34 s, one attempt | `offline` at 20 s, sign-in at 20.5 s, live at 21.5 s |
| 2a telebirr answers after 13 s | ticket dead on arrival, `offline`, live at 13.5 s | live at 13.0 s, no `offline` |
| 2b refresh answers after 12 s (ticket 401) | ticket dead on arrival, `offline`, live at 12.5 s | live at 12.0 s, no `offline` |
| 3 refresh used by the server, answer lost | **the same refresh token is sent again** | sent once; the next 401 signs in |

## Doc conflicts and decisions
**Conflict: F02b's refresh rule against the contract.**
- F02b (20 Nov) keeps the session and its refresh token after a refresh that failed on the network or with a 5xx,
  and contract request 001 says the reuse "then signs the user in again".
- The contract (0.2.0 and 0.4.0, 21 Nov) says: "never retry a refresh with the same token"; a lost response, a
  timeout or a gateway error "may have used it: log in again". A reuse revokes the whole session.
- The contract is newer and is the API's owner. H2 follows it, as the user decided at the plan gate.

Decisions:
- **H1 — every step of the session is bounded.**
  - `POST /auth/refresh` and `POST /auth/telebirr`: **20 s**. That is longer than the ticket's 10 s because giving
    up a refresh costs a telebirr sign-in and the exchange calls telebirr upstream.
  - `getAuthCode()`: **60 s, then the existing sign-in error with "Try again"** (a new code); a late code is dropped
    unsent. This is a product decision (a permission prompt may be open), taken by the user at the plan gate. No
    live build reaches it yet: `findNativeBridge()` finds no bridge until Ethio Telecom confirms the method.
  - A race plus an abort, so a step that ignores the abort still ends.
- **H2 — a refresh token is spent when it is sent.**
  - It is taken out of sessionStorage before the request, so a reload can't reuse it. A reload during a refresh
    therefore signs in through telebirr.
  - 200: the new session is stored.
  - 401: sign in again now, as today.
  - 429 `RATE_LIMITED`, or 503 `INTERNAL` with `Retry-After`: not used, so it is stored again. `RATE_LIMITED`
    counts without the header too, as the operation says.
  - Anything else (no answer, timeout, 5xx, 422): it stays spent. The request fails as today (NETWORK, or its 401).
    **The next 401 signs in** with a new code instead of refreshing. Waiting for that 401 keeps a network blip on
    C10/G3 in place (design-spec §6) instead of replacing the route with the sign-in error while offline.
  - The cost: after a blip in which the refresh never reached the server, a silent refresh becomes a telebirr
    sign-in, which is a hand-over (the route remounts, a tap gets its 401 back). The client can't tell that case
    from a lost answer.
- **H3 — the ticket's 10 s doesn't count session work.**
  - `LiveClientOptions.waitForSession?: () => Promise<unknown> | null`. When the timer fires while the session is
    working, the client waits for it and then gives the request a fresh 10 s. Otherwise it aborts as today.
  - Without the option the client behaves as today.
  - Not chosen: starting the timer once the token is in hand. It fixes 2a and not 2b, where the refresh happens
    inside `session.fetch`, after the first send.
  - Not chosen: racing the attempt in the client only. The retries would wait on the same hung promise, and the app
    would stay frozen.
- **H4 — the app wires it.** `Session.pending()` is the work in flight (or null), and `createAppLive` passes it.
- **H5 — identities are untouched.** D9, E6 and F05c's teardown stay as they are.

Assumption: timers keep running, possibly late, while a telebirr prompt covers the WebView (checked in F12).

## Design
- **`apps/miniapp/src/lib/session.ts`:**
  - `SESSION_TIMING = { authRequestMs: 20_000, authCodeMs: 60_000 }` and a `within(ms, run, late)` helper;
  - a `spent` flag: `write` never stores a spent token, `adopt` resets it (`clear` needn't: with no tokens nothing refreshes or stores), `refresh` signs in when it is
    already set;
  - `pending()`.
- **`packages/live/src/client.ts`:** `waitForSession`; the ticket timer re-arms after the wait, never once the
  attempt settled or was aborted.
- **`apps/miniapp/src/lib/live.tsx`:** passes `session.pending`.
- Error codes: a timed-out auth request is `NETWORK` (G3 / C10); a timed-out `getAuthCode` is the generic sign-in
  error. No new query, key, copy, amount or clock maths. No API change.

## Screens and states
No new state: G1 while waiting, the existing sign-in error (offline or generic) after a bound, C10 / G3 for a failed
refresh. Tests assert them in place of screenshots.

## Files
| File | Why |
| --- | --- |
| `apps/miniapp/src/lib/session.ts`, `session.test.ts` | H1, H2, `pending()`; the two superseded tests |
| `apps/miniapp/src/lib/token-wait.test.tsx` (new) | the six measured cases with the real session, client and live store (fake timers) |
| `apps/miniapp/src/lib/session-gate.test.tsx` | "Try again" that never answers stops being busy |
| `apps/miniapp/src/lib/live.tsx`, `live.test.tsx` | H4; the fake session gains `pending` |
| `packages/live/src/client.ts`, `client.test.ts`, `README.md` | H3; the untrue "abandoned after 10 s" |
| `apps/miniapp/src/lib/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the refresh rule and the bounds |
| `docs/contract-requests/001-auth-and-consent-errors.md` | its reuse sentence is marked superseded by 0.4.0 |
| `docs/tasks/F12/spec.md` | the device check of the bounds |
| `docs/tasks/F05c/report.md` | its follow-up row points here |
| `docs/tasks/F05d/*`, `docs/tasks/README.md` | the task's files and status |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `token-wait.test.tsx` › "telebirr never answers: the sign-in error at 60 s, requests settle, and a late code is never sent"; `it.each` "the exchange never answers: %s → the offline error at 20 s, and Try again works"; "the refresh never answers: offline at 20 s, then a new sign-in, live on its token; a late answer is ignored" | cases 1a–1c: pending at the bound − 1 ms, settled at the bound |
| 1 | `token-wait.test.tsx` › "auth steps that answer leave no timer behind" | the bounds' timers |
| 1 | `session-gate.test.tsx` › "a Try again that never answers ends: after 60 s the button works and asks for a new code" | the button |
| 2 | `session.test.ts` › "a refresh whose answer was lost is never sent again: the next 401 signs in with a new code" | case 3: one refresh, one new code |
| 2 | `session.test.ts` › `it.each` "a reload %s refresh signs in and never sends that token again" | a second boot on the same storage |
| 2 | `session.test.ts` › `it.each` "a refresh answered %s keeps the session and the token (not used); the request gets its own 401" | 429, 503 with Retry-After |
| 2 | `session.test.ts` › `it.each` "a refresh answered %s: the request gets its own 401 and the token is spent; the next 401 signs in (F05d)" | every other answer |
| 2 | `session.test.ts` › "a consent change never writes a spent token back; one that wasn't used is stored with it" | storage |
| 3 | `token-wait.test.tsx` › "a sign-in that takes 13 s: live when it arrives, never offline, one ticket with its token"; "a refresh that takes 12 s: live when it arrives, never offline, the ticket sent again with its token" | cases 2a, 2b |
| 3 | `client.test.ts` › `it.each` "the ticket timeout waits for the session, then gives the request 10 s (the wait %s)"; "a session with nothing to wait for: abandoned after 10 s" | H3 in the package |
| 4 | `client.test.ts` › "close() while waiting for the session leaves no timer, and the wait's end arms none"; "an attempt that ended during the wait isn't timed again when the wait ends" | teardown |
| 4 | `session.test.ts` › "a join whose refresh got no answer is never sent for the next sign-in"; "a request made as the spent token's sign-in begins waits for it" | no registration; the waiting request's token |
| 5 | all existing suites, `pnpm verify` | unchanged but the two below |

**The existing tests that change** (measured with the prototype: 2 of the mini-app's 230 fail; live's 133 and the
fake server's 9 pass):
- `session.test.ts` › "a refresh that fails on the network fails the request as NETWORK and keeps the session": still
  NETWORK and signed in, but the spent token is no longer stored.
- `session.test.ts` › "a refresh answered %s keeps the session; …": its `a bare 500` row moves to the spent rule;
  the 429 row stays.

Playwright wasn't run on the prototype. No e2e test forces a refresh (grep).

## Risks
- **Money:** a join or bid whose refresh got no answer is resent with its key, gets a 401, and after the hand-over
  is not sent again (D9). The user taps again. Tested.
- **Security:** the refresh token leaves storage earlier and is never replayed. No token or code is logged.
- **Live:** the re-arm must die with teardown, and a busy session must not extend for ever: each of its steps is
  bounded.
- **UX:** more telebirr sign-ins after blips (H2); a prompt left open over 60 s ends in "Try again" (H1).
- **Bundle:** a few hundred bytes; recorded.

## Out of scope
As the spec's Out list. A hung request that isn't an auth one still hangs (F01b's follow-up). `loadBridge()` is not
bounded: a live build resolves it at once, only a mock build imports it.

## Sub-tasks
None (≈ 450 lines, mostly tests).

## Steps
1. Session tests, then H1, H2 and `pending()`.
2. Live client tests, then H3.
3. The app's end-to-end cases and SessionGate test, then H4.
4. Docs, self-review, `pnpm verify`, the review panel (spec, quality, money, live-clock, security, contract, perf),
   report.
