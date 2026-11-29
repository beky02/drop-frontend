---
id: F12d
title: "F12a's and F12c's MINOR follow-ups: the real bugs and test gaps fixed, the rest closed"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F12c, F40]
frames: []
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: true
owns:
  - apps/miniapp/src/** # the files each fixed MINOR names (plan.md's table), never features/me/** (lane B's F30e)
  - packages/api/src/mocks/areas/{winners,auth}/** # C1, C5; never the me area (F30e)
  - packages/api/src/mocks/contract.test.ts # C7
  - scripts/api-mode.{mjs,test.mjs} # SEC2
  - packages/config/eslint.mjs # Q4's message only
  - packages/i18n/src/messages/{dropDetail,join,waitingRoom}/{en,am}.json # a no-break space only, no new copy (D2, the design note)
  - e2e/{home,drops,detail}* # weak guards
  - docs/tasks/F12d/**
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

- F12c's MINORs (its report, "New MINORs"), and its free-entry passes' MINORs.

## Acceptance criteria
1. Each MINOR in the plan's table is fixed with a test that fails before it, or closed with its reason (the PM: "fix
   the MINORs that are real bugs or test gaps, and close the rest with a reason").
2. `pnpm verify` green; nothing in `features/me/**`, the mocks' me area, `contracts/` or F39's files.
