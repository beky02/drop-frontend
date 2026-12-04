# F66b report: the live client's timers, the flaky tests, the drop's lifetime

## Review brief
- **Item 7 (no ticket on a quick return):** reproduced first (plan D1). The client keeps a quiet socket through a
  20 s hide on main as it is; the e2e's ticket came from its unanswered `sub` (replaced after the 5 s snapshot wait).
  `e2e/api-calls.spec.ts` (e) answers it as drop-backend does; "e-hidden-home" 1 → 0. The hide is pinned in a new
  jsdom test (`packages/live/src/client-hidden.test.ts`). No client timer changed.
- **Item 9 (a drop's start and status aren't static):** `packages/api/src/queries/drops.ts` — a non-final drop lives
  60 s, a final one forever (`FINAL_DROP_STATUSES`, `dropStaleTime`); `packages/live/src/client.ts` — `onLifecycle` for
  `started`/`postponed`/`closed`/`cancelled` of a followed drop (applied or not); `lib/live.tsx` — `markDropChanged`
  marks the drop's reads stale (`refetchType: "none"`); `lib/query-client.ts` — another read's different start or
  status marks it too (never written, never read by itself). `test/live-room.tsx` gets the app's wiring (one line).
- **L1:** `features/wait/wait-screen.tsx` dims the countdown and the bar on a `stale`/`offline` socket (Detail's rule).
- **Item 8 (flaky tests):** the sign-in tests' long waits jump the clock (`pass()`); the acceptance journey runs a
  test-only short drop (`lib/live-demo/sim.ts` `SIM_SHORT`, `flag.ts` `drop.mocks.sim.short`, the panel passes it);
  `connection-screens.spec.ts:519` polls for its socket. Claim screens: the flake-triager's finding below.
- **Risk:** live (the lifecycle callback, L1's dimming), API calls (the 60 s lifetime: a re-read on a mount past it),
  the comparison of reads (no storm: it only marks stale).
- **Not done:** a late-timer guard for frozen WebViews (no evidence in tests; F62's log first, plan D1).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `client-hidden.test.ts` the two "hidden 20 s and back" | `hiddenCloseAfterMs` 10 s | red, 2 (green on main: they pin what holds, D1) |
| `client-hidden.test.ts` "stops answering while hidden" | `pongsMissedDead` 99 and `replaceAfterMs` 600 s | red |
| `client-hidden.test.ts` "visible again: the 2 s cadence at once" | the return's ping removed | red |
| `e2e/api-calls.spec.ts` (e) "e-hidden-home" 0 | the old setup (the `sub` unanswered) | red (1 ticket) |
| `queries.test.ts` the lifetime by status | main's 10 min constant | red (not a function) |
| `queries.test.ts` "a final drop … fresh forever" | the final branch → 60 s | red, 6 |
| `client.test.ts` "onLifecycle tells the app …" | no callback (main) | red |
| `live.test.tsx` the store's `dropChanged`; `markDropChanged` | main | red, 2 |
| `query-client.test.ts` another read's start or status | main | red, 2 |
| `drop-detail.test.tsx` "Home's list shows the new start while Detail is away" | the comparison off | red |
| `drop-detail.test.tsx` "read again when Detail opens past 60 s" | the 10 min lifetime | red |
| `wait-room.test.tsx` "the socket goes quiet with the phone online" (L1) | main's `stale={!online}` | red |
| `sim.test.ts` the short drop's rules and run | no `SIM_SHORT` | red, 2 |

## Self-review
- Server is right: nothing written from another read or an event; a drop is only marked stale (`refetchType: "none"`).
- Money: not touched.
- Clock: no new countdown; L1 reads the client's `connection`; `pass()` is test-only (`vi.setSystemTime` + one tick).
- Idempotency: not touched.
- New values: `DROP_STALE_MS` (60 s) is read by name in `wait-screen.tsx` and `joined-screen.tsx` (`readOnMountPastLifetime`):
  both now re-read past 60 s, as item 9 asks; `dropStaleTime` only in `dropQuery`; the comparison reads only items with an
  id, a `status` and a `startAt` — in the contract `DropSummary` and `MyDropRow` (the admin rows aren't the mini-app's).
- Async tests: the Detail tests wait for the re-read (counted) before the moved line; the hidden tests advance fake time.
- Static export: nothing new (a `sessionStorage` knob read in the mock build's panel only).
- Boundaries: `packages/live` gains a callback; no app import in packages; `packages/api/src/mocks/**` untouched (F68's).
- Copy: none added.
- Docs: the plan's files, plus `test/live-room.tsx` (one line, noted).

## The flaky tests (item 8): before and after
The flake-triager, 3–4 Dec 2026, on e558bbf4 (the mock build of this branch), `--retries=0`; then the two fixes it named.
| test | before | after: alone | after: contended (`--workers=4` / parallel vitest loops) |
|---|---|---|---|
| `login-screen.test.tsx` | timed out under load (F57b, F59) | 10/10 | 10/10 + 10/10 with 3 loops alongside |
| `code-screen.test.tsx` | the same (F54) | 10/10 | 10/10 + 10/10 with 3 loops alongside |
| `acceptance-drop-en` / `-am` | the sim missed LAST in 150 s (F57b, F59) | 10/10 each, 1.4 min | 10/10 each |
| `conn-wait-replaced-retrying` en/am | 1 of 20 at `:519` (F66a) | 20/20 | 37/40 at the triage (a second race, `:518`: Playwright clears offline on the page before the mock's service worker, so the app's reload landed on the error page); after the fix (a reload from the error page): **40/40** |
| `claim.spec.ts` (38 states) | "four claim screens" (F57b) | 38/38 | 114/114 + 76/76 traced; the offline state's heading waits 3.3 s for the read's retries against a 5 s default: 15 s now, then **20/20** |
| `claim.test.tsx` | failed after a Mac sleep (F66a) | 5/5 | 35/35 (no weak wait: an environment failure) |
No app race found. The triager's other notes (one heavy run at a time; the Docker stack ~2 cores; AC power) are for the PM.

## Automated gate
| check | result | command |
|---|---|---|
| lean gate (main merged: F68, F61, F69) | PASS: check (after Prettier on four files), build, size, mock build, 260 e2e (api-calls, acceptance, connection-screens, claim, wait-room, detail, back, auth, live-demo) | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, `npx playwright test --project=static …` |
| size-limit | PASS: the largest `/drop/live` 288.48 kB (main: 288.12 kB, +0.36 kB; limit 290) | `pnpm size` |
| the call budget | "e-hidden-home" 0; every other row as before | `e2e/api-calls.spec.ts` |
