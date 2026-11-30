# F49 report: connection loss on drop-backend (F43's other scenarios on the real server)

## Review brief
- **What:** four steps in `e2e/live-backend.smoke.ts`, in the room's own browser context (F44's gate: the dev CA for
  that context only). No app code. The room's handle now also carries the gated gateway's origin and the room's session,
  so a new page in that context can sign in and route its own sockets (`roomPage`).
  1. **Home's and Drops' live cards** (after the gate, before the live join): cut off, every live clock dims
     (`data-stale`) and holds still for 2 s under the offline banner; back online, a new socket, no stale clock, the
     clocks running again. Both `/` and `/drops/`.
  2. **The room opened offline** (after the live join, before F44's room step): the ticket is held, the context goes
     offline, the ticket fails as a dropped network would. The room's offline screen with no Bid bar; Try again is heard
     while offline (busy); back online the room opens by itself (no reload), ready, Bid at the server's next fee.
  3. **4409** (right after F44's room step, the account leading): the smoke opens the account's own sockets, one at a
     time, each with its own ticket for the gated gateway and each seen open, until the room's closes. The gateway's
     close code for the room is 4409 (read from the server side of its routed socket); the replaced screen, no Bid
     bar, not one ticket in 10 s (no reconnect by itself); Try again while offline is heard; back online it reloads
     into the room, leading.
  4. **A close during an outage** (inside the win step): the room cut off 15 s before the server's deadline (at once
     when nearer, but more than 8 s); the drop must still be LIVE after the cut. While the drop ends: still the room, Bid
     off, no "Drop ended"; back online, the result. When it can't run (no deadline, too near, the cut after the close)
     the run says why, in the log and as a reporter annotation.
- **Helpers:** `roomPage`, `cutOff` (the context offline plus the given sockets closed with 3000) and `openSocket`
  (a Node socket, open or closed, through `NODE_EXTRA_CA_CERTS`). F44's gate now keeps the gateway's close code of each
  routed socket (`room.serverCloses`) and passes the close on itself.
- **Where the risk is:** the dev CA stays the room context's only (`roomPage` uses that context, and its sockets are
  limited to the gated gateway's origin); the account's ticket budget (30 a minute) and the gateway's per-process
  socket limit, met head-on by step 3; timing in step 4.
- **Decisions:** auto-approved plan, D1–D6. The app spike was dropped on resuming: the steps' own red-first runs cover
  it on the same stack (plan D1).
- **Not done:** app code (no findings needed any); F34c's receipts (lane A's F51).

## Automated gate
| check | command | result |
|---|---|---|
| red, cards | `smoke -g` up to the cards step, the rule turned around ("the clocks keep running while cut off") | FAIL as meant: held at 3:30, 3:45, 4:05 for 5 s |
| red, offline first | `smoke -g` up to it, "a Bid bar while offline" | FAIL as meant: no `button[data-state]` in 10 s (the offline screen up) |
| red, 4409 | `smoke -g` up to it, "the room reconnects by itself after 4409" | FAIL as meant: no ticket in 8 s |
| red, the end | `smoke -g` up to the win step (no cancel step), "the room leaves for the result while cut off" | FAIL as meant: still `/drop/live/?code=…` after AWARDED |
| red, the review's checks | subsets: the room's close code expected 1000; "the room reloaded" expected once | FAIL as meant: received 4409; 0 reloads |
| smoke, full | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke --grep-invert F34c` on drop-backend 4005a55 (0.13.31, `DEV_TLS=1`) | PASS twice: before the review (31 passed, 1 skipped) and after its fixes (31 passed, 1 skipped: F32b, the seed's award is off `GET /winners`' first page). F50's delivered step passed too (the fulfilment flag is on in drop-backend's dev stack now) |
| final | `pnpm verify` under the lock, after merging main fa35942 (F48b) into the review's fixes (e06b7ab) | PASS: e2e live 67, static 967, dev 2, no flakes; unit and build green; size, the largest route 284.73 kB. (A first final verify on c857036, before the review, passed too) |

The smoke's result lines (the full run after the review's fixes):
```
F49 cards: / — 3 live clock(s) frozen and dimmed under the offline banner, running again online
F49 cards: /drops/ — 3 live clock(s) frozen and dimmed under the offline banner, running again online
F49 room: opened offline — the offline screen, Try again heard while offline; back online the room opened on its own
F49 room: 8 more of the account's connections — the gateway closed the room's with 4409, the replaced screen, no ticket in 10 s
F49 room: Try again heard while offline; back online it reloaded into the room, leading (its tickets: 200)
F49 room: cut off before the server's close — still the room while it ended (Bid off, no Drop ended); back online, the result
```

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | the four steps green in the full run (lines above), each red first with its rule turned around |
| 2 | done | the final `pnpm verify` green; the panel: live-clock, security, spec PASS; quality FAIL on Q1 (fixed, below) |

## Tests proven
| step | how it went red |
|---|---|
| F49 cards | "the clocks keep running while cut off" (a waiting poll): red, the clocks held. A first flip ("no clock dims", `toHaveCount(0)`) passed at once, before any clock could dim: rewritten |
| F49 offline first | "a Bid bar while offline": red, none |
| F49 4409 | "the room reconnects by itself": red, no ticket |
| F49 the end | "the room leaves for the result while still cut off": red, it stayed in the room |
| F49 4409's close code (review L2) | expected 1000: red, the gateway's code was 4409 |
| F49 offline first, no reload (review L4) | expected one reload: red, none |

## F50's Delivered pill on drop-backend (the proof F50 couldn't get)
drop-backend switched `PRIZE_FULFILLMENT_ENABLED` on in its dev database (that flag only). F50's last smoke step then
passed in both of F49's full runs. Each time, the account's own fresh award went through the dev OPS admin's claim
steps (REACHED, DELIVERY_AGREED, OUT_FOR_DELIVERY, DELIVERED with the ID check). `GET /winners?q=` read it
`deliveryStatus: "DELIVERED"` with `deliveryPhotoUrl: null` (B23f), and Winners' hero showed the Delivered pill:
```
F50: DR-PEX27 delivered on drop-backend — GET /winners DELIVERED (no photo), the pill on Winners' hero   (run 1, before the review)
F50: DR-ZV9CJ delivered on drop-backend — GET /winners DELIVERED (no photo), the pill on Winners' hero   (run 2, after its fixes)
```
H6's switch (F50) passed in both runs too. The two older awards left at DELIVERY_AGREED by F50's skipped runs weren't
touched: the step works on each run's own award.

## What the runs found (no app finding)
- **The room's socket closed after 8 extras, not 5, in every full run.** The dev gateway runs one serving process
  (8001's second PID is uvicorn's reloader parent), with its per-user list in `hub.py` (`_by_user`, the oldest closed
  with 4409 past five). So it still counted about three earlier connections of the account's that the smoke had
  closed. The likeliest are the cards step's cut sockets (closed while their context was offline), but that wasn't
  pinned down. The step opens up to 20, each seen open, and a miss names how many opened and closed. An earlier
  version of this report blamed two gateway processes: wrong (review Q1's premise).
- **Tickets are rate limited per user, 30 a minute** (`rate_limit_ticket_user_count`). A full run spends most of that
  before the 4409 step: once an extra socket's ticket got 429, and once the reloaded room's own ticket did (the room
  then waits out its Retry-After, as the client should). The step waits out a 429 on its own tickets, and gives the
  reloaded room up to 80 s; it logs the room's ticket answers, and names them if the room doesn't reopen.
- **The cards' dim lags the cut slightly:** the offline banner shows first, then the clocks dim and freeze (the client
  notices the closed socket). The step waits for the dim before reading the frozen values.
- **The close during an outage is timing-bound:** a full run reaches the win step ~5 of the seed's ~5.5 minutes in.
  The step cuts at once when the deadline is nearer than 15 s; it ran in the full run.

## Review findings
Four reviewers: live-clock, security and spec PASS; quality FAIL on Q1.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 / L3 | quality, live-clock | MAJOR | The 4409 loop's cap of 12 has no basis: with the limit per gateway process, ~19% of runs could miss | fixed differently: the premise was wrong (one serving process, see above), but the cap still wasn't explained. Up to 20, each extra seen open, the room's own close code asserted, a miss names its counts. Not re-reviewed |
| L2 / S3 / Q2 | live-clock, spec, quality | MINOR | 4409 was inferred from the screen, never read; "no ticket" counted from after the screen; extras never checked open | fixed: the gate keeps the gateway's close code (asserted 4409, red with 1000); no ticket at all over the step and 10 s after (L8's window); each extra must be OPEN |
| L1 / S1 / Q3 | live-clock, spec, quality | MINOR | The outage case could silently not run (no deadline, too near, the cut after the close, an unreachable status read as "too near") | fixed: each case says its own reason, in the log and as a reporter annotation; plan D3 and Risks agree. Not a failure: the run's pace decides it |
| SEC1 / S5 / Q7 | security, spec, quality | MINOR | The parked drafts (an ungated `ignoreHTTPSErrors` spike, token logging, stale text) were committed outside the dev-CA guard's view | fixed: `docs/tasks/F49/drafts/` deleted |
| SEC2 | security | MINOR | The Node sockets weren't held to the gated gateway | fixed: each ticket's URL must be the gated gateway's origin |
| L4 | live-clock | MINOR | "Opens by itself" wasn't proven (a reload would pass) | fixed: no page load from the tap to ready (red with one expected) |
| S4 | spec | MINOR | D3's "Bid at the server's fee" wasn't asserted | fixed: the bar reads Bid at the drop's ladder fee for the next bid |
| Q4 | quality | MINOR | The cards step's waits could exceed the 60 s test timeout | fixed: 150 s |
| Q5 | quality | MINOR | A ticket retry right after the abort could be caught by the hold for good | fixed: the hold keeps the first request only and passes any later one on (unrouting first made Playwright handle the held route: tried, reverted) |
| Q6 | quality | MINOR | An unexplained 3 s sleep after AWARDED | kept, explained: time for a client that wrongly ended the drop by its own clock to leave |
| S2 / S6 | spec | MINOR | The plan's 4409 reason and D5's outcome were stale | fixed (plan D3, D5) |
| L5 | live-clock | MINOR | The resumed cards aren't compared with the server's deadline | not done: the client goes live only on a fresh sync (the reviewer confirmed it in `live-clock.tsx`), and F44's room step pins the room's clock to the server's; a follow-up if wanted |
| L6 | live-clock | MINOR | The end's cut closes only the context's last routed socket | kept: it is the room's (the cards' pages route their own), and a wrong pick fails at the banner, never passes |
| L7 / L8 | live-clock | NOTE | Assert 0:00 at the end; widen the no-ticket window | L8 taken (10 s); L7 not: the room's clock may hold its last value while stale, so 0:00 isn't a rule to pin |

Notes:
- security / live-clock: `roomPage` seeds each tab with the gate's tokens; a refresh in one tab could leave another with a
  rotated refresh token. Safe within the access token's 15 minutes, which the cards step runs inside.

## Gaps
- F34c is excluded from every run here: it fails on drop-backend 0.13.31 (its replay lacks the report's `bidIds`),
  lane A's F51.
- Each step proves the real gateway's side once per run; the fake server's e2e (F43, F43b, F43c) still pins each
  screen's copy and layout.

## Follow-ups (for the PM)
- drop-backend, for a look: its dev gateway still counted ~3 connections the smoke had closed (likely closed while the
  browser context was offline). If a closed socket stays counted until a heartbeat drops it, a user coming back online
  could meet a 4409 sooner than five live connections. A probe on drop-backend's side would say.
- L5: compare a resumed card's clock with the server's deadline (as F44's room step does), if wanted.
