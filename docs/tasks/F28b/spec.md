---
id: F28b
title: "Live room V2: feedback and the demo panel"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F28a]
lane: A
backend: [B26]
owns:
  - apps/miniapp/src/features/live/** # the feedback hook and its wiring
  - apps/miniapp/src/lib/live-demo/panel.tsx # the V2 demo states (F25b owns sim.ts, sim.test.ts, align.ts)
  - apps/miniapp/src/lib/live-demo/panel.test.tsx
  - apps/miniapp/src/lib/live-demo/demo.ts
  - apps/miniapp/src/lib/live-demo/demo.test.ts
  - apps/miniapp/src/lib/live-demo/boot.ts
  - packages/ui/src/haptics.ts # the `phase` pattern (one line; not the barrel)
  - apps/miniapp/src/features/drop/drop-detail.tsx # a live join confirmed late goes on into the room (F28a follow-up)
  - apps/miniapp/src/features/drop/drop-detail.test.tsx
  - e2e/live-demo.spec.ts
  - e2e/live-demo.ts
  - e2e/live-room.spec.ts # the reduced-motion checks
  - e2e/live-room.ts # its helper, if a state needs it
  - docs/tasks/F28b/**
frames: ["V2Live"]
touches_money: true # a live join confirmed by the re-read: its toast says the entry was paid (the PM folded it in)
touches_live: true # the feedback follows the phase and the outbid moment
touches_ui: true
touches_api: true # the panel's new fake WS messages against ws-events.schema.json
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
1. F28's AC8 (`room-feedback.test.tsx`): outbid (the user led, both answers agreed, then another leads) and entering
   FINAL or LAST (a live change of kind) vibrate and play the tone, once each, only with `sound` on; opening the room
   already there, a remount, the two answers disagreeing (F28a L1) or a hand-over to another user give nothing; no
   timer of its own is left on unmount (backlog F13 L3: V1's `hush()` is gone).
2. `e2e/live-demo.spec.ts` drives the three new demo states: Last call, Still checking, phase-1 low.
3. The reduced-motion checks pass in `e2e/live-room.spec.ts`: with motion on the clock pulses in its last 10 s and the
   banner slides in; under reduced motion neither moves.
4. One `phase.soon` announcement per drop and announcement across room remounts (backlog F28a L4).
5. A live join confirmed by the sheet's re-read (its answer lost) lands once in the room with the join toast; a
   scheduled one on You're in (C4), as a 201 does.
6. The gate (plan §4).

**Added on 28 Nov** (the PM's message, the lead's scope): AC4 and AC5, the owns above, `touches_money` and `touches_api`.
