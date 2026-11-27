# A postponed drop moves its start; no funding gate at the start

**Status:** accepted (the owner, 27 Nov 2026, at F23's merge) · proposed 26 Nov 2026 · F23 · supersedes two points of [ADR-F10](ADR-F10-join-while-live.md) · follows
drop-backend's ADR-019 (join while live, the lobby) and ADR-020 (no hard stop, admin postpone instead of the funding
gate), contract 0.13.0–0.13.2

## Context
ADR-F10 (24 Nov 2026) opened joining while a drop is live. Two of its lines are now stale against drop-backend's
decisions of 26 Nov 2026:
- "Joining closes when the drop ends, is paused, **postponed** or cancelled" and "G5 'Joining closed' stays for a drop
  that is over, paused, **postponed** or cancelled". ADR-019 §1 and ADR-020 §5: a postponed drop stays SCHEDULED with a
  new `startAt` (and `postponedFromStartAt`, the first start); registrations and entry fees carry over, nothing is
  refunded, and joining stays open until the new start.
- "The funding gate (PRD §9) is still checked at the start". ADR-020 §4: the engine's T−30 funding gate and its
  refunds go (B25); an admin postpones a drop by hand instead (two admins, like pause and cancel).

## Decision
1. **Postponed means moved, not ended.** The mini-app treats WS `postponed` (with `startAt`, `postponedFromStartAt`)
   as a new start for a drop that is still SCHEDULED: the countdown runs to the new `startAt`, entries and the
   registered count stay, joining stays open (`joinOpen`), and nothing is refunded or shown as returned. A `postponed`
   with `startAt` ends nothing; one without it (the real server before B25 marks it built) keeps today's end. The waiting room and Detail show the
   new start ("Moved to …", the V2 copy belongs to the screen tasks: F27, F29).
2. **POSTPONED as a status is history.** `DropStatus` keeps POSTPONED for drops postponed before B25; the app reads it
   as today's V1 "postponed" card or result where it already does, and never produces it in its mocks for new
   behaviour. `GET /drops` lists a postponed drop under upcoming.
3. **No funding gate in the client.** Nothing in the mini-app waits for, counts toward or explains a minimum number of
   registrations; `minRegistrations` is never read. A drop either starts at its (possibly moved) `startAt` or is
   cancelled by admins (refunds as today).
4. ADR-F10's other points stand: joining while LIVE until `deadlineAt`, closed while PAUSED, cancelled or over;
   a late joiner's first bid is bid 1 at the first fee.

## Consequences
- **F23 (contract 0.13):** `packages/live` keeps a postponed drop SCHEDULED with the new `startAt`; MSW and the
  fake live server send the new `postponed` shape; the sim never produces POSTPONED for a new postpone. The V1
  waiting room re-reads the drop after `postponed` and shows its countdown to the new start with today's strings.
- **F27, F29** (Detail, waiting room, result): "Moved to …" with the new and old start, in en and am (money-copy is
  untouched: nothing is refunded). G5 "Joining closed" no longer lists postponed.
- **F32** (notifications): DROP_POSTPONED with the new and the old start.
- Until B25 is deployed the real server still runs the funding gate and sends today's `postponed` (an end, with
  refunds): live mode gates on the marks (`WS postponed.startAt` is `x-implemented: false`, B25), so a `postponed`
  without `startAt` keeps today's ending behaviour.

## Open
- Accepted by the owner at F23's merge, 27 Nov 2026.
