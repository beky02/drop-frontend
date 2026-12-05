# @drop/live

The live socket (TDD §6): `useLiveDrop(dropId)` is the only way a component reads a drop's live state. One client
per app keeps one WebSocket for every drop on screen, applies the server's events in `seq` order, says honestly how
fresh that is, and keeps the server-clock offset for countdowns. The server is always right: nothing here guesses.

```tsx
// once, in the app: tickets through the app's API client. The mini-app's wiring is apps/miniapp/src/lib/live.tsx
// (F05b): it refetches the user's state on these callbacks and builds a new client when the session changes hands.
const live = createLiveClient({
  api,
  onSnapshot: (dropId, snapshot, you) => you === null && refetchMyState(dropId), // throttled per drop
  onEnd: (dropId, end) => end.type === "cancelled" && refetchMyState(dropId), // a cancel: money moved
  onTicketError: (problem) => console.warn(problem.code), // the session layer owns a refusal
});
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
| `status` | `snapshot.status`, moved by `started`/`paused`/`resumed`/`closed`/`cancelled` | `null` until the first snapshot; `closed` sets `CLOSED`. A `postponed` keeps SCHEDULED (0.13.34: always a new start); only a drop the funding gate stopped before 0.13.34 reads `POSTPONED`, from its snapshot |
| `snapshot` | the latest `snapshot` with every applied event folded in | `seq` is the last applied bid's; `recentBids` newest first, 20 at most; `leaderPhoneMask` is the newest bid's `phoneMask` as sent, only when its bidder is the leader (null = "number hidden"). While a gap resyncs, newer bids still move `deadlineAt`, `leaderHandle` and `bidCount` (their rows wait for the snapshot) |
| `you` | `you` events only | `null` after every resubscribe (first `sub`, a gap, a new socket) until the next `you` — it may be out of date (contract request 005); `onSnapshot` lets the app refetch `GET /drops/{id}/me` and `GET /wallet` meanwhile. `isLeader` reads `false` once a bid newer than that `you` is known (a leader can't bid again, so it was someone else's); it turns `true` only from a `you` |
| `connection` | the client | `connecting` (no snapshot yet), `live` (a message within 3 s and an offset), `stale` (data shown, nothing for 3 s → C10, bid button `off`), `offline` (the device says so, or no data yet and the last attempt failed on the network → G3) |
| `serverOffsetMs` | `pong`s | `serverTime − Date.now()`, whole ms, from the lowest-RTT of the last 5 (TDD §6.3); `null` until the first |
| `phase` | `phaseIndex`/`resetS`/`nextPhaseAt` | `{ index, count, resetS, nextAt }`; moved on at `nextAt` on the server's clock (one timer), the next boundary from core-ts; never back (a bid sent before a boundary can arrive after it); the same object while unchanged |
| `phaseSoon` | `phase.soon` | `{ index, at, resetS }` while still ahead (C6's banner) |
| `pause` | `paused` | its `serverTime` is the pause time; `null` for a PAUSED snapshot (no pause time in the contract, 005) |
| `end` | `closed` / `cancelled` (`DropEnd`) | the event itself; on `cancelled` refetch `GET /drops/{id}/me` and the wallet (no `you` follows). A postpone is `moved`, never an end; one without a new start (an older server's gate) is a gap in the room (the snapshot decides) and ignored outside it |
| `remainingMs(clientNowMs)` | core-ts `remainingMs` with the offset | frozen at the pause while PAUSED, `0` once ended, `null` with nothing to count (before the start, no offset, a PAUSED snapshot); the same function while the snapshot, pause and offset are |

**Asking again (F07a):** `useLiveResync(dropId)` returns `() => client.resync(dropId)`: one more `sub` on the open
socket for a fresh snapshot and the user's `you`, as after a gap — for a user who joined while the channel was a
spectator's (contract: "After joining while watching, send sub again to get yours"). Nothing when the drop isn't
followed, its `sub` is still waiting, the server doesn't know it, no socket is open (the next one subscribes anyway) or
the client is closed. Every `sub` counts toward the server's 1008 limit (30 messages in 10 s): the waiting room asks at
most once per mount.

The view is a new frozen object on every change and the same object otherwise: `useLiveDrop` re-renders on
messages and connection changes, never on a tick or an unchanged pong.

## Protocol rules (`src/drop-state.ts`, `src/client.ts`)

- **Ticket:** `POST /live/ticket` before **every** attempt (single use, 60 s); no session → a spectator's; abandoned
  as a network failure after 10 s, not counting the session's work on a token: the timer stops when a sign-in or
  refresh begins (`onSessionWork`, F05f), waits for it (`waitForSession`, F05d), then gives the request a fresh 10 s,
  and 20 s without such work in all. The API client's
  `getToken` and `waitForSession` must always settle: an abort can't end a wait for a token. Without `waitForSession`
  the 10 s count from the attempt's start. Its `url` gets `?ticket=`; only `wss:` opens — `ws:` on localhost / 127.0.0.1 /
  [::1] too only with `allowLoopbackWs` (mock mode and development, F05b). A socket not open after 6 s is abandoned.
- **Order:** `seq` is the drop's last bid sequence when a message was sent, so only `bid` advances it. `bid`: `≤ last`
  duplicate, `last + 1` applied, more → gap. `registered`: always applied, never deduped on `seq` (contract 0.4.0).
  `you`: ignored only when older than the last `you`. Any other (lifecycle) event — `started`, `phase.soon`, `paused`,
  `resumed`, `closed`, `cancelled`, `postponed` — carries the last bid's seq and is never deduped on it (0.5.0: delivery
  is at least once, so a repeat applies again); `> last` (bids missed) or `< last` (out of order) → gap, so the
  snapshot decides. On a cancelled drop `you.isLeader` is always false (0.5.0). Nothing but a
  snapshot (or `you`) applies before the first snapshot; another drop's message, or a type this build doesn't know
  (an additive one from a newer contract), never does.
- **Gap:** one `sub` on the same socket; drop events wait for its snapshot (they are in it), so a second gap meanwhile
  sends nothing — but each newer bid's clock, leader and count apply at once (TDD §6.2: the gateway always sends the
  latest deadline and leader), so a slow resync never shows a stale 0:00. No snapshot within 5 s → the socket is
  replaced. Merged bids under load count as a gap (005's stopgap). Other events during a resync (`phase.soon`,
  `paused`, `closed`) are left to the snapshot, which can't carry their extras (a follow-up).
- **Liveness:** ping on open, then every 2 s (005's stopgap: the server sends no heartbeat; plan gate C1). Any frame
  — even one the validator drops — is a sign of life. 3 s without one → `stale`; 6 s → the socket is closed and
  replaced.
- **Reconnect:** 0.5 → 1 → 2 → 4 → 8 → 8 s, plus 0–20 % random jitter, measured from the close; back to the first
  step only after a socket lived 3 s past its snapshot. When the server caused the failure (a 1011, 1012 or 1013 close,
  a ticket's 5xx or 429, a snapshot that never came) a random share of 1 → 2 → 4 → 8 → 16 → 30 s instead (full jitter,
  F76). A ticket answered with `Retry-After` (a busy 503, a 429) waits at least that long, whatever retries it (F05b
  C3). No attempts while the page is hidden or the device is offline; the `online` event and the page becoming visible
  retry at once.
- **A hidden page (F76):** no app ping and no replace while hidden (the server's protocol ping keeps the line open and
  closes a dead one). After **10 s** hidden every room and lobby is `unsub`bed (no fan-out to a hidden page; a
  lifecycle-only follow stays); the socket is held **5 min** from the hide while a followed drop is LIVE or PAUSED or
  its snapshot starts within 10 min, else **30 s**, then closed. Visible again: a ping (at most one per 2 s), the parked
  drops `sub` again (a fresh snapshot, no ticket; `stale` until it comes), and the socket is replaced if nothing arrives
  within **5 s**. Past the hold → a new ticket, socket and `sub` (C10 for about a second meanwhile).
- **Callbacks:** `onSnapshot(dropId, snapshot, you)` after each snapshot (`you`: one that came after the `sub`, else
  null); `onEnd(dropId, end)` once per new end (`closed`/`cancelled`, not again on a repeat);
  `onTicketError(problem)` for a ticket attempt that got an answer and no ticket (never a network failure). A callback
  that throws is logged by its error's name only.
- **Lifecycle:** the first listener of a drop opens its channel (and the socket); `unsub` goes 1 s after the last one
  leaves (StrictMode remounts and the waiting room → live room keep it); no channel → an open socket stays **60 s** for
  the next screen (F76: room → result → Home takes no ticket), anything else closes now and a ticket request in flight
  is aborted (one still waiting for its token is never sent). **`close()` is final** (F05c): it
  stops everything now, a later `subscribe` opens nothing and `view` is the idle one. Never close a client you will
  follow with again, e.g. in an effect's cleanup (StrictMode runs it and mounts again): make a new client. `close()`
  doesn't tell followers (a mounted `useLiveDrop` would keep showing its last view, `live` included): provide the new
  client in the same task as closing the old one, as the mini-app's `live.tsx` does. The socket
  keeps the identity of the ticket it opened with, so when the session changes hands the mini-app provides a new
  client, closes the old one and every `useLiveDrop` resubscribes (F05b D3, F02d). Timings: `LIVE_TIMING`.
- **Validation:** `validate` (from `@drop/live/validate`, ajv against `contracts/ws-events.schema.json`) drops and
  `console.error`s a message the contract rejects; tests always pass it, and the mini-app loads it with `import()` in
  development and mock builds only (F05b D1; a live build is checked to have none of it). Logs never include the
  ticket URL.

## Testing (`@drop/live/testing`)

`createFakeLive({ serverOffsetMs, latencyMs, validateClient })` is an in-memory server: pass `fake.WebSocket` to the client, give the
shared MSW mock `liveUrl: FAKE_LIVE_URL`, and drive everything with fake timers (frames travel on timers, order kept
per direction). It answers `ping` from its own clock, records `received` frames and every connection (`ticket`,
`at`, `closedAt`, `state`), and `push`/`pushRaw`/`drop`/`refuse(ms)`/`hang(ms)`/`silence` change the network;
`validateClient: createSchemaValidator("ClientMessage")` fails the test on a frame the contract rejects. `play(script)`
replays a scripted sequence — `gapScript`, `duplicateScript`, `disconnectScript`, `silentScript` — built with
`liveStory({ dropId, startedAtMs })`, the Galaxy A17 room of `ws-types.test.ts` (`scheduled(atS)`: the same drop
before its start, F07a). Worked examples: `src/client.test.ts`,
`src/react.test.tsx`.

**On a real socket (F05b):** `e2e/fake-live-server.ts` puts one of these fakes per scope behind a `ws` server on
127.0.0.1:4175 (`pnpm fake-live`; `pnpm dev` and Playwright start it), which the browser mock's tickets point at. A test
picks its scope (`useLiveScope`, `sessionStorage["drop.mocks.live"]`) and drives it with the JSON control API
(`fakeLive(request, scope)` in `e2e/live.ts`: `play`, `pushRaw`, `drop`, `refuse`, `silence`, `reset`, `state()` with
connections, client frames, subs, contract violations and each connection's `lastSentAt`). Client frames are checked
against `ClientMessage`. Examples: `e2e/fake-live-server.test.ts` (the client in Node), `e2e/live-socket.spec.ts` (the
mock build in Chromium).

**Built in:** F01b (generated types), F05a (client, hook, fake), F05b (callbacks, `Retry-After`, hidden close; the
real fake server and the mini-app's wiring), F05c (a final `close()`, the aborted ticket request),
F05d (the timeout waits for the session), F05f (and is told when work begins), F07a (`resync`, `useLiveResync`,
`liveStory().scheduled`). **Rules:** never imported by `packages/practice`.
`ws-types.ts` is generated — never edit it. The main entry never reaches `testing/` or `validate.ts`
(`src/entry.test.ts`).
