# F62 plan: live diagnostics on staging (opt-in, in memory)

auto-approved (chain mode, lane A; the PM, 4 Dec 2026: "Then F62 (spec on main), in this worktree").

## Understanding
drop-backend's B30a needs to know, per replaced socket on staging, which `LIVE_TIMING` rule fired and the close code
and reason, plus slow pongs and the tickets taken. Today every replacement closes with `4000 "replaced"`, so the client
can't say. F62 gives every replacement and close inside the live client a cause, and adds an opt-in log: a ring buffer
of the last 500 entries, in memory only, never sent. It is turned on by `?livelog=1` and read by hand from the console.
Nothing about when a socket is replaced changes, and the log costs one check per site when it's off.

## Doc conflicts and decisions
The lead's scope found four gaps in the spec. None is a product, money or copy rule, so I settle them here as
assumptions. The PM can overrule any of them:
- **D1 `network` is an event, not a replacement cause.** Today's client never closes a socket on `online` or
  `offline` (`onOffline` → `refreshAll`; `online` → `retryNow`, which returns while a socket exists). So `online` and
  `offline` are logged as entries next to visibility, which explain the gaps between sockets. The close causes are the
  paths that exist: `open-timeout`, `snapshot-wait`, `silent`, `pongs-missed`, `hidden`, `server-close` (4409, B30's
  1013, a cut's 1006, with the code and reason) and `done`.
- **D2 Off everywhere without `?livelog=1`**, development and mock builds included, so AC 1 holds as written. "The dev
  tools as today" is read as: read it from the console (`window.__dropSocketLog()`), or turn it on from the dev tools by
  setting the same sessionStorage key `drop.livelog` to `1`.
- **D3 F12h m1** (`tightenTimers` can push a due stale timer out on a return, BACKLOG → F62) **stays in the backlog**.
  It changes when a timer fires, which F62's AC 2 and its Out section exclude. It belongs with the late-timer guard that
  the staging log decides.
- **D4 Size: the formatting and the accessor load lazily.** `/drop/live` has 0.48 kB left of 290 kB after F71. The
  first load gets only the client's hook (a cause on each close and one optional call per site), the switch and the
  ring buffer's push. The accessor `window.__dropSocketLog` and its `text()` are their own chunk (`import()`, not behind
  dev tools, so the release build has it). Entries go into the buffer from the first ticket, before that chunk loads.
  I measure right after the first code commit. If `/drop/live` is over 290 kB, I finish the code and hold the final
  verify until F73 (the trim) merges, then merge main. F62 trims nothing outside its own files.
- **D5 Proving the release build** (lead's AC gap): after `pnpm build` (live), `__dropSocketLog` appears in `out/` only in
  a chunk that `/drop/live/index.html` doesn't load. The command and its output go in report.md.
- **D6 Reviewers:** spec, quality, live-clock, security. No perf reviewer: size-limit in `pnpm verify` replaced it (the
  owner, 26 Nov). The before and after `pnpm size` figures go in report.md.
- **D7 The accessor is `window.__dropSocketLog`, not the spec's `__dropLiveLog`** (found at the first live build). The
  release build's mock check (`scripts/api-mode.mjs`) refuses any chunk containing `__dropLive`, the Playwright
  handle's marker, and `__dropLiveLog` contains it. So the live build failed. Renaming keeps that guard as it is;
  loosening it would change a shipping check outside F62's files. The spec's usage note (copy
  `window.__dropLiveLog.text()`) becomes `window.__dropSocketLog.text()`. The PM is told.
- `pnpm check` on main before starting: main 16bc617c is the same tree as F71's tip 69dcc4ea, which passed a full
  `pnpm verify` an hour ago. So I didn't re-run it.

## Design
- **No contract operation.** `POST /live/ticket` and the socket close codes already exist (`touches_api: false`).
- **`packages/live/src/diagnostics.ts` (new, first load):**
  - the entry types: `LiveCloseCause`; `LiveLogEntry` = `open` | `close {cause, code, reason, livedMs}` |
    `ticket {status}` | `pong {rttMs}` | `visible` | `hidden` | `online` | `offline`, each with `at` (ms since epoch);
  - `liveLogOn()`: `?livelog=1` → sessionStorage `drop.livelog` = `1`; on when the key is set; false when there is no
    window (prerender) or storage throws;
  - `createLiveLog(limit = 500)`: an array kept to the last 500 (`push`). Once made, it loads `./diagnostics-read`
    with `import()`, which sets the accessor.
- **`packages/live/src/diagnostics-read.ts` (new, lazy chunk):** `window.__dropSocketLog = () => copy of entries`, and
  `.text()` (one line per entry: ISO time, kind, then the fields).
- **`packages/live/src/client.ts`:**
  - a new option `log?: (entry: LiveLogEntry) => void`;
  - `note = log ? (e) => log({ at: Date.now(), ...e }) : undefined`, called as `note?.(…)`, so its argument isn't
    built when the log is off;
  - `replaceSocket(cause, network = false)` at its six call sites:
    | call site | cause |
    |---|---|
    | the open timer in `connect` | `open-timeout` |
    | `onopen`'s, `onFrame`'s and `tightenTimers`' replace timers | `silent` |
    | the snapshot timer | `snapshot-wait` |
    | `ping` | `pongs-missed` |
  - `sleep` logs `hidden`, `shutDown` logs `done`, and `onclose` logs `server-close` with the event's code and reason.
    Each close logs `livedMs` (since `onopen`; null if it never opened);
  - `onopen` logs `open`;
  - each ticket logs its outcome: 200, the problem's `status`, or its code when there's no status (`NETWORK`);
  - a pong more than 1 s after its ping (`Date.now() - message.t0`, as `time-sync.ts` measures it) logs `pong`;
  - `visibilitychange`, `online` and `offline` log their entries.
  - Every timer, retry and backoff call stays as it is.
- **`apps/miniapp/src/lib/live.tsx`:** `createMiniappLive` passes `log: liveLogOn() ? createLiveLog().push : undefined`
  to `createAppLive`, which hands it to `createClient` in `make()`. It is read once, when the store is made.
- **Never in an entry:** the ticket, the socket URL (it holds the ticket), a token, a phone number, a handle, a balance.
  Drop ids are kept out too, though the spec allows them, since nothing needs them.
- No query keys, error screens, idempotency keys, ETB amounts or i18n keys: no UI.

## Screens and states
None: no screen (`touches_ui: false`). The log is read from the console.

## Files
- `packages/live/src/client.ts`: the cause on each close and the log hooks.
- `packages/live/src/diagnostics.ts` (new): the entry types, the switch and the ring buffer.
- `packages/live/src/diagnostics-read.ts` (new, **outside `owns`**): the lazy accessor and `text()`, kept out of the
  first load (D4). It sits in `packages/live/src/`, which lane B (F73) doesn't touch.
- `packages/live/src/index.ts` (**outside `owns`**, one export line): `liveLogOn`, `createLiveLog` and the types for the
  app. Lane B doesn't touch it.
- `apps/miniapp/src/lib/live.tsx`: the switch, and the `log` option through `createAppLive`.
- `packages/live/src/client-log.test.ts` (new): the causes, a server close, tickets, pongs, the privacy scan.
- `packages/live/src/client-hidden.test.ts`: the `hidden` cause and the visibility entries (jsdom).
- `packages/live/src/diagnostics.test.ts` (new, jsdom): the switch, the 500 limit, the accessor and `text()`.
- `packages/live/src/testing/fake-live.ts` (**outside `owns`**, review Q5): `drop(code, reason)`, so a test closes with the
  server's text without reaching into the fake. Lane B doesn't touch it.
- `apps/miniapp/src/lib/live.test.tsx` (**outside `owns`**, the app's own test): no `log` reaches the client without
  `?livelog=1`, and one does with it.
- `docs/tasks/F62/*`.

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 each replace path records its cause | `client-log.test.ts` "each replace path records its cause: …" (open-timeout, snapshot-wait, silent, pongs-missed; `done` on close()); `client-hidden.test.ts` "a hide past 30 s logs a hidden close …" | drives each path with the fake (hang, a lost sub, silence at the idle cadence, silence at the active cadence), then reads the entries |
| 1 a server close records its code and reason | `client-log.test.ts` "a server close records its code and reason (4409, 1013, 1006)" | the fake drops with each code, and a socket closed with a reason text |
| 1 a pong over 1 s is logged, one under isn't | `client-log.test.ts` "a pong over 1 s is logged; one under it isn't" | the fake's latency at 600 ms (1.2 s round trip) and 400 ms (0.8 s) |
| 1 empty and off without `?livelog=1` | `diagnostics.test.ts` the switch's four tests; `live.test.tsx` "F62: the app makes the live log only on ?livelog=1" and "F62: the store hands its live log …" | the switch, the app's own switch line, and the store's wiring (review S1, L4: the off path's timing is the existing tests', which make no log) |
| 1 no ticket, token, phone number or handle | `client-log.test.ts` "no entry holds a ticket, token, URL, phone number or handle" | runs tickets, opens, closes and pongs, then scans every field of every entry for each ticket, the token, the socket URLs, a phone pattern and the story's handles |
| 2 nothing about when a socket is replaced changes | the existing `client.test.ts`, `client-hidden.test.ts`, `live.test.tsx` and the e2e live specs, unchanged and green | any timing change would move their asserted times |
| 3 `pnpm verify` green; no BLOCKER or MAJOR | the final gate and the review panel | |
| (D5) works in the release build | `pnpm build` then a grep of `out/` against `/drop/live`'s HTML | the accessor is only in a chunk the page doesn't load until the switch is on |

## Risks
- **Bundle (the main one):** 0.48 kB left on `/drop/live`. Covered by D4 (lazy accessor) and by measuring after the
  first commit. The fallback is numeric cause codes, mapped back to names in the lazy chunk. Failing that, the final
  verify waits for F73.
- **Live:** a cause argument on `replaceSocket` must not change which retry or backoff runs. Every timer and retry call
  stays as it is, and the existing live tests guard their times (AC 2).
- **Privacy and security:** the close reason is the server's text, logged as given. The ticket, the URL, the token, the
  user and the balance never go in. The privacy-scan test covers it. A `?livelog=1` link only turns on logging in that
  tab's memory.
- **Accessibility:** none (no UI).
- **Money:** none.

## Out of scope
- Any network telemetry, analytics or error reporting (spec Out).
- Changing a timing rule, including F12h m1 (D3).
- The staging run itself (after deploys; the PM with the owner).

## Sub-tasks
None (size S).
