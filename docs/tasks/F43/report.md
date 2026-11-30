# F43 — report (every connection-loss scenario in the live room)

## Review brief
- **Split at the plan** (the PM's rule, told 30 Nov). Scenarios 1–8, the room, are here; 9–12 (the waiting room, Detail, the cards, You're in) are F43b (`docs/tasks/F43b/spec.md`, for the PM's board).
- **The fix** (`apps/miniapp/src/features/live/room-screen.tsx`): `useRetryWhenOnline`. Online, the offline screen's and the 4409 screen's "Try again" reload as before. Offline, the tap is heard: the existing busy state ("Please wait…") until `online`. Before, it did nothing (BACKLOG F05g A3). No new copy. Covered by room.test.tsx (both screens, red on main).
- **The scenarios** (`e2e/connection-room.spec.ts`, 17 tests on the fake live server):
  - 1: the socket drops;
  - 2: the device goes offline and online;
  - 3: offline before the first snapshot (en, am);
  - 4a–d: the drop ends, is cancelled, pauses or resumes during the outage;
  - 5a–b: a bid in flight, its answer lost or none at all;
  - 6a–b: hidden over and under 30 s;
  - 7: 4409 (en, am);
  - 8a–c: the session expires, ends inside telebirr, or ends with phone login.

  Helpers: `alignMock` exported from `e2e/live-room.ts`.
- **No new bug found.** No client timing or rule changed, and no mock changed: the existing `bid:LOST`, `liveTicket:UNAUTHENTICATED` and `refresh:UNAUTHENTICATED` scenarios were enough.
- **Risk:**
  - money: 5a/5b, one key per tap, from the mock's request log and the page's own record;
  - live: every assertion is the room's own state (`data-state`, `data-stale`, the banner, the URL), with the fake server's `/state` for sockets, tickets and subs.
- **Not done:** F43b's screens; the real-backend version (after B27c); an outbid alert everywhere (the owner: bell and room only).
