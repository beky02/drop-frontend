---
id: F02d
title: "Follow-up to F02b/F05b: the session's identity signal — live rebuild and query cache"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02b, F05b]
frames: []
touches_money: false # true → money-reviewer
touches_live: true # true → live-clock-reviewer (the live store's rebuild)
touches_ui: false # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper (no API change; packages/api's query keys only)
touches_security: true # true → security-reviewer (session, user data across users)
---
# F02d — The session's identity signal: live rebuild and query cache

**Design frames:** — (nothing on screen changes)  
**Depends on:** F02b (the session), F05b (the mini-app's live store; on `task/F05b-fake-live-server` until it merges)  
**Read first:** CLAUDE.md, docs/tasks/F02b/spec.md, docs/tasks/F05b/plan.md D3, docs/tasks/F05b/report.md (SEC2, SEC4),
`apps/miniapp/src/lib/session.ts`, `apps/miniapp/src/lib/live.tsx`, `packages/api/src/queries.ts`, contracts/
`POST /auth/telebirr`, `POST /auth/refresh` (the `Session` schema: no user id)

## Goal
When the session may now speak for someone else (a refused refresh that signs in again, a fall to browsing without
a session, a sign-in after browsing anonymously or after a failed sign-in), the app drops everything it holds for
the previous identity at once: the live socket (its ticket carries the identity) and the cached user data (`/me`,
the wallet, the user's state in a drop, drop lists with `isRegistered`). Today the live store infers this from the
session's status (F05b SEC2) and the query cache is never cleared (SEC4), so a new user could briefly see the
previous user's balance.

## Scope
- `apps/miniapp/src/lib/session.ts`: an identity number in the session's snapshot; unchanged by the first sign-in,
  a token refresh and consent changes; changed once per hand-over.
- `apps/miniapp/src/lib/live.tsx`: `createAppLive` rebuilds its client when the identity changes (not on status).
- The query cache: the user-scoped queries are removed on the same signal; which keys are user-scoped is decided
  next to `queryKeys` in `packages/api`.

Out (do not build here): a sign-out or account switch (no such flow in the PRD or design); a user id from the
server (the contract's `Session` has none); any change to what the screens show.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The session's `identity` stays the same through the first sign-in (stored or through telebirr), every token
   refresh and consent changes; it changes exactly once for each hand-over — a refused refresh (already in the
   `signing-in` snapshot, before the new sign-in answers), a fall to `anonymous` from `signed-in`, and a sign-in after
   `anonymous` or `error`.
2. The live store rebuilds its client when the identity changes and only then: a refresh keeps the socket; each
   hand-over closes the old socket and `useLiveDrop` resubscribes on a new client.
3. On the same signal the user-scoped queries (every query answered for the user's token: `me`, `wallet`,
   `drop/<id>/me`, `share`, `drops`/`drop` with `signedIn` true) are removed and the public ones stay; a mounted
   screen never renders the previous identity's balance after the change; every `queryKeys` entry is classified by
   a test.
4. `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created from F05b's security findings SEC2 and SEC4 (follow-ups, session lane). Built on
  `task/F05b-fake-live-server`, which is done but not merged into main.
