---
id: F05c
title: "Follow-up to F05a/F02d: the live client's close() aborts its ticket and stays closed"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F05a, F02d]
frames: []
touches_money: false # true → money-reviewer
touches_live: true # true → live-clock-reviewer (the live client's lifecycle)
touches_ui: false # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper (no API change: the same POST /live/ticket, aborted)
touches_security: false # true → security-reviewer
---
# F05c — The live client's close() aborts its ticket and stays closed

**Design frames:** —  
**Depends on:** F05a (the live client), F02d (the mini-app rebuilds its live client on every hand-over)  
**Read first:** CLAUDE.md, `packages/live/README.md`, `packages/live/src/client.ts` (`connect`, `teardownSocket`,
`shutDown`, `subscribe`, `close`), docs/tasks/F02d/report.md (notes P2, L4, L5), contracts/ `POST /live/ticket`

## Goal
Since F02d the mini-app closes its live client and makes a new one on every hand-over. Two things make that close
wasteful on 3G. A ticket request still in flight keeps going: it may wait in the session's `getToken`, goes out,
and the server issues a single-use ticket that the closed client throws away. And a `subscribe()` that reaches the
closed client afterwards opens a channel, window listeners, a ticket and a socket again, for up to `lingerMs`. After
this task, `close()` stops a ticket request in flight and a closed client never opens anything again.

## Scope
- A ticket request in flight is aborted whenever its attempt is torn down: `close()`, and the last follower leaving.
- A closed client stays closed. `subscribe()` returns a no-op stop and opens nothing. `view()` returns the idle view.
  No callback fires.
- `packages/live/README.md` says so.

Out (do not build here): any change to the mini-app's live store (`apps/miniapp/src/lib/live.tsx`) or to the
session; the contract.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `close()` while a ticket request is in flight aborts it: the request's signal is aborted. Nothing is sent once
   the request was still waiting for its token. No retry, socket or `onTicketError` follows.
2. After `close()`, `subscribe()` opens nothing: no ticket request, no socket and no window listeners. The returned
   stop is safe to call, and `view()` is the idle view. Under `useLiveDrop`, a closed client opens nothing.
3. A client that is not closed behaves as before. F05a's suites and F05b's fake-server tests pass unchanged, except
   F05a's Q3 test, which asserted that a closed client reconnects (amended 22 Nov 2026 with the user, see Notes). Its
   late-unsubscribe coverage is kept.
4. `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created from F02d's review notes P2, L4 and L5 (live lane). Built on main, which has F05b, F02d and
  F02e.
- 2026-11-22 (during implementation): a final `close()` reverses a documented and tested F05a rule (`close()` "isn't
  terminal"), which this spec and the approved plan had missed. The user was asked and chose the final close; AC 3 was
  amended for the one test that asserted the old rule.
