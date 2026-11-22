# F02e — plan

**Plan gate (22 Nov 2026): approved** as written (E1–E5 below).

## Understanding
F02d removes the previous identity's live socket and cached queries when the session hands over. Three things
survive it. First, state a mounted screen keeps on its own: Home's alerts mutation still says "on" for the next user.
Second, LocaleSync's refs: a choice made on A1 under the previous identity can be sent as the next account's
preference. Third, a spectator query (`signedIn: false`) whose retry lands after a sign-in carries the user's
token and stores a user's answer under the public key, which a hand-over keeps. This task closes all three, plus
two small session fixes the F02d review listed.

## Doc conflicts and decisions
No conflict: the contract defines an anonymous request by the missing Authorization header, and the PRD and design
have no sign-out or account switch. Decisions:

- **E1 — remount the route on a hand-over.** `SessionGate` renders its route as `<Fragment key={identity}>`, so
  every screen's own state (mutations, refs, open sheets) starts fresh for the next identity. This covers Home's
  "Alerts on" (F02d SEC-N4) and anything a later screen keeps. It happens with the `signing-in` snapshot, when the
  cache is already emptied.
  - Not chosen: clearing the MutationCache. Mounted `useMutation` observers keep their result without a reset, and
    clearing a mutation still in flight breaks its scope queue.
- **E2 — LocaleSync resets its refs when the identity changes.** LocaleSync sits outside SessionGate, in
  Providers, so E1 doesn't reach it. A pending consent and choice belong to the identity that made them (SEC-N3).
  - If the same person signs in again with consent still pending, `consentRequired` is true again. The choice is
    then kept for when consent arrives (the existing F02b C3 rule).
  - The choice itself (the device locale) stays on screen until the next identity's `/me` sets it, as today.
- **E3 — spectator reads strip the token.** `packages/api` exports a per-request middleware, `asSpectator`. It
  deletes the Authorization header, and openapi-fetch runs it after the client's own `onRequest`.
  `dropsQuery`/`dropQuery` pass it when `signedIn` is false. Callers don't change, and the public key can only ever
  hold a spectator's answer (F02d C1).
  - A spectator read during a sign-in still waits for `getToken` before the header goes. That's acceptable, because
    those queries are disabled until the session settles.
- **E4 — `publish` skips an unchanged snapshot.** If status, `consentRequired`, `error` and `identity` are all the
  same, no listener is called and `useSession` readers don't re-render (F02d P3). A token refresh is the main case.
  The `claimed` bookkeeping still runs.
- **E5 — one sign-in at a time.** `retry()` while the session is `signing-in` returns the sign-in already in flight
  (`inFlight`). It doesn't start another, so overlapping taps can't change the identity twice or waste a telebirr
  code (F02d Q3/L3).
- **E6 — a request keeps the identity it was made for** (Phase 3, review SEC-E1). This extends F02d's D9, which
  the user left to the recommendation ("no preference").
  - A request made while the session holds identity N's token, still waiting in `getToken` when a refused refresh
    hands over, goes out with N's token, now refused. Its 401 comes back (D9), and it is never sent with N+1's
    token.
  - A request made with no token (signing in, "Try again", the new live client's ticket) still waits for whoever
    signs in.
- **Branch base.** This branch is built on `task/F02d-session-identity` (stacked on F05b), and neither is merged.

## Design
- **`packages/api/src/client.ts`:** `asSpectator: Middleware` is exported from `index.ts`.
- **`packages/api/src/queries.ts`:** `dropsQuery` and `dropQuery` add `middleware: signedIn ? [] : [asSpectator]`
  to their `GET` call. Keys are unchanged.
- **`apps/miniapp/src/lib/session-gate.tsx`:** `SessionGate` reads `identity` from `useSession` and returns
  `<Fragment key={identity}>{children}</Fragment>`.
- **`apps/miniapp/src/features/locale/locale-sync.tsx`:** a ref holds the identity the refs belong to. When the
  identity changes, `wasPending` and `sendChoice` reset before the consent check.
- **`apps/miniapp/src/lib/session.ts`:**
  - `publish` returns early when nothing in the snapshot changed (after updating `claimed`).
  - `retry()` returns `inFlight` while `signing-in`.
- **No copy, money, clock, live or contract changes.**

## Screens and states
No new screen or state. On a hand-over the route remounts, so the screen shows its own loading state and then the
next identity's data. Tests record the screen instead of screenshots.

## Files
| File | Why |
| --- | --- |
| `packages/api/src/client.ts`, `index.ts` | `asSpectator` (E3) |
| `packages/api/src/queries.ts`, `queries.test.ts` | the spectator variants strip the token; the test asserts the header on both variants (AC 3) |
| `apps/miniapp/src/lib/session-gate.tsx`, `session-gate.test.tsx` | the keyed route (E1); a test that a child's own state resets on a hand-over and not on a refresh |
| `apps/miniapp/src/features/home/home.test.tsx` | AC 1 on the real Home: "Alerts on" doesn't carry over (the harness gains `forgetPreviousUser`, as Providers wires it) |
| `apps/miniapp/src/features/locale/locale-sync.tsx`, `locale.test.tsx` | E2 and AC 2 |
| `apps/miniapp/src/lib/session.ts`, `session.test.ts` | E4, E5, E6 and AC 4 |
| `apps/miniapp/src/test/providers.tsx` (new), `src/test/detail.tsx` | `ForgetPreviousUser`: Providers' cache rule, shared by the Home, locale and Detail harnesses (review Q2) |
| `apps/miniapp/src/lib/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the remount, and spectator reads never send a token |
| `docs/tasks/F02e/*`, `docs/tasks/README.md`, `docs/tasks/F02d/report.md` (follow-up rows point here) | the task's files and status |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `home.test.tsx` › "alerts turned on by the previous identity don't carry over a hand-over: the next one sees the button" | the real Home under SessionGate, refused refresh; the next identity's `/me` says off |
| 1 | `session-gate.test.tsx` › "a hand-over remounts the route: a screen's own state starts fresh; a refresh keeps it" | a child with local state |
| 2 | `locale.test.tsx` › "a choice made on A1 under the previous identity is not sent as the next identity's preference" | consent pending for A; refused refresh; B already consented; no PATCH |
| 2 | `locale.test.tsx` › "after a re-sign-in with consent still pending, the choice is sent once that sign-in consents (F02e)"; the existing "a re-sign-in while consent is still pending is not consent: nothing is sent" and the F02b C3 tests | a pending re-sign-in still sends the language it consents in, once (C3); nothing before consent |
| E6 | `session.test.ts` › "a join tapped while a refused refresh runs is never sent with the next sign-in's token (F02e)" | the refresh held; the join waits for its token; the mock's registrations |
| 3 | `queries.test.ts` › "the spectator variants of dropsQuery and dropQuery never send a token; the signed-in ones do" | a client whose `getToken` returns a token; the mock log's `authenticated` |
| 4 | `session.test.ts` › "a token refresh publishes nothing when the snapshot is the same"; "two overlapping retries are one sign-in and one new identity" | publish log, telebirr code count |
| 5 | `pnpm verify` | the gate; size-limit in report.md |

## Risks
- **Privacy:**
  - The previous identity's state on screen is covered by the Home and SessionGate tests.
  - A token on a spectator read is covered by the queries test.
  - Still open, out of scope: the pending top-up (F07).
- **UX:** a hand-over now remounts the route. An open sheet closes and the screen reloads. That only happens when
  someone else may be signing in, and it's rare.
- **Live:** the live room (F06) remounts too. Its client is rebuilt on the same signal (F02d), so the resubscribe
  is expected.
- **Bundle:** tens of bytes.

## Out of scope
The pending top-up's sessionStorage (F07), `packages/live` close/abort (its own task), clearing finished mutations
from the MutationCache (not readable by any screen).

## Sub-tasks
None (≈ 300 lines, one area).

## Steps
1. `asSpectator` + the spectator queries (AC 3).
2. The keyed route + the SessionGate and Home tests (AC 1).
3. LocaleSync's reset (AC 2).
4. `publish` and `retry()` (AC 4).
5. Docs, self-review, `pnpm verify`, review panel, report.
