# A user can join a drop while it is live

**Status:** accepted · 24 Nov 2026 · replaces PRD v2.0 §1.1 "registration closes at start" · waits for contract
request 019

## Decision
Joining stays open after a drop starts: a user who opens a live drop (Home's live card, a reminder, a shared link,
the live room as a watcher) can pay the entry fee and start bidding in the same drop. Joining closes when the drop
ends, is paused, postponed or cancelled.

## Why
The product owner's request (24 Nov 2026): "we should allow the user to join while the drop is live".

## Consequences
- **Mini-app (F14):** the Home card for a live drop the user hasn't joined says "Join" with the entry fee instead of
  only "Enter live"; A3 Detail keeps its join bar while live; the live room's spectator state gets a join bar ("Join ·
  ETB 10") that opens the join sheet (A4, or A4b when the balance is short) and, after the server's 201, resubscribes
  (`LiveClient.resync`) to get the user's `you` and the bid bar. G5 "Joining closed" stays for a drop that is over,
  paused, postponed or cancelled.
- A late joiner's first bid is bid number 1 at the ladder's first fee, and C1's max-spend sheet shows as usual
  (CLAUDE.md rule 7). The clock and the fee ladder don't change.
- Copy changes: A3's "Joining closes at 8:00 PM" and the join sheet's closing line say joining stays open until the
  drop ends (product copy, am and en).
- The funding gate (PRD §9) is still checked at the start: late joins add revenue but don't decide whether a drop runs.
- **Contract:** 0.12.0 answers `JOIN_CLOSED` once a drop starts. Request
  [019](../contract-requests/019-join-while-live.md) asks drop-backend to accept joins while LIVE and add `joinOpen`.
  F14 waits for it; nothing is faked meanwhile.

## Open questions (in request 019)
- A cut-off before the end (for example the final phase), or open until the deadline as decided here.
- Closed while PAUSED (proposed).
