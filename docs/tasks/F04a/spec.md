---
id: F04a
title: "Split from F04: Home and its edge states"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02, F03a, F03c]
frames: ["A2", "G1", "G2", "G3"]
touches_money: true # true → money-reviewer (entry fee on the cards, the balance chip)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /drops, GET /wallet, PATCH /me/preferences)
touches_security: true # true → security-reviewer (hrefs and photo URLs built from API data)
---
# F04a — Home

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** A2, G1, G2, G3  
**Depends on:** F02, F03a, F03c  
**Read first:** CLAUDE.md, docs/tasks/F04/spec.md and plan.md, docs/design/design-spec.md §3/§4/§6/§8, contracts/
operations: `GET /drops`, `GET /wallet`, `GET /me`, `PATCH /me/preferences`

## Goal
A user opens the mini-app and sees today's drops: their balance and free bids, the Live now · Upcoming · Results
tabs, a card per drop whose one button names its price or where it goes, the recent winners and the bottom nav —
with G1 while loading, G2 when a tab is empty ("Turn on drop alerts", "Try a practice drop") and G3 offline.

## Scope
- `/` Home: chips (`GET /wallet`), tabs (`GET /drops?status=`), `DropCard` per drop (actions as links), recent winners
  (from the Results tab), `BottomNav`; G1, G2 (+ `PATCH /me/preferences {newDropAlerts:true}`), G3, generic error.
- `DropCard` link + `result` action, `WinnerRow`, `BOTTOM_NAV_SPACE` export in `@drop/ui`.
- Query keys and options for drops and wallet in `@drop/api`.

Out (do not build here): Detail, the join sheets, G5 (F04b); the screens Home links to (F06–F10).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A2, G1, G2, G3 match design-spec in am and en (screenshots at 360 × 800).
2. A free-entry drop's card reads "Join · Free" (F04 AC 4, Home).
3. Each card's action is a link to where its status says (live room, waiting room, Detail, result).
4. G2's "Turn on drop alerts" sends one `PATCH /me/preferences {newDropAlerts:true}` (busy until answered) and
   disappears once the server has it.
5. G3 on a network failure; "Try again" refetches.
6. The header chips show the server's balance and free bids, and none without a session.
7. Recent winners come from the Results tab's answer.
8. An empty Live now tab opens Home on Upcoming.

## Notes
Split from F04 at its plan gate (21 Nov 2026); decisions in docs/tasks/F04/plan.md (Q1 clock times, Q2 winners).
