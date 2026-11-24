# F06h — Connected demo drop — plan

Plan gate (24 Nov 2026): **approved** by the user as written — G1 one PR; G2 the Galaxy A17 fixture; G3 the right-edge tab.

Contract: 0.12.0 (in sync with drop-backend). No API or WS change; no contract request.

## Understanding
In `pnpm dev` the journey breaks at every seam because two fake servers each hold their own copy of the drop: the
browser mock (MSW, REST) and the fake live server (:4175, WebSocket), and only the socket side follows F06g's simulated
drop. F06h makes the simulated drop (`sim.ts`, in the page) the one owner of one drop: every step it takes — schedule,
the user's join, the start, each bid, the close — is written to the browser mock and sent to the fake live server
together, in a server's order. The close writes the mock's result and the winner's award, so D1/D2 and E1 work and Home
moves the drop to Results; the money is the mock's one wallet, so Home, B1 and the room agree. A reload puts both back
to the fixture, the panel moves to Home too, and one Playwright test plays the whole journey. No app screen, bid,
socket or join code changes.

## Doc conflicts and decisions
No conflict between the sources. Decisions and assumptions:

**For the gate (spec: "the plan gate picks"):**
- **G1 — One PR or two.** The spec allows a split at the gate (part 1: close, Results, wallet, no loop, panel, reload,
  AC 1–3, 5, 6; part 2: scheduling through the waiting room, AC 4). Estimate for the whole task: about 3½ h (≈ 1,100
  changed lines incl. tests). Split: part 1 ≈ 2 h, part 2 ≈ 1½ h **plus** a second plan/verify/review cycle (≈ 45 min),
  and part 2 rewrites the sim's start that part 1's tests use. **Recommendation: one PR.**
- **G2 — The drop: the Galaxy A17 fixture** (`FIXTURE_IDS.galaxy`), the drop the panel, the e2e and the fake server
  already use. Home lists it under **Upcoming** while scheduled (first: it starts before the LG TV), **Live now** while
  live, **Results** (first: newest close) once over. The fixture's live Galaxy is replaced by it while a simulated drop
  runs; the LG TV and the ended drops stay as they are.
- **G3 — The collapsed panel: a thin tab on the right edge** (16 × 64 px, "DEMO" written upward), over the screens'
  16 px side gutter, where nothing is drawn on Home or in the room; open, the panel is the same dialog as today. The
  alternative is a 48 × 48 pill in the bottom-left corner under the bid button (it touches long Amharic hints and
  Home's bottom nav). The tab is narrower than the 48 px rule (CLAUDE.md 10, for user screens; this is dev tooling):
  it keeps 64 px of height and its aria name.

**Decided by the plan:**
- **D1 — Reload: both go back to the fixture's default** (spec: "the plan picks one and says why"). The browser mock
  already restarts from its fixtures on every load and the drop's timers die with the page; keeping "the last state"
  would mean saving the whole mock state (wallet, ledger, feed, registrations, idempotency answers) and re-arming the
  bots, a bigger change with a new way for dev state to leak between pages. How: when a simulated drop starts, the
  panel sets `sessionStorage["drop.mocks.sim"] = "on"` (also on by default under `next dev`, i.e. `pnpm dev`); on the
  next load the mock's start (`lib/mocks.ts`, before it answers any request, so before the socket's ticket) tells the
  fake live server the fixture's drop: `reset`, then a `reply` with the snapshot and `you` built from the fresh mock.
  So the room never meets a closed or stale reply the mock disagrees with (no loop), and a fresh fake live server never
  leaves it on a skeleton. Static Playwright runs don't set the flag (no `next dev`), so no existing test changes; a
  failed call (no fake server) is logged and never blocks the mock's start. Limit: one tab at a time (two tabs share
  the fake server's default scope, as before).
- **D2 — Schedule.** "Run a drop" (Fast / Real-time) resets the mock to its fixtures (balance ETB 85), then makes the
  Galaxy `SCHEDULED`: `startAt` = now + 45 s (fast) or + 2 min (real), joining open (opened two days before, closes at
  the start, as the fixtures), the user not joined, `registeredCount` from the fixture (1,284), no bids, no result, no
  award. The fake live server: `reset` (open sockets re-subscribe) and a `reply` with the `SCHEDULED` snapshot (clock
  fields null, `isRegistered: false`, no `you`: contract, spectator). A room open on the Galaxy reconnects and its own
  rules take it to the waiting room, then to Detail to join (unchanged app behaviour).
- **D3 — Join.** The normal A3/A4 join through the mock (`POST /drops/{id}/registrations`): it debits the entry fee
  and counts the registration. The sim's 100 ms watch (F06g) sees `registeredCount` or the user's registration change
  and pushes `registered` (the new count) and makes the reply snapshot `isRegistered: true` + `you`. The waiting room
  asks again on its own (F07a D5: socket spectator, REST joined → `sub`), as after joining while watching (contract).
- **D4 — Start.** At `startAt` the mock's drop goes `LIVE` (deadline = start + the first reset) and the sim pushes
  `started` (`startedAt`, `deadlineAt`, `resetS`, the snapshot's seq, as the client requires) and the `LIVE` reply; then
  F06g's bots, phases and watch run as before. The waiting room's existing move (F07a) takes a joined user into the
  room. A user who didn't join watches as a spectator (joining while live is F14).
- **D5 — Close.** At 0:00 the sim calls a new mock helper `closeDrop()` (packages/api mocks, store.ts), which F06e's
  `alignMock` `closed` case also uses: the drop `AWARDED` (winner) or `NO_WINNER`, `deadlineAt` = the close (contract),
  `winnerHandle`, `bidCount`; `results[id]` = { status, winnerHandle, closedAt, totalBids, finalHash, cancelReason
  null, refundedSantim null, mine: { won, bidsUsed, spentSantim } for a registered user, else null }; and, when the user
  won, `claims[id]` = a new `UNCLAIMED` claim (the user's name and own number, deadline = close + 14 days, as the
  fixture's D1). Written before `closed` is pushed, so the result page's first read has it. `finalHash` = the last bid
  row's hash (the genesis with no bid), the same in `closed`, the result and `log.csv`.
- **D6 — Money.** One wallet: the mock's. The join and each accepted bid are booked by the mock's own handlers; the
  sim's `you` reads that balance, so Home's chip (`GET /wallet`), B1's card (`you` or REST) and the room's `you` show
  the same figure. No amount is computed in the sim.
- **D7 — Home and the panel.** The same lazy slot on Home (`app/page.tsx`) and in the room. On Home the panel shows only
  "Run a drop" and its status line (drop, stage, start time, bids, leader, outcome); in the room it adds the demo rooms,
  events and answers as today. The simulated drop is one per page mock and lives in the panel's module, so it keeps
  running across in-app navigation (Home → Detail → waiting room → live → result: all client-side). When the drop
  changes stage (scheduled, live, closed) the panel's module invalidates the app's queries, as a server's push would
  make Home's lists and balance current.
- **D8 — Seqs.** As F06g: a drop starts above every seq the page may hold (the client ignores an older `you`), so the
  scheduled snapshot, `registered` and `started` carry that floor and its bid count is `seq − floor`. Contract says 0
  until the first bid; dev-only difference, kept (F06g).
- **D9 — Tests' panel switch.** Showing the panel on Home would put it in every Home screenshot and axe run: e2e's
  `presetLocale` now sets `drop.mocks.demo = off` (as the room's tests already do), and the demo tests turn it back on.

Assumptions: `phase.soon` stays 10 s ahead in the fast drop (F06g C3); bots as F06g; Stop freezes the drop where it is
(a scheduled drop then never starts: run a new one); the ledger keeps the fixture's earlier Galaxy rows (history).

## Design
- **Contract operations (no new call):** `GET /drops`, `GET /drops/{id}`, `POST /drops/{id}/registrations`,
  `GET /drops/{id}/me`, `POST /drops/{id}/bids`, `GET /drops/{id}/result`, `GET /awards/{id}`, `GET /wallet`, all through
  the existing MSW handlers; WS `snapshot`, `you`, `registered`, `started`, `bid`, `phase.soon`, `closed` through the
  fake server's `reset` / `reply` / `push`, which rejects any message the schema doesn't accept.
- **Mock:** `closeDrop(db, dropId, close)` in `packages/api/src/mocks/store.ts`, exported from `@drop/api/mocks`. No
  handler or fixture change.
- **Sim (`sim.ts`):** stages `scheduled → live → closed`; the snapshot and `you` built from the mock (one function used
  by the sim and the reload boot); `start(speed)` schedules; the watch also checks the join; `beginLive()` at
  `startAt`; `close()` uses `closeDrop`. `SimState` gains `stage` and `startAt`.
- **Boot (`boot.ts`, new):** `bootFakeLive(mocks)` — flag on → `reset` + `reply` (the Galaxy as the fresh mock holds it).
  Awaited by `startMocks()` in `lib/mocks.ts`.
- **Panel (`panel.tsx`):** Home mode (no room sections), the edge tab, the flag on start, stage-change invalidation, the
  simulated drop always the Galaxy.
- **No app code:** no `useLiveDrop` field, query key, error code, idempotency key, ETB amount or i18n key added or
  changed. The panel is English-only dev UI (F06e).
- **Screens touched:** none of the app's; the panel's collapsed tab and its Home mode (dev only).

## Screens and states
No design frame (dev tooling). The journey drives A2, A3/A4, B1, C1–C9, D1/D2 and E1 unchanged.

| frame | route or sheet | state | how a test reaches it | screenshot |
| --- | --- | --- | --- | --- |
| — (dev) | `/` | panel collapsed (edge tab) | demo on, Home | `home-demo-collapsed-en.png` (+ am) |
| — (dev) | `/` | panel open, Home mode | tap the tab | `home-demo-open-en.png` (+ am) |
| — (dev) | `/drop/live` | panel collapsed, not over the room | existing `live-demo-collapsed` | `live-demo-collapsed-{am,en}.png` (updated) |
| A2/B1/C/D1·D2/A2 Results | journey | as built | the AC 4 e2e (assertions, no new screenshots) | — |

## Files
- `packages/api/src/mocks/store.ts` — `closeDrop()`: status, result, award at the close.
- `packages/api/src/mocks/index.ts` — export `closeDrop`.
- `packages/api/src/mocks/store.test.ts` — `closeDrop` unit tests (won, lost, spectator, no winner).
- `packages/api/src/mocks/contract.test.ts` — the closed drop's result and award answers validate.
- `apps/miniapp/src/lib/live-demo/align.ts` — `closed` → `closeDrop`.
- `apps/miniapp/src/lib/live-demo/align.test.ts` — the panel's Closed event writes the result.
- `apps/miniapp/src/lib/live-demo/sim.ts` — schedule, join, start, close-with-result; snapshot/you from the mock.
- `apps/miniapp/src/lib/live-demo/sim.test.ts` — tests for the new stages; F06g's tests start from a joined start; L6.
- `apps/miniapp/src/lib/live-demo/boot.ts` (new) — the reload / fresh-server alignment.
- `apps/miniapp/src/lib/live-demo/flag.ts` (new, added while building) — the tab's flag, with no imports: the mock's start
  asks it on every load, the panel sets it. `lib/mocks.ts` imports `./live-demo/boot` statically (the lint rule already
  allows that file to; only `api.ts` may `import()` the demo), so the boot code joins the mock-only mocks chunk.
- `apps/miniapp/src/lib/live-demo/boot.test.ts` (new) — flag on/off, the reply, a refused call.
- `apps/miniapp/src/lib/mocks.ts` — `startMocks()` awaits the boot.
- `apps/miniapp/src/lib/live-demo/panel.tsx` — Home mode, edge tab, flag, invalidation, the Galaxy.
- `apps/miniapp/src/lib/live-demo/panel.test.tsx` — Home mode, start sets the flag, tab, invalidation.
- `apps/miniapp/src/lib/live-demo-slot.tsx` — comment (Home and room).
- `apps/miniapp/app/page.tsx` — the slot on Home (null in a live build).
- `apps/miniapp/app/drop/live/page.tsx` — the room's slot passes `room` (every section).
- `e2e/routes.ts` — `presetLocale` turns the panel off.
- `e2e/live-room.ts` — `openDemoRoom` turns it on; a `demoOn` helper.
- `e2e/live-demo.spec.ts` — the journey (AC 1–4), the reload / fresh server (AC 5); F06g's fast-drop e2e folds into the
  journey.
- `e2e/screens.spec.ts` — the panel's Home states.
- `e2e/live-demo.ts` (added at self-review) — the terminal tool's header: under `pnpm dev` open the page first, then
  set the state (a page load now resets the fake server's default scope, D1).
- `docs/tasks/F06h/{plan,report}.md`, `spec.md`, `docs/tasks/README.md` — status.

## Acceptance criteria → tests
| AC | test | how it proves it |
| --- | --- | --- |
| 1 | store.test › "closeDrop: the user's win is AWARDED with their result and a new unclaimed award; the drop moves to Results" | `results`, `mine.won`, the award (`GET /awards/{id}` 200), Results first, Live now without it |
| 1 | store.test › "closeDrop: someone else won — mine has the user's bids and spend, and no award" / "closeDrop: a spectator's result has mine null; no bid at all is NO_WINNER" | D2 / D4 data, no award |
| 1 | contract.test › "result: a drop the user won, closed by closeDrop (F06h)", "result: someone else won it (F06h)", "award: the user's new award after that close (F06h)" | contract-valid answers |
| 1 | align.test › "events move the mock with the room: … the end" | the panel's Closed event leaves the result too |
| 1 | sim.test › "the user who bids last in the final phase wins" / "at 0:00 closed with the leader as winner; the mock says AWARDED" | result and award in the mock when `closed` is pushed; `finalHash` = the feed's last hash |
| 1, 4 | e2e › "the demo journey: Home → join → waiting room → live → result → Home (F06h AC 1–4)" | D1 + Claim → E1 for this drop, or D2 with the winner, bids and spend = the mock's; never "not in yet" |
| 2 | same e2e | Home Results lists it first, Live now doesn't; "See result" opens it; no bounce for 3 s |
| 3 | sim.test › "money agrees: the join and each accepted bid lower the one balance the room's you, /wallet and /drops/{id}/me read (F06h AC 3)" | one wallet |
| 3 | same e2e | B1 shows ETB 75 after the fee; Home's chip = ETB 85 − the user's spend |
| 4 | same e2e (fast drop) | Upcoming → A3 → A4 → B1 → room at start → bid, outbid, bid back → close → result → Home |
| 4 | sim.test › "Run a drop schedules the Galaxy A17: SCHEDULED in the mock and the reply, the user not in it (F06h)" / "a join through the mock is pushed as registered, and the reply gets the user's you (F06h)" / "at startAt the drop goes LIVE: started at the snapshot's seq, the LIVE reply, then the bots (F06h)" / "a user who didn't join watches: … mine null (F06h)" | the stages |
| 5 | boot.test › "resets the fake live server, then replies with the fixture's live Galaxy A17 and the user's you" / "a fake live server that refuses or never answers doesn't hold up the mock's start" / "on once a simulated drop ran in the tab, and by default under next dev; off otherwise" | reload / fresh server |
| 5 | e2e › "a reload mid-drop and a fresh fake live server: the room shows the drop, never a skeleton or a loop; Home's panel runs a new drop (F06h AC 5)" | the fixture's room after each, the mock LIVE, no bounce |
| 5 | panel.test › "on Home: only Run a drop; Fast drop schedules the Galaxy A17 and turns the reload alignment on" / "the app's queries go stale when the drop changes stage — not on each bid — on whichever screen the user is" | panel from Home; lists follow |
| 6 | `pnpm build` live (DEMO_MARKER check), `pnpm verify`; every pushed/replied message checked against the schema in sim.test/boot.test and by the fake server (`violations` empty in both e2e) | live build clean |

## Risks
- **Money:** none in app code; the mock books every debit through its handlers; AC 3 tests compare the three figures.
  `closeDrop` reports spend from the mock's registration (never computed).
- **Live/clock:** the `started` seq must equal the held snapshot's (else a gap and a resync); the scheduled stage must
  not arm bots or the deadline; `phaseIndex` is never computed before the start (core-ts refuses a negative elapsed);
  timers cleared on Stop and on a new run (F06g tests kept). Bots stay random: the e2e branches on D1/D2 (quality's
  ~1 % flake note from F06g still applies).
- **Privacy/security:** the slot is null in a live build (env inlined) and the panel/boot/sim stay in the lazy mock
  chunk with DEMO_MARKER; the boot calls only the local fake server's control API (CORS: this machine's pages); the
  award shows the user's own number only (E1).
- **Accessibility:** the tab keeps an aria name and 64 px height; dev only.
- **Bundle:** Home's live bundle gains only the slot's `() => null` branch; size-limit records it.

## Out of scope
Joining while live (F14); top-up (F07b, F06c); pause/cancel/postpone/reconnect faults in the sim; the real backend
(F12); practice (F08b); any app screen change; refunds on `cancelled` in the mock (F06e C2) and the mock bid handler's
clock and limit rules (F06e C4) — follow-ups, they touch other paths; F06g L6's two tests are folded in (same file).

## Sub-tasks
None if G1 = one PR; otherwise F06h (part 1) and F06i (part 2) as in the spec's note.
