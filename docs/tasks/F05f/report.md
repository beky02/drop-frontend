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

## Automated gate

| Check on `5cd1823` | Result |
| --- | --- |
| `pnpm verify` in the repo | **FAIL, exit 1:** the two `live-socket.spec.ts` tests, on both attempts. They read connections 3.5 h and 1.6 h old from the long-running fake live server on :4175 (`scopeFor()` repeats between runs; F05e's report) |
| `pnpm verify` in a throwaway copy of the commit, only port literals changed (4175 → 4185, 4173 → 4183), fresh server | **PASS, exit 0:** 1,931 unit tests (miniapp 580, live 165, the rest as F05e's), 406 browser tests and axe, no retries |
| size-limit (300 kB) | `/drop` 262.72 kB (main 262.59), `/` 255.90 (255.76), `/welcome` 246.85 (246.72) |
