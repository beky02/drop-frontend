# F05c — report

## Review brief
- **Diff:** `git diff main...HEAD`. One source file: `packages/live/src/client.ts`; the rest is tests and docs.
- **G1, abort:** `connect()` keeps its controller in `ticketAbort`, `teardownSocket()` aborts it, and an attempt's
  `finally` clears only its own.
- **G2, final close:** `close()` sets `closed`. `subscribe` then opens nothing, and `schedulePhase` arms nothing (a
  `close()` from inside a callback returns into the frame handler).
- **The user's decisions:** G1–G3 approved at the plan gate. The plan had missed that G2 reverses F05a's documented
  "`close()` isn't terminal" and its Q3 test. The user was asked during Phase 2 and chose the final close. AC 3 was
  amended and Q3 is now two tests.
- **Risk:** an abort hitting the current attempt (a stranded client); a caller that closes and reuses a client
  (StrictMode); work re-armed after a re-entrant close.
- **Not done:** the mini-app's live store, the session and the contract are untouched.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Gate before the review | PASS | `pnpm verify` |
| Unit tests | 1,543 passed: api 425, ui 427, miniapp 229, core-ts 140 (the golden CSVs), live 130, root 113 (the fake-server tests included), config 47, i18n 17, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright | 401 passed: live 14, static 165, dev 2, stories 220 | `pnpm e2e` |
| size-limit (gzip, first load) | `/` 254.99 kB (F02e 254.95), `/drop` 259.08 kB (F02e 259.04), `/welcome` 246.09 kB (F02e 246.05), every other route 242.07–242.25 kB, of 300 kB | `size-limit` |

## Self-review
- **Server is right, money, idempotency:** not touched. `POST /live/ticket` takes no key.
- **Clock:** no clock maths changed. The guard in `schedulePhase` only acts on a closed client.
- **New values:** `ticketAbort` is set in `connect`, cleared by its own attempt, aborted in `teardownSocket`. `closed`
  is set in `close`, read in `subscribe` and `schedulePhase`.
- **Callers:** the only non-test `close()` of a live client in the mini-app is `live.tsx` `follow()`, on the client it
  has already replaced. `LiveProvider` never closes one.
- **Async tests:** each waits on fake timers for the request or socket it asserts on. The timer test uses in-memory
  tickets, because fetch keeps timers of its own.
- **Static export, boundaries, privacy, copy, screens:** not touched.
- **Docs:** the package README, the plan and the F02d/F02e follow-up rows match the code.

## Tests proven
Each break was applied alone to the final tests, seen failing, and restored.

| Test | What was broken | Result |
| --- | --- | --- |
| client › "close() aborts a ticket request in flight …", "close() while the ticket request waits for its token …", "the last follower leaving aborts …", "an outdated attempt ending …" | no abort in `teardownSocket`; separately, the controller never kept | 4 failed each time |
| client › "an outdated attempt ending doesn't lose the current one's abort" | any attempt's end clears `ticketAbort` | failed |
| client › "a closed client stays closed …", "Q3: a late unsubscribe after close() …"; react › "useLiveDrop on a closed client …" | `subscribe` ignores `closed` | 3 failed |
| the same three, and "close() from inside onSnapshot …" | `close()` never sets `closed` | 4 failed |
| client › "close() from inside onSnapshot or a listener leaves no timer running" | no guard in `schedulePhase` | failed: the phase timer left pending |
| client › "Q3: a late unsubscribe can't take down a drop followed again after its channel was released" | both late-unsubscribe defences removed, as F05 proved the old Q3 | failed: `connecting`, not `live` |

An early return for a second `close()` had no effect (no test could fail without it), so it was removed.

**Outside the mocks (one-off, not committed):** the real client, the real API client and Node's native fetch against
a loopback HTTP server.

| Case | Requests reaching the server | Cut by the client |
| --- | --- | --- |
| Control: waiting for its token, not closed | 1 | 0 |
| Waiting for its token, then closed | 0 | 0 |
| In flight, then closed | 1 | 1 |
