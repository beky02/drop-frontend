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
| smoke, full after review | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` at 7ce32cc (NODE_EXTRA_CA_CERTS unset in the shell: the global setup sets it) | PASS: 24 passed, 2 skipped (the same two), 5.5 min; every stronger room check held (below) |
| AC 2 / Q1, after review | `jiti` loading `playwright.budgets.config.ts` with NODE_EXTRA_CA_CERTS unset | pre-fix: set to the dev CA (red); after: unset; the smoke's global setup sets it; a system root is refused (`untrustable`) |
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,856, live 237, practice 137, root 251 with `e2e/dev-ca-scope.test.ts`) |
| live build, size | `pnpm build`, `pnpm size` | PASS, the largest route 284.71 kB (no app code changed) |
| final | `pnpm verify` under the lock, after merging main 786db85 (F43c, F48's board) | attempt 1 FAIL on load (load average 50, Spotlight indexing and Docker: e2e 54.5 min, 3 failed and 15 flaky in acceptance, check-screen's demo tab, claim and connection-room, none of which F44 touches); those four specs alone: 113 passed, no retries. Attempt 2 PASS: e2e live 67, static 959, dev 2 (none failed or flaky); unit miniapp 1,873, ui 485, practice 137, root 251; build; size, the largest route 284.81 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | the full run: the gate, the room's snapshot (WARMUP from `kind`, leader, feed), bid 1 locked until the 201 then leading, the rival's outbid live, bid 2 back, the reconnect (banner, the rival's bid in the fresh snapshot, bid 3 back), the close to the result. Red: the wrong fee (above); the row and the banner absent before, present after (D9) |
| 2 | done | `e2e/dev-ca-scope.test.ts`, proven red with a planted name |
| 3 | done | the skip run (above) |
| 4 | done | F12b's spec edited; the final `pnpm verify` green (attempt 2); the panel: one MAJOR (Q1/SEC1) fixed and proven, every MINOR fixed or a follow-up |

## Tests proven
| test | how it went red |
|---|---|
| "F44: the room on drop-backend…" | the expected fee + 1 ETB: the room's button showed the server's "Bid · ETB 2" |
| `e2e/dev-ca-scope.test.ts` (both checks) | `ignoreHTTPSErrors` planted in `playwright.config.ts`'s `use`: 2 failed; and its own planted-tree control |
| the rival's row, the banner | within the run: no rival row before its bid (a new account), its row on top after; no banner before the cut, the banner while cut off, gone after (plan D9) |

## B27c hand proof (the room's result lines, for drop-backend)
The run after the review fixes (the final proof): drop-backend main 3b4d352, its stack on `DEV_TLS=1` (CA made 30 Nov
12:45), the mini-app's live build at 7ce32cc (`DROP_PORT_BASE=4173 pnpm smoke` after `make seed-drop`, 30 Nov 2026,
about 13:07 EAT). The first full run, at 30cc78b, passed the same way (24 passed, 2 skipped).

```text
the room's context takes drop-backend's gateway wss://localhost:8001 (dev CA …/drop-backend/tools/keys/dev_tls_ca.pem)
✓ F44: drop-backend's live gateway over wss — the dev CA for the smoke's requests and the room's own context, a gateway on this machine only
joined live Seed phone in the app for 0 santim (max 15800 shown); the first bid in the room, next
✓ F12e: the new account joins the live drop in the app — … the room opens with no bar until its socket does; the first bid next, in the room (F44) or by API without it …
F44 room: DR-M2MRB on the server's snapshot (phase WARMUP, leader Seed_04); bid 1 tapped in the room for 200 santim, locked until the 201, then leading
✓ F44: the room on drop-backend — the server's snapshot with the phase word from its kind, Bid at the server's fee locked until the 201, You're leading from the server
F44 room: Rival48575's bid by API reached the open room — outbid, Bid back, its row on top
✓ F31b: the inbox on drop-backend — outbid in the live drop, the OUTBID notice in GET /me/notifications and on H3
F44 room: bid 2 back in the room for 300 santim, then leading
✓ F12e: the account bids back at the server's next fee and leads
F44 room: the socket cut while offline — Reconnecting… shown; Rival48575 bid meanwhile; back online the fresh snapshot had it; bid 3 back in the room, leading
✓ F44: the room reconnects on drop-backend — the socket lost while offline: Reconnecting… your bids are safe; back online, the server's fresh snapshot with the bid made meanwhile
F44 room: DR-M2MRB closed on the server's clock; the room went to its result
won DR-M2MRB and claimed it in the app: DETAILS_CONFIRMED, H5 and H6 shown, one CLAIM_UPDATE row
✓ F12e: the live drop closes on the server's clock and the account won — …
24 passed, 2 skipped (5.5m)
```

## Review findings
Six reviewers: security, live-clock, money, quality, spec, contract-keeper. All PASS but quality (FAIL on one MAJOR,
also raised by security). Every finding below is fixed in a5358b1 / 7ce32cc unless the decision says otherwise.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 / SEC1 | quality, security | MAJOR | the dev CA reached the page budgets: they import the smoke config, which set `NODE_EXTRA_CA_CERTS` on import | fixed: the smoke config's `globalSetup` (`e2e/smoke-dev-ca.setup.ts`) sets it; red before (the budgets config loaded set it), green after (unset) |
| SEC4 | security | MINOR | any `SMOKE_DEV_CA` file was trusted for every host | fixed: only a CA whose critical name constraints permit localhost and loopback alone (openssl); a system root is refused |
| SEC2 / Q2 / Q3 / S1 | security, quality, spec | MINOR | the grep guard: two names only, the first `use:` only, no CI, errors dropped the tree | fixed: per-name allowlists, the other switches (`NODE_TLS_REJECT_UNAUTHORIZED`, `rejectUnauthorized`, `--ignore-certificate-errors`), `.github` YAML, errors thrown, the one `ignoreHTTPSErrors` in the room's `newContext`; a planted tree covers each rule |
| SEC3 | security | MINOR | the room's context took any certificate from any host | fixed: only the gated gateway's sockets and this machine's https get through |
| SEC5 / C5 / Q4 | security, contract, quality | MINOR | the probe used every trusted root and folded every failure into "certificate" | fixed: `roomGate` probes against the dev CA alone; a certificate error skips with its code, a silent gateway fails |
| M1 / M2 / M4 | money | MINOR | room bids checked against `/me` alone; no balance or body check on every bid | fixed: every room bid against the ladder, the 201's balance, `/wallet` and the app's own body; the first's spent and next fee exact |
| M3 | money | MINOR | the chip and spend line unread while the bid was held | fixed: both unchanged while held, the server's after |
| L1 / L2 | live-clock | MINOR | the outage's checks were vacuous; the retry not proven | fixed: Bid locked (`off`, "Reconnecting…"), the last word held, no ticket while offline, one before the new socket |
| L3 / S4 | live-clock, spec | MINOR | the clock checked for its shape only | fixed: within 2 s of the server snapshot's deadline |
| L4 / Q10 | live-clock, quality | MINOR | the join's no-bar check could pass on first paint (Detail's tickets) | fixed: counted from the room's page, after two tickets |
| L5 / Q7 / C2 / S6 | live-clock, quality, contract, spec | MINOR | the feed compared on its first row only, not at all with no leader; a wrong comment | fixed: row by row (newest first), empty with no leader; comment |
| L7 / L8 | live-clock | NOTE | the hold near the decision ceiling; no finally | fixed: the hold under a third of `/config`'s `bid.decisionCeilingMs`, in a try/finally |
| C1 / Q6 / L6 | contract, quality, live-clock | MINOR | the snapshot read waited 10 s on any failure | fixed: rejects on a close, an `error` or a `lobby`, with its code; the poll once a second |
| C3 / Q8 | contract, quality | MINOR | hand-written types; `kind` narrowed to null | fixed: `Schemas["MyDropState"]`, `["BidAccepted"]`, `["DropDetail"]`; `kindOf` |
| C4 | contract | MINOR | the cut closed with 4000, a code the contract doesn't name | fixed: 3000 (standing in for 1006) |
| C6 | contract | MINOR | the snapshot's status and registration unchecked | fixed: LIVE and registered |
| S2 | spec | MINOR | the rival row's absence before its bid not asserted | fixed |
| S3 / Q9 | spec, quality | MINOR | the join's title; the room and API paths overlap | title fixed; the shared `placeBid` refactor is a follow-up (two paths read clearly; the replay check stays in each) |
| S5 | spec | MINOR | the plan's outbid line | fixed |
| Q5 | quality | MINOR | `dropBackendDir` drifted from sync-contracts' | fixed in the setup (cwd from the file, `.git` checked); one shared helper is a follow-up (scripts/ isn't this task's) |
| C9 | contract | NOTE | drop-backend main is at 0.13.29 (B22e) | the PM's: a sync task |

Notes (no decision needed):
- C7: the phase poll asks for a ticket per attempt; now once a second (the server allows 30 a minute).
- C8: the cut closes both sides (Playwright's default); at most three of the user's five connections.
- L9: the route is on for the whole room chain (Playwright's socket in the page); the server and its frames are real.
- M5, M6: the replay from the smoke's session is the stored answer (keys are per user); a new tap, a new key.
- SEC6: logs carry no number, token or ticket.

## Gaps
- The smoke isn't in `pnpm verify` (it needs drop-backend running).
- The final verify's first attempt failed on machine load (above); the failing specs passed alone and in attempt 2.
- The reconnect's cut is the test's (a pass-through route closed with 4000, while the context is offline), because
  Chromium's offline emulation doesn't close an open WebSocket (the spike). The server, its tickets and its fresh
  snapshot are real.
- The `ws:` skip branch is read, not run: switching drop-backend back to `ws:` means restarting its stack, which we
  don't do.

## Follow-ups (for the PM's backlog)
- The smoke's room and API bid paths behind one `placeBid` (review Q9).
- One `dropBackendDir` shared by `scripts/sync-contracts.mjs` and the smoke's setup (review Q5).
- `contracts: sync 0.13.29` (drop-backend B22e; review C9).
- F43's other connection scenarios on the real server (4409, offline before the first snapshot, the Drops page's live
  cards), after F43c.

## Contract requests
None.
