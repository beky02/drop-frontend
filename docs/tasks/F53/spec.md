---
id: F53
title: "The winner moment when a live drop ends: the live room, Home's and Drops' cards, Detail (the owner's design)"
status: blocked # waiting for the owner's design (the owner, 1 Dec 2026: "i will provide you a design")
lane: A # the PM's choice when it unblocks
depends_on: [F51]
frames: [] # the owner's design, to be added here when it arrives
touches_money: false # no amount shown unless the design asks (then money-copy approval)
touches_live: true # the server's `closed` event drives it
touches_ui: true
touches_api: false
touches_security: false # nickname only (rule 9)
owns:
  - apps/miniapp/src/features/live/** # the room's end state and its move to the result
  - apps/miniapp/src/features/drops/** # Home's and Drops' live cards
  - apps/miniapp/src/features/drop/** # Detail's lobby when its drop ends
  - packages/ui/src/** # a shared end-moment piece, if the design calls for one
  - packages/i18n/src/messages/{live,liveRoom,home,drops,dropDetail}/{en,am}.json # owner-approved lines only
  - docs/v2/money-copy.md # the new rows, once approved
  - e2e/** # the end moment's states, en and am
  - docs/tasks/F53/**
---
# F53 — The winner moment when a live drop ends

**Read first:** the owner's design (to come); `features/live/room-access.ts` (the room goes to the result on `closed`
today), `features/live/room-screen.tsx` ("Drop ended · result coming"), `features/drops/live-clock.tsx` (the cards
follow up to 10 drops on the one socket), `contracts/ws-events.schema.json` `closed` (`winnerHandle` — null for
NO_WINNER —, `totalBids`, `closedAt`), `docs/handoff/03-flows.md` §7.

## Goal
The owner (30 Nov 2026): "when a drop live ended, in live drop detail it should show some kind of winner feeling and
should changed to result screen … i want to show the live drop is ended and winner should be announced. for the live
drop card or item in the home, when live ended for user who are in the home should see the live is ended and know the
winner." Today the room shows "Drop ended · result coming" and jumps to the result the moment the server says `closed`;
Home's card only freezes.

## What was tried and turned down (1 Dec 2026)
- **Falling drops in DROP's colours** (a confetti-like burst over the room and inside the card): "i do not like the
  animations it is not premium".
- **A calm reveal** (the clock panel turns indigo, a mint seal draws closed while the server confirms, the winner's
  avatar and name rise in, one sheen across the prize; the card flips to ENDED with a winner row): "i don't like it i will
  provide you a design".
Build the owner's design, not either of these.

## Rules any design keeps (from CLAUDE.md and the contract)
- **The server's word only (rule 2):** the moment starts on the WS `closed` event (it carries `winnerHandle`), never when
  the phone's clock reaches 0:00 (a last bid can still land). At 0:00 the room keeps today's "Drop ended · result
  coming" until `closed`.
- **No sheet in the live room (O38, rule 7):** the room changes in place.
- **Privacy (rule 9):** the winner by nickname only, never a number.
- **After the close, the result is public:** Home's and Drops' cards may show the winner to anyone, joined or not; while
  the drop is live, someone who hasn't joined still sees only the lobby (rule 11).
- **Outcomes:** you won, someone else won, no winner (`winnerHandle` null), cancelled (no celebration; the refund result).
- **Reduced motion** respected (no movement, the states still change); a screen reader hears the end and the winner
  (a polite live region).
- **Budget:** every route stays under 290 kB gzipped (about 5 kB left on 1 Dec): no animation library unless the
  design needs one and the budget allows it.
- **Copy:** every new line in en and am goes to the owner before it ships; money lines into `money-copy.md`.

## Scope (when the design arrives)
The room's end moment and its move to the result; Home's and Drops' live cards; Detail's lobby when its drop ends; each
outcome above in en and am with `checkScreen()`; e2e on the fake live server's `closed` (winner = you / another / null)
and on drop-backend in the smoke.

## Acceptance criteria
1. Matches the owner's design in every state, en and am, at 360 × 800 (design-match PASS).
2. Starts only on the server's `closed`; no moment on a clock reaching 0:00 while a bid lands (a test each).
3. `pnpm verify` green with every route under 290 kB; no BLOCKER or MAJOR open. Reviewers: design-match, live-clock,
   quality, spec, security (privacy).

## Notes
- Blocked until the owner's design; the PM sizes it then (about 3 h as first scoped).
