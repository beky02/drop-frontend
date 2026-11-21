# @drop/live

The live socket (TDD §6): `useLiveDrop(dropId)` is the only way a component reads a drop's live state. One client
per app keeps one WebSocket for every drop on screen, applies the server's events in `seq` order, says honestly how
fresh that is, and keeps the server-clock offset for countdowns. The server is always right: nothing here guesses.

```tsx
// once, in the app (F05b wires the mini-app's): tickets through the app's API client
const live = createLiveClient({ api, onSnapshot: (dropId) => refetchMyState(dropId) });
<LiveProvider client={live}>…</LiveProvider>

// in a component
const { status, snapshot, you, connection, serverOffsetMs, phase, phaseSoon, pause, end, remainingMs } =
  useLiveDrop(dropId);
const now = useNow(250); // @drop/ui — only the clock re-renders on a tick
const left = now === null ? null : remainingMs(now);
```

## What `useLiveDrop` returns (`LiveDrop`, `src/view.ts`)

| Field | From | Notes |
| --- | --- | --- |
| `status` | `snapshot.status`, moved by `started`/`paused`/`resumed`/`closed`/`cancelled` | `null` until the first snapshot; `closed` sets `CLOSED` |
| `snapshot` | the latest `snapshot` with every applied event folded in | `seq` is the last applied bid's; `recentBids` newest first, 20 at most; `leaderPhoneMask` is the newest bid's `phoneMask` as sent (null = "number hidden") |
| `you` | `you` events only | `null` after every resubscribe (first `sub`, a gap, a new socket) until the next `you` — it may be out of date (contract request 005); `onSnapshot` lets the app refetch `GET /drops/{id}/me` and `GET /wallet` meanwhile |
| `connection` | the client | `connecting` (no snapshot yet), `live` (a message within 3 s and an offset), `stale` (data shown, nothing for 3 s → C10, bid button `off`), `offline` (the device says so, or no data yet and the last attempt failed on the network → G3) |
| `serverOffsetMs` | `pong`s | `serverTime − Date.now()`, whole ms, from the lowest-RTT of the last 5 (TDD §6.3); `null` until the first |
| `phase` | `phaseIndex`/`resetS`/`nextPhaseAt` | `{ index, count, resetS, nextAt }`; moved on at `nextAt` on the server's clock (one timer), the next boundary from core-ts |
| `phaseSoon` | `phase.soon` | `{ index, at, resetS }` while still ahead (C6's banner) |
| `pause` | `paused` | its `serverTime` is the pause time; `null` for a PAUSED snapshot (no pause time in the contract, 005) |
| `end` | `closed` / `cancelled` | the event itself |
| `remainingMs(clientNowMs)` | core-ts `remainingMs` with the offset | frozen at the pause while PAUSED, `0` once ended, `null` with nothing to count (before the start, no offset, a PAUSED snapshot) |

The view is a new frozen object on every change and the same object otherwise: `useLiveDrop` re-renders on
messages and connection changes, never on a tick or an unchanged pong.

## Protocol rules (`src/drop-state.ts`, `src/client.ts`)

- **Ticket:** `POST /live/ticket` before **every** attempt (single use, 60 s); no session → a spectator's. Its `url`
  gets `?ticket=`; only `wss:` opens, or `ws:` on localhost / 127.0.0.1 / [::1].
- **Order:** `seq` is the drop's last bid sequence when a message was sent, so only `bid` advances it. `bid`: `≤ last`
  duplicate, `last + 1` applied, more → gap. `registered`: always applied, never deduped on `seq` (contract 0.4.0).
  `you`: ignored only when older than the last `you`. Any other event: `< last` ignored, `> last` gap. Nothing but a
  snapshot (or `you`) applies before the first snapshot; another drop's message never does.
- **Gap:** one `sub` on the same socket; drop events are ignored until its snapshot (they are in it), so a second gap
  meanwhile sends nothing. No snapshot within 5 s → the socket is replaced. Merged bids under load count as a gap
  (005's stopgap).
- **Liveness:** ping on open, then every 2 s (005's stopgap: the server sends no heartbeat; plan gate C1). Any frame
  — even one the validator drops — is a sign of life. 3 s without one → `stale`; 6 s → the socket is closed and
  replaced.
- **Reconnect:** 0.5 → 1 → 2 → 4 → 8 → 8 s, plus 0–20 % random jitter, measured from the close; back to 0.5 s once a
  snapshot arrives on the new socket. The `online` event and the page becoming visible retry at once.
- **Lifecycle:** the first listener of a drop opens its channel (and the socket); `unsub` goes 1 s after the last one
  leaves (StrictMode remounts and the waiting room → live room keep it); no channel → the socket closes. `close()`
  stops everything. Timings: `LIVE_TIMING`.
- **Validation:** `validate` (from `@drop/live/validate`, ajv against `contracts/ws-events.schema.json`) drops and
  `console.error`s a message the contract rejects; tests always pass it, F05b turns it on in development. Logs never
  include the ticket URL.

## Testing (`@drop/live/testing`)

`createFakeLive({ serverOffsetMs, latencyMs })` is an in-memory server: pass `fake.WebSocket` to the client, give the
shared MSW mock `liveUrl: FAKE_LIVE_URL`, and drive everything with fake timers (frames travel on timers, order kept
per direction). It answers `ping` from its own clock, records `received` frames and every connection (`ticket`,
`at`, `closedAt`, `state`), and `push`/`pushRaw`/`drop`/`refuse(ms)`/`silence` change the network. `play(script)`
replays a scripted sequence — `gapScript`, `duplicateScript`, `disconnectScript`, `silentScript` (plain data, so
F05b's real `ws` server replays the same) — built with `liveStory({ dropId, startedAtMs })`, the Galaxy A17 room of
`ws-types.test.ts`. Worked examples: `src/client.test.ts`, `src/react.test.tsx`.

**Built in:** F01b (generated types), F05a (client, hook, fake). **Rules:** never imported by `packages/practice`.
`ws-types.ts` is generated — never edit it. The main entry never reaches `testing/` or `validate.ts`
(`src/entry.test.ts`).
