# F62 report: live diagnostics on staging (opt-in, in memory)

## Review brief
- **A cause on every close** (`packages/live/src/client.ts`):
  - `replaceSocket(cause, network)` at its six call sites: the open timer → `open-timeout`, the snapshot timer →
    `snapshot-wait`, the three replace timers (`onopen`, `onFrame`, `tightenTimers`) → `silent`, `ping` →
    `pongs-missed`;
  - `sleep` → `hidden`, `shutDown` → `done`, through one `closeSocket(cause, code, reason)`: the same teardown then close
    as before; `onclose` → `server-close` with the event's code and reason.
  - No timer, retry or backoff call moved (plan D1, D3).
- **The log** (opt-in; `note?.(…)` per site, so the off path builds no entry; it still stamps `openedAt` per open and
  checks `socket` per close, review L1):
  - each open, each close (cause, code, reason, `livedMs`);
  - each ticket's outcome (200, the problem's status, `NETWORK`, `TIMEOUT` or `ABORTED`);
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
  - size: `/drop/live` is **290.22 kB, 216 B over the gate** (+0.70 kB after the review fixes). The final verify
    waits for F73's trim (D4).
- **Not done:** F12h m1 stays in the backlog (D3). No telemetry. The staging run itself comes after the deploys.
- **Outside `owns`** (plan Files): `diagnostics-read.ts`, `index.ts` (one export), `testing/fake-live.ts` (Q5) and
  `live.test.tsx`. Lane B (F73) touches none of them.

## Automated gate
| check | result | command |
|---|---|---|
| check | PASS: miniapp 2,150 tests, live 265, api 1,752, core-ts 187 (golden), ui 499, practice 137, i18n keys | `pnpm check` |
| build (live) | PASS, after D7. The first build failed the mock-marker check: the spec's `__dropLiveLog` contains `__dropLive`. | `pnpm build` |
| size-limit | **FAIL by 216 B** (after the review fixes; 187 B before): `/drop/live` 290.22 kB (F71: 289.52, +0.70 kB); `/drop` 289.41 (288.71); `/` 288.19 (287.5). Within the spec's 1 kB cap. Over the 290 kB gate until F73's trim. | `pnpm size` |
| release build: the accessor not in the first load (D5) | PASS (again after the fixes): `__dropSocketLog` only in one chunk (`40_za9j8i4-5u.js`), referenced by no page's `index.html` (0); no `__dropLive` handle in any chunk. The switch (`livelog`) is in `/drop/live`'s first load. | `grep -rl __dropSocketLog out/_next/static/chunks/`, then `grep -rl <chunk> --include=index.html out/` |
| e2e (live) | PASS 83 | `pnpm build:mock`, then `npx playwright test --project=static e2e/live-socket.spec.ts e2e/live-room.spec.ts e2e/connection-screens.spec.ts` |

## Tests proven
Each break was applied alone, its tests run, then restored (`mutate62.sh`).
| test | what was broken | result |
|---|---|---|
| `client-log.test.ts` pongs-missed | `ping`'s replace logged as `silent` | red |
| `client-log.test.ts` silent | the replace timers logged as `pongs-missed` (all three sites at once; the test fires `onFrame`'s, review S3) | red |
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
| `diagnostics.test.ts` "one log per page …" (Q1) | before the fix: each call its own buffer and accessor | red, then green |
| `live.test.tsx` "F62: the app makes the live log only on ?livelog=1" (S1/Q2) | the switch line made always on | red |
| `client-log.test.ts` "a ticket we stopped waiting for …" (L3/Q3) | before the fix: both logged as `NETWORK` | red, then green |
| `client-log.test.ts` "a log that throws …" (L2) | the `try/catch` around the log removed | red |
| `diagnostics.test.ts` accessor, quoted reason (SEC1) | before the fix: strings unquoted, a newline in a reason a new line | red, then green |
| `client-log.test.ts` server close (Q5) | before `fake.drop(code, reason)`: no reason | red, then green |
| `client-log.test.ts` ticket outcomes, the stamps (Q6) | was `at === Math.round(at)`, always true; now the clock's offsets 0, 500, 1500 | (new check) |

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
| 1 empty and off without `?livelog=1` | PASS | `diagnostics.test.ts` (4 switch tests); `live.test.tsx` "F62: the app makes the live log only on ?livelog=1" (S1) and the store's forwarding test |
| 1 nothing secret in an entry | PASS | `client-log.test.ts` "no entry holds a ticket, token, socket URL …" |
| 2 nothing about when a socket is replaced changes | PASS | the existing `client.test.ts` and `client-hidden.test.ts` unchanged, and the live e2e specs 83 passed |
| 3 `pnpm verify` green | WAITING | the size gate: after F73 merges into main |

## Review findings
Panel: spec (FAIL → S1), quality (FAIL → Q1), live-clock (PASS), security (PASS); one lean fix pass (fe23ca9a), no
re-review (the owner's one-pass rule): the fixes go to F12i with F71's.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (live-clock note) | MAJOR | StrictMode's second store made a second buffer, and the accessor read the thrown-away one in development | fixed fe23ca9a: one log per page; red first |
| S1 / Q2 | spec, quality | MAJOR | the app's switch line (`createMiniappLive`) untested; the old test's name claimed it | fixed fe23ca9a: a test with and without `?livelog=1`, red with the switch always on; the old test renamed |
| L3 / Q3 | live-clock, quality | MINOR | our own abort and our own ticket timeout logged as `NETWORK` | fixed: `ABORTED` (torn down meanwhile) and `TIMEOUT`; red first |
| L2 | live-clock | MINOR | a throwing log would skip a teardown or retry | fixed: the log is wrapped; red without it |
| SEC1 | security | MINOR | a close reason with a newline could fake a line in `text()` | fixed: string fields quoted; red first |
| Q5 | quality | MINOR | the reason test reached into the fake's internals | fixed: `fake.drop(code, reason)` |
| Q4 | quality | MINOR | an un-awaited accessor load could land in the next test | fixed: one log per page, each test's module fresh, each test waits for its load |
| Q6 | quality | MINOR | two checks that couldn't fail | fixed: the stamps' offsets asserted; the vacuous accessor check dropped |
| S2 | spec | MINOR | the spec's usage note still named `__dropLiveLog` | fixed: lines 48 and 66 name `__dropSocketLog` (D7) |
| L4 | live-clock (spec, quality notes) | MINOR | the plan's AC row cited a test that doesn't exist | fixed: the row names the real tests; the off path's timing is the existing tests' (live-clock re-ran them with the log forced on: 115/115) |
| S3 | spec | MINOR | `onopen`'s and `tightenTimers`' `silent` sites have no test of their own | documented: the break changed all three sites; one test (`onFrame`'s) catches it. Follow-up if wanted |
| L1 | live-clock | MINOR | the off path still stamps `openedAt` and checks `socket` | reworded in the brief: no behaviour, one `Date.now()` per open |
| S4 | spec | MINOR | BACKLOG routes F12h m1 "→ F62" though D3 keeps it out | follow-up for the PM (below) |

## Gaps
- The size gate: `/drop/live` 216 B over until F73's trim; the final `pnpm verify` waits for it (D4).
- `pnpm check` after the fixes: 1 failed of 2,151 in `handle-sheet.test.tsx` (the rename sheet, F30c: "Checking…" still
  showing) at load 23.8 (another lane's run); 27/27 three times alone right after. Not F62's area: load. The final
  verify runs check again.
- The log on a real phone and on staging: not run here (after the deploys; the PM with the owner).

## Follow-ups
- **The PM:** BACKLOG's F12h m1 "→ F62" (line ~475): re-route it to the late-timer guard (D3); F66b's row "→ F62:
  whether a frozen WebView replaces sockets on return" stays open, answered by the staging run's log.
- **The PM / the owner:** the staging usage note is `window.__dropSocketLog.text()` (D7), not `__dropLiveLog`.
- A test of its own for `onopen`'s and `tightenTimers`' `silent` sites (S3), if wanted.
