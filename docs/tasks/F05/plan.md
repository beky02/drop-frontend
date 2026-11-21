# F05 — plan

Branch `task/F05-live-package`. F05 is split (see **Sub-tasks**): this branch builds **F05a**, the live client in
`packages/live`; F05b (the real fake WS server and the mini-app wiring) gets its own branch once F05a is merged.

**Plan gate (21 Nov 2026): approved** as written — the split (F05a now, F05b after); C1: ping every 2 s (contract
request 005's stopgap) until the backend's heartbeat lands.

Phase 0 answers (21 Nov 2026): main's stray `.claude/launch.json` (Storybook entry) committed on main first; contract
drift (ours 0.2.0, drop-backend 0.4.0) left for its own `contracts: sync` PR — F05 builds on 0.2.0 and follows
0.4.0's note that `registered` events are not deduped on `seq` (same shapes in both versions; `POST /live/ticket` is
unchanged).

## Understanding

`useLiveDrop(dropId)` is the only door to the live socket: the waiting room, the live room and the result hand-off
read the drop's state from it, and "the server is always right" depends on it applying the server's events exactly
once, in `seq` order, and saying honestly when it can't (`stale`/`offline`). F05 builds it: a one-time ticket from
`POST /live/ticket`, a WebSocket that pings for time sync, `sub`s each drop, applies the snapshot then events, drops
duplicates, resubscribes once on a `seq` gap, notices a dead socket within 3 s and reconnects with backoff, and keeps
the server-clock offset from the lowest-RTT pong. The whole of F05 (client, tests, a real WS fake server, app wiring,
Playwright) is about 2,600 lines, so F05a delivers the client and proves the three acceptance criteria against an
in-memory fake server with fake timers; F05b puts the same scripts on a real `ws` server for Playwright and
`pnpm dev`, and wires the client into the mini-app. No UI, no copy, no money maths: F06 renders what this returns.

## Doc conflicts and decisions

**Asked at the plan gate**

- **C1 — ping interval.** The spec and TDD §6.1/§9 say ping every 5 s and go `stale` after 3 s with no message or
  pong. The server sends no heartbeat, so a quiet drop (no bids for a few seconds) would flap to C10 between pongs.
  Contract request 005 (F01b) asks for a heartbeat and records the stopgap "ping every 2 s so the 3 s stale rule
  holds". **Proposed: ping every 2 s** until 005's `heartbeat` lands (then back to 5 s); time sync keeps "lowest RTT
  of the last 5 pongs" (a 10 s window). AC 2 is unaffected.
- **Split** into F05a (this branch) and F05b — see Sub-tasks.

**Settled by a higher source (no question)**

- TDD §6 connects with `?token=`; the contract says `?ticket=`. The contract is the API's source of truth: `?ticket=`.
- TDD §6.2 puts `you {…}` inside the snapshot; the contract has a separate private `you` event and promises none after
  `sub` (005 #1). Per 005's "Until it lands": every snapshot clears `you` (it may be stale after a gap or reconnect)
  until a `you` event arrives, and the client calls `onSnapshot(dropId)` so the app can refetch
  `GET /drops/{dropId}/me` and `GET /wallet` — F05b wires that refetch; F06 shows the button locked meanwhile.
- `seq` on a non-bid message is the drop's last bid seq at send time (schema root description; packages/live
  README): only `bid` is deduped on `seq`. 0.4.0 adds: never dedupe `registered` on `seq` (Phase 0 answer).
- Merged `bid` events under load (005 #3): a jump in `seq` is treated as a gap (005's stopgap: accept the
  resubscribes).
- A PAUSED snapshot carries no pause time (005 #2): `pause` stays `null` and `remainingMs()` returns `null` (F03b's
  `ClockCapsule mode="paused" pausedAt={null}` shows no digits). A `paused` event's `serverTime` is the pause time.

**Interpretation (recorded, not a conflict)**

- **`remainingMs` is a function**, `remainingMs(clientNowMs) → number | null`, not a ticking value. A value that
  ticks would re-render every `useLiveDrop` consumer 4× a second; frontend-patterns says only the clock capsule and
  the bottom bar re-render on a tick (they pass `useNow(250)`; F06's tap check passes a fresh `Date.now()`). It wraps
  core-ts `remainingMs` with the offset and freezes at the pause time while PAUSED.
- **`phase`** is the server's: `phaseIndex`/`resetS` from the snapshot and each `bid`, `nextAt` from `nextPhaseAt`
  or `phase.soon.at`. At `nextAt` (on the server's clock) the client moves to the announced phase with one timer and
  takes the following boundary from core-ts `nextPhaseAt` (needs `startedAt`; else `null` until the server says).

**Assumptions (numbers the sources don't give)**

- A socket with no message for **6 s** (three missed pongs) is closed and replaced; `stale` shows from 3 s.
- A `sub` that gets no snapshot within **5 s** → reconnect (no `sub` storms; AC 1's "exactly one resubscribe").
- Backoff 0.5 → 1 → 2 → 4 → 8 → 8 s (spec), plus **0–20 % random jitter** on top (a gateway restart must not bring
  100,000 sockets back in the same millisecond); reset after a snapshot arrives on the new socket.
- Last component leaves a drop → `unsub` after a **1 s grace** (StrictMode remounts, waiting room → live room keep
  the channel); no channel left → the socket closes.
- `connection`: `connecting` (no snapshot yet), `offline` (no snapshot yet, or no message for 3 s, **and** the device
  is offline or the last attempt failed on the network), `stale` (had a snapshot; no message for 3 s), `live`
  (snapshot on the current socket, a message within 3 s, an offset known). The `online` event and the page becoming
  visible retry at once (backoff reset).
- The ticket's `url` is used with `ticket` set as a query param; only `wss:` is accepted, or `ws:` on a loopback
  host (F05b's local fake server). Anything else counts as a failed attempt.
- `closed` sets `status` to `"CLOSED"` (the snapshot enum's `AWARDED`/`NO_WINNER` come from a later snapshot or
  `GET /drops/{id}/result`); the `closed`/`cancelled` event itself is kept as `end`.
- Dev validation: a message the schema rejects is dropped and `console.error`ed (type and ajv errors, never the
  ticket URL); it still counts as a sign of life. Unknown types are ignored without a validator.

## Design

No UI, no copy, no ETB amount, no idempotency key (`POST /live/ticket` declares no `Idempotency-Key` and is not a user
action; a fresh ticket per connection attempt because it is single-use and lives 60 s).

**Contract → code**

| Contract | packages/live | Tests reach it with |
| --- | --- | --- |
| `POST /live/ticket` → `{ticket, url, expiresAt}` | `client.ts`: `unwrap(api.POST("/live/ticket"))` through the app's `ApiClient` (spectators: no token) | `setupMockServer({ liveUrl })` (`@drop/api/mocks/node`), `liveTicket:NETWORK` |
| `wss://…/v1/live?ticket=` | `client.ts`: one socket per client, `WebSocket` constructor injectable | `FakeLive` (`@drop/live/testing`): an in-memory server + `WebSocket` |
| `ClientMessage` `sub`/`unsub`/`ping` | `client.ts` | `fake.sent` |
| `ServerMessage` (ws-types.ts) | `drop-state.ts` (pure reducer), `time-sync.ts` (pong) | scripted sequences in `testing/scripts.ts` |
| ws-events.schema.json | `validate.ts` (`@drop/live/validate`, ajv 2020) — tests and (F05b) dev only | every test client validates |

**Modules (`packages/live/src/`)**

- `time-sync.ts` — `createTimeSync()`: `ping(clientNowMs) → t0`, `pong({t0, serverTime}, clientNowMs)`; keeps the last
  5 answered pings, picks the lowest RTT, `offsetMs = round(serverTime − (t0 + rtt/2))`; ignores a pong for a ping
  it never sent or with a negative RTT. Samples survive reconnects (the device clock doesn't change with the socket).
- `drop-state.ts` — `applyMessage(state, message) → { state, outcome }`, outcome `applied | duplicate | gap | ignored`;
  `advancePhase(state, serverNowMs)`. Rules: before the first snapshot only a snapshot applies; snapshot replaces
  everything and clears `you`; `bid`: `seq ≤ last` duplicate, `last + 1` applied, more → gap; `registered`: always
  applied (0.4.0); any other: `seq < last` stale (ignored), `seq > last` gap (bids were missed), else applied; another
  drop's `dropId` ignored. Events: `registered` → count; `started` → LIVE, deadline, phase 0; `bid` → prepend to
  `recentBids` (20 max, newest first), deadline, leader (+ the bidder's `phoneMask`), count, phase; `phase.soon` →
  `phaseSoon`, `nextAt`; `paused` → PAUSED, `pause` = the event; `resumed` → LIVE, deadline, `pausedTotalMs`,
  `nextAt` re-derived; `closed`/`cancelled` → status, `end` = the event; `you` → `you`.
- `client.ts` — `createLiveClient({ api, WebSocket?, validate?, onSnapshot?, random? })` → `{ subscribe(dropId,
  listener), view(dropId), close() }`. One socket for all subscribed drops; per drop a channel (state, awaiting
  snapshot, listeners, linger). On open: `ping`, then `sub` each channel; ping every 2 s; any frame refreshes
  `lastMessageAt`; timers: stale at +3 s (notify), dead at +6 s (close → reconnect), snapshot wait 5 s, phase flip at
  `nextAt`, reconnect backoff. Gap → one `sub`, events ignored until its snapshot (they are in it). All timers are
  the client's own (no component timers); every view is a new frozen object so `useSyncExternalStore` compares by
  reference.
- `view.ts` — `toView(channel, sync, socket) → LiveDrop`:

  ```ts
  interface LiveDrop {
    status: Snapshot["status"] | null;      // null until the first snapshot
    snapshot: Snapshot | null;              // the latest snapshot kept current by events (seq = last applied)
    you: You | null;                        // null until a `you` after the latest snapshot (005)
    connection: "connecting" | "live" | "stale" | "offline";
    serverOffsetMs: number | null;          // whole ms; null until the first pong
    phase: { index: number; count: number; resetS: number; nextAt: string | null } | null;
    phaseSoon: { index: number; at: string; resetS: number } | null;
    pause: Paused | null;                   // the `paused` event (its serverTime is the pause time)
    end: Closed | Cancelled | null;
    remainingMs(clientNowMs: number): number | null; // core-ts remainingMs; frozen while paused; 0 once ended
  }
  ```
- `react.tsx` — `LiveProvider` (`client` prop) and `useLiveDrop(dropId: string | null)` via `useSyncExternalStore`;
  the server snapshot (static export prerender) is the `connecting` view, so nothing opens during the build.
- `validate.ts` — `createSchemaValidator()` → `(message: unknown) => string | null` (separate entry so ajv and the
  schema never ship in the main bundle).
- `testing/fake-live.ts` — `createFakeLive({ serverOffsetMs, latency, random })`: `WebSocket` (in-memory, async
  delivery on timers), auto-`pong` from the server clock, `onSub(dropId → messages)`, `push(…)`, `close()` (drop
  every socket), `refuse(ms)` (connections fail), `silence()` (deliver nothing, pongs included), `sent`, `tickets`.
- `testing/samples.ts` + `scripts.ts` — the Galaxy A17 story of `ws-types.test.ts` as builders (`snapshot`, `bid`,
  `you`, …) and named sequences: `gap`, `duplicate`, `disconnect`, `silent` (F05b replays them over `ws`).

**Query keys:** none here (F05b invalidates the drop-me and wallet keys in `onSnapshot`). **Error codes:** the ticket
call has only the global answers (401 → the app's refresh; 403/429/5xx/NETWORK): all are a failed attempt → backoff;
NETWORK/a socket error before open → `offline` when no fresh data. **i18n:** none. **ETB:** none shown; `you`'s santim
integers pass through untouched.

## Screens and states

None: F05a has no UI (`touches_ui: false`). F06 owns C1–C11; F05b drives the real fake server in a browser.

## Files

| File | Why |
| --- | --- |
| `docs/tasks/F05/{plan,report}.md`, `F05/spec.md`, `F05a/spec.md`, `F05b/spec.md`, `docs/tasks/README.md` | plan, split, status |
| `packages/live/package.json`, `pnpm-lock.yaml` | entries `./testing`, `./validate`; deps `@drop/api`, `@drop/core-ts`, `ajv` + `ajv-formats` (dev → runtime, for `validate.ts`); peer `react`; dev `react`, `react-dom`, `@types/react`, `@testing-library/react`, `jsdom` |
| `packages/live/src/time-sync.ts` (+ `.test.ts`) | offset from the lowest-RTT of the last 5 pongs (AC 2) |
| `packages/live/src/drop-state.ts` (+ `.test.ts`) | seq rules and every event (AC 1) |
| `packages/live/src/view.ts` (+ `.test.ts`) | `LiveDrop`: status, phase, `remainingMs()` |
| `packages/live/src/client.ts` (+ `.test.ts`) | ticket, socket, sub, gap, stale, reconnect, ping (AC 1–3) |
| `packages/live/src/react.tsx` (+ `.test.tsx`) | `LiveProvider`, `useLiveDrop` |
| `packages/live/src/validate.ts` | dev/test schema validation |
| `packages/live/src/testing/{index,fake-live,samples,scripts}.ts` | the in-memory fake server and scripted sequences |
| `packages/live/src/entry.test.ts` | the main entry never reaches `testing/`, `validate`, ajv or the schema |
| `packages/live/src/index.ts`, `README.md` | exports; how to use it, rules, the assumptions above |
| `.claude/skills/frontend-patterns/SKILL.md` | "Live room" and "Tests › Live" point at the real API and helpers (asks first) |

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 gap → one resubscribe, right state | `client.test.ts` › "a seq gap sends one sub and ends on the fresh snapshot plus the bids after it" | `gap` script: snapshot 3410, bids 3411–3412, dup 3412, bid 3415 (gap), bid 3416 → the fake answers the 2nd `sub` with snapshot 3416, then bid 3417. `fake.sent` has exactly 2 `sub`s; the view has seq 3417, `bidCount` 3417, leader of 3417, `recentBids` 3417, 3416, … with no duplicate; `you` cleared by the snapshot then set by the next `you` |
| 1 | `drop-state.test.ts` › "seq rules" (`it.each`) | duplicate / next / gap / stale / other drop / registered-always / before-snapshot, one row each |
| 1 | `client.test.ts` › "a second gap while resyncing sends no second sub" | bids 3418 and 3420 arrive before the snapshot: still 2 `sub`s |
| 2 offset ±50 ms at 200 ± 80 ms RTT | `client.test.ts` › "the offset estimate stays within ±50 ms at 200 ± 80 ms RTT" | seeded fake network: 60 ms each way plus 0–160 ms jitter on one random leg (RTT 120–280 ms); true offsets −90 s, +2 h 13 min 7 s, +37 ms; 60 s of pings: every `serverOffsetMs` within ±50 ms of the truth, while the same run's single-pong error exceeds 50 ms (the jitter is hard enough) |
| 2 | `time-sync.test.ts` › "keeps the lowest-RTT pong of the last 5", "rounds to whole ms", "ignores a pong it never asked for" | the selection, eviction and rounding the AC relies on |
| 3 disconnect → stale ≤ 3 s, live after reconnect with a fresh snapshot | `client.test.ts` › "a dropped socket goes stale within 3 s and live again on a fresh snapshot" | `disconnect` script: the fake closes and refuses for 5 s; `live` at +2.9 s after the last message, `stale` at +3 s; then a new ticket, a new socket, snapshot 3420 → `live` with seq 3420 |
| 3 | `client.test.ts` › "a silent socket goes stale at 3 s and is replaced at 6 s" | `silent` script: no close, no pongs; `stale` at 3 s, socket closed at 6 s, reconnect → `live` |
| 3 | `client.test.ts` › "a blip that reconnects at once never shows stale", "reconnects after 0.5, 1, 2, 4, 8, 8 s and resets after a snapshot", "every attempt gets a new ticket", "no snapshot yet and no network → offline" | backoff, single-use tickets, `offline` vs `stale` |
| spec: dev validation | `client.test.ts` › "a message the schema rejects is dropped and logged, and still counts as a sign of life" | invalid `bid` (extra field) not applied, `console.error` called once, connection stays `live` |
| spec: useLiveDrop shape | `view.test.ts` (status, phase flip at `nextAt`, `remainingMs` live/paused/ended/no offset), `react.test.tsx` › "two components share one socket and one sub", "re-renders on a message, not on a clock tick", "unsubs 1 s after the last one leaves" | the returned fields and the render cost |
| bundle | `entry.test.ts` › "the main entry imports neither the testing helpers nor ajv nor the schema" | import graph from `src/index.ts` |

Every test client gets `validate: createSchemaValidator()`, so every scripted message is checked against the contract.

## Risks

- **Live/clock (highest):** wrong dedupe or gap handling shows a wrong leader or deadline; a stale socket hides the
  truth. Covered by the seq-rule table, the scripted sequences, the "break it" proofs (Phase 2 step 3) and the
  `live-clock-reviewer`. Timer leaks: every timer is cleared on `close()`; a test asserts `vi.getTimerCount()` is 0
  after the last unsubscribe.
- **Server is right:** nothing is computed that the server didn't send — `you` only from `you` events (cleared on
  each snapshot), leader and deadline only from the snapshot or a `bid`. The phase flip uses the server's announced
  boundary.
- **Privacy/security:** `phoneMask` is passed through as the server sent it (null stays null); the ticket URL is
  never logged; only `wss:` (or loopback `ws:`) URLs open. `security-reviewer` checks the new runtime deps.
- **Bundle:** ajv and the schema sit behind `@drop/live/validate` (entry test). The mini-app doesn't import
  `@drop/live` until F05b, so size-limit can't move here; F05b records the figure.
- **Accessibility:** none (no UI).

## Out of scope

- The real `ws` fake server (`e2e/fake-live-server.ts`), mock tickets pointing at it, `pnpm dev`/Playwright wiring,
  the mini-app `LiveProvider` and the `onSnapshot` refetch, dev validation in the browser — F05b.
- Anything rendered (C1–C11, G1, G3, the clock) — F06; the bid POST — F06.
- The contract sync to 0.4.0 — its own PR. A device clock changed mid-session (samples are not reset) — follow-up.

## Sub-tasks

| Sub-task | Scope | ACs | Depends on |
| --- | --- | --- | --- |
| [F05a](../F05a/spec.md) | `packages/live`: ticket, socket, seq/gap/dedupe, stale, reconnect, time sync, `useLiveDrop`, dev validator, in-memory fake server and scripts | F05 #1–#3 (Vitest, fake timers) | F02 |
| [F05b](../F05b/spec.md) | `e2e/fake-live-server.ts` on F05a's scripts, mock tickets → it, `pnpm dev` + Playwright, mini-app `LiveProvider` + `onSnapshot` refetch + dev validation, live build free of it | F05 #1, #3 over a real socket in a browser | F05a |

F06 keeps `depends_on: F05` (it needs both). F05 is done when both are.

## Steps

1. Plan (this file), split specs, README table.
2. `time-sync.ts` + tests (AC 2 unit).
3. `drop-state.ts` + `view.ts` + tests (seq rules, events, phase, `remainingMs`).
4. `testing/` fake server, samples, scripts; `validate.ts`.
5. `client.ts` + tests (AC 1–3, backoff, tickets, offline, validation, timers).
6. `react.tsx` + tests; `index.ts`; entry test.
7. Docs: packages/live README, frontend-patterns.
