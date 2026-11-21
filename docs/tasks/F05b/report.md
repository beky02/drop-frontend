# F05b — report

## Tests proven

Each new test failed once against the behaviour it guards, broken on purpose (then restored):

| Test | What was broken |
| --- | --- |
| `problem.test.ts` › "a busy 503 INTERNAL carries Retry-After as retryAfterS…" | `Retry-After` read on a 500 instead of a 503 |
| `queries.test.ts` › "dropMeQuery reads GET /drops/{dropId}/me under the drop's prefix…" | key `["drop-me", id]` (outside the drop's prefix) |
| `browser-support.test.ts` › "refuses a scope that isn't 1–64 letters, digits, - or _…" | the scope check skipped |
| `client.test.ts` › "onSnapshot gets the you held after the snapshot…" | `null` passed instead of the `you` held |
| `client.test.ts` › "onEnd fires once for a cancelled or postponed drop, and not again on a repeat" | fired on every applied end (the repeat too) |
| `client.test.ts` › "onTicketError gets each refused ticket's problem, never a network failure" | called for `NETWORK` too |
| `client.test.ts` › "a busy 503's Retry-After is the shortest wait before the next ticket…" | the next delay is the backoff step only |
| `react.test.tsx` › "C3: a busy 503's Retry-After holds even when the device comes back online meanwhile" | `retryNow` ignores the server's wait |
| `react.test.tsx` › "D5/P1b: a page hidden for 30 s closes its socket…" | no hidden timer armed |
| `react.test.tsx` › "D5: back to the front within 30 s keeps the socket, and each time it hides counts from then" | the timer never cleared, on a hide or on a return (either clear alone is enough — the first version of this test passed with one removed, so it was rewritten to need a fresh 30 s per hide) |
| `browser-support.test.ts` › "a mock answers a request without intercepting the network (fetch)…" | `getResponse` given no handlers |
| `e2e/fake-live-server.test.ts` › "the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417" | the client treats a gap as applied (no resubscribe) |
| `e2e/fake-live-server.test.ts` › "the disconnect script goes stale within 3 s…" | stale at 3.4 s. The first version measured from the drop and stayed green: the script's last frame is 400 ms before it. Rewritten to measure from the server's last frame (`lastSentAt`), within [3000 − 5, 3000 + 30] ms |
| `e2e/fake-live-server.test.ts` › "a refused connection fails the handshake: it never opens" | a refused upgrade left unanswered |
| `e2e/fake-live-server.test.ts` › "scopes are isolated…" | every connection in the default scope |
| `e2e/fake-live-server.test.ts` › "a client frame the contract rejects is recorded…" | violations not recorded |
| `e2e/fake-live-server.test.ts` › "the control API takes JSON only…" | the Content-Type check skipped |
