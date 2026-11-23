---
id: F05g
title: "Follow-up to F05: the live rules contract 0.6.0–0.10.0 added (feed order, error, 4409, pausedAt, refetch jitter)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F05f, F06b]
frames: [] # existing states only: C4/C5 feed, C7 paused clock, the room's not-found and generic error
touches_money: false # the cancelled/postponed refetch moves by at most 2 s; no amount, key or write changes
touches_live: true # socket close codes, the error message, the snapshot fold, the paused clock
touches_ui: true # the room shows not-found / the generic error for two new client states
touches_api: true # contract-keeper: ws-events.schema.json rules
touches_security: false
---
# F05g — The live rules contract 0.6.0–0.10.0 added

**Design frames:** — (existing states: C4/C5 feed, C7, the room's not-found, the generic error)  
**Depends on:** F05f, F06b  
**Read first:** `contracts/ws-events.schema.json` (top description: close codes; `snapshot`, `error`), drop-backend
`contracts/CHANGELOG.md` 0.6.0 (the refetch jitter), the memory note of the 0.10.0 audit (repeated under Scope).

## Goal
The 0.10.0 sync was mechanical. A contract-keeper audit found five rules the real backend already follows that the
live client breaks. Under real traffic the feed shows bids in the wrong order, a drop the server doesn't know
reconnects for ever (and gets the socket closed with 1008), the client reconnects after the server closes its oldest
connection with 4409, a paused clock seen first in a snapshot shows nothing, and every client refetches at the same
instant after a cancel. Fix them with the smallest safe diff.

## Scope
| # | Contract rule | Today |
| --- | --- | --- |
| R1 | `snapshot.recentBids`: the last 20 bids, **oldest first** | kept as sent and the fold prepends new bids, so the feed is mixed; `testing/samples.ts` builds snapshots newest first, so tests can't see it |
| R2 | `error` `NOT_FOUND`: no such drop, don't retry (after 5 on one connection → 1008) | dropped; the snapshot wait replaces the socket and `sub`s again, for ever |
| R3 | close `4409`: the user's oldest connection was closed, don't reconnect automatically | reconnects with backoff |
| R4 | `snapshot.pausedAt`: while PAUSED, time left = `deadlineAt − pausedAt` | ignored; a pause seen first in a snapshot shows no time |
| R5 | on `cancelled`/`postponed`, refetch `/drops/{id}/me` and the wallet after a random 0–2 s | refetched at once |

Out (do not build here):
- `TOO_MANY_SUBSCRIPTIONS`: the mini-app follows one or two drops; it is logged, and the snapshot wait's new socket
  starts with no subscriptions (as today).
- Re-`sub` after joining while watching (F07); waiting room and ledger (F10); C9a (F06c); the A4b top-up gaps (F04e).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. R1: whatever order a snapshot's rows come in, the feed shows them newest first, and bids after it stay on top;
   the sample snapshots are oldest first, as the contract sends them.
2. R2: after `error` `NOT_FOUND` for a drop the client sends no further `sub` for it on any socket and doesn't
   replace the socket for it; the room shows its not-found state.
3. R3: after close 4409 the client opens no socket and asks for no ticket (backoff, `online` and becoming visible
   included); the room shows the generic error, whose "Try again" starts over.
4. R4: a PAUSED snapshot with `pausedAt` shows `deadlineAt − pausedAt`, frozen, without a `paused` event.
5. R5: the refetch after `cancelled`/`postponed` waits a random 0–2 s, happens once, and is dropped on a hand-over.
6. `pnpm verify` passes.

## Notes
- 2026-11-23: created at the user's yes ("Yes, live gaps") after merging F06d. Keep it short (memory: not 2 h).
