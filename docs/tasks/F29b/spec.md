---
id: F29b
title: "Waiting room (C5)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F29a]
lane: A # split from F29 at its plan gate (28 Nov 2026)
backend: [B21, B25]
owns:
  - apps/miniapp/app/drop/wait/page.tsx
  - apps/miniapp/src/features/wait/**
  - apps/miniapp/src/routes.ts # the `/drop/wait` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drop/wait` row only
  - packages/i18n/src/messages/waitingRoom/*
  - e2e/wait-room.ts # V1 helpers deleted; `openWait` stays while e2e/topup.ts imports it
  - e2e/wait-room.spec.ts # takes F25b's wait-room e2e row (the postponed countdown)
  - e2e/live-backend.smoke.ts # the waiting-room step on drop-backend
  - packages/ui/src/v1-files.txt # the deleted V1 files' lines only
  - docs/tasks/F29b/**
frames: ["V2Waiting"]
touches_money: true # "your balance covers N of M bids", the entry paid
touches_live: true # the start countdown, `started` and `postponed` on the socket
touches_ui: true
touches_api: true # WS `postponed` (B25's `startAt`), `Preferences.smsReminders`
touches_security: false
---
# F29b — Waiting room (C5)

**Split from F29** (28 Nov 2026). F29's spec is the source; this one takes the waiting room, after F29a (the result).

**Design frames:** V2Waiting (C5)  
**Read first:** F29's spec; CLAUDE.md (rules 2, 3, 4, 11); docs/design/design-spec.md §2; docs/handoff/04-screens.md C5;
contract `GET /drops/{id}`, `GET /drops/{id}/me`, `GET /wallet`, `GET /me` (preferences), WS `started`, `postponed`,
`cancelled`

## Scope
F29's **C5 Waiting room** section, all of it, with the owner's answers (28 Nov 2026):
- **`postponed`:** the approved `waitingRoom.moved` banner only when the message carries the new `startAt` (B25's
  postpone); otherwise (the funding gate, before B25: refunded) the screen re-reads the drop and goes to its result.
- **The reminder line:** the approved `waitingRoom.c.4` only while `Preferences.smsReminders` is on; no item when off.
- **`money.demoLow`** only when the balance covers no bid (N = 0); when it covers some, the amber `waitingRoom.c.1` alone.
- `/drop/wait?code=` through `useDropId()` (the owner, 26 Nov: F23 → F28/F29). The TopupSheet stays out of the first
  load (phase 1 hides "Top up ›").
- Keep in mind drop-backend 0.13.15 (players-only socket): the lobby and the no-session path (no sync here).
- Delete `wait-screen.tsx`, `wait-room.test.tsx` and V1's e2e helpers but `openWait`.

## Acceptance criteria
F29's 1, 2, 3, 4 and 5, and 10's wait half:
1. `e2e/wait-room.spec.ts` runs `checkScreen()` at 360×800 in en and am for: ready, short balance (no top-up link in
   phase 1), SMS reminder off, postponed, loading, error, offline; not registered lands on Detail.
2. The countdown matches `startAt − serverNow` within 1 s with a skewed phone clock (fake-live offset, e2e).
3. A `started` message moves to `/drop/live?code=` with no document reload (e2e checks the same page instance).
4. `postponed.test.tsx`: a message with `startAt` resets the countdown and shows "Moved to …" with the carry-over line,
   no promise of a refund (the approved `waitingRoom.moved` line word for word); one without it re-reads and goes to the
   result.
5. `readiness.test.ts`: N of M from a non-default ladder and balance; M from `maxBids`, else the ladder's length.
6. `rg` finds no V1 wait screen; `pnpm size` for `/drop/wait` under 290 KB. The gate (docs/v2/plan.md §4).
