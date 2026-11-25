---
id: F07b
title: "Split from F07: the top-up sheet and the telebirr hand-off"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04d, F07a]
frames: ["B2–B4", "G4"]
touches_money: true # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer (telebirr bridge)
---
# F07b — The top-up sheet and the telebirr hand-off

**Design frames:** B2–B4, G4  
**Depends on:** F04d (the kept order it builds on), F07a  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/telebirr.md, `docs/tasks/F07/spec.md` (the parent:
its Scope and Notes are this task's), `docs/tasks/BACKLOG.md` §4 (F07 rows), contracts/

## Goal
**On the critical path since 24 Nov 2026:** every bid is paid from the balance (ADR-F09, no free bids), so a user
who can't cover a fee can't bid until this exists.

A user tops up their DROP balance: picks an amount, pays in telebirr's own sheet, and comes back to where they started
(the waiting room, A4b or C9a) with the balance the server confirms.

## Scope
F07's top-up and return-path items, unchanged: the top-up sheet (chips + custom), `POST /wallet/topups` →
`telebirr.pay(payload)` → poll → B4 or G4, the `BALANCE_CAP` message, and the return to the originating screen. All of
F07's Notes apply.

## Acceptance criteria
F07's criteria 1 and 2.

## Notes
Split from F07 on 23 Nov 2026 at the user's request: deferred until the tasks before it in README "Next up" are done.
Moved up on 24 Nov 2026: paid bids only (ADR-F09) puts the top-up on the critical path, right after F13 and F06h.
Real telebirr top-ups also wait for F04e part B (request 014) and telebirr's real bridge names (`docs/telebirr.md`
Q1/Q2).
