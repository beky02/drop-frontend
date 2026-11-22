---
id: F02e
title: "Follow-up to F02d: hand-over hardening — mounted state and spectator reads"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02d]
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n (no new screen; the route remounts on a hand-over)
touches_api: true # true → contract-keeper (spectator reads send no Authorization header)
touches_security: true # true → security-reviewer (state across identities, the bearer token)
---
# F02e — Hand-over hardening: mounted state and spectator reads

**Design frames:** — (nothing new on screen)  
**Depends on:** F02d (the session's `identity`; on `task/F02d-session-identity` until it merges)  
**Read first:** CLAUDE.md, docs/tasks/F02d/plan.md and report.md (findings SEC-N3, SEC-N4, C1, P3, Q3),
`apps/miniapp/src/lib/session.ts`, `session-gate.tsx`, `query-client.ts`, `src/features/locale/locale-sync.tsx`,
`src/features/home/home-screen.tsx`, `packages/api/src/client.ts` and `queries.ts`, contracts/ `GET /drops`,
`GET /drops/{dropId}` (`security: [{}, {bearer: []}]`, "anonymous … requests without an Authorization header")

## Goal
F02d drops the previous identity's socket and cached queries on a hand-over. What it leaves are the things a
mounted screen keeps on its own: a finished action's state (Home's "Alerts on"), refs (LocaleSync's pending
choice from A1), and a spectator query that a retry can answer with a token. After this task nothing the previous
identity left in memory or on screen reaches the next one, and a spectator's read is always a spectator's.

## Scope
- The route under `SessionGate` remounts when the session's `identity` changes, so every screen's own state starts
  fresh for the next identity.
- `LocaleSync` forgets a pending consent and choice that belonged to the previous identity.
- The spectator variants of `dropsQuery`/`dropQuery` (`signedIn: false`) never send an Authorization header.
- Cheap extras: `publish` skips a snapshot that hasn't changed (F02d P3), and `retry()` during a sign-in waits for
  that sign-in instead of starting another (F02d Q3).

Out (do not build here): the pending top-up in sessionStorage (F02d SEC-N2, F07); `packages/live` close/abort
(its own task); a sign-out or account switch.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. After a hand-over, a screen's own state is gone: Home's "Alerts on" from the previous identity's tap no longer
   shows, and the next identity can turn alerts on; a refresh keeps the state.
2. A choice made on A1 while the previous identity's consent was pending is never sent as the next identity's
   `PATCH /me/preferences`; for the same identity after a re-sign-in (still pending), it still is, once consent
   arrives.
3. `dropsQuery(…, false)` and `dropQuery(…, false)` requests carry no Authorization header, even when the session
   has a token (a retry after a sign-in); the `true` variants carry it.
4. A token refresh publishes nothing when nothing in the snapshot changed; two overlapping `retry()` calls make one
   sign-in and change the identity once.
5. `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created from F02d's review follow-ups (session lane). Built on `task/F02d-session-identity`.
- 2026-11-22 (review): AC 2's first half holds when the next identity has already consented. If its consent is
  pending too, the language on screen when it consents is sent, as for anyone who consents (C3). The session can't
  tell the same person signing in again from someone else. Review SEC-E1 added E6 (plan).
