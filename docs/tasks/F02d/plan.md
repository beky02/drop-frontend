# F02d — plan

**Plan gate (22 Nov 2026): approved** as written (D1–D8 below).

## Understanding
The session's tokens decide whose requests and sockets the app sends. When the session hands over to another
identity (a refused refresh that signs in again, a fall to browsing without a session, a sign-in after browsing
anonymously or after a failed sign-in), anything the app holds for the previous identity must go at once: the live
socket, whose ticket fixed its identity, and the cached answers given for the previous token. Today the live store
infers a hand-over from the session's status (correct only because every hand-over passes through `signing-in`), and
the query cache keeps the previous user's `/me`, wallet and drop state. This task gives the session one explicit
signal, an identity number in its snapshot, and makes both the live store and the query cache follow it.

## Doc conflicts and decisions
No conflict between the docs: the PRD, design-spec and TDD have no sign-out or account switch, and the contract's
`Session` has no user id. Decisions and assumptions:

- **D1 — a number, not a user id.** `SessionSnapshot.identity: number`. The session can't tell whether the next user
  is the same person (no user id in `Session`, and tokens are never decoded), so every new session that isn't a
  refresh counts as possibly someone else.
- **D2 — the first identity isn't a change.** From `idle`, the first settle (a stored session, a telebirr sign-in,
  `anonymous` or `error`) keeps `identity` at 0. Every request made before it waits for the sign-in (`getToken`), so
  nothing belongs to an earlier identity. This also avoids a wasted ticket and socket when a deep link opens the
  live room at a cold start. The F05b SEC2 test asserts the same.
- **D3 — one change per hand-over, at its start.** The number changes when a hand-over begins: `clear()` of a
  settled session (a refused refresh), and the start of every `signIn()` after a settled status (`retry()` from
  `anonymous` or `error`). So the old socket and cached data go with the `signing-in` snapshot, not at the end.
  This matters because SessionGate keeps the route mounted while signing in, so the previous balance would otherwise
  still be on screen. Later steps of the same hand-over (`clear()`, then `signIn()`, then `adopt()`) change nothing
  more: the change only happens once the current identity has settled. Non-refresh `adopt()` calls the same guard,
  so a future flow that adopts a new session from `signed-in` (an account switch, a re-auth deep link) also changes
  the identity. No test can reach that case today: `adopt()` is internal.
- **D4 — a sign-out is a fall to `anonymous`.** The product has no sign-out. The brief's "sign-out" is the session
  falling to `anonymous` from `signed-in`: a refused refresh, then telebirr isn't there.
- **D5 — what is user-scoped: every query answered for the user's token.** That is `me`, `wallet`, `dropMe`,
  `share` (it needs a session), and `drops`/`drop` with `signedIn: true` (they carry `isRegistered`). Public queries
  are the ones answered without a token: `drops`/`drop` with `signedIn: false`. Any other key, including one the
  rule doesn't know, counts as the user's: the safe default. `isUserScopedKey(queryKey)` lives
  next to `queryKeys` in `packages/api`, and a test classifies every `queryKeys` entry, so a key added later must be
  decided there. Including `share` goes beyond the brief: its text isn't personal, but it was answered for the
  token, and a cached error for a suspended account mustn't carry over to the next user.
- **D6 — remove, don't reset or invalidate.** `queryClient.removeQueries({ predicate })`. This cancels in-flight
  fetches and never refetches with the old identity. Every reader of user-scoped data is gated by
  `useSettledSession`, so it re-renders on the session's publish, builds a fresh (empty) query and refetches with the
  new token once enabled. `resetQueries` would refetch active queries at once, and on a fall to `anonymous` would
  fetch `/wallet` with no token and leave an error on a now-disabled query.
  - *Review Q2 (Phase 3):* each matching query is also `reset()` first, which notifies its observers and refetches
    nothing, then removed. So a reader the session doesn't re-render (a memoised chip, an account switch that keeps
    `signedIn`) is told too.
- **D7 — the live store keys on the identity.** `createAppLive`'s `follow()` compares `identity` and drops the
  `SETTLED` status rule. Rebuilding still clears the refetch throttle and the `ended` set.
- **D8 — where the cache follows the identity.** `forgetPreviousUser(queryClient, session)` lives in
  `src/lib/query-client.ts` and Providers subscribes it in an effect, the same way `AppLiveProvider` starts the live
  store. No catch-up is needed: by D2, the number can't change before that effect runs. Changing it needs a settled
  identity and then a network answer or a tap.
- **D9 — a 401'd request is sent again only for the identity it was sent for** (Phase 3, review SEC-N1).
  - F02b re-sent a request that got a 401 with whatever token the session held after `renew()`. After a refused
    refresh, that is the next sign-in's token, so the previous identity's join, bid or consent would run for the next
    sign-in, with its Idempotency-Key.
  - Now the session keeps the set of access tokens issued to the current identity (emptied by a hand-over). A 401 for
    a token outside it comes back as it is, with no refresh. A 401 whose refresh ends in a hand-over comes back too.
  - The screen shows its error, and the user acts again as themself. A refresh that succeeds still re-sends, as in
    F02b AC 3.
  - This also removes the duplicate GET after a refused refresh (review P1) and the re-sent ticket.
  - The user was asked and gave no preference. The recommended option was implemented.
- **Branch base.** F05b is done but not merged, so this branch starts from `task/F05b-fake-live-server`. Until F05b
  merges, a PR from it would include F05b's commits.

## Design
- **Contract / API:** no operation changes. `packages/api/src/queries.ts` gets `isUserScopedKey(queryKey)` and its
  doc; no new query.
- **Session** (`apps/miniapp/src/lib/session.ts`):
  - `identity` (starts at 0) and `claimed` (the current identity has been published as settled: `signed-in`,
    `anonymous` or `error`).
  - `handOver()`: if `claimed`, bump `identity` and set `claimed = false`.
  - `handOver()` runs from `clear()`, at the top of `signIn()`, and in `adopt(session, "new")`; `adopt(session,
    "refresh")` skips it.
  - `publish()` stamps `identity` into every snapshot and sets `claimed` on a settled status. `SessionGate`'s server
    snapshot gets `identity: 0`.
  - `issued` (D9): the access tokens adopted since the last hand-over. `fetch` re-sends a 401'd request only if its
    bearer is in it, before and after `renew()`.
- **Live** (`apps/miniapp/src/lib/live.tsx`): `follow()` on `identity` (D7). The hand-over path is unchanged: close
  the old client, make a new one, clear the throttle and notify, and `useLiveDrop` resubscribes on the new client.
- **Query cache** (`apps/miniapp/src/lib/query-client.ts`): `forgetPreviousUser` (D6, D8); `app/providers.tsx`
  subscribes it in an effect.
- **No UI, copy, money, clock or idempotency changes.**

## Screens and states
No new screen or state. While a hand-over is signing in, Home and Detail now show their existing no-data state, not
the previous balance (the point of the task). The integration test records every render of a mounted wallet reader,
in place of screenshots.

## Files
| File | Why |
| --- | --- |
| `apps/miniapp/src/lib/session.ts` | `identity` in the snapshot, `handOver()` (D1–D3) |
| `apps/miniapp/src/lib/session.test.ts` | AC 1: the identity through every flow; D9: no re-send after a hand-over (F02b's refused-refresh test now expects the 401) |
| `apps/miniapp/src/test/app.ts` | `expireSessions` / `refuseNextRefresh`, shared by the session, identity and Providers tests (review Q5) |
| `apps/miniapp/src/features/locale/locale.test.tsx` | its hand-over trigger now meets a 401 (D9); the test's purpose is unchanged |
| `apps/miniapp/src/lib/session-gate.tsx` | the server snapshot gets `identity: 0` |
| `apps/miniapp/src/lib/live.tsx` | the rebuild follows `identity` (D7) |
| `apps/miniapp/src/lib/live.test.tsx` | the SEC2 tests keyed on `identity` (AC 2) |
| `apps/miniapp/src/lib/query-client.ts` | `forgetPreviousUser` (D6, D8) |
| `apps/miniapp/src/lib/identity.test.tsx` (new) | AC 2 and AC 3 end to end: the real session, the mock API, the query cache, the live store, a mounted reader |
| `apps/miniapp/app/providers.tsx` | subscribes `forgetPreviousUser` |
| `apps/miniapp/app/providers.test.tsx` (new) | the wiring: the real Providers forgets the previous user's queries (added in Phase 2: nothing else fails without the subscription) |
| `packages/api/src/queries.ts`, `queries.test.ts`, `index.ts` | `isUserScopedKey`, and the test that classifies every key (D5) |
| `apps/miniapp/src/lib/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the rule: a new user-scoped query is classified in `isUserScopedKey` and gated by `useSettledSession` |
| `docs/tasks/F02d/*`, `docs/tasks/README.md` | the task's files and status |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `session.test.ts` › "identity (F02d)": "the first sign-in, a reload, refreshes and consent changes keep it"; "a refused refresh changes it once, already in the signing-in snapshot"; "a fall to anonymous from signed-in changes it once"; `it.each` "a sign-in after %s changes it once" (anonymous, an error) | the real session against the mock API; records `[status, identity]` for every publish |
| D9 | `session.test.ts` › "a join sent with the previous identity's token is never sent for the next sign-in: no registration, its 401 comes back"; "a 401 for a token from before a hand-over comes back as it is: no refresh, nothing sent again"; "a failed refresh clears the stored session and signs in again through telebirr; the request isn't sent again for the new sign-in (F02d)" | the mock API's log and registrations |
| 2 | `live.test.tsx` › "rebuilt when the identity changes — not on a refresh or a status change alone"; "an identity that changed before start() is caught up"; "AppLiveProvider: useLiveDrop connects through the app's api; a hand-over closes that socket and resubscribes on a new one"; "a hand-over starts the refetch rules afresh: …" and "a hand-over refetches a cancelled drop again for the next identity (review L1)" | the fake session moves `identity` and status separately |
| 2, 3 | `identity.test.tsx` › "keeps the socket and every cached query" (a refresh); "a refused refresh: the old socket closes, useLiveDrop resubscribes, the user's queries go, and the previous balance never renders again"; "a fall to anonymous: the same, and the new socket's ticket has no token"; `it.each` "a sign-in after %s: the spectator's socket is replaced by the user's, whose ticket waits for the sign-in" (anonymous, an error) | the real session + MSW + `createAppQueryClient` + `forgetPreviousUser` (subscribed from a parent effect, as Providers does) + `createAppLive` with the in-memory fake socket; seeded public and user keys; every render's `[status, identity, balance]`, of the screen and of a memoised chip the session doesn't re-render |
| 3 | `providers.test.tsx` › "a hand-over removes the previous identity's queries from the app's cache, and keeps the spectator's" | the real Providers; ./api's session on the mock API |
| 3 | `queries.test.ts` › "every queryKeys entry is classified: the user's unless answered without a token"; "a key it doesn't know counts as the user's: a hand-over removes it" | a table of every key (typed `Record<keyof typeof queryKeys, …>`: a new key without a row fails the typecheck and the test) |
| 4 | `pnpm verify` | the gate; size-limit figures in report.md |

Each new test is proven by breaking what it guards: no bump at `clear()`, a bump on refresh, `follow()` back on
status, no `removeQueries`, `share` or `drops(…, true)` dropped from the predicate.

## Risks
- **Privacy/security:** the previous user's data on screen after a hand-over. Covered by the integration test's
  render log.
  - A request in flight under the old token (a join) that gets its 401 is not sent again for the next sign-in (D9).
  - One answered before the hand-over keeps its result in its mounted `useMutation`, a follow-up noted in report.md.
- **Live:** an extra rebuild (a wasted ticket) or a missed one. Each flow's socket count is asserted; the first
  identity rebuilds nothing (D2).
- **Bundle:** a few hundred bytes; figures recorded.
- **Money, clock, a11y, i18n:** untouched.

## Out of scope
A sign-out or account-switch flow; a "same user?" check (the `Session` has no user id; `Me.userId` exists but only
after `/me`, too late for D3); clearing finished mutations and other mounted state on a hand-over; any screen
change.

## Sub-tasks
None (≈ 400 changed lines, one area).

## Steps
1. `isUserScopedKey` + its classification test (packages/api).
2. The session's `identity` + session tests (AC 1).
3. The live store on `identity` + its tests (AC 2).
4. `forgetPreviousUser` + Providers + the integration test (AC 2, 3).
5. Docs, self-review, `pnpm verify`, review panel, report.
