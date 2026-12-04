# F62 report: live diagnostics on staging (opt-in, in memory)

## Review brief
- **A cause on every close** (`packages/live/src/client.ts`):
  - `replaceSocket(cause, network)` at its six call sites: the open timer → `open-timeout`, the snapshot timer →
    `snapshot-wait`, the three replace timers (`onopen`, `onFrame`, `tightenTimers`) → `silent`, `ping` →
    `pongs-missed`;
  - `sleep` → `hidden`, `shutDown` → `done`, through one `closeSocket(cause, code, reason)`: the same teardown then close
    as before; `onclose` → `server-close` with the event's code and reason.
  - No timer, retry or backoff call moved (plan D1, D3).
- **The log** (opt-in; `note?.(…)` per site, so the off path builds nothing):
  - each open, each close (cause, code, reason, `livedMs`);
  - each ticket's outcome (200, the problem's status, or `NETWORK`);
  - pongs over 1 s (`Date.now() - t0`);
  - visibility, `online` and `offline` (they close nothing: plan D1).
- **The switch and buffer** (`diagnostics.ts`, first load): `?livelog=1` → sessionStorage `drop.livelog`, off without
  it in every build (D2), 500 entries. **The accessor** (`diagnostics-read.ts`): its own chunk via `import()`,
  `window.__dropSocketLog()` / `.text()`. It's renamed from the spec's `__dropLiveLog`, which trips the release build's
  `__dropLive` mock marker (D7). Wiring: `apps/miniapp/src/lib/live.tsx` (`log` through `createAppLive`); exports in
  `packages/live/src/index.ts`.
- **Risk:**
  - live: the cause parameter and the `closeSocket` fold must not change which teardown, close or retry runs;
  - security: nothing secret in an entry;
  - size: `/drop/live` is **290.19 kB, 187 B over the gate** (+0.67 kB). The final verify waits for F73's trim (D4).
- **Not done:** F12h m1 stays in the backlog (D3). No telemetry. The staging run itself comes after the deploys.
- **Outside `owns`** (plan Files): `diagnostics-read.ts`, `index.ts` (one export) and `live.test.tsx`. Lane B (F73)
  touches none of them.

## Automated gate
| check | result | command |
|---|---|---|
| check | PASS: miniapp 2,150 tests, live 265, api 1,752, core-ts 187 (golden), ui 499, practice 137, i18n keys | `pnpm check` |
| build (live) | PASS, after D7. The first build failed the mock-marker check: the spec's `__dropLiveLog` contains `__dropLive`. | `pnpm build` |
| size-limit | **FAIL by 187 B**: `/drop/live` 290.19 kB (F71: 289.52, +0.67 kB); `/drop` 289.38 (288.71); `/` 288.16 (287.5). Within the spec's 1 kB cap. Over the 290 kB gate until F73's trim. | `pnpm size` |
| release build: the accessor not in the first load (D5) | PASS: `__dropSocketLog` only in `_next/static/chunks/1g7us78cdb8m0.js`, referenced by no page's HTML (`/`, `/drop`, `/drop/live`: 0). The switch (`livelog`) is in `/drop/live`'s first load. | `grep -rl __dropSocketLog out/_next/static/chunks/`, then `grep -c <chunk> out/drop/live/index.html` |
| e2e (live) | PASS 83 | `pnpm build:mock`, then `npx playwright test --project=static e2e/live-socket.spec.ts e2e/live-room.spec.ts e2e/connection-screens.spec.ts` |

## Tests proven
Each break was applied alone, its tests run, then restored (`mutate62.sh`).
| test | what was broken | result |
|---|---|---|
| `client-log.test.ts` pongs-missed | `ping`'s replace logged as `silent` | red |
| `client-log.test.ts` silent | the replace timers logged as `pongs-missed` | red |
| `client-log.test.ts` snapshot-wait | the snapshot timer logged as `silent` | red |
| `client-log.test.ts` open-timeout | the open timer logged as `silent` | red |
| `client-log.test.ts` server close | the server's reason dropped | red |
| `client-hidden.test.ts` F62 | the hide's close logged as `done`; `offline` not logged | red / red |
| `client-log.test.ts` pong | the slow-pong threshold moved to 1.3 s | red (2) |
| `client-log.test.ts` privacy scan | the socket URL logged on open; the ticket logged as the ticket's outcome | red / red (2) |
| `diagnostics.test.ts` switch | any `?livelog` value turns it on | red |
| `diagnostics.test.ts` buffer | 501 kept | red |
| `diagnostics.test.ts` accessor | the accessor hands out the buffer itself | red |
| `live.test.tsx` F62 | the store drops the `log` | red |

## Self-review
- Server is right, money, idempotency, copy and screens: not touched (no UI, no money, no new call).
- Clock: no countdown change. The pong's round trip is read only for the log, as `time-sync.ts` measures it.
- Live timing: each `replaceSocket` keeps its `network` flag. `closeSocket` runs the same teardown then close, and
  shutDown's teardown still runs with no socket. Logging happens only when a socket exists. The 265 existing live tests
  are unchanged and green.
- New values: `note` only where the plan lists it. `openedAt` is set in `onopen` and read only for `livedMs`.
- Privacy: an entry has only `at kind cause code reason livedMs status rttMs` (the scan test checks every field). No
  ticket, URL, token, handle or drop id.
- Static export: `liveLogOn()` catches the missing `location` while prerendering. The store reads it once, when it's
  made.
- Async tests: each one waits for its entries (fake timers advanced past the rule; `vi.waitFor` for the lazy accessor).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 each replace path records its cause | PASS | `client-log.test.ts` (5 tests) and `client-hidden.test.ts` F62; proven above |
| 1 server close: code and reason | PASS | `client-log.test.ts` "a server close records its code and reason …" (1006, 1013 with text, 4409) |
| 1 pong over 1 s logged, under not | PASS | `client-log.test.ts` "a pong over 1 s …" (1.2 s logged, 0.8 s not) |
| 1 empty and off without `?livelog=1` | PASS | `diagnostics.test.ts` (4 switch tests); `live.test.tsx` F62 (no `log` in either build) |
| 1 nothing secret in an entry | PASS | `client-log.test.ts` "no entry holds a ticket, token, socket URL …" |
| 2 nothing about when a socket is replaced changes | PASS | the existing `client.test.ts` and `client-hidden.test.ts` unchanged, and the live e2e specs 83 passed |
| 3 `pnpm verify` green | WAITING | the size gate: after F73 merges into main |
