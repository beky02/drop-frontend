# F23a — report

## Review brief
- **Sync:** `f12c542 contracts: sync 0.13.4` alone (drop-backend main `4140155`, exported from `main` because its
  checkout is on `task/B16a`); `4367cc1` keeps the mocks honest: 404 on the login routes, logout's 503, the handle
  reads' 403, verify and sign-up's `IdempotencyKeyV4` (every mock write already checks v4). No login screens (F33).
- **Today's live room** (`features/live/live-room-screen.tsx`): `RoomLobby` for a non-player — from `LiveDrop.lobby`,
  or before B21 from a snapshot that says not registered (rule 11) — clock, phase, joined and bid counts, no feed,
  no leader, no bid bar, no "Joining closed"; `RoomNoSession` (`stopped: "noSession"`, F23 Q2); `lifecycleOnly` from
  REST (SCHEDULED, not registered; F23 S2); `useV1DropId()` (F21c).
- **Today's waiting room** (`features/wait/wait-screen.tsx`): `lifecycleOnly` from REST, the re-sub on a lobby too,
  `noSession`, `useV1DropId()`.
- **Fakes:** the sim gives a non-player the lobby (≤ 1/s ticks, lifecycle messages, nothing before the start); the
  demo room `spectator` → `lobby` (and `align.ts` keeps the mock in step); e2e's live-room state `spectator` → `lobby`.
- **Outside owns** (plan D8): `packages/live/src/drop-state.ts` — a `lobby` replaces the room held before, as a
  snapshot does; `packages/live/src/client.ts` — a channel is lifecycle-only while every listener asks for
  it (the room → lifecycle flip F23's client lacked: found by the waiting room's test, the socket looped);
  `apps/miniapp/src/test/live-room.tsx` (a `bridge` option); `packages/live/src/index.ts` (exports).
- **Risk:** live (lifecycle-only flips, the sim's ticks), rule 11 (no feed to a non-player), the sync delta.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS | `pnpm check` |
| build, size | PASS (largest `/drop/live` see below) | `pnpm build`, `pnpm size` |
| e2e live specs | PASS 139/140 then, after the lobby-replaces-room fix, live-demo + live-room 82/82 | `playwright test --project=static e2e/{live-room,wait-room,live-demo,live-socket,topup}.spec.ts` |
| final `pnpm verify` | (pending: under the lock, `main` merged in) | |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | (e2e pending) | `live-room.spec.ts` `live-lobby-{en,am}`; `wait-room.spec.ts`; `live-demo.spec.ts` (the `lobby` room, the not-joined journey) |
| 2 | PASS | `fake-live-server.test.ts` › F23a: a lobby answers the sub and a tick reaches the client, no violations; a lifecycle-only sub gets nothing and its socket stays (13/13) |
| 3 | PASS | below |
| 4 | (pending) | final `pnpm verify` under the lock |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| live-room.test › the lobby; before B21, a non-player's snapshot shows the same lobby | the gate's lobby branch off | 2 failed; restored |
| live-room.test › no session: the sign-in error, no ticket | the `noSession` branch removed | failed; restored |
| wait-room.test › REST says SCHEDULED and not joined: no socket loop | the room → lifecycle flip removed (F23's client) | failed (3 sockets); restored |
| sim.test › a push: lifecycle passes, bids never, ticks ≤ 1/s | the sim pushes the room to a non-player | failed; restored (1088/1088 mini-app) |
| drop-state.test › a lobby after a room replaces the snapshot and the you | the lobby kept beside the room (F23's rule) | failed; restored 236/236 (found by `live-demo.spec.ts` cycling the demo rooms) |

## Tests deleted and rewritten (AC 3)
| File | Change | Why |
|---|---|---|
| `features/live/live-room.test.tsx` | "a spectator gets … 'Joining closed — watching live'" → the lobby test and the before-B21 snapshot test; a no-session test | no spectator room (B21), joining stays open (ADR-F10) |
| `features/wait/wait-room.test.tsx` | two new tests (lifecycle-only, no session) | 0.13's socket rules |
| `lib/live-demo/sim.test.ts` | a non-player's reply is empty before the start (5 tests read the seq after the join instead); two new tests | lifecycle messages only (B21) |
| `lib/live-demo/panel.test.tsx` | the Fast drop's reply is empty; the sim's start seq read from the fixture feed | the same |
| `lib/live-demo/align.test.ts`, `packages/live/src/testing/demo.test.ts` | the `lobby` room: no `you`, the lobby first | `spectator` → `lobby` |
| `e2e/live-room.ts`, `e2e/live-demo.spec.ts` | `spectator` → `lobby`; the not-joined journey sees the lobby and the bid count, never handles | the same |
| `packages/api/src/mocks/contract.test.ts`, `scripts/sync-contracts.test.mjs` | v4 key detection; 214 → 221 codes; the phone login built | 0.13.4 |

## For F25 and F33 (0.13.3–0.13.4, drop-backend's CHANGELOG)
- `flags.otpLogin` is true where the phone login is served; where it is false, `/auth/otp/*` and `POST /auth/signup`
  answer **404** (read `/config` first; a staging build on the telebirr mock gets 404 too).
- `POST /auth/otp/verify` and `POST /auth/signup` take a **version-4 UUID** `Idempotency-Key` (else 422 VALIDATION);
  a replay within 2 minutes with the same key and phone but another code is 422 and **counts as a wrong try**; a new
  code voids the last one's replay. Sign-up's replay window is 15 minutes.
- **Code caps** per number and client network: 5 an hour, 10 a day → 429 `RATE_LIMITED` (with Retry-After); the 3rd
  wrong code locks the number → 429 `OTP_LOCKED` with `lockedUntil`.
- Handles: Latin or Ethiopic letters, ASCII digits and `_`, starting with a letter, **at most 5 digits** in all
  (`NOT_ALLOWED` at 6+), `MIXED_SCRIPTS`, `BAD_CHARACTERS`; the server never trims; suggestions are like `Falcon_42`;
  no blocked-word list for the demo.
- Sessions slide 30 days with a 90-day cap. **No demo credit at sign-up yet** (`x-pending` B16a): a new account
  starts at ETB 0. Rename (`PATCH /me/handle`) and session revoke are B16d (still not built).
- Dev builds whose codes go to the backend's test sink: it lists what it got (no real SMS until B16b).

## Self-review
- Server is right / money / idempotency: nothing optimistic added; no amounts; no keys.
- Clock: the lobby's clock is the shared `ClockCapsule` on the server offset; the sim's deadline is core-ts's.
- Privacy: the lobby shows counts only — no handle, leader or number (rule 9, rule 11).
- Static export: `useV1DropId()` inside the existing `<Suspense>`; no route change.
- Copy: none added (`live.liveSub`, `live.bidsLabel`, `session.errorBody`, `common.tryAgain`).

## Review findings
(after the panel)

## Gaps
- The no-session state is unit-tested only: the e2e mock build always signs in through the mock bridge.

## What changed
(at the end)

## Deviations from the design
None: the V1 lobby view is interim (F28 builds the V2 one).

## Contract requests
None.

## Follow-ups
- `apps/miniapp/src/lib/use-drop-id.ts`'s comment still says the V1 waiting room and live room read `get("id")`
  until F23 (F21c's file).
- The `live.spectator` message is unused now (i18n is F21's to prune; F36 deletes V1).
