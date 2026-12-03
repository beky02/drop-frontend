---
id: F57d
title: "The live client keeps a quiet socket through a short hide: no ticket on a return under 30 s"
status: superseded # folded into F66 (the owner, 3 Dec 2026: "All fixes in one task")
lane: A # after F62 (same file: packages/live/src/client.ts); the PM, 3 Dec 2026
depends_on: [F62]
frames: []
touches_money: false
touches_live: true # the stale and replace timers' cadence
touches_ui: false
touches_api: false
touches_security: false
owns:
  - packages/live/src/client.ts # re-arm the stale and replace timers when the ping cadence changes
  - packages/live/src/*.test.ts
  - e2e/api-calls*.spec.ts # Home's 20 s return: 0 tickets
  - docs/tasks/F57d/**
---
# F57d — The live client keeps a quiet socket through a short hide

**Read first:** F57b's report (review S1, the follow-up it names); `packages/live/src/client.ts` (`LIVE_TIMING`:
`pingActiveMs` 2 s, `pingIdleMs` 5 s, `replaceAfterMs` 6 s, `hiddenCloseAfterMs` 30 s; `ping()`, `pingEveryMs()`,
`cadenceSlackMs()`, the replace timer armed in `onopen`); F57's api-policy.md rule 3 (a return under 30 s costs nothing).

## Goal
F57b's review (spec S1, a MAJOR the PM accepted as this follow-up, 3 Dec 2026): a 20 s return to Home still costs one
`POST /live/ticket`. F57b keeps Home's cards following through a hide under 30 s, but the live client undoes it:
- hidden, it slows its pings to every 5 s;
- its 6 s "no message, replace the socket" timer keeps the 2 s cadence's slack;
- so a quiet socket (Home's lifecycle-only cards: no bids, no events) is replaced while hidden;
- the return then needs a new ticket and a new snapshot.

The owner's stance (3 Dec: "don't overload our backend… be very brave") wants 0 calls on such a return.

## Scope
1. When the ping cadence changes (hidden ↔ visible, idle ↔ active), re-arm the stale and replace timers for the new
   cadence, so a socket that answers its pings is never judged silent because the client itself pinged less often.
2. A socket that really stops answering is still replaced: `pongsMissedDead` and the stale display keep their meaning
   at either cadence. The hidden close at 30 s is unchanged.
3. Home, Drops and the room: a return under 30 s with the socket alive costs 0 tickets and 0 REST reads (the call
   budget's Home journey gains this row).

Out:
- Any other timing rule, and the diagnostics (F62).

## Acceptance criteria
1. Unit tests with fake timers, each seen failing first:
   - a quiet socket hidden for 20 s isn't replaced, and its next pong keeps it;
   - a socket that stops answering while hidden is replaced after `pongsMissedDead` slow pings;
   - visible again, the 2 s cadence and its 6 s replace come back at once.
2. The call budget: Home's 20 s return makes 0 calls, the ticket included. The existing live-clock tests stay green.
3. `pnpm verify` green; the smoke passes; no BLOCKER or MAJOR open. Reviewers: live-clock, quality, spec.

## Notes
- Size S (~1 h).
- F62's log (`?livelog=1`) shows the same thing on staging as `silent` replacements while hidden. Run it once after F57d
  to confirm they're gone.
