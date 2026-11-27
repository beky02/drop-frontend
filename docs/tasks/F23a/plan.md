# F23a — plan

**Auto-approved** (chain + lane mode, lane B; the PM's brief of 27 Nov 2026: sync 0.13.4 first, ADR-F12 accepted).

## Understanding
Make today's fakes and V1 rooms speak contract 0.13's "no watching without paying": a non-player gets the lobby
(clock and counts) for a LIVE or PAUSED drop and only lifecycle messages for a SCHEDULED one, and the V1 live room
shows that lobby where it showed the spectator view. The demo panel's `spectator` room becomes `lobby`, the sim sends
an unregistered page the lobby and ticks, and both V1 rooms follow lifecycle-only from REST, show a state for "no
session", and read their drop through `useDropId()`. First, the 0.13.4 sync, with the mocks honest to it.

## Doc conflicts and decisions
- **D1 — 0.13.4 sync first** (`f12c542`, from drop-backend's main `4140155`; its checkout is on `task/B16a`, so the
  files were exported from `main` and synced with `CONTRACTS_SRC`). The mocks follow (`4367cc1`): 404 on the login
  routes when phone login isn't served, logout's 503, the handle reads' 403, verify and sign-up's `IdempotencyKeyV4`.
  No login screens (F33). The auth rules for F25 and F33 go in report.md.
- **D2 — the fakes are script-driven:** the fake live server answers a `sub` with what a test or the demo panel set;
  it holds no registrations. "A non-player gets the lobby" is therefore the scripts' and the sim's: the demo room
  `lobby` and e2e's `lobby` state send `lobby`, the sim sends a non-player `lobby`/`lobby.tick` (≤ 1/s) and lifecycle
  messages only. The fake server's part: it validates `lobby`/`lobby.tick` against the schema and passes them (AC 2).
- **D3 — the V1 lobby view:** a `RoomLobby` in `live-room-screen.tsx` (header with `live.liveSub` and the phase badge,
  the clock capsule from `LiveDrop.lobby`, the bid count with `live.bidsLabel`), no bid bar, no feed, no `live.spectator`
  line. No new copy, no i18n keys.
- **D4 — `stopped: "noSession"`** (F23 Q2): both rooms show `session.errorTitle` / `errorBody` with Try again
  (`session.retry()`), existing copy.
- **D5 — `lifecycleOnly`** (F23 S2): both rooms pass it when REST says SCHEDULED and not registered.
- **D6 — `useDropId()`** (F21c on main): both rooms read their drop through it; a `?code=` reads as not available
  until F25 (its rule).
- **D7 — postpone (ADR-F12):** the sim's postpone, if any, keeps SCHEDULED with a new start; the waiting room's
  countdown reads the snapshot's `startAt`, already moved by `packages/live` (F23).

## Design
`packages/live/src/testing/demo.ts` (`lobby` room), `apps/miniapp/src/lib/live-demo/sim.ts` (`replyOf` and `send` for a
non-player), `panel.tsx` (the room's label), `e2e/live-room.ts` (`lobby` state), `live-room-screen.tsx` (`RoomLobby`,
`noSession`, `lifecycleOnly`, `useDropId`), `wait-screen.tsx` (re-sub on `mode`, `noSession`, `lifecycleOnly`,
`useDropId`); `room-state.ts`'s `spectator` kind stays (the gate shows the lobby before the room renders). No contract operation, query key, idempotency key or
amount changes.

## Screens and states
| Frame | Route | State | How | Screenshot |
|---|---|---|---|---|
| C (V1) | /drop/live | lobby (was spectator) | fake-live script: `lobby` | `live-lobby-{en,am}` |
| C (V1) | /drop/live | no session | the mock session signed out | unit test (e2e mock builds always sign in) |
| B1 (V1) | /drop/wait | no session | the same | unit test |

## Files
The spec's `owns`, plus the 0.13.4 adaptation in `packages/api/src/mocks/**`, `scripts/sync-contracts.test.mjs`
(the sync's own tests) and `contracts/**` by `pnpm contract:sync`.
- **D8 — outside `owns`, found in Phase 2:** `packages/live/src/drop-state.ts` (a `lobby` answering a `sub` replaces
  the room held before, as a snapshot does; F23 kept the old snapshot beside it), `packages/live/src/client.ts` (a channel is lifecycle-only while every
  listener asks for it: F23's client turned lifecycle → room but never room → lifecycle, so the waiting room's room
  sub, made before REST answered "not joined", looped the 5 s snapshot wait), `packages/live/src/index.ts` (the
  `Lobby` types exported), `apps/miniapp/src/test/live-room.tsx` (a `bridge` option for the no-session tests).

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `live-room.spec.ts` `live-lobby-{en,am}`; `wait-room.spec.ts`; `live-demo.spec.ts` (the `lobby` room) | e2e on the new shapes |
| 2 | `fake-live-server.test.ts` › lobby and lobby.tick pass the schema; a `sub` with no reply gets nothing | the server's part (D2) |
| 3 | report.md › tests deleted and rewritten | list |
| 4 | `pnpm verify` | under the lock |

## Risks
Live/clock: a lifecycle-only follower must not loop (F23's client, its test); the sim's ticks ≤ 1/s. Privacy: the lobby
shows no handle or number. Money: none.

## Out of scope
V2 screens, joining from the V1 room (F27/F28), `/config` (F25), login screens (F33).

## Sub-tasks
None (the owner: split only past ~4 h).
