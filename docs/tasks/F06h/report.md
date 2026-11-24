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

## Self-review
- **Server is right:** no app screen, bid, join, socket or query code changed; the mock answers every write.
- **Money:** integer santim; the sim and `closeDrop` compute no amount (spend from the mock's registration, balance
  from its wallet); no `/ 100`, `toFixed` or literal fee in mock/demo code (the e2e formats its expected text only).
- **Clock:** the sim's clock maths through core-ts (`phaseIndex`, `resetSeconds`, `nextPhaseAt`, `newDeadline`); no
  `phaseIndex` before the start; the app's ticker untouched.
- **Idempotency:** unchanged app code; the e2e's join and bids go through the app's own keys.
- **New values:** `SIM_DROP` (panel, boot), `SIM_LEAD_S` (sim, tests), `stage`/`startAt` (status line, invalidation):
  each used where shown.
- **Async tests:** the e2e reads the mock's result after the URL change (written before `closed`); unit tests wait on
  fake timers or awaited calls.
- **Static export:** Home's page renders the client slot (null in a live build); `pnpm build` writes one HTML per route.
- **Boundaries and privacy:** `packages/practice` untouched; the award's phone is the user's own (E1); `lib/mocks.ts`
  imports the demo statically (allowed: mock-only file).
- **Copy:** no app string added; the panel is English-only dev UI (F06e).
- **Screens:** `home-demo-{collapsed,open}` and `live-demo-{collapsed,open}` in am and en, checked.
- **Docs:** plan Files and AC→tests match the code; found at self-review and fixed: F06e's terminal tool
  (`e2e/live-demo.ts`) must now be run after opening the page under `pnpm dev` — its header says so.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint, unit (api 1,251, live 221, miniapp 991, …), golden (core-ts 12), i18n keys, contract types, format, static export | PASS | `pnpm check` (in `pnpm verify`) |
| live build: no MSW, worker or demo code; mock build has the panel | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit (300 kB) | PASS: `/` 264.98, `/drop/live` 273.64 | `pnpm size` |
| Playwright: live 14, static 395 (incl. the two F06h e2e: journey 2.3 min, reload 1.1 min), dev 2, stories 256 | PASS, first run, no retries | `pnpm verify` |

`pnpm verify` on `beec3e3`: exit 0.

**Final gate:** `pnpm verify` on `f7624bc` (after the review fixes): exit 0, first run, no retries. Unit: api 1,254,
live 221, miniapp 994; Playwright: live 14, static 395 (both F06h e2e green; the journey through D1 → E1), dev 2,
stories 256. Size-limit: `/` 264.98, `/drop/live` 273.65 (+0.02 vs F13: the e2e seam), every other route as above. Size-limit, F13 → F06h (gzipped first load, live build): `/` 264.92 → 264.98
(+0.06: Home's slot reference), `/drop/live` 273.63 → 273.64, `/drop` 273.2, `/drop/wait` 265.3, `/drop/result` 265.27,
`/claim` 264.93, `/settings/fairness` 264.86, `/settings/limits` 263.9, `/settings` 263.22, `/settings/how` 257.7,
`/welcome` 255.76, `/settings/help` 251.83, `/practice` 251.81, `/wallet` 251.8 (all as F13).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | met | store › three `closeDrop` tests (won → result + UNCLAIMED award, lost → mine without award, spectator/no winner); contract › three F06h cases; sim › "the user who bids last…" (result and award in the mock when `closed` is pushed); e2e journey: the result page showed this drop's outcome (D1 → "Claim my prize" → E1 "Confirm your details" for this drop, or D2 with the winner, bids and spend), never "The result isn't in yet" |
| 2 | met | e2e journey: after the result, Back → Home: Live now has no Galaxy A17, Results lists it first, "See result" opens the same result; the URL stayed on the result for 3 s |
| 3 | met | sim › "money agrees…" (`you`, `/wallet`, `/drops/{id}/me`: ETB 85 − 10 − 2 − 3); e2e: B1 shows ETB 75 after the fee, Home's chip = ETB 85 − the result's spend, equal to the mock's wallet |
| 4 | met | e2e › "the demo journey: Home → join → waiting room → live → result → Home (F06h AC 1–4)": 2.3 min, first run, in `pnpm verify` |
| 5 | met | e2e › "a reload mid-drop and a fresh fake live server…" (1.1 min): the fixture's room (Leading now, 312 bids) after a reload and after `reset`, the mock LIVE, no bounce; Home's panel schedules a new drop; boot › three tests; panel › Home mode |
| 6 | met | `pnpm verify` exit 0: "api mode (live) OK: no MSW code, no worker file and no live dev tools"; the mock build has the panel; every message the sim and boot send checked against the schema in unit tests, `violations: []` from the fake server in both e2e |

## Screens
No design frame (dev tooling); no app screen changed. The panel is English-only dev UI (F06e).

| frame | state | am | en | matches? |
| --- | --- | --- | --- | --- |
| — (dev) | `home-demo-collapsed`: the right-edge tab | ✓ | ✓ | tab in the 16 px gutter (x 344–360, y 96–160), over nothing |
| — (dev) | `home-demo-open`: "Run a drop" only | ✓ | ✓ | as planned (D7) |
| — (dev) | `live-demo-collapsed`: the tab beside the room | ✓ | ✓ | beside the product card, off the leader row (F06h spec: no longer over its bid count) |
| — (dev) | `live-demo-open` | ✓ | ✓ | as F06e, with the new Run a drop hint |

## Review findings
One pass by seven reviewers (spec, quality, money, live-clock, security, perf-budget, contract-keeper) on `43ad1f2`.
design-match and a11y-i18n not run: no app screen or i18n change (`touches_ui: false`, as F06g). Fixes in `219b66d`,
each proven by its test (below). **No re-review** (the user's rule): the fixes, including the BLOCKER's, are not
re-reviewed.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| C1 | contract | BLOCKER | the demo panel's sample `closed` (`finalHash: "9f2c4e"`) went into the result: `GET /result` failed the contract | fixed in `219b66d`: `closeDrop` takes the mock's chain head |
| Q1 (= S1) | quality, spec | MAJOR | the journey's D1 → E1 branch could never run (bots always answer outside the final phase) | fixed in `219b66d`: a mock-only seam fixes the bots' randomness; the journey wins in the final phase and asserts D1 → Claim → E1 |
| L1 | live-clock | MAJOR (F06g) | `send()` pushed before it updated the reply: a gap's `sub` could get the older state | fixed in `219b66d`: the reply first |
| C2 | contract | MINOR | `closedAt` was when the timer fired, not the last deadline | fixed in `219b66d` |
| C3 | contract | MINOR | `closeDrop` left the old leader: `/me` `isLeader` true on a drop someone else won | fixed in `219b66d` |
| C5 | contract | MINOR | `leaderPhoneMask` always null | fixed in `219b66d`: the leader's own row's mask |
| Q2 | quality | MINOR | a momentary "leading" assertion (≈ 0.5 % flake) | fixed: removed (the toast proves the 201) |
| Q3 | quality | MINOR | `bootFakeLive` could throw before its `try` | fixed in `219b66d` |
| Q4 | quality | MINOR | a refused start left the mock half-scheduled | fixed in `219b66d`: the mock reset again (the app's cache then still matches; no extra invalidation needed) |
| Q5 | quality | MINOR | an unbounded loop in a test | fixed |
| Q6 (= M3) | quality, money | MINOR | B1's "ETB 75" looked up page-wide | fixed: scoped to `[data-readiness]` |
| M2 | money | MINOR | the journey's amounts came from the mock's own figures, with a range | fixed: exact from the ladder, anchored match |
| M4 | money | MINOR | no check of the journey's keys | fixed: one key per charge, distinct, UUID v4, none replayed |
| S2, S3 | spec | MINOR | plan Files missing `app/drop/live/page.tsx`; a note inside the report's table | fixed |
| S4 | spec | MINOR | the overlap e2e didn't check the leader row | fixed |
| M1 | money | MINOR | the ledger keeps the fixture's earlier Galaxy rows (and today's spend) after "Run a drop" | follow-up: a plan assumption; no screen lists the ledger yet (F10c) |
| C4 | contract | MINOR | REST `bidCount` carries the seq floor (no screen reads it) | follow-up: needs a seq base in the mock's bid handler (outside this task's files) |
| C6 | contract | MINOR | drop-backend is at contract 0.12.1 (descriptions only) | follow-up: its own `contracts: sync 0.12.1` PR |
| SEC1 | security | MINOR | the live-build check has no marker for `flag.ts` alone | follow-up: one line in `scripts/api-mode.mjs` (not touched here) |
| P1 | perf | MINOR | the boot code joins the mock chunk even when the flag is off (≈ 11 kB gz, mock mode only) | rejected: the lint rule allows `import()` of the demo only in `api.ts`; loosening it isn't worth a mock-mode cost |
| Q7 | quality | MINOR | the stage invalidation uses a module-level QueryClient from the last panel | follow-up: correct today (one client) and tested; a refactor to pass it at creation |
| L2 | live-clock | MINOR | the reply learns of a join ≤ 100 ms after the 201; B1 may resync before it | follow-up: B1 and the room fall back to REST; the first `you` comes with the first bid |
| L3 | live-clock | MINOR | a bid after 0:00 before a late close timer is accepted (F06e C4) | follow-up (F06e C4) |
| L4 | live-clock | MINOR | the boot's timed-out calls aren't aborted | follow-up: only a fake server slower than 2 s |
| L5 | live-clock | MINOR | under `pnpm dev` every load resets the shared default scope (two tabs) | kept: plan D1's recorded limit (one tab at a time); a per-tab scope would lose the fresh-`pnpm dev` default |
| L6 | live-clock | MINOR | no test folds the sim's messages through `applyMessage` | follow-up |

Notes: perf PASS (+0.06 kB at most); security PASS (no path to a live build; requests only to the local fake server;
the award's phone is the user's own, E1 only); money PASS (ladder, wallet and result worked through); live-clock PASS
(seqs, clock fields and timers traced across schedule → join → start → bids → close).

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
| e2e › "the demo journey: Home → join → waiting room → live → result → Home (F06h AC 1–4)" | no result written at the close (mock build with the break) | red ("Received has value: undefined") |
| e2e › "a reload mid-drop and a fresh fake live server: … (F06h AC 5)" | the reload alignment never on (same build) | red (the fixture's room never shown) |

Note: moving the mock write after `send()` in `close()` stayed green — correctly: `send()` only queues the push, so
the mock is written before the push leaves either way. The test is proven with the mock write removed instead.

### Review fixes (`219b66d`), each red before its fix and green after

| test | what it guards | red before because |
| --- | --- | --- |
| contract › "result: the panel's Closed event, whose sample finalHash is a short placeholder (F06h review C1)" | the result's hash is contract-valid | `finalHash: "9f2c4e"` failed the 64-hex pattern |
| store › "closeDrop: the result's finalHash is the head of the mock's chain, whatever the message carried (review C1)" | `finalHash` = `log.csv`'s last row | the message's hash was copied |
| store › "closeDrop: the winner leads the closed drop — a user who led before isn't told they won (review C3)" | `/me` `isLeader` after the close | still the old leader |
| sim › "each send sets the reply before its push: a sub the push causes (a gap) gets the new state (review L1)" | reply, then push | the push went first |
| sim › "closedAt is the last deadline, also when the timer fires late (a hidden tab; review C2)" | `closedAt` = the deadline | the timer's time (5 s late); re-proven after the test was reworked |
| sim › "a start the fake server refuses doesn't start…" (+ the mock restored, review Q4) | no half-scheduled drop | the drop stayed SCHEDULED |
| boot › "resets the fake live server, then replies with the fixture's…" (+ `leaderPhoneMask`, review C5) | the opted-in leader's mask | `leaderPhoneMask: null` |
| boot › "a fake live server that refuses or never answers…" (+ a mock without the drop, review Q3) | the boot never rejects | it threw before its `try` |
| boot › "the bots' randomness: fixed by the tab for e2e (0 ≤ r < 1), else Math.random (review Q1)" | the e2e seam | no such function |
| sim › "a bid in the last 100 ms…" (bounded loop, review Q5) | — (no behaviour change: the loop now fails an assertion) | — |
| e2e › the journey (deterministic D1 → Claim → E1, exact spend, B1's card, the keys; Q1/S1, M2–M4, Q2, Q6) | the award and the claim link for a fresh close | mock build without the award write: red at E1 ("Confirm your details" not found, line 376); green on `219b66d` (2.3 min, D1 every run) |
| e2e › "collapsed, the tab never covers the bid button, its toast or the leader row…" (S4) | the tab off the leader row | the same build with F06e's pill (top 208, right 12, 48 px): red ("outbid: the leader row" overlaps); green on `219b66d` |

## What changed
- `pnpm dev` (mock mode): "Run a drop" on Home's demo panel schedules the Galaxy A17; the product owner finds it under
  Upcoming, joins through A4, waits in B1, enters the room at the start, bids against bots and lands on this drop's
  result (D1 with Claim → E1, or D2), then finds it under Results with the balance lower by what they paid.
- The simulated drop is the drop's one owner: each step goes to the browser mock and the fake live server together;
  the close writes the result and the award (`closeDrop`, also behind the panel's Closed event).
- A reload (or a fresh fake live server) puts both back to the fixture: no skeleton, no room ↔ result loop.
- The panel is on Home too ("Run a drop" only) and collapses to a 16 × 64 px tab in the right gutter.

## Deviations from the design
None: no app screen changed (no frame for dev tooling). Dev-only differences kept from F06g: seqs start above the
page's floor, the fast drop's `phase.soon` 10 s ahead. The collapsed tab is narrower than the 48 px rule (gate G3).

## Contract requests
None.

## Gaps
- D2 on screen after a simulated close is now covered by unit tests (store, contract, align) and by the journey's
  earlier runs on `beec3e3` and `43ad1f2` (both went through D2); the journey itself is now deterministic (D1).
- After "Run a drop" the ledger still lists the fixture's earlier Galaxy rows (M1); nothing shows the ledger yet.
- Under `pnpm dev` one tab at a time: every page load resets the fake live server's default scope (L5).
- The mock's bid handler has no clock rule (F06e C4 / L3): a tap in the ~100 ms after 0:00 is accepted.
- The review fixes (`219b66d`) were not re-reviewed (the user's rule); each is proven by its test.
- Contract drift: drop-backend moved to 0.12.1 (descriptions only) during the task; not synced here.

## Follow-ups
- `contracts: sync 0.12.1` (its own PR; descriptions only).
- `scripts/api-mode.mjs`: add `drop.mocks.sim` to the live-build markers (SEC1).
- The mock's bid handler: a seq base apart from `bidCount` (C4) and the clock/limit rules (F06e C4, L3).
- After "Run a drop", drop the fixture's earlier Galaxy ledger rows (M1), with F10c's wallet screen.
- Pass the query client to the simulated drop at creation (Q7); a test folding the sim's messages through
  `applyMessage` (L6); abort the boot's timed-out calls (L4); run `checkJoin` on the join's own write (L2).
- F06e C2 (refund on `cancelled` in the mock), still open.
