# F44 plan: the live room on drop-backend over wss

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Start F44 now. Run `/task F44 auto`"). Branch
`task/F44-room-over-wss` from local main b113e68. Lane A runs F43c and stays out of the smoke.

## Understanding
F12e proved every journey on drop-backend except the live room's own screen: the live client takes `wss:` tickets only,
and the dev gateway gave `ws:`. B27c's `DEV_TLS=1` gateway serves `wss:` with a dev CA. This task trusts that CA only
inside the smoke, then runs the room itself on the real server:
- the server's snapshot, with the phase word from `kind`;
- Bid with its fee, locked until the 201, then "You're leading" from the server;
- a rival's outbid and its feed row;
- one reconnect;
- the close to the result.

Without `DEV_TLS=1` the room steps skip with the reason, and the journeys keep their API bids. No app code changes.

## Doc conflicts and decisions
- **D1 Spike results (30 Nov 2026, against the running gateway, `scratchpad/wss-spike.mjs`):**
  - With `ignoreHTTPSErrors`, a Chromium context opens the `wss:` socket from a page served on loopback, as the smoke's
    static server is. Without it the handshake fails with ERR_CERT_AUTHORITY_INVALID (F29b's default page stays like
    that).
  - A page whose response Playwright fulfils has no address, so Chromium's local-network check blocks its socket. The
    smoke always serves a real page.
  - Node with `NODE_EXTRA_CA_CERTS` verifies `https://localhost:8001/healthz` and opens the socket itself. Without the
    CA, UNABLE_TO_VERIFY_LEAF_SIGNATURE.
  - **`context.setOffline(true)` does not close an open WebSocket.** It was still open and answering 6 s later. So the
    reconnect case cuts the socket itself (D5).
- **D2 Where the CA is trusted (AC 2; spec fix):**
  - **Node:** the smoke's global setup, `e2e/smoke-dev-ca.setup.ts`, sets `NODE_EXTRA_CA_CERTS` before the workers
    start (Node reads it only at a process's start). Only `playwright.smoke.config.ts` names it, so a config importing
    the smoke config's constants (the page budgets) trusts nothing (review Q1/SEC1). It's the dev CA at `SMOKE_DEV_CA`,
    by default drop-backend's `tools/keys/dev_tls_ca.pem` next to the main checkout (found the way
    `scripts/sync-contracts.mjs` finds drop-backend). It's set only when nothing else set the variable, and only for a CA
    whose critical name constraints permit localhost and loopback alone (review SEC4).
  - **The browser:** one context made in the smoke with `ignoreHTTPSErrors: true`, the room's. Never in a config, a
    `test.use` or the app. In that context, only the gated gateway's sockets and this machine's https get through
    (review SEC3).
  - **Enforced:** a Vitest grep test (`e2e/dev-ca-scope.test.ts`): each name only where it may be, no other certificate
    switch anywhere (CI workflows included), and the smoke's one `ignoreHTTPSErrors` in the room's `newContext`.
- **D3 "Without `DEV_TLS=1`" (AC 3; spec fix):** the smoke can't read drop-backend's env. A gate step asks the server
  for a ticket:
  - A `ws:` ticket, a missing CA file, or a gateway whose certificate fails the Node probe → the room steps skip with
    that reason.
  - A `wss:` ticket on a host that isn't this machine → the step fails (`isLocalBackend`): the CA is trusted only for a
    local gateway.
  - No flag of the smoke's own.
- **D4 The room's context lives across steps:** it opens in the gate step and is held through the chain, closed in the
  win step (and in an `afterAll`). So the room is open when the rival bids (F31b), at the bid back, at the reconnect,
  and at the close. The join itself stays on the default page, so F12e's "no bar until its socket does" still holds
  there.
- **D5 The reconnect (scope 3):**
  - **The cut:** the room's page routes the gateway's socket straight through to the real server
    (`page.routeWebSocket`, `connectToServer`; spiked). The test takes the context offline (no new ticket can be
    fetched), then closes the socket with 3000, standing in for the 1006 a network drop gives (review C4).
  - **During the outage:** "Reconnecting… your bids are safe" shows, and the rival bids (API).
  - **Back online:** the client's `online` retry fetches a ticket, the route passes the new socket through, and the
    fresh snapshot shows the rival's bid. Then the room bids back.
  - **Why it counts:** this is the spec's "context offline, then online" with the cut the emulation doesn't make. The
    server, its tickets and its snapshot are all real.
- **D6 The lock (scope 2; the lead's note):** the bid's request is held before it reaches the server (`page.route`, then
  `continue()`), never its answer. While held, the button is locked ("Placing bid…", `aria-busy`), with no "You're
  leading". After the 201 and the server's `you`, "You're leading".
- **D7 The server's own snapshot:** the smoke reads the drop's snapshot over Node's own `wss:` socket (a ticket, `sub`).
  The room's phase word (`phases[phaseIndex].kind`, 0.13.28), leader and latest bids are compared with what the server
  sent. If `make seed-drop` gives a 6–8-phase drop (`kind` null), the room must show no word, and that is checked
  instead.
- **D8 F29b stays as F45 left it:** its default page doesn't trust the CA, so its "second ticket" wait still holds. Only
  its "until F44" comments become "the smoke's room context trusts it; this page doesn't". Not a new proof (the lead's
  recommendation).
- **D9 Red first (AC 1):**
  - **A wrong fee:** one run with the room's expected fee broken. The room's first step fails, about 3 min in.
  - **A missing row, the banner absent:** shown within the green run. The rival's row is absent from the feed before
    its bid and present after; the banner is absent before the cut and present during it. Then a full green run.
- **D10 Backlog rows taken (the lead):**
  - F12e's first follow-up: the bids into the room.
  - F12f's "the ticket wait before the Pay tap": the join step's wait is set up before the tap.
  - F12f money N1: the nameless claim's "changes nothing" read is exact.
  - F43's "the same scenarios over wss": this one reconnect case only.
  - Left: Q13 (`backend-session.ts`), SEC1 (a redacting request helper), the room's budgets.
- **D11 Spec fixes:**
  - `lane: B`.
  - `owns` adds `e2e/dev-ca-scope.test.ts` and the root `README.md` § "Real-backend smoke" (the run line).
  - AC 2's files named (D2).
  - AC 3 defined (D3).
  - The panel adds contract-keeper (`touches_api: true`).
- **Asked of the PM:** none blocking. The result lines go in report.md for B27c's hand proof (the PM sends them).

## Design
`e2e/live-backend.smoke.ts`, in run order:
1. **The gate (new, after F33's login):**
   - The ticket's scheme and host, the CA file, and the Node probe (D3).
   - The room's context: `browser.newContext({ Pixel 5, 360×800, baseURL, ignoreHTTPSErrors: true })`, its page signed
     in, with the socket's pass-through route installed. Held in `run.room`.
2. **The live join (F12e):** unchanged in the app. The ticket wait is set up before the Pay tap. Without the room, the
   first bid goes through the API as today; with it, the next step makes it.
3. **The room (new, skips without the room):**
   - The room's page opens `/drop/live/?code=…` and sees the server's snapshot (D7): the product, a clock, the phase
     word from `kind`, the leader block, and the latest bids.
   - Bid shows the server's next fee ("Bid · ETB 2"). The request is held: locked, "Placing bid…", no leading line.
     Released: the 201 (bid 1, the fee, the balance after), then "You're leading" and the account's row in the feed.
   - The replay with the tap's key is the stored 201, and nothing more is charged.
4. **F31b:** its rival bids as today. With the room: the feed has no rival row before; after the bid, the outbid line
   ("You were outbid. Bid back to lead."), "Bid back · {next fee}", and the rival's row at the top. The rival's handle and token are kept
   for the reconnect.
5. **The bid back (F12e):** with the room, the room's Bid back at the server's next fee, its 201, then leading. Without
   it, the API as today.
6. **The reconnect (new, skips without the room):** D5. During the outage the banner shows and the rival bids. Back
   online, the fresh snapshot shows the outbid line and the rival's row, and the banner is gone. Then the room bids back
   and leads again (so the win stays the account's).
7. **The win (F12e):** with the room, the open room leaves for the result on the server's close
   (`/drop/result/?code=…`). Then the claim as today. The context closes.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Live | `/drop/live` | the server's snapshot | the smoke on drop-backend | — (the smoke takes none; the mock e2e has the frames) |
| V2Live | `/drop/live` | bid sending (locked) → leading | the held request, then the 201 | — |
| V2Live | `/drop/live` | outbid, the rival's row | the rival's API bid | — |
| V2Live | `/drop/live` | reconnecting → fresh snapshot | D5 | — |
| V2Result | `/drop/result` | after the close | the server's clock | — |

## Files
- `e2e/live-backend.smoke.ts`: the gate, the room's context, the room steps, the reconnect; F29b's comments (D8); the
  ticket wait (D10); the claim's exact read (D10).
- `playwright.smoke.config.ts`: `SMOKE_DEV_CA`, and `NODE_EXTRA_CA_CERTS` for the workers (D2).
- `e2e/dev-ca-scope.test.ts` (new): AC 2's grep test.
- `e2e/local-backend.ts`: unchanged unless the gate needs a helper (`isLocalBackend` reads a `wss:` URL as it is).
- `README.md` (§ Real-backend smoke): `DEV_TLS=1 make dev`, `SMOKE_DEV_CA`.
- `docs/tasks/F12b/spec.md`: the room over wss line goes (AC 4).
- `docs/tasks/F44/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | The smoke on drop-backend with `DEV_TLS=1`: "F44: the room…" (snapshot, locked Bid, leading); F31b's room half (outbid, the rival's row); the bid back; "F44: the room reconnects…" (banner, fresh snapshot); the win's close to the result. Red: a wrong fee (a run); the row and the banner absent before and present after (D9). |
| 2 | `e2e/dev-ca-scope.test.ts`: `ignoreHTTPSErrors` and `NODE_EXTRA_CA_CERTS` only in `playwright.smoke.config.ts` and the smoke, never in a config's `use`; red with either name planted in another config. |
| 3 | The gate step's skip reasons. Run once with `SMOKE_DEV_CA` pointing at a missing file: the room steps skip with the reason, and the join goes on with its API bid (a short run: sign-up, login, the gate, the join). The `ws:` branch is read (drop-backend can't be switched without a restart we don't make). |
| 4 | F12b's spec; the final `pnpm verify`; the panel (live-clock, money, security, quality, spec, contract-keeper). |

## Risks
- **Security:** `ignoreHTTPSErrors` ignores every certificate error in that one context. It's kept honest by the Node
  probe of the gateway's chain against the dev CA, `isLocalBackend` on the ticket's host, and the grep test. The CA's
  key never leaves drop-backend. Traces stay off; the full number is never logged.
- **Money:** each fee is the server's (`/drops/{id}/me`'s `nextFeeSantim`), checked against the 201 and `/wallet`, and
  each key's replay is the stored answer.
- **Live:** the lock is shown on a held request (D6). The reconnect's fresh snapshot is the server's (D5). The close is
  on the server's clock.
- **The run:**
  - The room must stay open about 6–10 min: one connection per page, plus the Node probes, all short.
  - A room red skips the rest of the serial chain. Fresh numbers each run, `make seed-drop` first,
    `DROP_PORT_BASE=4173`.
- **The stack:** if drop-backend's gateway runs without `DEV_TLS=1`, the room steps skip (AC 3).

## Out of scope
The room's speed budgets; the live client's rules (`wss:` only stays); `deploy/nginx/**`; contract syncs; F43's other
scenarios on the real server (lane A's F43c files); Q13 and SEC1; `apps/admin`.

## Sub-tasks
None (the reconnect spike passed: D1, D5).
