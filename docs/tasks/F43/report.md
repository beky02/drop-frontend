# F43 — report (every connection-loss scenario in the live room)

## Review brief
- **Split at the plan** (the PM's rule, told 30 Nov). Scenarios 1–8, the room, are here; 9–12 (the waiting room, Detail, the cards, You're in) are F43b (`docs/tasks/F43b/spec.md`, the PM's, on main).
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

## Tests proven
Each test was run against a mock build with one rule broken, in batches of breaks that don't overlap. Every break was restored from git, and the mock was rebuilt clean after each batch.
| test | the rule broken | result |
|---|---|---|
| room.test.tsx "offline before the first snapshot: Try again while still offline turns busy…" and "4409 (replaced): Try again while offline turns busy…" | main's room-screen.tsx (an offline tap does nothing) | both red on main, green with the fix |
| room 1 (the socket drops) | batch C: a stale or offline socket leaves the bar as it was (not off) | red |
| room 2 (offline, then online) | batch A: `online` no longer reconnects at once (`retryNow` unhooked) | red (room 3 also red: it relies on it too) |
| room 3 en, am (offline before the first snapshot) | batch C: the offline Try again does nothing again | red, both |
| room 4a (0:00 while cut off) | batch B: `ended` at 0:00 checked before the stale check | red |
| room 4b (cancelled during the outage) | batch A: CANCELLED not over for the room (no result page) | red |
| room 4c (paused during the outage) | batch B: a paused drop's bar isn't paused | red (4d also red: it starts paused) |
| room 4d (resumed during the outage) | batch D, alone: a fresh LIVE snapshot doesn't clear a held pause | red, the only test red |
| room 5a (the answer lost) and 5b (no answer at all) | batch A: the resend goes with a new key | red, both (two keys; 5a's toast or key check, since a second key's bid is refused ALREADY_LEADING in the mock) |
| room 6a (hidden over 30 s) | batch A: no "outbid while away" toast | red |
| room 6b (hidden under 30 s) | batch B: hiding closes the socket at once, not after 30 s | red |
| room 7 en, am (4409) | batch A: 4409 isn't final (the client reconnects by itself); batch C: the offline Try again does nothing | red in both batches |
| room 8a, 8b, 8c (the session during a reconnect) | batch B: a 401 is the answer (no refresh, no sign-in again, no end of session) | red, all three |
Collateral reds (a break that also hits another test's path) are named in the rows. No test stayed green under its own break.

## Self-review
- **Server is right:** the one app change is the Retry button's busy state; nothing about the drop is shown before the server says so. The scenarios check that no lead, "ended" or running clock appears while cut off: `data-tone="leading"` absent, the bar `off`, `data-stale`, and no ended status before the result page.
- **Money (5a, 5b):**
  - one v4 key per tap, the resend with the same key (the mock's log, and the page's own record of held requests);
  - one bid in the mock after a lost answer (`bidsUsed` 4 → 5);
  - nothing charged when no request arrived.
- **Clock:** no clock or client timing changed. The room's clock goes on dimmed while cut off, and that's pinned by 4a.
- **Idempotency:** the Retry reloads a page, with no write. The bid tests assert the key.
- **Async tests:** each waits for the state it checks (the banner, the bar, the URL, or the fake server's `/state`). 8b waits on the logged sign-in sequence, not on a state that was already true.
- **Copy:** no new string; the busy state reuses `common.busy` ("Please wait…") through `States` and `GenericError`.
- **Screens:** the two new states have en and am screenshots with `checkScreen()`: connection-room-offline-retrying and connection-room-replaced-retrying.
- **Docs:** the plan's Files list and the spec's owns match the code: `e2e/connection-room.spec.ts`, `e2e/live-room.ts` (`alignMock` exported), and `room-screen.tsx` with `room.test.tsx`.

## Automated gate (lean, HEAD 313663a2)
| check | result |
|---|---|
| `pnpm check` | PASS (turbo 30/30; miniapp 1,842, ui 485, practice 137, root 248). The first run failed on R3, which pinned the old do-nothing tap; R3 was updated to the new rule. |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.64, `/drop` 284.36, `/` 282.65 kB gzipped (limit 290; +0.13 kB on the room) |
| `pnpm build:mock` + `playwright test --project=static e2e/connection-room.spec.ts e2e/live-room.spec.ts e2e/live-socket.spec.ts` | PASS, 80 |
