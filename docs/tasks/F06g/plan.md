# F06g — Simulated drop in pnpm dev — plan

Plan gate (23 Nov 2026): **approved** by the user as written — G1 in the page; G2 the ~2 min fast drop, bots fading in the final phase.

Contract: 0.10.0 (drop-backend 0.10.2 is wording only; nothing here reads it). No API or WS change.

## Understanding
F06e's demo panel puts the room into one state at a time and pushes one event per tap. F06g adds a driver that plays
a whole drop by itself, as a server would: a fresh live room, a clock that bots keep resetting, phases on time with
`phase.soon` before each, the user's own accepted bids echoed to the room, and `closed` at 0:00, after which the
room's own navigation goes to the result. The browser mock stays the authority for the user's bids (its 201/409), the
driver keeps it in step with everything it sends (`alignMock`), and the fake live server only carries the messages.
It is mock-mode dev tooling: nothing in the live build, no change to the room, the bid or the socket.

## Doc conflicts and decisions
**For the gate:**
- **G1 — Where the driver runs: in the page**, in the demo panel's mock-only chunk (`lib/live-demo/sim.ts`), not in
  the Node fake server. The user's bid is answered by the browser mock (MSW), which already applies the ladder,
  balance, free bids and limits; a driver in the page sees each 201 at once and keeps one authority. A Node engine
  would need the mock's bid answers moved or mirrored into it. Cost: the drop runs only while `/drop/live` is open in
  that tab (a reload restarts the page; the drop goes on from the fake server's reply, see D4, but its bots stop until
  "Run a drop" is tapped again).
- **G2 — Fast drop and bots.** Proposal:
  - **Fast:** phases from 0 / 30 / 60 / 80 s with resets 20 / 15 / 10 / 6 s (a drop of about 1½–2 minutes). **Real:**
    the stories' phases (0 / 1,200 / 2,100 / 2,700 s, resets 5:00 / 3:00 / 1:00 / 0:30).
  - **Bots** (Meron_19, Abel_77, Hana_8, as the demo rooms): after each bid, the next bot bids after a random 20–90 %
    of the current reset (sometimes in the last seconds). Before the final phase they always answer; in the final
    phase each answer is skipped with a chance that grows by 25 % per bot bid, so the drop ends, and the user can win
    by bidding last.
  - The user starts registered with no bid (C1 on the first tap), the mock's balance and free bids as they are.

**Decided (no product rule involved):**
- D1 **Clock maths through core-ts** (`newDeadline`, `phaseIndex`, `resetSeconds`, `nextPhaseAt`), the same rule as the
  mock's `deadlineAfterBid` (min(max(current, now + reset), hard stop)). The fast drop sets the mock drop's
  `maxDurationS` to match (the hard stop).
- D2 **The user's bid:** the driver watches the mock's feed (`db.bids`) every 100 ms; a new row of the user's (`me.handle`)
  is sent as `bid` (its seq, the mock's deadline, the user as leader) then `you` (from the mock's state), before any bot
  bid (a bot's timer flushes first). The mock's 409s need nothing.
- D3 **After a bot outbids the user**, a `you` with `isLeader: false` follows the `bid`, as the server sends one when the
  user's state changes.
- D4 **The fake server's reply is kept current:** after each change the driver sends `reply` with a snapshot and `you`
  of the drop as it is, so a reload or reconnect mid-drop shows the current room (the contract: the snapshot wins).
- D5 **End:** a timer at the deadline (re-armed on every bid) sends `closed` (winner: the leader, or null with no bid)
  and stops the bots. The mock follows (`alignMock`: AWARDED / NO_WINNER), so a late bid gets NOT_LIVE.
- D6 **Start, stop, restart:** "Run a drop" resets the mock and the fake server's scope (as choosing a room does), then
  replies with the fresh snapshot + `you`. A demo room or event, or Stop, ends the driver (every timer cleared). Like
  the demo's state (F06e review L2), the driver is kept per page mock and drop, so the drop goes on while the panel
  is closed or the user is on another screen, until a reload (changed while implementing: the plan said unmount stops
  it). A new drop starts above every seq the room may hold — the driver's own and the demo room's the mock was aligned
  to — since the client ignores an older `you` (found by the e2e run: the room kept the demo room's state).
- D7 **Panel:** a "Run a drop" group at the top of the panel: "Fast drop", "Real-time drop", "Stop", and a status line
  ("Running · Heating · 14 bids · leader Meron_19", "Closed · Meron_19 won"). English only, inline styles (F06e's
  rules for this folder).
- D8 **Every message is contract-valid:** the fake server validates `push` and `reply` already; the unit tests validate
  each message the driver builds with the schema validator too.
- D9 **TOO_LATE:** the mock's bid handler doesn't check the deadline (only the status), so a bid in the ~100 ms between
  0:00 and `closed` would be accepted; the app's own 0:00 check (B9) blocks the tap first. Noted, not changed (the
  mock's handler is shared with every other test).

## Design
- `apps/miniapp/src/lib/live-demo/sim.ts` — `createSimulatedDrop({ mocks, control, dropId, now, random, setTimer,
  clearTimer })` → `{ start(speed), stop(), state }`. State: `startedAtMs`, `phases`, `deadlineMs`, `seq`, `leader`,
  `bidCount`, `registeredCount`, `running`, `closed`. Builders for `snapshot`, `bid`, `you`, `phase.soon`, `closed` from
  that state (typed from `@drop/live`). Timers: the next bot bid, the deadline, the next `phase.soon`, the 100 ms feed
  watch.
- `panel.tsx` — the "Run a drop" group; the driver made with the panel's `mocks`, `control` and drop id; `chooseRoom`
  stops it; it outlives the panel's mount (D6).
- No new API call, query, MSW handler or fixture. The fake server is unchanged (its `push`, `reply`, `reset`).

## Screens and states
No user-facing screen changes. The panel's new group: covered by `panel.test.tsx`; the room it drives is the existing
live room (C1–C8 states), seen in the e2e run (AC 2).

## Files
- `apps/miniapp/src/lib/live-demo/sim.ts` — the driver.
- `apps/miniapp/src/lib/live-demo/sim.test.ts` — AC 1 (fake timers, a scripted `random`).
- `apps/miniapp/src/lib/live-demo/panel.tsx`, `panel.test.tsx` — the group, start/stop wiring (the F06e test counting
  the panel's buttons counts the 3 new ones).
- `e2e/live-demo.spec.ts` — AC 2: a fast drop end to end in the mock build.
- `docs/tasks/F06g/{spec,plan,report}.md`, `docs/tasks/README.md`.

## Acceptance criteria → tests
| AC | test | how it proves it |
| --- | --- | --- |
| 1 | `sim.test.ts` › "a fast drop starts live: the snapshot and you, the mock aligned" | the first reply's messages, contract-valid; the mock's drop LIVE with the fast phases |
| 1 | `sim.test.ts` › "bots bid within the reset and push the deadline by the phase's reset" | scripted `random`; each `bid`'s seq +1, deadline = core-ts `newDeadline` |
| 1 | `sim.test.ts` › "phase.soon before each phase change, and bids after it carry the new phase" | timings in fast mode |
| 1 | `sim.test.ts` › "the user's 201 reaches the room as bid then you, before the next bot bid" | a mock 201 in between |
| 1 | `sim.test.ts` › "at 0:00 closed with the leader as winner; the mock says AWARDED" | the winner and the mock's AWARDED (a drop never closes with no bid: bots open it, so NO_WINNER is unreachable here) |
| 1 | `sim.test.ts` › "stop and restart leave no timer behind; a new drop starts above the sent seqs" | `vi.getTimerCount()` |
| 2 | `e2e/live-demo.spec.ts` › "a fast drop end to end: bid, outbid, bid back, the result when it closes" | mock build, real fake server |
| 3 | `pnpm verify` (incl. the mock-free live build check) | exit 0 |

## Risks
- **Live/clock:** the driver's deadline and phases must match what the room computes from the same messages (core-ts on
  both sides); the e2e run shows the room's clock and the close agree.
- **Security:** dev-only code in the panel's lazy chunk; the live build check (DEMO_MARKER) covers it. No new control op.
- **Money:** the user's bids are the mock's (unchanged); the driver only reads the mock's state for `you`.
- **Bundle:** the mock build's panel chunk only; the live build is unchanged (size-limit runs on it).

## Out of scope
The result page (F08), the waiting room (F07a), practice mode, pause/cancel/postpone/reconnect faults in the simulated
drop (the panel's events keep them), the mock's TOO_LATE (D9).

## Sub-tasks
None (about 500 lines).
