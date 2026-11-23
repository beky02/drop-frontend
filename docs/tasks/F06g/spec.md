---
id: F06g
title: "Follow-up to F06e: a simulated drop that runs by itself in pnpm dev (mock mode)"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06e, F06f]
frames: [] # dev tooling: no design frame
touches_money: false # true → money-reviewer (the mock answers bids; the app's bid code is unchanged)
touches_live: true # true → live-clock-reviewer (a clock, phases and bots driving the fake live server)
touches_ui: false # true → design-match + a11y-i18n (dev panel only, never in a live build)
touches_api: true # true → contract-keeper (every pushed message must be contract-valid; mock scenarios)
touches_security: true # true → security-reviewer (a dev-only driver; must never reach a live build)
---
# F06g — Simulated drop in pnpm dev

**Design frames:** none (dev tooling)  
**Depends on:** F06e (the demo panel, `alignMock`, the fake server's control API), F06f (the room this drives)  
**Read first:** CLAUDE.md, `docs/tasks/F06e/{spec,report}.md`, `apps/miniapp/src/lib/live-demo/` (demo.ts, align.ts,
panel.tsx), `packages/live/src/testing/` (demo.ts, samples.ts), `e2e/fake-live-server.ts`, `scripts/api-mode.mjs`,
`contracts/ws-events.schema.json`

## Goal
In `pnpm dev` (mock mode) a developer can play a whole live drop by hand, without choosing states in the demo panel:
the drop starts, its clock counts down through the phases, bots bid now and then (resetting the clock and outbidding
the user), the user's own bids are answered and appear in the feed as a server would send them, and at 0:00 the drop
closes and the room moves on to the result. This makes the live flow testable end to end before the real backend is
wired in, and is the room F08's practice drop will look like.

## Scope
- A **simulated drop**: a driver in the mini-app's mock-only demo code (beside `createLiveDemo`) that runs the drop on
  its own, through the fake live server's existing control API and the browser mock (`alignMock`), as one server
  would:
  - **Start:** a fresh room (the user registered, no bid yet), its phases and clock, from one place.
  - **Clock and phases:** each bid resets the deadline to the phase's reset; `phase.soon` before each phase change;
    the phase changes on time.
  - **Bots:** a few bot handles bid at random intervals, sometimes right before 0:00; never when the drop is over.
  - **The user's bid:** after the mock's 201, the driver sends the user's `bid` and `you` to the room (the server's
    order: the user's accepted bid before anyone's next one). The mock's 409s (too late, no bids left…) stay as they
    are.
  - **End:** at 0:00 with no bid, `closed` with the leader as winner; the room's own navigation goes to the result.
  - **Speed:** real phase lengths, or a fast drop (a whole drop in about a minute or two) for trying it quickly.
- **How it starts:** from the demo panel (a "Run a drop" control: start, stop, speed), so it is one tap and needs no
  terminal. Starting it again begins a new drop.
- Every message it sends is contract-valid (the fake server already rejects others); it never reaches a live build
  (the existing marker check).

Out (do not build here):
- The real result page (F08) and the waiting room (F07a): the drop may start already live, and ends on the result
  route as it is today.
- Practice mode (F08): no "Practice" labels, no client-only engine in `packages/practice`.
- Pause, cancel, postpone and reconnect faults in the simulated drop: the demo panel's events keep those.
- Any change to the app's live room, bid or socket code.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Unit tests (fake timers) for the driver: bots bid and reset the clock; phases change on time with `phase.soon`
   first; the user's 201 reaches the room as `bid` + `you` before the next bot bid; at 0:00 `closed` with the right
   winner; stop and restart leave no timer behind.
2. A Playwright test in `pnpm dev` (or the mock build) runs a fast drop: the user bids at least once, is outbid by a
   bot, bids back, and the room reaches the result route when the drop closes.
3. The live build has none of it (`scripts/api-mode.mjs` check passes), and `pnpm verify` passes.

## Notes
Written on 23 Nov 2026 at the user's request ("test the live flow without selecting flow states on the demo"), after
F06f. The user chose the simulated drop over running drop-backend locally. The user's rules: one review pass, no
re-review of fixes, keep it short, smallest safe diff.
