# F06h — Connected demo drop — report

## Review brief
- **One owner for the demo drop** (`apps/miniapp/src/lib/live-demo/sim.ts`, mock-only): "Run a drop" now schedules the
  Galaxy A17 (45 s fast / 2 min real) with the user not in it; a join through the mock (A4) is pushed as `registered`
  and the reply gains `you`; at `startAt` the mock goes LIVE and `started` is pushed at the held seq; F06g's bots run;
  the close writes the result and award before `closed` goes out. Snapshot/`you` built from the mock (`snapshotOf`,
  `youOf`, `replyOf`, `mockView`).
- **The close** (`packages/api/src/mocks/store.ts` `closeDrop`, also used by `align.ts`'s `closed`): status, `results`
  (`mine` from the user's registration), a new UNCLAIMED award when the user won.
- **Reload** (`boot.ts`, `flag.ts`, `lib/mocks.ts`): when "Run a drop" ran in the tab (or under `next dev`) the mock's
  start resets the fake live server's scope and replies with the fresh mock's Galaxy, before any request is answered.
- **Panel** (`panel.tsx`, `live-demo-slot.tsx`, `app/page.tsx`, `app/drop/live/page.tsx`): on Home with "Run a drop" only;
  a 16 × 64 px right-edge tab; stage changes invalidate the app's queries from any screen.
- **Tests:** unit (store, contract, align, sim, boot, panel) and two e2e (`e2e/live-demo.spec.ts`: the journey, the
  reload/fresh server); e2e's `presetLocale` turns the panel off, demo tests on (`demoOn`).
- **Risk:** the seqs (`started`/`registered` at the held seq above the page's floor), timers across stages, the
  dev-only boot touching the fake server on load (flag-gated, 2 s cap), random bots in the e2e (D1/D2 branch).
- **User's decisions (gate):** one PR; the Galaxy A17 fixture; the right-edge tab. Plan D1: a reload → both back to the
  fixture. **Not done:** C2 (refund on cancel) and C4 (the mock's clock/limit rules) — follow-ups; no app screen,
  bid, socket or join code changed.

## Tests proven
Each test was seen red with the behaviour it guards broken once, then restored (green).

| test | what was broken | result |
| --- | --- | --- |
| store › "closeDrop: the user's win is AWARDED with their result and a new unclaimed award; the drop moves to Results" | the award never written | red |
| store › "closeDrop: someone else won — mine has the user's bids and spend, and no award" | `won` ignoring the winner | red |
| store › "closeDrop: a spectator's result has mine null; no bid at all is NO_WINNER" | `mine` always an object | red |
| contract › "result: a drop the user won, closed by closeDrop (F06h)" (+ "someone else won it") | `cancelReason` dropped from the result | red (both) |
| contract › "award: the user's new award after that close (F06h)" | `supportNumber` dropped from the award | red |
| align › "events move the mock with the room: … the end" (F06h's result assertion) | — (written before `alignMock` called `closeDrop`) | red, then green |
| sim › "Run a drop schedules the Galaxy A17: SCHEDULED in the mock and the reply, the user not in it" | the drop LIVE at once (F06g's start) | red |
| sim › "a join through the mock is pushed as registered, and the reply gets the user's you" | the join never pushed | red |
| sim › "at startAt the drop goes LIVE: started at the snapshot's seq, the LIVE reply, then the bots" | `started` one seq ahead | red |
| sim › "money agrees: the join and each accepted bid lower the one balance …" | `you.balanceSantim` not the mock wallet's | red |
| sim › "a user who didn't join watches: … their result has mine null" | the user joined at the schedule (F06g) | red |
| sim › "the user who bids last in the final phase wins" (result and award at the close) | no mock write at the close | red |
| sim › "a bot's turn sends the user's bid the watch hasn't seen yet first (F06g review L6)" | the bot's turn without the flush | red |
| sim › "a bid in the last 100 ms before 0:00 moves the deadline instead of closing (F06g review L6)" | the close without the re-arm | red |
| boot › "resets the fake live server, then replies with the fixture's live Galaxy A17 and the user's you" | no reply after the reset | red |
| boot › "a fake live server that refuses or never answers doesn't hold up the mock's start" | no 2 s timeout | red |
| boot › "on once a simulated drop ran in the tab, and by default under next dev; off otherwise" | no `next dev` default | red |
| panel › "on Home: only Run a drop; Fast drop schedules the Galaxy A17 and turns the reload alignment on" | the room's sections on Home | red |
| panel › same | no flag set on start | red |
| panel › "the app's queries go stale when the drop changes stage — not on each bid — on whichever screen" | invalidating on every change | red |
| panel › same | never invalidating | red |
| panel › "collapsed: one tab on the right edge (16 × 64 px, the side gutter) …" | the tab 12 px off the edge | red |

Note: moving the mock write after `send()` in `close()` stayed green — correctly: `send()` only queues the push, so
the mock is written before the push leaves either way. The test is proven with the mock write removed instead.
