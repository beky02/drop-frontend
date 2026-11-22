# F05f — report

## Review brief

- **Diff:** `git diff main...HEAD`. One fix: L1, a false `offline` when token work falls inside the ticket's 10 s.
- **How:** `session.onWork()` says when work begins (`apps/miniapp/src/lib/session.ts`), `live.tsx` wires it, and
  `packages/live/src/client.ts` `connect()` keeps one timer: 10 s after the latest work, 20 s idle in all.
- **Risk:** a timer or listener outliving its attempt, a missed or re-entrant notification, a hung ticket kept alive.
- **The user's decisions:** L3, SEC4, C4 and CK1 are accepted as on main (don't re-raise them), and a three-reviewer
  pass. The identity's timing, money code, requests, storage and the contract are untouched.

## Self-review

- **Server is right, money, idempotency:** no state, amount, request or key changes; `onWork` publishes nothing.
- **Clock:** no countdown. A timeout, with idle time from `performance.now()`.
- **Async tests:** literal times, 1 ms either side of each bound; fake timers, no sleeps.
- **Export, boundaries, copy, privacy:** no import, route, string, log or storage change.
