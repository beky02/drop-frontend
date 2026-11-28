---
id: F28a
title: "Live room V2: the room and the send"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F27a, F27b]
lane: A
backend: [B20, B21, B26]
owns:
  - apps/miniapp/app/drop/live/page.tsx
  - apps/miniapp/src/features/live/**
  - apps/miniapp/src/routes.ts # the `/drop/live` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drop/live` row only
  - packages/i18n/src/messages/liveRoom/*
  - packages/i18n/src/messages/liveRoomEdgeCases/*
  - packages/i18n/src/messages/live/* # V1 keys the room still reads; the first-bid sheet's keys go (AC9)
  - e2e/live-room.spec.ts
  - e2e/live-room.ts # F23's helper, used by the live-room and live-demo specs
  - e2e/live-demo.spec.ts # the demo panel's spec on the V2 room's markers (resumed 28 Nov: main's verify failed on it)
  - apps/miniapp/src/lib/live-demo/* # the demo rooms' and the sim's phases get the contract's kinds (plan §3: F23, F28)
  - e2e/v1-exempt.ts # the V1 live room's row goes
  - apps/miniapp/src/test/live-room.tsx # the room harness: the V2 route, no bid prompts (other areas' tests use it)
  - apps/miniapp/src/features/wait/wait-room.test.tsx # its LiveRoute import only
  - apps/miniapp/src/lib/drop-id.ts # one `isDropId` (backlog)
  - packages/ui/src/v1-files.txt # the deleted V1 files' lines only
  - packages/ui/src/kit/prize-card/** # the Details link's 48 px target is its own box (checkScreen measures it, not ::after); only the room uses it
  - docs/tasks/F28a/**
frames: ["V2LiveJoined", "V2Live", "V2LiveLeading", "V2LiveLoading", "V2LiveFinal", "V2LiveLowBal"]
touches_money: true # the fee on the button, one key per bid, "not charged" only on a refusal
touches_live: true # clock, phases by kind, the bid lock, the decision ceiling, reconnect
touches_ui: true
touches_api: true # POST /drops/{id}/bids, you.maxBids, Phase.kind, phase.soon
touches_security: false # masks come from the API through the kit's MaskedPhone
---
# F28a — Live room V2: the room and the send

**Split from F28** (27 Nov 2026, at F28's plan gate: the lead's L, ~6–7 h, past the ~4 h rule). F28's spec is the
source; this one narrows it. F28b takes the room's feedback (vibration and sound) and the demo panel's V2 states.

**Design frames:** the six V2Live boards (one board, `view` prop); board notes `docs/tasks/F28/boards.md`.

## Scope
F28's scope, all of it, except:
- the vibration and sound on entering FINAL / LAST and when outbid (F28's AC8) → F28b;
- the sim and demo panel's V2 states (LAST, still checking, phase-1 low) and their spec → F28b;
- the banner's and clock pulse's reduced-motion checks (F20c) → F28b.

## Acceptance criteria
F28's ACs 1–7 and 9 (AC1's states all here), with these readings (plan D-list): "max reached" and "all bids used"
are one state (one condition: max spend = entry + the ladder); `lateSeconds` is the contract's `lateByMs`.
