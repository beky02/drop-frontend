---
id: F06h
title: "Follow-up to F06g: a connected demo drop — one drop from Home to the result in pnpm dev"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F13, F06g, F07a, F08a, F09]
frames: [] # dev tooling: no new frame; it drives A2, A3/A4, B1, C1–C9, D1/D2 and E1 as they are
touches_money: true # true → money-reviewer (the mock debits the entry fee and bid fees; the app's money code is unchanged)
touches_live: true # true → live-clock-reviewer (the simulated drop's start, clock and close across REST and the socket)
touches_ui: false # true → design-match + a11y-i18n (dev panel only; no user screen changes)
touches_api: true # true → contract-keeper (mock drop, result and award states must be contract-valid)
touches_security: true # true → security-reviewer (dev-only code must never reach a live build)
---
# F06h — Connected demo drop

**Design frames:** none (dev tooling; the screens it drives are unchanged)  
**Depends on:** F13 (paid bids only, so the demo drop has one way to bid), F06g (the simulated drop), F07a (the waiting
room's move to live), F08a (the result screen), F09 (the claim)  
**Read first:** CLAUDE.md, `docs/tasks/F06g/{spec,report}.md` (its gaps C5, D9, "a reload stops the bots"),
`docs/tasks/F06e/report.md`, `apps/miniapp/src/lib/live-demo/` (sim.ts, align.ts, demo.ts, panel.tsx),
`packages/api/src/mocks/` (store, handlers, fixtures), `e2e/fake-live-server.ts`, contracts/ operations:
`GET /drops`, `GET /drops/{id}`, `POST /drops/{id}/join`, `GET /drops/{id}/me`, `POST /drops/{id}/bids`,
`GET /drops/{id}/result`, `GET /awards…`, `GET /wallet`, WS `snapshot`, `you`, `bid`, `registered`, `closed`

## Goal
In `pnpm dev` (mock mode) the product owner can play **one drop from start to finish through the app's own screens**:
find it on Home, open it, join it, wait in the waiting room, enter the live room when it starts, bid against bots
(paid from the balance), and at 0:00 see the real outcome — "You won" with Claim, or the winner with what they spent —
then find it under Results on Home with the balance lower by what they paid. Today each screen works alone, but the
journey breaks at every seam (24 Nov 2026 walk-through of main `40bdbc0`), so the app "feels disconnected".

## What is broken today (the 24 Nov 2026 walk-through)
1. **The ending.** At 0:00 the room goes to `/drop/result`, which says "The result isn't in yet" with the drop still
   "Live" and a "Watch live" button. The browser mock never learns the drop ended (F06g gap C5).
2. **A dead loop.** After one simulated drop the fake live server stays closed, so Home's "Enter live" bounces to
   that result page, and its "Watch live" bounces back, until `pnpm dev` restarts. The demo panel lives only in the
   live room, so it can't be reached to start again.
3. **An empty room.** After a reset (or a fresh fake server) the live room shows a skeleton until a demo room is chosen.
4. **Nothing carries over.** After the drop, Home still shows the same balance and the drop under "Live now".
5. **No way in through the product.** The simulated drop starts already live from a dev panel that covers the room;
   the waiting room counts down hours to a drop that never starts in dev (backlog: "a `pnpm dev` fake-live script so
   B1's countdown reaches started").

Two fake servers cause all five: the browser mock (MSW, REST) and the fake live server (:4175, WebSocket) each hold
their own copy of the drop, and only the socket side follows the simulated drop.

## Scope
- **One drop, one owner.** The simulated drop (`sim.ts`) is the only "server" for its drop in dev: every step it
  takes updates the browser mock and the fake live server together, in the order a real server would:
  - **Schedule:** "Run a drop" makes the drop `SCHEDULED`, starting in a short time (fast: about 30–60 s; real time:
    the configured phases), the user not joined, `registeredCount` from the fixture. It appears under Upcoming on Home.
  - **Join:** the normal A3/A4 join through the mock: the entry fee leaves the mock wallet, `registeredCount` goes up
    (a `registered` event to the room), `GET /drops/{id}/me` says registered.
  - **Start:** at `startAt` the drop goes `LIVE` in both; the waiting room's existing move to live (F07a) takes the
    user into the room; bots start.
  - **Bids:** each accepted bid of the user's debits its fee from the mock wallet; Home's balance chip, B1 and the
    room's `you` show the same balance. A user who can't cover the next fee sees C9a's state (the top-up itself is
    F07b's).
  - **Close:** at 0:00 the drop goes `AWARDED` (or `NO_WINNER`) in both. The mock's `GET /drops/{id}/result` returns
    this drop's outcome (winner handle, total bids, final hash, `mine` with the user's bids and spend), and when the
    user won, their award exists so D1's "Claim my prize" opens E1 for this drop (F09).
- **No dead ends:** after a close, "Enter live" is not offered for the drop (it is under Results); a fresh `pnpm dev`,
  a reload, or a fake server with no reply never leaves the room on a skeleton or in a bounce loop. The browser mock
  and the fake live server agree on the drop's state after a reload (both the fixture's default, or both the last
  state — the plan picks one and says why).
- **The panel:** reachable outside the live room (at least from Home) in mock mode, so a finished drop can be run
  again without a terminal; collapsed, it doesn't cover the room's content at 360 px (today the "Demo" pill sits over
  the leader row's bid count). The simulated drop keeps running across in-app navigation (Home → Detail → waiting
  room → live → result).
- **The drop:** the plan gate picks which fixture the simulated drop runs (recommendation: the Galaxy A17 fixture the
  panel, the e2e and the fake server already use) and how Home lists it while scheduled, live and over.
- **One end-to-end test** of the whole journey (below, AC 4).

Out (do not build here):
- Joining while live (F14, after contract request 019): until it lands the demo drop is joined before its start.
- The top-up sheet and telebirr hand-off (F07b) and C9a's top-up (F06c).
- Pause, cancel, postpone and reconnect faults in the simulated drop (the panel's demo events keep those).
- A run against the real drop-backend (F12's real-backend journey).
- The practice drop (F08b) and any change to the app's own screens, bid, socket or join code. If a screen needs a
  change to work in this journey, stop and write it in `plan.md`: it is a bug for its own task.
- Anything in a live build (the existing DEMO_MARKER check).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. **The ending:** at 0:00 the result screen shows this drop's outcome — D1 "You won" with "Claim my prize" opening E1
   for it when the user bid last, D2 with the winner, the user's bids and spend otherwise — never "The result isn't in
   yet" for a drop that closed (unit tests of the mock's result and award at the close; e2e).
2. **No loop:** after the close Home lists the drop under Results, not Live now; its "See result" opens the same
   result; no path bounces between the live room and the result (e2e).
3. **Money agrees:** after joining and after each accepted bid, Home's balance chip, B1's readiness card and the room's
   `you` show the same balance: the starting balance minus the entry fee and the fees of the accepted bids (unit test
   of the mock wallet; e2e checks Home's chip at the end).
4. **The journey in one test:** Home → Upcoming → A3 → join (A4) → B1 counts down → the room at the start → bid,
   outbid by a bot, bid back → the close → the result → Home under Results, in a fast drop of at most ~3 minutes
   (Playwright, mock build or `pnpm dev`).
5. **Fresh start and reload:** with a fresh fake live server, and after a reload mid-drop, the live room shows a drop
   (not a skeleton) and never loops; the panel can start a new drop from Home (e2e or component tests).
6. **Live build clean:** the live build has none of it (DEMO_MARKER check), the simulated drop stays in the lazy
   mock-only chunk, every pushed message and mock response is contract-valid, and `pnpm verify` passes.

## Notes
- Written on 24 Nov 2026 at the product owner's request after the walk-through ("the bidding simulation does not look
  connected"). Priority P0 in README "Next up".
- Size: M–L. If the plan finds it over a day, split at the gate: **part 1** — the close writes the result and award,
  the drop moves to Results, the wallet follows, no loop or skeleton (AC 1–3, 5, 6); **part 2** — scheduling from
  Upcoming through the waiting room (AC 4).
- The user's rules: one review pass, no re-review of fixes, the smallest safe diff, a time cost with each option at the
  plan gate.
- Follow-ups to fold in if they touch the same files: F06g L6 (tests for the bot-timer flush and the last-100 ms
  re-arm), F06e C2 (refund on `cancelled` in the mock), F06e C4 (clock and limit rules in the mock's bid handler).
