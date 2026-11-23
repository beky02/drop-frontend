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

Changed test: panel › "collapsed: one pill… open: every room, event and answer" counts the 3 new buttons.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint, unit (miniapp 777, incl. sim 8 and panel 2 new), golden, i18n, contract types, format, static export | PASS | `pnpm check` |
| static export build (live and mock); the live build has no demo code (DEMO_MARKER check) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit (live build) | PASS: `/drop/live` 266.95 kB gz, unchanged | `pnpm size` |
| Playwright: live 14, static 243 (incl. the fast drop e2e), dev 2, stories 234 | PASS, first run, no retries | `pnpm verify` |

`pnpm verify` on `399b164`: exit 0.
