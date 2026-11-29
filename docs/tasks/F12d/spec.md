---
id: F12d
title: "F12a's MINOR follow-ups and weak guards"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F12c, F40]
frames: []
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: false
---
# F12d — F12a's MINOR follow-ups and weak guards

**Depends on:** F12c, F40 (many of these sit in files F40's Back fix changes)  
**Read first:** docs/tasks/F12a/report.md (Review findings, notes, weak guards)

## Scope
- F12a's MINORs: Q2 (an offline code lookup shows G3), Q4 (the `NOT_AVAILABLE_YET` branch's test), Q5
  (`useAnsweredHere`'s subscription), Q6 (Help's failed by-code read), Q7 (F29b Q2's move half), M3 (ladder sums by
  hand), L2 (a REST drop read that fails for good in the room), L3 (the 250 ms ticker's test), L4 (Detail's offset from
  the drop read), C2 (401 on `security: []` operations), C3 (`POST /support/cases` validation), C4 (the winners clamp).
- The waiting room's D5 one-ask latch (`wait-screen.tsx:202-209`), as the room's L1 fix.
- The weak guards: F26a D5's no-break test, F26a D2's absent Your drops, F27b D4's `/drops/` href.
- F12a's notes: Help's "today" and the inbox's first-frame "now" on the phone's clock; `serverOffsetMs` from one answer.
- Whatever F12c's panel leaves as MINOR.

## Acceptance criteria
1. Each item fixed with a test that fails before it, or closed with its reason in the report.
2. `pnpm verify` green.
