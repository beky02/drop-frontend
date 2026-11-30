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
     while offline (busy); back online the room opens by itself, ready.
  3. **4409** (right after F44's room step, the account leading): the smoke opens the account's own sockets, one at a
     time, each with its own ticket, until the room's closes. The replaced screen, no Bid bar, no ticket for 6 s (no
     reconnect by itself); Try again while offline is heard; back online it reloads into the room, leading.
  4. **A close during an outage** (inside the win step): the room cut off 15 s before the server's deadline (at once
     when nearer, but more than 8 s); the drop must still be LIVE after the cut. While the drop ends: still the room, Bid
     off, no "Drop ended"; back online, the result. A close too near to cut first is said in the log.
- **Helpers:** `roomPage`, `cutOff` (the context offline plus the given sockets closed with 3000) and `openSocket`
  (a Node socket, open or closed, through `NODE_EXTRA_CA_CERTS`).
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
| smoke, full | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke --grep-invert F34c` on drop-backend 4005a55 (0.13.31, `DEV_TLS=1`) | PASS: 31 passed, 1 skipped (F32b: the seed's award is off `GET /winners`' first page) |
| final | `pnpm verify` under the lock | (below) |

The smoke's result lines (the full run):
```
F49 cards: / — 3 live clock(s) frozen and dimmed under the offline banner, running again online
F49 cards: /drops/ — 3 live clock(s) frozen and dimmed under the offline banner, running again online
F49 room: opened offline — the offline screen, Try again heard while offline; back online the room opened on its own
F49 room: 8 more of the account's connections — the room's closed (4409), the replaced screen, no reconnect in 6 s
F49 room: Try again heard while offline; back online it reloaded into the room, leading (its tickets: 200)
F49 room: cut off before the server's close — still the room while it ended (Bid off, no Drop ended); back online, the result
```

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | the four steps green in the full run (lines above), each red first with its rule turned around |
| 2 | pending | the final `pnpm verify`; the panel (live-clock, security, quality, spec) |

## Tests proven
| step | how it went red |
|---|---|
| F49 cards | "the clocks keep running while cut off" (a waiting poll): red, the clocks held. A first flip ("no clock dims", `toHaveCount(0)`) passed at once, before any clock could dim: rewritten |
| F49 offline first | "a Bid bar while offline": red, none |
| F49 4409 | "the room reconnects by itself": red, no ticket |
| F49 the end | "the room leaves for the result while still cut off": red, it stayed in the room |

## What the runs found (no app finding)
- **The gateway's socket limit is per process.** drop-backend's dev stack runs two gateway processes on 8001, each with
  its own in-memory list per user (`hub.py` `_by_user`; "more than 5 connections on one server"). The account's extra
  sockets spread over both, so the room's closed after 8, not 5. The step opens up to 12, one at a time, until the
  room's replaced screen shows.
- **Tickets are rate limited per user, 30 a minute** (`rate_limit_ticket_user_count`). A full run spends most of that
  before the 4409 step: once an extra socket's ticket got 429, and once the reloaded room's own ticket did (the room
  then waits out its Retry-After, as the client should). The step waits out a 429 on its own tickets, and gives the
  reloaded room up to 80 s; it logs the room's ticket answers, and names them if the room doesn't reopen.
- **The cards' dim lags the cut slightly:** the offline banner shows first, then the clocks dim and freeze (the client
  notices the closed socket). The step waits for the dim before reading the frozen values.
- **The close during an outage is timing-bound:** a full run reaches the win step ~5 of the seed's ~5.5 minutes in.
  The step cuts at once when the deadline is nearer than 15 s; it ran in the full run.

## Review findings

## Gaps
- F34c is excluded from every run here: it fails on drop-backend 0.13.31 (its replay lacks the report's `bidIds`),
  lane A's F51.
- Each step proves the real gateway's side once per run; the fake server's e2e (F43, F43b, F43c) still pins each
  screen's copy and layout.

## Follow-ups (for the PM)
- drop-backend: the per-process socket limit means a user with sockets on two gateway processes can hold up to 10. The
  contract says "on one server", so it's as written; worth a line if the owner expects 5 in all.
