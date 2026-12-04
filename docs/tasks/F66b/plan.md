# F66b plan: the live client's timers, the flaky tests, the drop's lifetime

Auto-approved (chain mode; the PM, 3 Dec 2026: "Go with F66b now… fold in L1 if it's small; its smoke is relevant").
The lead's scope: L (~4.5–5 h), under F66's ~6 h line, no split; if it passes ~6 h, item 8 alone becomes F66c (tests only).

## Understanding
Three fixes from F66 (items 7–9) and one from F66a's review. A return to Home under 30 s must cost no ticket. The tests
that fail on a loaded Mac (the sign-in tests' long waits, the acceptance journey's 150 s of real time, the claim screens,
and `connection-screens.spec.ts:494`) must pass 10/10 alone and under `--workers=4`. A drop's start and status mustn't
be cached as static for 10 min: a non-final drop lives 60 s, and the socket's lifecycle events or another read's newer
start or status drop the cached copy. The waiting room dims its countdown on a quiet socket, as Detail does (L1).

## Doc conflicts and decisions
- **D1, item 7's cause (reproduced, 3 Dec 2026):** F57b S1's theory (the replace timer keeps the 2 s cadence's slack
  while hidden) doesn't hold: `ping()` sets the cadence and every frame re-arms the replace timer with it. Unit tests on
  the fake server keep the socket over a 20 s hide, for a lifecycle-only card and for a running drop's full sub, on main
  as it is. The e2e's ticket (`api-calls.spec.ts` "e-hidden-home") comes from its setup: after `fakeLive.reset()` the
  fake server has no script for Home's live drop, so its `sub` is never answered and the client replaces the socket
  after `snapshotWaitMs` (5 s, by design: a real server always answers a `sub`). The replacement lands in the hidden
  20 s and the return reconnects with a ticket. A frame log of the e2e shows it: sub at 5.8 s, closed at 10.8 s (hidden),
  a ticket at the return. **Fix:** the e2e answers Home's `sub` as drop-backend does, and its budget row becomes 0. The
  unit tests (AC 1's three behaviours) pin what holds; they can't be red on main, which is said in the report.
  The real-device "silent" replacements F62's log saw on staging may be a WebView freezing timers while hidden (the
  overdue replace timer firing before the pong). It costs a ticket and a snapshot, never a wrong display, and a guard
  added blind risks keeping a dead socket (live-clock review L2), so none is added here: F62's log (next task) shows
  whether it happens, and a late-timer guard is its follow-up if it does. (Not reproduced in this task's tests.)
  Review L1 (F57d scope 1's other direction): when the cadence quickens, the stale and replace timers now shrink at
  once (`tightenTimers`), so a socket that died unseen just before a return reads stale within 3 s.
- **D2, item 9's "final":** POSTPONED (old drops only, final), CLOSED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED keep
  their drop forever; every other status (AWARDED included: it still moves to FULFILLED or FORFEITED) lives 60 s
  (`DROPS_STALE_MS`, the lists'). "Re-read past 60 s" is a mount or a return past that lifetime, not a poll (the owner's
  "API calls only when needed").
- **D3, the cached drop dropped, never patched:** the socket's `started`, `postponed`, `closed`, `cancelled` and another
  read's different `startAt` or `status` mark the drop stale (`refetchType: "none"`): its next reader reads it again. A
  list's or My drops' values are never written into the drop's cache (B31's shared answers may be 5 s old: a stale read
  never wins); a mounted Detail keeps F64's own re-read on a disagreement.
- **D4, L1:** the waiting room's digits and bar dim while the socket is `stale` or `offline` too (Detail's rule,
  `detail-stage.tsx`); the banner stays the device's offline sign (`navigator.onLine`).
- **D5, item 8:** the acceptance journey gets a test-only phase table through the sim's existing test knobs
  (`sessionStorage`), still walking every phase to the end; the sign-in tests move time with `vi.setSystemTime` and a
  short advance; the e2e waits on state (`expect.poll`), never on a fixed time; the same assertions stay.
- **Owns added:** `e2e/connection-screens.spec.ts` (item 8), `features/wait/wait-room.test.tsx` (L1),
  `packages/live/src/client-hidden.test.ts` (new, jsdom: the hidden page), `lib/live.test.tsx` and `lib/query-client.ts`
  (+ test) (item 9), `packages/api/src/queries/drops.test.ts`, `features/drop/drop-detail.test.tsx` (item 9's Detail AC),
  `features/auth/*.test.tsx` already; `packages/api/src/mocks/**` is not touched (lane B's F68 owns it).

## Design
- **Item 7:** `e2e/api-calls.spec.ts` (e): `live.reply(LIVE_DROP, [story.lobby(...)])` as drop-backend answers a
  non-player's `sub`; "e-hidden-home" 1 → 0. `packages/live/src/client-hidden.test.ts` (jsdom): hidden 20 s and back
  keeps the socket (lifecycle-only and full); a socket that stops answering while hidden is closed and comes back on
  the return with one ticket; visible again, the 2 s cadence at once and a silent socket replaced within ~6 s. F49's
  follow-up (a 4409 on an already-replaced socket leaves the client connected) in the same file if it stays ~10 min.
- **Item 9:**
  - `packages/api/src/queries/drops.ts`: `DROP_STALE_MS` = 60 s; `dropQuery`'s `staleTime` a function: `Infinity` for a
    final status (`FINAL_DROP_STATUSES`), else `DROP_STALE_MS`. Callers by name (wait-screen, joined-screen) follow.
  - `packages/live/src/client.ts`: an `onLifecycle(dropId, type)` option for `started`, `postponed`, `closed`,
    `cancelled` (today only `onEnd` for the last two).
  - `apps/miniapp/src/lib/live.tsx`: wires it: `invalidateQueries({ queryKey: keys.dropAll(id), refetchType: "none" })`.
  - `apps/miniapp/src/lib/query-client.ts`: the `QueryCache`'s `onSuccess` compares the drop lists' (`id`) and My
    drops' (`dropId`) `(status, startAt)` with the cached drop and marks its own read stale on a difference (never
    written). A by-code read isn't compared: it writes into the drop's own read (`dropByCodeQuery`).
- **L1:** `features/wait/wait-screen.tsx`: `stale = !online || live.connection === "stale" || live.connection ===
  "offline"` for the boxes and the bar.
- **Item 8:** `features/auth/{login-screen,code-screen}.test.tsx` (time by `vi.setSystemTime`); `lib/live-demo/sim.ts`
  (a `test` phase table and lead behind a test knob, as `drop.mocks.sim.random`); `e2e/acceptance.spec.ts` (sets it;
  waits on state); `e2e/connection-screens.spec.ts:519` (`expect.poll`); `e2e/claim*.spec.ts` (state waits, named by
  the triage). No app behaviour changes (an APP RACE becomes its own task).
- No contract change, no new copy, no new screen state (touches_ui stays false: L1 changes when the digits dim, not how).

## Screens and states
None new: L1 reuses F66a's dimmed digits (`wait-went-offline`); the waiting room's quiet-socket state is a unit test.

## Files
- `packages/live/src/client.ts`, `client-hidden.test.ts` (new), `client.test.ts` (onLifecycle).
- `packages/api/src/queries/drops.ts`, `queries.test.ts` (the lifetime pins; `drops.test.ts` needed no change).
- `apps/miniapp/src/lib/live.tsx`, `live.test.tsx`; `lib/query-client.ts`, `query-client.test.ts`.
- `apps/miniapp/src/features/wait/wait-screen.tsx`, `wait-room.test.tsx` (L1).
- `apps/miniapp/src/features/drop/drop-detail.test.tsx` (item 9's Detail AC).
- `apps/miniapp/src/test/live-room.tsx` (outside the owns, one line): the test harness's live store gets the app's
  `dropChanged` (`markDropChanged`), so the app-level tests run the app's wiring.
- `apps/miniapp/src/features/auth/{login-screen,code-screen}.test.tsx`, `lib/live-demo/sim.ts` (+ flag), e2e:
  `api-calls`, `acceptance`, `connection-screens`, `claim*`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| a quiet socket hidden 20 s isn't replaced (Home's card, a running drop) | `client-hidden.test.ts` | one socket, no ticket (pins what holds, D1) |
| one that stops answering while hidden is replaced | `client-hidden.test.ts` | closed while hidden; one ticket on the return |
| visible again: the 2 s cadence and its 6 s replace at once | `client-hidden.test.ts` | pings every 2 s; a silent socket replaced ≤ ~6 s |
| Home's 20 s return: 0 calls, the ticket included | `e2e/api-calls.spec.ts` (e) | "e-hidden-home" 0, red with the old setup |
| a non-final drop re-read past 60 s; a final one never | `drops.test.ts` / `queries.test.ts` | staleTime by status |
| the socket's postponed/started/closed/cancelled drop the cached drop | `client.test.ts` (onLifecycle), `live.test.tsx` | the drop marked stale |
| another read's newer startAt or status drops it | `query-client.test.ts` | marked stale, never written |
| Detail read before a postpone shows the new start once the event or a newer read arrives | `drop-detail.test.tsx` | the new start on screen |
| L1: the waiting room dims on a quiet socket, clears when live | `wait-room.test.tsx` | the digits' marker |
| the named flaky tests 10/10 alone and with `--workers=4` | flake-triager after-runs | the report's table |

## Risks
- Live: a socket that really stops answering is still replaced (tests); no new timer logic (D1).
- API calls: the 60 s lifetime adds a `GET /drops/{id}` when a screen opens past 60 s (was 10 min); api-calls rows that
  change are recorded with their reason. The comparison never triggers a read by itself (`refetchType: "none"`).
- Tests: item 8's after-runs are long (the acceptance journey's runs); budgeted.
- Bundle: negligible.

## Out of scope
A late-timer guard for frozen WebViews (F62's log first, D1); request 025 (drop-backend's shared copy); Q3, Q6, D3's
tint; F04f's other fake timers; the contract sync (F68, lane B).

## Sub-tasks
None (the lead's L, under ~6 h). Fallback: item 8 as F66c.
