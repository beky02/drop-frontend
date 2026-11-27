# F23 — plan

**Auto-approved** (chain + lane mode, lane B; the owner's answers given up front by the PM, 26 Nov 2026).

## Understanding
Sync drop-backend's contract 0.13.2 and make the app speak it: the mocks answer the 14 new user operations and the
changed ones (new statuses, codes, joins while LIVE, the bid log refused to non-players while live, tickets need a
session); live mode refuses, before sending, anything the real server hasn't built (the `x-implemented` marks); the
live client follows the V2 socket rules (lobby for non-players, lifecycle-only before the start, postponed moves the
start, paused reads `remainingMs`, 2 s / 5 s pings); the fake live server and the sim send the new shapes; today's V1
rooms keep working, with the room's spectator state becoming the lobby. No new design or copy.

## Doc conflicts and decisions
- **D1 — version:** 0.13.2, not 0.13.0 (the owner's answer 1: whatever drop-backend's main has). 0.13.1 adds
  `GET /config` served (still F25's to fill: here a contract-valid default answer), 0.13.2 makes `useFreeToken`
  optional and `freeTokens` always 0 (we already send `false` and read nothing: no change).
- **D2 — ADR-F12 (proposed),** `docs/decisions/ADR-F12-postpone-moves-the-start.md`, supersedes ADR-F10's "closes when
  postponed" and "funding gate at the start" (drop-backend ADR-019, ADR-020). The owner accepts it at the merge.
  F23's `postponed`: with `startAt` the drop stays SCHEDULED with the new start (nothing ends); without it (the real
  server before B25 marks it built) today's ending behaviour stays, as the marks' fallback rule asks.
- **D3 — MSW's clamp:** the spec says `deadlineAfterBid` calls core-ts `newDeadline`; `packages/api` doesn't depend
  on core-ts (a new dependency edits `package.json` and the lockfile). The mock's own maths drops the cap instead: the
  same V2 rule, no new dependency. core-ts `newDeadline` takes `maxDurationS` as optional (AC4).
- **D4 — `useDropId()`** in the V1 waiting room and live room: F21c merged during F23's review (`f73ad34`); the move
  goes with the V1 rooms to F23a (the split; F23a's spec scopes it), so F23 touches neither room's `get("id")`.
- **D5 — the gate** (live mode only): `isImplemented(kind, key)` (BACKLOG F22c row: the kind too) and an openapi-fetch
  middleware that refuses a marked operation, body field (including fields of a `$ref`'d body schema, F22c C1), query
  parameter or enum value with `NOT_AVAILABLE_YET`. C1's link: the generator adds an `operation → body schema` table.
- **D6 — backlog rows taken:** F22c C1 (the `$ref` link; owns + `scripts/sync-contracts*`, `scripts/fixtures/contract-marks/**`),
  the kind in `isImplemented`, `client.ts:28`'s comment (F22b Q8), the V1 not-found link at 48 px with its
  `e2e/v1-exempt.ts` row and pin gone (F20c; owns + those two e2e files and `features/live/live-room-screen.tsx`),
  V1 edits use `v1-*` names (F20b). Left: the stale-fake-live hash (BACKLOG :354, a nicety), request statuses
  001–013 (the PM's), the YAML 1.1 cross-check (noted in Gaps).
- **Panel (the owner's speed-up):** spec-verifier, quality-reviewer, contract-keeper, live-clock-reviewer,
  money-reviewer (join and bid shapes change).

## Design
- **Sync:** `d26e975 contracts: sync 0.13.2` alone (AC1).
- **packages/api:** `problem.ts` lists the 12 new codes and a `NOT_AVAILABLE_YET` client error; `implemented.ts`
  (`isImplemented`, `notImplementedMiddleware`) over `implemented.gen.ts`; `client.ts` installs it when
  `apiMode === "live"` (an option on `createApiClient`).
- **MSW:** each area's `operations.ts`, `handlers.ts`, `requests.ts` gets the new rows (config, auth ×4, handles ×2
  and `PATCH /me/handle` in me, `/me/drops` in join, notifications ×2, winners, by-code in drops, photo-consent in
  awards), contract-valid answers from small fixtures; changed statuses on bids, join, limits, break, public. The
  ticket: 401 without a session. The join: accepted while LIVE before `deadlineAt`, JOIN_CLOSED while PAUSED or over.
  The bid log: 401 / 403 NOT_REGISTERED while LIVE or PAUSED to a non-player.
- **packages/live:** `drop-state.ts` folds `lobby`/`lobby.tick` into `LiveDrop.lobby` (`mode: "lobby"`), keeps
  lifecycle messages ahead of a lobby seq from being a gap, applies `postponed` with `startAt` as a moved start,
  `paused.remainingMs`; `client.ts`: no ticket without a session (`stopped: "noSession"`), `lifecycleOnly` follows
  arm no snapshot wait, the ping cadence (2 s visible + LIVE/PAUSED, else 5 s; two missed pongs = dead);
  `view.ts`: `maxBids` from `you.maxBids` else the ladder's length; `react.ts`: `useLiveDrop(id, { lifecycleOnly })`.
- **Testing:** samples build `lobby`, `lobby.tick`, the new `paused` and `postponed` (here, for AC 3's tests).
- **→ F23a:** the fake server and the sim send the lobby, DEMO_ROOMS `spectator` → `lobby`, the V1 live room's
  lobby state and the waiting room's re-sub (split, Sub-tasks).
- **D9 — found in Phase 2:** the sync's `Claim.recipientName` is nullable (B23, phone accounts): the V1 claim screen
  (outside `owns`) falls back to an empty name in one line; `bid-answer.ts`'s default branch reads `status` only where
  a problem has one (`NOT_AVAILABLE_YET` sent nothing). The V1 not-found link takes `min-h-12` and its V1-exempt row,
  pin and self-test go (BACKLOG F20c; plan D6). The test harnesses' API clients carry a mock token (no ticket without
  a session). Also outside `owns`, each for 0.13 (ADR-019 §3–4): `features/fairness/drop-log.tsx` and its test (a
  running drop's refused log isn't shown, no retry), `lib/api.ts` (`gateUnimplemented`), `lib/live.tsx` (`hasSession`),
  `lib/identity.test.tsx` and `lib/live.test.tsx` (no spectator socket), `e2e/fake-live-server.test.ts` (a token). `ErrorStatusOf` leaves out 304 (`GET /config`'s cache answer isn't an error).

## Screens and states
| Frame | Route | State | How | Screenshot |
|---|---|---|---|---|
| C (V1) | /drop/live | not-found link 48 px | as today | `live-not-found-socket-{en,am}` |
Every other live/wait/demo state as today, through `checkScreen()`. The lobby state (`live-lobby`) is F23a's.

## Files
Within `owns` (spec) plus D6's additions. `apps/miniapp/src/features/live/**` covers the not-found link.

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `d26e975` alone; `pnpm contract:sync --check`; `contract.test.ts` coverage (27 → 41 user operations), default answers through Ajv | sync and MSW |
| 2 | `implemented.test.ts` | live refuses operation, body field (direct and `$ref`), query param, enum value with NOT_AVAILABLE_YET, never fetches; mock sends all |
| 3 | `drop-state.test.ts`, `client.test.ts` new cases | lobby fold, gap rule per sub kind, lifecycle-only 30 s, postponed, paused remainingMs, ping cadence, no session |
| 4 | `clock.test.ts` › newDeadline without a hard stop | done (`F23: newDeadline …`) |
| 5 | `live-room.spec.ts` `live-lobby-*`, `wait-room.spec.ts`, `live-demo.spec.ts` | e2e on the new shapes |
| 6 | report.md › deleted and rewritten tests | list |
| 7 | `pnpm verify` | under the lock |

## Risks
- **Live/clock:** a lifecycle-only sub with no snapshot could loop the socket (the 5 s wait): AC3's 30 s fake-time test.
- **Money:** joins while LIVE in MSW; nothing optimistic changes (the server stays right).
- **Size:** the gate middleware and marks table add to the bundle; size-limit checked (the table is a few KB).

## Out of scope
V2 screens, `/config` use (F25), by-code links (F25), removing the clamp (F37), joining from the V1 room (F27/F28).

## Sub-tasks
**Split in Phase 2** (26 Nov 2026): at ~1,575 changed lines (generated files aside) with the fakes, the sim, both V1
rooms and their e2e still to go, the plan passed the owner's ~4 h line. [F23a](../F23a/spec.md) (lane B, after F23)
takes the fake live server, the sim and demo rooms, today's live room (spectator → lobby) and waiting room, and AC 5's
e2e. F23 keeps the sync, the gate, MSW, `packages/live` and core-ts, and today's e2e passing unchanged (523/523 on the
mock build). The README table row for F23a is the PM's (lane mode).
