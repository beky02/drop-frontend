# F06g — Simulated drop in pnpm dev — report

## Review brief
- **The driver** (`apps/miniapp/src/lib/live-demo/sim.ts`, mock-only, in the demo panel's lazy chunk): a whole drop
  as one server would run it: a fresh LIVE room, bots (Meron_19, Abel_77, Hana_8) answering after 20–90 % of the
  reset and fading in the final phase, `phase.soon` before each phase, the deadline by core-ts `newDeadline`, the
  user's bids (the browser mock's 201s) echoed as `bid` then `you`, `closed` at 0:00. It keeps the mock in step
  (`alignMock`) and the fake server's reply current (reload mid-drop).
- **The panel** (`panel.tsx`): a "Run a drop" group — Fast drop (~2 min), Real-time drop, Stop — and a status line. A
  demo room or event stops the drop. Kept per page mock and drop, so it goes on while the panel is closed.
- **Where the risk is:** the driver's clock and seqs against what the room computes (a drop starts above every seq the
  room may hold, else the client ignores its `you`); timers left behind after stop or close; contract-valid messages.
- **User's decisions (plan gate):** G1 in the page; G2 the ~2 min fast drop, bots fading in the final phase.
- **Not done:** the result page (F08), the waiting room (F07a), pause/cancel/faults in the simulated drop, the mock's
  TOO_LATE (plan D9). No change to the room, the bid, the socket, the mock's handlers or the fake server.

## Tests proven
Each test was seen red with the behaviour it guards broken once in `sim.ts` / `panel.tsx`, then restored.

| test | what was broken | result |
| --- | --- | --- |
| sim › "the user's 201 reaches the room as bid then you, before the next bot bid" | `you` sent before the `bid` | red |
| sim › same | the user's rows never flushed | red |
| sim › "bots bid within the reset and push the deadline by the phase's reset" | the deadline without core-ts's rule | red |
| sim › same | a bot allowed to outbid itself | red |
| sim › "phase.soon before each phase change, and bids after it carry the new phase" | announced 5 s early, not 10 | red |
| sim › "at 0:00 closed with the leader as winner; the mock says AWARDED" | `winnerHandle: null` | red |
| sim › same, and "the user who bids last in the final phase wins" | bots never fade (the drop never ends) | red |
| sim › "stop and restart leave no timer behind…" | stop without clearing timers | red |
| sim › "a new drop starts above the seq the room was shown before…" | the start at the driver's own seq only | red (found by the e2e run) |
| sim › "a fast drop starts live: the snapshot and you, the mock aligned" | — (the start; every other test depends on it) | — |
| panel › "Fast drop: the mock reset to a fresh live drop… Stop ends it" | Stop doing nothing | red |
| panel › "a demo room stops the simulated drop: one server at a time" | a room not stopping the drop | red |
| e2e › "a fast simulated drop end to end: bid, outbid, bid back, the result when it closes (F06g AC 2)" | — (first run found the seq bug above) | red, then green after the fix (1.6 min) |

Review fixes (`6cbcfa8`), each red on `2ef7133` and green after:

| test | what it guards | red before because |
| --- | --- | --- |
| panel › "a demo room after a simulated drop starts above its seqs: the room applies its you (review L1)" | a demo room's `you` not older than the drop's | the room's `you` at seq 311 < the drop's 312 |
| sim › "a new drop starts above the seq the room was shown before…" (counts added) | `bidCount` this drop's (0, then 1) | `bidCount` 3411 on a fresh drop |
| sim › "Stop waits for the sends already queued (review Q1)" | Stop resolves after queued sends | Stop returned at once |
| sim › "a start the fake server refuses doesn't start…" (review Q4) | no drop and no timer when the server refuses | `start` resolved and armed its timers |
| sim › "stop and restart…" (S1/Q2: the count taken before the wait) | nothing sent after Stop | — (the assertion could not fail before) |
| sim › "every phase.soon goes 10 s before its phase (review S3)" | all three announcements | — (new coverage; green at once) |
| sim › "after the close the reply is frozen at the close…" (review C1/L4) | deadlineAt = closedAt, no next phase | — (fake timers fire exactly at the deadline; the fix covers real timer latency) |

Changed test: panel › "collapsed: one pill… open: every room, event and answer" counts the 3 new buttons.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint, unit (miniapp 777, incl. sim 8 and panel 2 new), golden, i18n, contract types, format, static export | PASS | `pnpm check` |
| static export build (live and mock); the live build has no demo code (DEMO_MARKER check) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit (live build) | PASS: `/drop/live` 266.95 kB gz, unchanged | `pnpm size` |
| Playwright: live 14, static 243 (incl. the fast drop e2e), dev 2, stories 234 | PASS, first run, no retries | `pnpm verify` |

`pnpm verify` on `399b164`: exit 0.

**Final gate:** `pnpm verify` on `6cbcfa8` (after the review fixes): exit 0, first run, no retries; the fast drop e2e green
again.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | met | `sim.test.ts` (12 tests): bots and the deadline, every `phase.soon`, the user's 201 as `bid` then `you` before the next bot, `closed` with the winner (bots' and the user's), stop/restart and a refused start leave no timer, the seq floor |
| 2 | met | e2e › "a fast simulated drop end to end: bid, outbid, bid back, the result when it closes (F06g AC 2)": green in both `pnpm verify` runs (≈ 1.6 min) |
| 3 | met | the live build check (DEMO_MARKER, the fake server's address) and `pnpm verify` exit 0 |

## Screens
None: dev tooling, no user-facing screen changed (no frame). The panel's group is English-only dev UI (F06e's rule).

## Review findings
One pass by six reviewers (spec, quality, live-clock, security, contract-keeper, perf-budget; money, design-match and
a11y-i18n not run: no money path, no user screen). Fixes in `6cbcfa8`. **No re-review** (the user's rule; no BLOCKER).

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| L1 | live-clock | MAJOR | a demo room chosen after a simulated drop sent its `you` below the drop's seq: the room ignored it and showed the drop's state | fixed: `createLiveDemo({ seqFloor })` from the page's drop (`highestSeq`); test added |
| Q3 (= C2) | quality, contract | MINOR | `bidCount` / `totalBids` carried the seq floor (a fresh drop "312 bids") | fixed: `seq − base` |
| Q1 | quality | MINOR | Stop didn't wait for queued sends: a late `reply` could overwrite a demo room's | fixed: `stop()` returns the queue, the panel awaits it |
| Q4 | quality | MINOR | a refused start still said "started" and armed timers; an old error stayed | fixed: `start` rejects and arms nothing; clearing the error tells the panel |
| S1 (= Q2) | spec, quality | MINOR | "nothing sent after stop" couldn't fail | fixed |
| S3 | spec | MINOR | only the first `phase.soon` asserted | fixed: all three |
| C1 (= L4) | contract, live-clock | MINOR | the closed snapshot not frozen at the close | fixed |
| C4 | contract | MINOR | `recentBids` 5, contract 20 | fixed |
| C3 | contract | MINOR | the fast drop announces phases 10 s ahead (contract: 60 s) | kept (its phases are 20–30 s apart); written in the code and here |
| L3 | live-clock | MINOR | two user bids in one look share the latest figures | comment; the last pair is right (rare: the button locks) |
| L2, L5 | live-clock | MINOR | Stop leaves the drop frozen with no close; a hidden tab slows the timers | the panel's hint says both |
| P2 | perf | MINOR | the status line computed twice | fixed |
| S2 | spec | MINOR | the plan claimed a NO_WINNER test | plan corrected: bots always open a drop, so it can't close without a bid |
| S4, S5 | spec | MINOR | a stale plan line; missing report sections | fixed |
| C5 | contract | MINOR | the mock's `GET /drops/{id}/result` isn't written at the close | follow-up for F08 (the result page reads it) |
| L6 | live-clock | MINOR | the bot-timer flush and the last-100 ms re-arm paths untested | follow-up; the watch path and the close are tested |
| P1 | perf | MINOR | the 100 ms watch runs while the tab is hidden | not changed: dev only, and the drop should go on like a server's |

Notes: security found no path to a live build (one lazy chunk with DEMO_MARKER) and no target but the local fake
server. Quality estimates a ~1 % flake if a bot answers within the 100 ms between the user's 201 and the next look
(the e2e's "leading" check); not seen in three runs.

## What changed
- `pnpm dev` (mock mode): the demo panel's "Run a drop" plays a whole drop by itself — bots, phases, the close and
  the move to the result — while the user bids through the mock's own answers.
- Fast (~2 min) and real-time drops; Stop; a status line.
- Demo rooms chosen after a drop start above its seqs.

## Deviations from the design
None (no design source: dev tooling). The fast drop's 10 s `phase.soon` (review C3).

## Contract requests
None.

## Gaps
- The mock's TOO_LATE (plan D9) and its result endpoint (C5) aren't simulated: a tap in the ~100 ms after 0:00 is
  accepted; `/drop/result` reads the mock's old result (F08 builds the page).
- A reload stops the bots (the room shows the drop from the fake server's reply, frozen): run a new drop.
- The e2e depends on random bots (≈ 1 % flake risk noted by quality); not seen.
- The review fixes weren't re-reviewed (the user's rule); each is proven by its test.

## Follow-ups
- F08: write the mock's result at the close (C5); the practice drop can reuse the driver's shape.
- Tests for the bot-timer flush and the last-100 ms re-arm (L6).
