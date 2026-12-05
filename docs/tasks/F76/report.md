# F76 report — the socket's lifetime for 10,000 players

## Review brief
- **Lifetime rules** (`packages/live/src/client.ts`, `LIVE_TIMING`): hidden → no app ping, no replace; after 10 s every
  room/lobby is `unsub`bed and *parked* (messages ignored, reads `stale`, `resync` does nothing; lifecycle-only follows
  stay); the socket is held 5 min from the hide while a followed drop is LIVE/PAUSED or its snapshot starts within
  10 min, else 30 s. Return → one ping (≤ 1 per 2 s), parked drops `sub` again (fresh snapshot, no ticket), replaced if
  nothing arrives in 5 s. Last channel gone → an open socket stays 60 s. Server-caused failures (1011–1013 close, ticket
  5xx/429, no snapshot) → full jitter on 1 → 30 s after Retry-After. 4409 unchanged.
- **Home's cards** (`features/drops/live-slots.tsx`): no hidden rule of their own; the client's rules hold.
- **F12i minors**: L2 and N1 in `client.ts`; L1 + F71 C1 in `lib/user-numbers.ts` (monotonic window anchored on a read's
  send); N2, L3 tests in `lib/live.test.tsx`; Q8, Q9 in `diagnostics*`.
- **Log** (`diagnostics*.ts`, `?livelog=1`): monotonic pong round trips; `stale`/`stale-end` per drop; the lag meter and
  stale lengths computed in the log's lazy chunk (`measures()`).
- **Bundle offsets (D13)**: the bid's 201 writes through `AppLive.write` (`features/live/use-bid.ts`, outside `owns`), so
  the writer leaves the room's first load; `refetchUserState` moved into the writer's lazy chunk.
- **Risk:** a parked room must never read live before its fresh snapshot (tested); money order of the 201's write now a
  microtask later through the store (same writer, newest seq wins); 1008 traffic on hide/return (tested ≤ 25 in 10 s).
- **Decisions:** all technical (plan D1–D13); 4409 kept (the owner). Not done: a start for lifecycle-only follows (D3),
  F12h m1.

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| typecheck, lint, unit (2,347 miniapp, 289 live, all 30 tasks), golden, i18n, contract types | PASS (Prettier fixed in `cafa810c`) | `pnpm check` |
| static export (live build) | PASS | `pnpm build` |
| size-limit | PASS: `/drop` 289.73 (main 289.42, +0.31), `/drop/live` 288.77 (main 289.63, −0.86), `/` 286.75 (main 286.45, +0.30), `/me` 287.18, `/drop/wait` 286.59 | `pnpm size` |
| AC2 e2e | PASS (both) | `playwright test --project=static e2e/socket-lifetime.spec.ts` |
| area e2e | PASS: 183 passed, 1 flaky (`live-room` `live-joined-toast-en`: passed on retry; alone 12/12 with `--repeat-each 6 --retries 0`) | `playwright test --project=static` connection-room, live-socket, live-room, api-calls-live, wait-room, drops, home |

## Tests proven
Each new test was run against the behaviour broken once (the old code or a one-line break), seen failing, then restored.

| Test | Broken to see it fail |
|---|---|
| lifetime: hidden 2 min while live — same socket, unsub at 10 s, no ping, re-sub | `hot` ignored (closed at 30 s); park off; pings left running while hidden (guard + hide's clear removed) |
| lifetime: waiting room 8 min before start held to 5 min; 20 min away goes at 30 s | `hot` ignored |
| lifetime: back, the held room reads stale until its fresh snapshot | park leaves `syncedOn`/`quiet` (pong revived it as live) |
| lifetime: a handshake in flight when the page hides is abandoned at its open timeout | before the self-review fix (hide cleared the open timeout) |
| lifetime: return check 5 s (cause `return`) | return check removed |
| lifetime: the socket kept 60 s after the last screen; a follow within it takes no ticket | linger off (`if (false)`) |
| lifetime: 1013/1012 full jitter to 30 s; network keeps 0.5–8 s | server branch off |
| lifetime: a 503's Retry-After then a random share; no snapshot is the server's | server branch off |
| lifetime: 10 drops hidden/shown twice ≤ 25 frames per 10 s; glances send no unsub | return pinging at once (28 frames) |
| lifetime: slow pong timed on the monotonic clock | round trip on `Date.now()` |
| lifetime: a return with its room parked logs stale, stale-end | `staleNow` removed from the return |
| client: a resync whose status and start changed tells `{}` then the status (L2) | the old single call |
| live-cards: hidden 2 min — slots kept, unsub at 10 s, same socket, re-sub on return (rule 5) | main's `live-slots.tsx` (6 unsubs, a new socket) |
| live: a read sent before the event answering 10 s later keeps the facts (C1) | window from the answer, not the send |
| live: the window on the monotonic clock (L1) | `Date.now()` |
| live: a kept AWARDED met by FORFEITED (N2) | FORFEITED out of `SETTLED` |
| live: `?livelog=1` hands the client the log's own push (L3) | a wrapping function |
| diagnostics: `createLiveLog(3)` sets the size (Q9) | `kept = limit` removed |
| diagnostics: a slow pong gets `lagMs` | `measures()` returning pongs as they came |
| diagnostics: stale lengths per drop | `measures()` without `staleMs` |
| lifetime: a 4409 on a replaced socket leaves the client connected (backlog) | — already held on main: a guard test (F49's follow-up asked for the pin) |
| lifetime: a lifecycle-only follow stays subscribed while hidden | — new rule's guard (parking skips it); held from the first run |

## Self-review
- Server is right: no state shown before the server's; a parked room reads `stale` (bid button off) until the return's
  snapshot; the bid's 201 still writes only the server's `balanceAfterSantim`, now through the store's writer.
- Money: no new money arithmetic; integer santim untouched.
- Clock: the hold's "starts within 10 min" via `core-ts`'s `serverNowMs`; no new per-component timers; the lag meter
  only with `?livelog=1`, in the lazy chunk.
- Idempotency: untouched (no chargeable action changed).
- New values: `parked`, `staleLogged`, the new `LIVE_TIMING` entries, `AppLive.write` — each grep'd to its uses.
- Async tests: the lifetime tests wait on the fake clock for the frames they assert.
- Static export, boundaries, privacy: no route or config change; the log adds only a drop id and times.
- Copy: none.
- Screens: none (no UI change).
- Docs: plan Files and AC table updated with the offsets (D13).
