# F44 report: the live room on drop-backend over wss

## Review brief
- **What:** no app code. The smoke runs the live room on drop-backend's `DEV_TLS=1` gateway.
  - **Where the dev CA is trusted (D2):**
    - `playwright.smoke.config.ts` sets `NODE_EXTRA_CA_CERTS` for the workers from `SMOKE_DEV_CA` (by default
      drop-backend's `tools/keys/dev_tls_ca.pem` next to the main checkout), only when the file exists and nothing else
      set the variable.
    - `e2e/dev-ca-scope.test.ts` keeps that name and `ignoreHTTPSErrors` to the smoke's config and the smoke, never in a
      config's `use`.
  - **`e2e/live-backend.smoke.ts`:**
    - **A gate step (D3):** checks the ticket's scheme and host (a `wss:` one elsewhere fails), the CA file, and Node's
      probe of the gateway's certificate. Then it opens the room's own context (`ignoreHTTPSErrors`; its socket routed
      straight through, D5; its own login), or skips the room's steps saying why.
    - **The room step:** the server's snapshot on screen (the phase word by `kind`, the leader and the latest bids,
      checked against the smoke's own `wss:` read of the snapshot, D7). Then Bid at the server's fee, locked on a held
      request until the 201 (D6), leading from the server, and the key's replay.
    - **The live halves:** F31b's rival outbid shows live in the room; the bid back is tapped in the room; a reconnect
      step (offline, the socket cut, the rival's bid meanwhile, the fresh snapshot, D5); the close to the result.
    - **Without the room:** every bid goes through the API as before.
  - **Backlog rows (D10):** the join's ticket wait set up before the tap (F12f); the claim's exact re-read (F12f money
    N1). Also README § Real-backend smoke, and F12b's spec (the room over wss moves here).
- **Where the risk is:**
  - Security: how far `ignoreHTTPSErrors` and the CA reach.
  - Live: the reconnect's cut (the spike: offline emulation leaves an open socket be); the lock on a held request.
  - Money: each fee is the server's, checked against the 201 and `/wallet`.
- **Decisions:** auto-approved plan (D1–D11). The result lines below are drop-backend's hand proof for B27c (the PM
  sends them).
- **Not done:** the room's speed budgets; F43's other scenarios on the real server (lane A's F43c); Q13, SEC1.

## Automated gate
| check | command | result |
|---|---|---|
| spike | `scratchpad/wss-spike.mjs` against the running gateway | ignoreHTTPSErrors context opens wss: from a loopback page; setOffline leaves the socket open; a pass-through route's cut and a fresh socket work (plan D1, D5) |
| AC 3, skip | `SMOKE_DEV_CA=/nonexistent/… DROP_PORT_BASE=4173 pnpm smoke -g "F33\|F44: drop-backend's live gateway\|F12e: the new account joins\|F44: the room on"` | PASS: the gate skipped ("no dev CA at /nonexistent/dev_tls_ca.pem…"), the join bid by API ("no room: …"), the room step skipped |
| AC 1, red | the same subset with the room's fee + 1 ETB | FAIL as meant: "Expected: Bid · ETB 3, Received: Bid · ETB 2", after the gate, the room's socket, the snapshot, the phase word and the leader passed |
| AC 2 | `pnpm vitest run e2e/dev-ca-scope.test.ts` | PASS (3); red with `ignoreHTTPSErrors` planted in `playwright.config.ts`'s `use` (2 failed) |
| smoke, full | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` (drop-backend main 3b4d352, DEV_TLS=1, at 30cc78b) | PASS: 24 passed, 2 skipped by their existing conditions (the cancel step: no `SMOKE_ADMIN_TOKENS`; F32b: no Seed_05 award on the first page), 5.4 min. Every room step passed (below) |
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,856, live 237, practice 137, root 251 with `e2e/dev-ca-scope.test.ts`) |
| live build, size | `pnpm build`, `pnpm size` | PASS, the largest route 284.71 kB (no app code changed) |
| final | `pnpm verify` | (after review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | the full run: the gate, the room's snapshot (WARMUP from `kind`, leader, feed), bid 1 locked until the 201 then leading, the rival's outbid live, bid 2 back, the reconnect (banner, the rival's bid in the fresh snapshot, bid 3 back), the close to the result. Red: the wrong fee (above); the row and the banner absent before, present after (D9) |
| 2 | done | `e2e/dev-ca-scope.test.ts`, proven red with a planted name |
| 3 | done | the skip run (above) |
| 4 | (pending) | F12b's spec edited; the final `pnpm verify`; the panel |

## Tests proven
| test | how it went red |
|---|---|
| "F44: the room on drop-backend…" | the expected fee + 1 ETB: the room's button showed the server's "Bid · ETB 2" |
| `e2e/dev-ca-scope.test.ts` (both checks) | `ignoreHTTPSErrors` planted in `playwright.config.ts`'s `use`: 2 failed; and its own planted-tree control |
| the rival's row, the banner | within the run: no rival row before its bid (a new account), its row on top after; no banner before the cut, the banner while cut off, gone after (plan D9) |

## B27c hand proof (the room's result lines, for drop-backend)
drop-backend main 3b4d352, its stack on `DEV_TLS=1` (CA made 30 Nov 12:45), the mini-app's live build at 30cc78b
(`DROP_PORT_BASE=4173 pnpm smoke` after `make seed-drop`, 30 Nov 2026):

```text
the room's context takes drop-backend's gateway wss://localhost:8001 (dev CA …/drop-backend/tools/keys/dev_tls_ca.pem)
✓ F44: drop-backend's live gateway over wss — the dev CA for the smoke's requests and the room's own context, a gateway on this machine only
✓ F12e: the new account joins the live drop in the app — … the room opens with no bar until its socket does …
F44 room: DR-JFCHD on the server's snapshot (phase WARMUP, leader Smoke08416); bid 1 tapped in the room for 200 santim, locked until the 201, then leading
✓ F44: the room on drop-backend — the server's snapshot with the phase word from its kind, Bid at the server's fee locked until the 201, You're leading from the server
F44 room: Rival88200's bid by API reached the open room — outbid, Bid back, its row on top
✓ F31b: the inbox on drop-backend — outbid in the live drop, the OUTBID notice in GET /me/notifications and on H3
F44 room: bid 2 back in the room for 300 santim, then leading
✓ F12e: the account bids back at the server's next fee and leads
F44 room: the socket cut while offline — Reconnecting… shown; Rival88200 bid meanwhile; back online the fresh snapshot had it; bid 3 back in the room, leading
✓ F44: the room reconnects on drop-backend — the socket lost while offline: Reconnecting… your bids are safe; back online, the server's fresh snapshot with the bid made meanwhile
F44 room: DR-JFCHD closed on the server's clock; the room went to its result
won DR-JFCHD and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown, one CLAIM_UPDATE row
✓ F12e: the live drop closes on the server's clock and the account won — …
24 passed, 2 skipped (5.4m)
```

## Review findings
(after the panel)

## Gaps
- The smoke isn't in `pnpm verify` (it needs drop-backend running).
- The reconnect's cut is the test's (a pass-through route closed with 4000, while the context is offline), because
  Chromium's offline emulation doesn't close an open WebSocket (the spike). The server, its tickets and its fresh
  snapshot are real.
- The `ws:` skip branch is read, not run: switching drop-backend back to `ws:` means restarting its stack, which we
  don't do.

## Follow-ups (for the PM's backlog)
- F43's other connection scenarios on the real server (4409, offline before the first snapshot, the Drops page's live
  cards), after F43c.

## Contract requests
None.
