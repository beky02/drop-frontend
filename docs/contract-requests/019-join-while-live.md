---
status: synced # proposed → accepted → in-contract → synced · 0.13.0: join while live (B20); synced with 0.13.13 (B20a) by F37 (aa17b22)
requested_by: F14
contract_version: 0.12.0
---

# Join a drop while it is live

## Why the frontend needs it
The product owner decided on 24 Nov 2026 that a user can join a drop while it is live, not only before it starts
([ADR-F10](../decisions/ADR-F10-join-while-live.md); PRD §1.1 "Joining" updated the same day).

Contract 0.12.0 refuses that: `POST /drops/{dropId}/join` answers 409 `JOIN_CLOSED` when the drop is "not SCHEDULED,
already started, or registration not open yet", and TDD §5's join check is `status = 'SCHEDULED' AND
clock_timestamp() < start_at`. So today a user who opens a live drop from Home (A2 "Enter live") or a reminder can
only watch: G5 "Joining closed" → "Watch live", the live room as a spectator with no bid bar.

The live protocol already allows the rest: the WS `you` says "After joining while watching, send sub again to get
yours", and the mini-app does that (`LiveClient.resync`, F07a).

## Proposed change
A rule change on one existing endpoint. No field is removed; a request that was refused now succeeds.

1. **`POST /drops/{dropId}/join`** is accepted while the drop is `SCHEDULED` with registration open (as today) **or
   `LIVE` before its deadline**. The same checks as before the start apply: consent, balance for the entry fee
   (`INSUFFICIENT_FUNDS` with `shortfallSantim`), daily and monthly limits, break, exclusion, `FLAG_OFF`, and
   `ALREADY_JOINED` (200). A join and the close are decided under the drop's lock on the database clock, like a bid:
   a join that loses the race is `JOIN_CLOSED` and charges nothing.
2. **`JOIN_CLOSED`** then means: registration not open yet, or the drop is `PAUSED`, `POSTPONED`, `CANCELLED` or over
   (`CLOSED`, `AWARDED`, `NO_WINNER`, `FULFILLED`, `FORFEITED`), or the deadline has passed. Update its description
   on the join's 409 and in the error-code list.

   ```yaml
   "409":
     description: >-
       JOIN_CLOSED (registration not open yet; the drop is PAUSED, POSTPONED, CANCELLED or over; or a LIVE drop's
       deadline has passed) | INSUFFICIENT_FUNDS (with shortfallSantim) | LIMIT_REACHED_DAILY |
       LIMIT_REACHED_MONTHLY | ON_BREAK (with breakUntil) | EXCLUDED | FLAG_OFF (paid entry while paid bidding is
       off). Nothing was charged or stored.
   ```
3. **`DELETE /drops/{dropId}/join`** (leave) stays before the start only: once live, `JOIN_CLOSED` as today.
4. **WS:** a join while live sends `registered` with the new count (as before the start). The joining user's next
   `sub` gets a snapshot with `isRegistered: true` and their `you` (already described).
5. **`DropSummary` / `DropDetail`:** a field the Home card and A3 can use to show "Join" on a live drop, so the client
   doesn't guess from `status` alone. Proposed: `joinOpen: boolean` — true while a join would be accepted (ignoring
   the caller's own balance, limits and breaks). Optional, so it is additive.

   ```yaml
   joinOpen:
     type: boolean
     description: >-
       True while POST /drops/{id}/join would be accepted for an eligible user: registration open on a SCHEDULED
       drop, or a LIVE drop before its deadline. False otherwise. The caller's balance, limits and breaks are not
       considered.
   ```
6. Changelog under **Frontend (mini-app)** and **Frontend (admin)** (the admin live monitor's registered count grows
   during the drop; the funding gate is still checked at the start only).

## Questions for drop-backend and the product owner
- **A cut-off?** This request opens joining until the deadline, as the product owner said ("while the drop is live").
  If the final phase (0:30 resets) or a minimum time left should close joining, say which; `joinOpen` and
  `JOIN_CLOSED` carry it.
- **PAUSED:** proposed closed while paused (the clock is frozen and no bid is accepted), open again on resume.
- **Fairness log:** does a late join appear in the public bid log or the day hash? Proposed: no, as joins before the
  start don't.

## Golden cases
None. The clock, phases and fee ladder don't change; a late joiner's first bid is bid number 1 at the ladder's first
fee, like anyone's.

## Clients affected
Mini-app (Home card, A3 detail, A4/A4b join sheets, the live room's spectator bar, G5) and admin (live monitor count).

## Until it lands
F14 waits for the contract. Nothing is faked: no MSW handler accepts a live join before the contract says so. The
live room keeps the spectator state and G5 as today.
