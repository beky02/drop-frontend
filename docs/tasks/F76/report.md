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
| size-limit | PASS: `/drop` 289.73 (main 289.42, +0.31), `/drop/live` 288.77 (main 289.63, −0.86), `/` 286.75 (main 286.45, +0.30), `/me` 287.18, `/drop/wait` 286.59. After merging main (F83) and the review fixes (`57ba1323`): `/drop` 289.68, `/drop/live` 288.71, `/` 288.23 (main after F83: 287.89), `/me` 287.12, `/drop/wait` 287.07 | `pnpm size` |
| AC2 e2e | PASS (both) | `playwright test --project=static e2e/socket-lifetime.spec.ts` |
| area e2e | PASS: 183 passed, 1 flaky (`live-room` `live-joined-toast-en`: passed on retry; alone 12/12 with `--repeat-each 6 --retries 0`) | `playwright test --project=static` connection-room, live-socket, live-room, api-calls-live, wait-room, drops, home |

| **final `pnpm verify`** (on AC, under `final-verify.lock`, 10:11–10:43 6 Dec) | **PASS on attempt 2** (exit 0): unit 2,393 miniapp, 296 live, 1,760 api, 507 ui, all 30 tasks; root 431; static e2e 1,073 passed, 0 flaky; live build 106 passed; dev 2 passed; size-limit all under 290 kB (`/drop` 289.68, `/drop/live` 288.71, `/` 288.23, `/me` 287.12, `/drop/wait` 287.07). Attempt 1 stopped at `miniapp#test`: 11 failed, all outside F76's code (join A4b ×4, practice-room ×5, handle-sheet 429, room-bid ON_BREAK), 5 s timeouts and their knock-ons with the load average at 24 (the Docker VM and a `du` running); the four files alone: 140/140 passed | `pnpm verify` |
| smoke vs local drop-backend | **PASS: 40 passed, 3 skipped** (the admin-token steps, no `SMOKE_ADMIN_TOKENS`) on `39e3b5f1`. Step 23 (F49's live cards offline): "3 live clock(s) frozen and dimmed under the offline banner, running again online" on `/` and `/drops/`. Earlier runs: run 1 (before merging main) stopped at step 4 (F26a looked for V2's "Starting soon"; fixed on main by F83's 5c7dde95); run 2 (after the merge) 22 passed, step 23 red: Next up's start countdown in the selector, then V3's big card had no `data-stale` (both fixed in `39e3b5f1`) | `make seed-drop` (drop-backend), `DROP_PORT_BASE=4173 SMOKE_DEV_CA=… pnpm smoke` |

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

## Review findings
Panel: spec-verifier (PASS), quality-reviewer (FAIL: 1 MAJOR), live-clock-reviewer (FAIL: 2 MAJOR, one the same as quality's), money-reviewer (PASS). All on `b9f57bd6` (before merging main).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 / L1 | quality, live-clock | MAJOR | the return's deferred re-sub ran on a socket already closed (a close landing with the thaw, or pongs-missed on return): a snapshot wait with no socket cut the next ticket and backed off as the server's | fixed in `84f1ab5f` (only on the same open socket); tests "a held socket whose close lands with the return …" and "… (review L1, trigger B)", each red before the fix, green after |
| L2 | live-clock | MAJOR | with no app ping while hidden, a glance away under the park came back stale until the next pong (bid button off ~1 RTT) | fixed in `57ba1323`: hidden, a stale timer doesn't flip the drop; the return re-arms them from then (a dead socket still reads stale within 3 s of the return); tests "a glance away … comes back live at once" (red before) and "a glance away on a socket that died meanwhile …" (red without the re-arm) |
| L3 | live-clock | MINOR | a snapshot wait could still replace the socket while hidden | fixed in `57ba1323`: it parks the drop instead; test "a sub still waiting for its snapshot when the page hides …" (red before) |
| L6 | live-clock | MINOR | `performance.now()` stops while an Android phone sleeps: F71's window stretched by the sleep | fixed in `57ba1323`: over when either clock says so; test "a phone asleep past the window …" (red before) |
| L8 | live-clock | MINOR | the hold's time to start computed by hand, not core-ts | fixed in `57ba1323` (`remainingMs`); covered by the waiting-room hold test |
| Q2 | quality | MINOR | the park sent an `unsub` for a drop the server refused | fixed in `84f1ab5f`; test "a drop the server refused (NOT_FOUND) isn't unsubscribed …" (red before) |
| Q3, Q7 | quality | MINOR | the lag meter missed the tick still due; the lag test asserted any number | fixed in `84f1ab5f` (lazy chunk); test "a slow pong's lagMs is the worst drift …" exact, red without the due tick |
| Q5 | quality | MINOR | an import cycle writer ↔ store for the refetch constants | fixed in `84f1ab5f`: `lib/refetch.ts` |
| Q6 | quality | MINOR | an unbounded reconnect loop in a test | fixed in `84f1ab5f` |
| M1 | money | MINOR | the refetch fallback (writer chunk won't load) had no test | fixed in `84f1ab5f`: `live-writer.test.ts` (red with `refetchType: "none"`) |
| M2 | money | MINOR | the writer's header still said the room imports it | fixed in `84f1ab5f` |
| S1, S2 | spec | MINOR | plan's Files list missing connection-room.spec.ts and the live.tsx change; AC table's test names | fixed in `57ba1323` |
| Q4 | quality | MINOR | the e2e's real 2-minute wait | rejected: AC2 names "hide 2 min"; it's one test (2 min of one worker) |
| Q8 | quality | MINOR | a stale stretch cut by a hide has no `stale-end` | rejected: the `hidden` entry right after it marks where it ended; the log is read by a person |
| L4 | live-clock | MINOR | `retryNow` (a return, `online`) reconnects at once after a server-caused close, skipping its jitter | follow-up (returns are spread by people; first-load bytes) |
| L5 | live-clock | MINOR | a room turning lifecycle-only while parked re-subscribes without a snapshot, missing a close meanwhile | follow-up (rare: needs the room's listener to leave during a hide) |
| L7 | live-clock | MINOR | TanStack's `cancelRefetch` path might not dispatch `fetch` | rejected: the money reviewer's probe of query-core 5.108 shows a new `fetch` action on that path (scratchpad `probe.mjs`) |

Notes: the park moved to 12 s (both spec and quality noted that 10 s left no margin for network jitter in the server's 1008 window); the refetch fallback marks all three keys for any reason (degraded path only); `markDropChanged` scans the cache once per lifecycle event (small cache, rare events). No re-review of the fixes (the owner's one-pass rule): each has its own test, proven red then green.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 (rules 1–5 on the fake clock, red on today's timings) | MET | `client-lifetime.test.ts` (22 tests), `client-hidden.test.ts`, `live-cards.test.tsx` F76 test; each proven red (Tests proven) |
| 2 (e2e: 2 min hide → same socket, no ticket; room → result → Home in 60 s → no ticket) | MET | `e2e/socket-lifetime.spec.ts` both pass; room 6a too |
| 3 (no more sockets than today; 1008 not approached) | MET | AC3 tests (≤ 25 in any 10 s with 10 rooms, one connection, 4409 on an old socket) |
| 4 (`pnpm verify` green; the smoke) | MET | the final `pnpm verify` green on attempt 2 (Automated gate); the smoke 40 passed, 3 skipped for admin tokens |
| 7, 8 (F12i minors, the log) | MET | see Tests proven |

## Smoke step 23 (the PM's addition, BACKLOG 016bd3f5)
- **Main's red:** the F49 step's selector `[data-digits]:not([data-unit] > [data-digits])` also caught F80's Next up start
  countdown for a joined drop starting soon (`data-card="next-waiting"`), which rightly runs offline ("0:27" → "0:25").
  The selector now leaves that card's digits out; every live clock (the big and short Home cards, Next up's live clock,
  Your drops, the Drops tab's cards) is still in it.
- **A real gap found behind it:** V3's big Home card dimmed its clock when cut off but had no `data-stale` marker, unlike
  every other live clock, so the step's "every live clock frozen and marked" check failed (run 2, after the merge). Fixed
  in `home-card.tsx` (one attribute, no visual change).
- **The step still goes red when it should:** a clock that keeps running fails its `toEqual(frozen)` (main's red, with
  the start countdown in the selector), and a live clock that isn't marked fails its `[data-stale]` count (run 2's red).
  Run 3: "3 live clock(s) frozen and dimmed under the offline banner, running again online" on `/` and `/drops/`.

## Files outside the spec's `owns`
- `apps/miniapp/src/features/live/use-bid.ts`: the bid's 201 writes the balance through the live store (D13, the 290 kB
  gate). The money reviewer read this diff on its own: PASS (the server's `balanceAfterSantim` only, no optimistic
  balance, the button lock and the one key per tap unchanged; ordering against a `you` and a wallet read as on main).
- `apps/miniapp/src/features/home/home-card.tsx`: the big card's clock gets `data-stale` like its siblings (smoke step 23).
- `apps/miniapp/src/lib/user-numbers.ts`, `lib/live.tsx`, `lib/refetch.ts`, `e2e/connection-room.spec.ts`,
  `e2e/live-backend.smoke.ts` and tests: see plan.md's Files.

## Gaps
- `live-room` `live-joined-toast-en` flaked once under 7 parallel workers (passed on retry; 12/12 alone).
- The final verify's attempt 1 failed 11 unit tests in files F76 doesn't touch (join, practice-room, handle-sheet, room-bid ON_BREAK): 5 s timeouts under a load average of 24, and the practice room's later tests failing after its first timed out. Alone they pass 140/140, and attempt 2 passed whole. Machine load, not a race in F76.
- The smoke's 3 admin-token steps skipped (no `SMOKE_ADMIN_TOKENS`); none of them is a live-socket step.
- Real device behaviour (an Android WebView frozen and thawed, a locked phone) isn't reproducible here: the fake clock
  and Playwright's emulated visibility stand in; staging's `?livelog=1` run will show the effect (fewer hidden closes,
  no ticket on short returns).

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

## What changed
- The live client holds one socket per player: hidden, no app ping and no replace; rooms and lobbies unsubscribed after
  12 s; the socket kept 5 min while a followed drop runs or starts within 10 min, else 30 s. Back: a ping, the parked
  drops `sub` again (stale until their snapshot), replaced if silent 5 s. Kept 60 s after the last screen. Full jitter
  up to 30 s after a server-caused failure.
- Home's cards keep their slots while hidden; the client's rules hold for them.
- F12i's minors and the log's lag and stale entries (measures in the log's lazy chunk).
- To stay under the 290 kB gate: the bid's 201 writes through the live store, and the refetch rule moved into the
  writer's chunk (the writer left the room's first load).
- Smoke step 23 green again (selector, and V3's big card marks its dimmed clock `data-stale`).

## Deviations from the design
None (no screen changes). V3's big Home card gains the `data-stale` attribute its siblings have (no visual change).

## Contract requests
None.

## Follow-ups
- L4: after a server-caused close, a return or `online` reconnects at once (skips the jitter); keep the jittered timer.
- L5: a room channel that turns lifecycle-only while parked should re-subscribe as a room once (to learn a missed close).
- Staging `?livelog=1` run (after a push): count hidden closes, tickets on returns, `stale` lengths and `lagMs` beside
  slow pongs.
- Not re-reviewed (one pass): the review fixes in `84f1ab5f` and `57ba1323` (each proven red then green), and the
  smoke-found fix in `39e3b5f1`.
