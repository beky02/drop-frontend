---
id: F28b
title: "Live room V2: feedback and the demo panel"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F28a]
lane: A
backend: [B26]
owns:
  - apps/miniapp/src/features/live/** # the feedback hook and its wiring
  - apps/miniapp/src/lib/live-demo/* # co-owned with F23 (plan §3)
  - e2e/live-demo.spec.ts
  - e2e/live-demo.ts
  - e2e/live-room.spec.ts # the reduced-motion checks
  - docs/tasks/F28b/**
frames: ["V2Live"]
touches_money: false
touches_live: true # the feedback follows the phase and the outbid moment
touches_ui: true
touches_api: false
touches_security: false
---
# F28b — Live room V2: feedback and the demo panel

**Split from F28** (27 Nov 2026). F28's spec is the source for these parts.

## Scope
- F28's feedback: a vibration and the sound on entering FINAL or LAST and when outbid, only while the device prefs'
  `sound` is on; hush timers cleared on unmount (backlog F13 L3).
- The sim and the demo panel (`lib/live-demo/`) gain the V2 states: LAST, still checking, phase-1 low.
- The banner and clock pulse reduced-motion checks (F20c) on the V2 room.

## Acceptance criteria
F28's AC8 (`room-feedback.test.tsx`); `e2e/live-demo.spec.ts` drives the three new demo states; the reduced-motion
checks pass in `e2e/live-room.spec.ts`; the gate (plan §4).
