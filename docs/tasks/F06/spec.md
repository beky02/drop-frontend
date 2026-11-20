---
id: F06
title: "Live room — every state"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F03a, F03b, F05]
frames: ["C1–C11", "F7"] # LiveRoom.dc.html views
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F06 — Live room — every state

**Design frames:** C1–C11, F7 (LiveRoom.dc.html views)  
**Depends on:** F03a F03b F05 (narrowed from F03 at the F03 plan gate)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/drop/live?id=` per design-spec §5: app bar, scroll area, pinned bottom bar; states C1–C11 driven only by `useLiveDrop` + bid responses.
- Bid flow: tap → `sending` lock → `POST /drops/{id}/bids {expectedBidNumber, useFreeToken}` with a fresh idempotency key → 201: toast + haptic; 409: map via design-spec §6. First bid in a drop shows the C1 sheet once (per drop, remembered in sessionStorage).
- Free tokens: if `you.freeTokens > 0`, ask once per drop "Use free bids first?" (default yes) and send `useFreeToken`.
- C9a quick top-up chips open the top-up sheet (F07); hidden in phase 4 (design-spec §8.6).
- Spectator mode (`isRegistered=false`): no bid bar.
- F7 reality check sheet when the server flags it (field TBD — add a "Contract request" if missing).
- Navigate to `/drop/result?id=` on `closed`/`cancelled`.

## Acceptance criteria
1. Playwright drives the fake server through C1→C2→C3→C4→C5→C6→C7→C8 and C9a/b/c, C10, C11; screenshot each in am/en and compare with the frames.
2. The client never shows "You're leading" before the server confirms (test with a delayed 201).
3. A late 409 TOO_LATE shows the toast with the right seconds from `lateByMs`.
4. Countdown matches `deadlineAt − serverNow` within 250 ms.

## Notes
From F03a's review (20 Nov 2026):
- `Banner variant="reconnecting"` has no live region of its own (one added with its text isn't read): render it
  inside the room's always-mounted region (like `ToastSlot`) so "Reconnecting…" is announced (a11y A3).
- The phase banner's 3 s run from mount: give `<Banner variant="phase">` a `key` per `phase.soon`, and test two phase
  changes inside 3 s (live-clock L4). Any countdown in its text comes from `useNow` + core-ts `nextPhaseAt`.
