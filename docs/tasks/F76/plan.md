# F76 plan — the socket's lifetime for 10,000 players

**Auto-approved** (`/task F76 auto`, lane B, chain mode from the PM, 5 Dec 2026). No conflict needs the owner: the
timings are technical calls (PM, 5 Dec), 4409 stays as it is (the owner, 5 Dec).

## Understanding
Today the live client closes its socket 30 s after the page hides and 1 s after the last screen following a drop leaves.
Phones lock after about 30 s, so players resting in a waiting room or a quiet stretch lose the socket and all come back
together at the moment that matters, each with a ticket, a connect and a snapshot. F76 makes one socket per player last:
held while hidden (5 min when a followed drop is running or about to start, else 30 s) with its room channels
unsubscribed so the server fans nothing out to a hidden page; checked fast on return (re-`sub`, ping, replaced if nothing
answers in 5 s); kept 60 s after the last screen leaves so the next screen reuses it; and when the server caused a
failure, retried with full jitter up to 30 s. Home's cards use the client's rules instead of their own copy. With it go
F12i's seven live-client minors and the log entries that tell the tab's lag from the path's.

## Doc conflicts and decisions
No conflict between sources. The spec supersedes the architecture review's "ping every 15 s while hidden" and "2 s return
check" with drop-backend's 4 Dec answers (no app ping while hidden; a 5 s check). Decisions and assumptions (technical, the
PM's to take, recorded here):

- **D1 One task, not split.** The lead sized it L (~3–4 h) and proposed F76b for rules 7–8. Kept whole: the PM's brief
  includes items 7 and 8, the owner's speed-up splits only past ~4 h, and items 7–8 are small and test-led.
- **D2 Hidden hold.** `hiddenCloseAfterMs` 30 s stays the quiet hide. When it fires, the socket stays to **5 min from the
  hide** (`hiddenHoldMs`) if a followed drop is LIVE or PAUSED (room or lobby, not ended) or SCHEDULED with `startAt`
  within **10 min** (`soonStartMs`) on the server's clock. Judged when the 30 s timer fires (a drop that starts or comes
  within 10 min during the first 30 s counts). Hidden time is measured on `Date.now()` (a frozen WebView's overdue timer
  sees the real time away and closes).
- **D3 Where the start comes from (lead's spec fix 5).** Only the held snapshot's `startAt`. A lifecycle-only follow (a
  SCHEDULED drop the user hasn't joined) carries no start, so it doesn't count as about to start: the players who matter
  at a start are in it, and the waiting room's `sub` is a full one with a snapshot. No new `FollowOptions` field.
- **D4 Unsub while hidden ("parking"), 10 s after the hide** (`parkAfterMs`). Every channel except a lifecycle-only one
  is unsubscribed and marked parked: no events apply to it, it reads `stale` (quiet, not synced on the socket, so pongs
  aren't its sign of life), `resync` does nothing. On return each parked channel `sub`s again (fresh snapshot or lobby,
  no ticket). Why 10 s: it is the server's 1008 window, so in any 10 s at most one batch of unsubs and one of subs goes
  out (≤ 2 × 10 subscriptions + pings < 30, lead's spec fix 3); a glance away (shade, notification) costs no snapshot.
  Lifecycle-only channels stay subscribed: they get only lifecycle messages (nothing to save) and miss none. Lobby subs
  are parked: their `lobby.tick` comes up to once a second, and the return's lobby has the moved clock.
- **D5 No app ping and no replace while hidden.** The hide stops the ping timer and the replace timer; frames while
  hidden don't re-arm it; the snapshot wait is cleared at the park. A socket that dies while hidden is closed by the
  server's protocol ping (20–40 s) or found by the return check. A socket opening while hidden parks every channel
  (no `sub` until the return).
- **D6 Return check 5 s** (`returnCheckMs`): on return, parked channels `sub` again, one ping goes at once, and the replace
  timer is 5 s; any frame puts the normal replace timer back. Logged close cause `return`.
- **D7 Socket linger 60 s** (`socketLingerMs`): when the last channel goes (`lingerMs`, 1 s per channel, unchanged, so a
  card's `unsub` and Home's 10 slots keep their timing), an **open** socket stays 60 s for the next screen; a socket not
  open (an attempt, a backoff) shuts down as today. Hidden meanwhile: the hide's 30 s applies (no followed drop). A
  linger socket that dies isn't replaced (no channel).
- **D8 Server-caused failures: full jitter, 30 s cap.** Server-caused = a close 1011, 1012 or 1013; a ticket answered
  5xx or 429; a snapshot that didn't come (`snapshot-wait`). Delay = what Retry-After still asks + `random() × step`,
  steps 1 → 2 → 4 → 8 → 16 → 30 s (`serverBackoffMs`). Network failures keep 0.5 → 8 s + 20 %. 1012 (restart) and 1011
  are added to the spec's 1013: a gateway restart is the burst full jitter is for.
- **D9 Home's cards (rule 5).** `LiveSlotsProvider` drops its own 30 s hidden timer and `setHidden`: cards keep their
  slots while hidden, and the client parks and holds their channels by D2/D4 (one rule, in the client).
- **D10 4409 unchanged** (the owner).
- **D11 The log (item 8).** Pong round trips timed with `performance.now()` (a map t0 → send time, only while the log is
  on). The tab's lag: a 0.5 s timer-drift meter in the log's lazy chunk (`diagnostics-read.ts`, already its own chunk),
  sampled only while visible; `push` adds `lagMs` (the worst drift over the round trip plus 0.5 s) to each slow pong.
  Each drop's entry to `stale` (its 3 s timer, or a return with it parked) and exit (`stale-end`, `staleMs`) logged
  while visible, with its `dropId` (not private: no ticket, token, phone, handle or balance).
- **D12 F12i minors (item 7).** L1 + F71 C1: `EVENT_WINS_MS` on `performance.now()`, and a read's window anchored on when
  it was **sent** (the query cache's `fetch` action); a read sent before the event or within 6 s after it that still
  contradicts takes the facts again, however late it answers. L2: a resync whose status *and* start changed tells `{}`
  (ends the kept start) and then `{status}`, so the postpone isn't re-stamped. N1: `postponed` always carries its start
  (0.13.34): the dead guard goes. N2: C2's test also pins FORFEITED. L3/Q1: the `?livelog=1` test asserts the client
  gets the log's own `push`. Q8: the 20 ms sleep goes. Q9: each `createLiveLog(limit)` sets the shared log's limit.
- **D13 Bundle.** `/drop/live` is 289.63 kB and `/drop` 289.42 kB on main (gate 290). `client.ts` is in every route's
  first load and the rules cost ~450 B gzipped there even compacted (one replace-timer helper for its four copies, one
  ping helper for the return and `quickenPing`, the round trip from the last ping's monotonic time). First build with
  them: `/drop/live` 290.31, `/drop` 290.01 — over. Offsets (implementation, recorded here):
  - the log's per-entry work (the lag meter, stale lengths) runs in its lazy chunk (`measures()`), not in `push`;
  - the bid's 201 writes the wallet **through the live store** (`AppLive.write`, which loads the writer as its chunk and
    falls back to marking the keys, F75's own path) instead of importing the writer: the writer (~1.5 kB) leaves the
    room's first load (`features/live/use-bid.ts`, outside `owns`: the only static import of `user-numbers.ts`);
  - `refetchUserState` (the refetch decision after socket events) moves into the writer's chunk with the event writers;
    `appLiveCallbacks.refetch` loads it, and marks the user's keys if the chunk can't load.
  Result: `/drop/live` 288.75 (−0.88), `/drop` 289.72 (+0.30), `/` 286.74 (+0.29).
- **Backlog rows taken (lead):** a test that nothing from a replaced socket applies after its replacement; F49's: a 4409
  on an outdated socket leaves the client connected. **Left:** F12h m1 (`tightenTimers` can push a due stale timer ~3 s
  on a return): the 5 s return check now bounds a return; F66b's late-timer guard, staging log runs, the 4409 Try again
  feedback, `writeJoinAnswer`.

## Design
No API call, contract operation, screen, copy, money or i18n key changes. All in the live client and its callers.

`packages/live/src/client.ts` (`LIVE_TIMING` gains `hiddenHoldMs` 300 000, `soonStartMs` 600 000, `parkAfterMs` 10 000,
`returnCheckMs` 5 000, `socketLingerMs` 60 000, `serverBackoffMs` [1 000 … 30 000]):
- `Channel.parked`; `park(channel)` (unsub if open, quiet, `syncedOn = -1`, timers cleared); `handle` ignores a parked
  channel's messages; `resync`/`setLifecycleOnly` send nothing for it; a new channel while parked is parked.
- `onVisibility`: hidden → stop pings and the replace timer, arm the park timer (10 s) and the hidden timer (30 s);
  visible → clear both, unpark (sub again if open), ping, 5 s return check, log stale entries; `retryNow` if no socket.
- `sleep()` (the hidden timer): no channel → shut down; a hot drop and < 5 min hidden → re-arm for the rest; else close
  `hidden`.
- `release` → `linger()`: open and not closed → 60 s timer to `shutDown`, else `shutDown` now; `subscribe` clears it;
  `retry` with no channel shuts down.
- `retry(network, waitAtLeastMs, server)`: server-caused → full jitter on `serverBackoffMs`; callers pass it for a
  1011/1012/1013 close, a ticket 5xx/429 and `snapshot-wait`.
- `armReplace(ms, cause)` replaces the four copies; a no-op while hidden.
- Log: `rttMs` from `performance.now()`; `stale` / `stale-end` entries; close cause `return`.
- L2 in the resync branch; N1 in `lifecycleFacts`.

`packages/live/src/diagnostics.ts`: entry kinds `stale` and `stale-end`, `pong.lagMs?`, cause `return`; `push` adds the
meter's lag to a slow pong; `limit` honoured per call (Q9). `diagnostics-read.ts`: the drift meter (lazy chunk).

`apps/miniapp/src/features/drops/live-slots.tsx`: no hidden state (D9). `apps/miniapp/src/lib/user-numbers.ts`: D12 L1 and
C1. `lib/live.tsx`: `AppLive.write` and the refetch through the writer's chunk (D13); the refetch vocabulary re-exported from `lib/refetch.ts`.

## Screens and states
None: no screen changes (`touches_ui: false`). The room and the waiting room keep their states; the return shows the
existing `stale` state until the snapshot (TDD §9).

## Files
- `packages/live/src/client.ts` — the rules (D2–D8, D11 rtt/stale, D12 L2/N1).
- `packages/live/src/diagnostics.ts`, `diagnostics-read.ts` — D11 entries, lag meter; Q9.
- `packages/live/src/client-lifetime.test.ts` (new) — AC1 rules 1–4, AC3, the two backlog tests, item 8's client side.
- `packages/live/src/client-hidden.test.ts` — the hidden tests to the new rules (a silent hidden socket isn't replaced).
- `packages/live/src/client.test.ts` — linger and backoff tests that pinned 1 s / 8 s; L2's resync test.
- `packages/live/src/client-log.test.ts`, `diagnostics.test.ts` — D11 entries, Q8, Q9.
- `packages/live/README.md` — the lifecycle and reconnect paragraphs.
- `apps/miniapp/src/features/drops/live-slots.tsx`, `live-cards.test.tsx` — D9 (rule 5's test).
- `apps/miniapp/src/lib/user-numbers.ts`, `lib/live.test.tsx` — D12 L1/C1, N2, L3/Q1 (outside the spec's `owns`:
  F75 moved F71's writer here; lane A's F83 touches no `lib/` file, lead checked).
- `apps/miniapp/src/features/live/use-bid.ts` — D13: the 201's write through `AppLive.write` (outside `owns`).
- `apps/miniapp/src/lib/live.tsx` — D13: `AppLive.write`; the refetch through the writer's chunk.
- `apps/miniapp/src/lib/identity.test.tsx` — imports `refetchUserState` from its new module.
- `apps/miniapp/src/lib/refetch.ts` (new) — the refetch vocabulary, a leaf both the store and the writer import (review Q5).
- `apps/miniapp/src/lib/live-writer.test.ts` — the refetch fallback when the writer's chunk won't load (money M1).
- `e2e/connection-room.spec.ts` — room 6a pinned the 30 s close of a live room that rule 1 removes: now the held socket,
  its unsub and the same socket's new sub (outside `owns`).
- `e2e/live-backend.smoke.ts` — step 23 (the PM's BACKLOG note: F76 owns the live smoke): the F49 step leaves Next up's
  start countdown out.
- `apps/miniapp/src/features/home/home-card.tsx` — the big card's dimmed clock gets `data-stale` like every other live
  clock, so the smoke sees it go stale (outside `owns`, lane A's area; one attribute).
- `packages/live/src/react.test.tsx` — the D5 hidden tests to the hold (5 min for a live drop), L9 with a real hide.
- `e2e/socket-lifetime.spec.ts` (new) — AC2 (not `e2e/home*.spec.ts`, F83's).
- `docs/tasks/F76/*`.

## Acceptance criteria → tests
Test titles as in the code (`client-lifetime.test.ts` unless named).

| AC | Test | Proves |
|---|---|---|
| 1 rule 1 | "hidden 2 min while a followed drop is live: the same socket and no ticket; its unsub after 10 s and no ping while hidden; back, one sub and one ping, its fresh snapshot shown" | 5 min hold, park, no ping (red on main: closed at 30 s) |
| 1 rule 1 | "a waiting room 8 min before its start is held past 30 s, then let go at 5 min; one 20 min away goes at 30 s" | the 10 min window, the 5 min cap |
| 1 rule 1 | `client-hidden.test.ts` "F76: a socket that stops answering while hidden isn't replaced (no app ping, no replace while hidden); the return finds it within 5 s, then one ticket" | no replace while hidden |
| 1 rule 1 | "a lifecycle-only follow stays subscribed while hidden: no unsub, and no sub again on return"; "a drop the server refused (NOT_FOUND) isn't unsubscribed at the park" | D4 |
| 1 rule 1 | "back, the held room reads stale (the bid button off) until its fresh snapshot, though the pong comes first"; "a handshake still in flight when the page hides is abandoned at its open timeout all the same" | a parked room never reads live; the open timeout kept |
| 1 rule 2 | "back after a hide: a socket that sends nothing within 5 s is replaced (logged as the return's); 4.9 s isn't yet"; "a live room's dead socket is replaced within 5 s of the return too"; "back, the room's own resync in the same visibility event … folds into the return's sub"; "a held socket whose close lands with the return …" (review Q1) | 5 s check (red on main: 6 s) |
| 1 rule 3 | "the last screen leaves: its unsub goes after 1 s, the socket stays; a follow within 60 s takes no ticket; then it closes as done" | linger (red on main: 1 s) |
| 1 rule 4 | "1013 (and 1012): each delay a random share of 1 → 2 → 4 → 8 → 16 → 30 s; a network drop keeps 0.5 → 8 s + 20 %"; "a ticket's 503: Retry-After first, then a random share of the step; a snapshot that never came is the server's too" | D8 (red on main: 8 s cap) |
| 1 rule 5 | `live-cards.test.tsx` "F76: a hidden page keeps its cards' slots and the client's own rules hold …" | D9 (red with main's `live-slots.tsx`) |
| 2 | `e2e/socket-lifetime.spec.ts` "the room hidden 2 min and back: …"; "room → result → the lists → Home within 60 s: …" | fake live server + MSW log |
| 3 | "10 room drops hidden past the park and back, twice: no 10 s window over 25 messages; ten quick glances away send no unsub"; "a 4409 on a socket already replaced leaves the client connected; nothing from it applies"; one-connection assertions in the rule 1–3 tests and the e2e | 1008, 4409 |
| 4 | `pnpm verify`; the smoke against local drop-backend | gate |
| item 7 | `live.test.tsx` "a read sent before the event that answers 10 s after it …" (C1), "the window is on the monotonic clock …" (L1), "a kept close (AWARDED) is met by a later FULFILLED or FORFEITED read …" (N2), "F62: the app makes the live log only on ?livelog=1" (L3); `client.test.ts` "onDropChanged on a resync whose status and start both changed …" (L2), the existing postpone tests (N1); `diagnostics.test.ts` "one log per page …" (Q8), "each createLiveLog(limit) sets the page log's size from then" (Q9) | F12i minors |
| item 8 | "a slow pong's round trip is timed on the monotonic clock …"; "each drop's entry to and exit from stale …"; "a return with its room parked logs the stale stretch …"; `diagnostics.test.ts` the lag meter, "the log's measures …", "a slow pong's lagMs is the worst drift …" | log |

## Risks
- **Live/clock:** a parked channel must never show live state: quiet + not synced, so pongs don't revive it; the bid
  button stays off until the return's snapshot (TDD §9). Return check bounds a dead held socket to 5 s.
- **1008:** park delay = the server's window (D4); tested (AC3).
- **4409:** one socket at a time is unchanged; longer holds mean fewer replaced sockets. Tested.
- **Bundle (D13):** measured before review; a route over 290 kB stops the task.
- **Money:** none (no money path; the return's `you` goes through F75's writer as on any snapshot).
- **Privacy/security:** log entries add only `dropId`, `lagMs`, `staleMs`.
- **Accessibility:** no UI change.

## Out of scope
4409 "Reconnect here" (the owner: keep as is); a start for lifecycle-only follows (D3); F12h m1; F66b's late-timer
guard; staging log runs (after a push); tuning drop-backend's side (load test of the burst is theirs).

## Sub-tasks
None (D1).
