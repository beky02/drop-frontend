---
id: F06a
title: "Split from F06: the live room and every state the server's state produces"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F03a, F03b, F05, F05e, F05f]
frames: ["C1", "C4–C11", "Spectator", "G1", "G3"] # LiveRoom.dc.html views; C1 without its sheet, C8 without its toast
touches_money: true # true → money-reviewer (the button's price is what F06b sends)
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (fake live server control op)
touches_security: false # true → security-reviewer
---
# F06a — The live room and every state the server's state produces

> **Changed (24 Nov 2026):** joining stays open while a drop is live ([ADR-F10](../../decisions/ADR-F10-join-while-live.md)); [F14](../F14/spec.md) replaces the "joining closed → watch only" behaviour below once contract request 019 lands. Kept as history.

**Design frames:** C1 (no sheet), C4–C7, C8 (no toast), C9a–C9c (C9a's tap is F06c), C10, C11, spectator, G1, G3  
**Depends on:** F03a F03b F05 F05e F05f  
**Read first:** CLAUDE.md, docs/design/design-spec.md §3, §5, §8, docs/tdd.md §6, §9, `docs/tasks/F06/spec.md` notes,
`docs/tasks/F06/plan.md`

## Goal
A registered user or a spectator opens `/drop/live?id=` and sees the drop as the server has it: clock, phase, leader,
the last bids, where they stand, what they have spent, and the bid button in the state the server's data gives —
never from a tap. F06b then only adds the send.

## Scope
- `/drop/live?id=` per design-spec §5: app bar, scroll area, pinned bottom bar, from `useLiveDrop` with the REST
  fallback (`GET /drops/{id}/me`, `/wallet`, `/me`) while there is no `you`.
- States C1 (not yet bid), C4, C5 (outbid haptic), C6 banner, C7, C8 (ended), C9a (button with amount, paused in
  phase 4), C9b, C9c (daily, monthly), C10, C11, spectator, paused, "checking your bids", G1, G3.
- Navigation: result on closed/cancelled, detail on postponed, waiting room on scheduled.
- Error boundaries around the feed and the bar.

Out (do not build here): the bid send and its answers, the C1 sheet, free-token ask (F06b); C9a's tap, F7 (F06c).

## Acceptance criteria
1. Playwright drives the fake live server into every state of the plan's Screens and states table and screenshots it
   at 360 × 800 in am and en; one test walks C4 → C5 → C6 → C10 → back on one socket.
2. Leading shows only when the server's user state says `isLeader` and the snapshot's leader is the user; a newer bid
   by someone else shows outbid at once, with one outbid haptic.
3. The countdown matches `deadlineAt − serverNow` within 250 ms (fake live with a server offset).
4. A spectator gets no bid bar.
5. Closed or cancelled → `/drop/result?id=`; postponed → `/drop?id=`; scheduled → `/drop/wait?id=`.
6. The button's fee and the bid number F06b will send come from one server object; the hint's "then" fee from the
   ladder (its "next" is the button's fee).
7. A malformed feed row doesn't take the clock and the button down.
8. "Reconnecting…" is read in the room's always-mounted live region; two `phase.soon` within 3 s each show 3 s.

## Notes
Split from F06 at its plan gate (23 Nov 2026). Decisions D1–D9 and Q1–Q2 in `docs/tasks/F06/plan.md`.
