# F06e — Live room demo panel in pnpm dev — plan

Plan gate (23 Nov 2026): **approved** by the user — D5 confirmed: no automatic echo of a placed bid, `accepted` / `accepted-first` pushed by hand.

## Understanding
Trying the live room by hand (F06b) needs a terminal today: `pnpm exec jiti e2e/live-demo.ts <state>` drives the fake
live server, and the browser mock keeps the fixture's numbers (bids used 4, Meron_19 leading, next seq 313), so a bid
after a state change can disagree with the room until a reload. F06e adds a "Demo" button on `/drop/live`, in mock
mode only, that opens a panel: pick a room state, push an event, or choose how the next bid is answered. Every message
the panel sends to the room is also applied to the browser mock, so the mock answers a bid the way the server behind
that room would. The room states and events move into one shared module that both the panel and the CLI use. A live
build must contain none of it.

## Doc conflicts and decisions
No conflict between sources: dev tooling, no frame, no product rule, no contract change.
- **Contract:** stays 0.5.0. The 0.10.0 sync is its own PR (your earlier choice). F06e uses no contract operation it
  doesn't already have: the mock's existing scenarios (`bid:<code>`, `bid:NETWORK`, `bid:LOST`) and the fake server's
  existing `reset`/`reply`/`push`/`silence`.
- **Copy:** English-only labels, hard-coded in the panel (dev tooling, never in a live build, not user copy: the spec
  allows it). Nothing goes in `packages/i18n`.
- **D1 — The room is the source of truth.** Every message the panel sends (a room's snapshot + `you`, an event) is
  also applied to the browser mock (`align.ts`): bids used, spent, free bids, balance, today/month spend and limits,
  `breakUntil`, registration, leader, drop status/deadline/start/ladder, and the bid feed, so the next 201's
  `seq` = the room's seq + 1. A room choice first calls `__dropMocks.reset()` (back to the fixtures, no armed answer,
  empty log), then aligns, then resets the fake server's scope and sets its `reply` (the CLI's order). The app's
  queries are invalidated afterwards (TanStack's `invalidateQueries`), so `/me`, `/wallet` and `/drops/{id}/me` agree.
- **D2 — Event seqs follow the room.** The panel remembers the room's story start and its last bid seq. `bid`,
  `accepted`, `accepted-first` send seq + 1 (and advance it); `phase`, `closed`, `cancelled` carry the room's seq
  (drop-state.ts: a lifecycle event at another seq is a gap and resubscribes, which would bring the chosen room back).
  The CLI is stateless, so it keeps the seqs it sends today (`bid` 313, `accepted*` 312, the others 313) as its
  defaults: same messages as before F06e.
- **D3 — `silence` brings the chosen room back** (the fake's silent socket goes stale, the client reconnects, the
  `reply` answers the new `sub`): the panel re-aligns the mock to the chosen room at the same time.
- **D4 — Next bid's answer** applies to the next bid only (`once` scenarios), cleared by a room choice:
  - Placed (default): no scenario; the mock answers from the aligned state (201 when the room allows a bid; a leading
    room gets the server's `ALREADY_LEADING`).
  - Each 409 code of `POST /drops/{dropId}/bids`, read from the mock's contract table (`OPERATIONS`), so a contract
    sync updates the list. `ON_BREAK` carries `breakUntil` = now + 60 s, and `EXCLUDED` sets the mock's
    `/me.excludedUntil` = now + 60 s, so G6 ends and the room comes back without a reload (G6 is kept in the bid's
    mutation cache for the page's life, F06b Q1: the default 24 h break would need a reload).
  - No answer: `bid:NETWORK` twice (the send and its one resend). Lost answer: `bid:LOST` once (the resend gets the
    stored 201). Slow: `bid:RATE_LIMITED` with `retryAfterS: 3`, once (the resend 3 s later is placed).
  - A new `MockControls.clearScenarios()` in `@drop/api/mocks/browser` drops runtime scenarios without resetting the
    state (`reset()` would undo the alignment).
- **D5 — No automatic echo of a placed bid.** A real server pushes `bid` + `you` after a 201; the panel doesn't (the
  spec lists `accepted` / `accepted-first` as events to push by hand). The panel says: after a bid placed from
  *outbid*, push *accepted*; from *not-yet*, *accepted-first*. Follow-up if you want it automatic.
- **D6 — Scope and address.** The panel talks to `http://127.0.0.1:4175/control` (`LOCAL_LIVE_PORT`) in the page's
  live scope (`sessionStorage["drop.mocks.live"]`, default `default`), so Playwright tests use their own scope.
- **D7 — CORS on `/control` only:** `OPTIONS /control` from an `http(s)://localhost|127.0.0.1|[::1]:*` Origin → 204
  with `Access-Control-Allow-Origin: <that origin>`, `-Methods: POST`, `-Headers: Content-Type`, `Vary: Origin`;
  `POST /control` from such an Origin gets the same Allow-Origin. Any other Origin → 403 (preflight and POST). No
  Origin (Node, the CLI, Playwright's request) works as today. The Host check (DNS rebinding, review SEC1) stays first.
- **D8 — Never in a live build.** The panel lives in `apps/miniapp/src/lib/live-demo/`, loaded only by
  `src/lib/api.ts`'s `loadLiveDemo = API_MODE === "mock" ? () => import("./live-demo/panel") : null` (the
  `exposeLive` pattern). `src/lib/live-demo-slot.tsx` renders it after mount (never prerendered) and is inert in a
  live build. Lint: the folder may import the mocks and `@drop/live/testing`; nothing else may import it statically,
  and only `api.ts` may `import()` it. `scripts/api-mode.mjs` gets the panel's marker `__dropLiveDemo__`: a live
  build fails if it's in `out/`, and a mock build fails if it isn't (so the marker is proven to survive minification).
- **D9 — Placement.** Collapsed: a 48 px "Demo" pill fixed at the right edge, 208 px from the top (beside "Latest
  bids", above the bottom bar, which starts at ≈ 478 px at 360 × 800). Open: a scrollable panel over the room with a
  close button; a choice closes it so the room shows the result.

- **D10 — Rooms never go back in seq (added while implementing; the e2e found it).** The live client ignores a `you`
  older than the last one it applied, across reconnects too (drop-state.ts), so *leading* (312) → *not-yet* (311) kept
  the old `you`. `demoRoom(name, { after })` renumbers a room above the highest seq the page was sent (snapshot seq,
  `bidCount`, `recentBids`, `you`; who bid stays the same); the panel tracks that seq per page (per mock, for the
  page's life). Seen in the room: its bid count goes up with each room switch. D3 changes with it: silence sets the
  room again (above what was pushed) as the next reply, keeps an armed answer, then quiets the socket.
- **D11 — Review fixes (one pass, not re-reviewed):** a failed room change leaves the panel and the mock on the page's
  room; a fake server that doesn't answer is named with how to start it; `closed` makes the mock's drop AWARDED or
  NO_WINNER (CLOSED is reserved); `ON_BREAK` sets `/me.breakUntil` too; "Someone bids" waits until a placed bid was
  pushed as Accepted (D5); the panel is styled inline and its folder is kept out of Tailwind's scan, and the slot is
  `() => null` in a live build, so the live build is the size it was; the lint fence covers `../live-demo` and
  computed `import()`.

Assumptions: the panel shows on `/drop/live` only; it uses the page's `?id=` (the Galaxy A17 in the fixtures); a
drop the mock doesn't know shows "No drop in the mock for this ?id=".

## Design
- **Shared module** `packages/live/src/testing/demo.ts` (exported by `@drop/live/testing`): `DEMO_ROOMS` (the 14
  names), `demoRoom(name, { dropId, nowMs })` → `{ messages, startedAtMs, seq }` (the user pays except in
  `free-bid`, as today); `DEMO_EVENTS` (7 names), `demoEvent(name, { dropId, nowMs, startedAtMs, seq })` →
  messages or `"silence"`; `DEMO_EVENT_CLI_SEQ` (D2). Moved from `e2e/live-demo.ts`, same messages.
- **CLI** `e2e/live-demo.ts`: same usage and output, built on the module; `FAKE_LIVE_CONTROL` env overrides the
  address (for its test).
- **Panel** `apps/miniapp/src/lib/live-demo/`:
  - `align.ts` — `alignMock(db, dropId, messages)` (D1), pure over `MockDb`.
  - `demo.ts` — `createLiveDemo({ mocks, control, dropId, now, onChanged })`: `chooseRoom`, `pushEvent`,
    `armAnswer` (D2–D4); `control` POSTs JSON to the fake server in the page's scope.
  - `panel.tsx` — `LiveDemoPanel`: the pill and the panel (three sections, the current room and armed answer); waits
    for `window.__dropMocks.ready`; invalidates the app's queries after a change.
- **Mock** `packages/api/src/mocks/browser.ts`: `clearScenarios()` (D4).
- **Route** `apps/miniapp/app/drop/live/page.tsx`: `<LiveRoute />` + `<LiveDemoSlot />`. The room is untouched.
- No API call, query hook, i18n key, ETB amount or idempotency key is added: the bid code is unchanged; the panel only
  sets up mock answers.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| — (dev tool) | `/drop/live?id=` | panel collapsed over C5 outbid | `e2e/screens.spec.ts`: room `outbid` via the panel | `live-demo-collapsed-{am,en}.png` |
| — (dev tool) | `/drop/live?id=` | panel open | same, then tap Demo | `live-demo-open-{am,en}.png` |

(The room behind follows the locale; the panel is English in both.)

## Files
New:
- `packages/live/src/testing/demo.ts` — the shared rooms and events.
- `packages/live/src/testing/demo.test.ts` — every room and event is contract-valid; the CLI defaults send today's seqs.
- `apps/miniapp/src/lib/live-demo/align.ts` — mock ← room messages.
- `apps/miniapp/src/lib/live-demo/align.test.ts` — against `createMockApi`.
- `apps/miniapp/src/lib/live-demo/demo.ts` — the panel's actions.
- `apps/miniapp/src/lib/live-demo/panel.tsx` — the UI, with the marker.
- `apps/miniapp/src/lib/live-demo/panel.test.tsx` — the wiring (jsdom, a fake fetch, a mock from `createMockApi`).
- `apps/miniapp/src/lib/live-demo-slot.tsx` — loads the panel after mount in mock mode; nothing in a live build.
- `e2e/live-demo.spec.ts` — Playwright on the mock build: AC 1 and AC 4.
- `e2e/live-demo.test.ts` — the CLI against a fake server on its own port (AC 3).

Changed:
- `e2e/live-demo.ts` — a thin CLI over the module; `FAKE_LIVE_CONTROL`.
- `e2e/fake-live-server.ts`, `e2e/fake-live-server.test.ts` — CORS on `/control` (D7).
- `packages/live/src/testing/index.ts` — export the module.
- `packages/api/src/mocks/browser.ts` — `clearScenarios()`, and `liveScope` (the scope the mock's tickets use, so the
  panel drives the same one; added while implementing).
- `apps/miniapp/src/lib/api.ts` — `loadLiveDemo`.
- `apps/miniapp/app/drop/live/page.tsx` — the slot.
- `packages/config/eslint.mjs`, `packages/config/eslint.test.ts` — the folder's import rules (D8), tested like the
  mocks' rules.
- `apps/miniapp/src/lib/mocks.ts` — its header no longer says it is the only module importing the mocks (comment).
- `e2e/live-room.ts` — `openDemoRoom`, `chooseDemoRoom`, `demo` helpers; `openRoom` sets
  `sessionStorage["drop.mocks.demo"] = "off"` so the room's own screenshots and axe runs stay without the pill
  (added while implementing: every F06a/F06b screen would otherwise show it).
- `scripts/api-mode.mjs`, `scripts/api-mode.test.mjs` — the panel's marker (D8).
- `playwright.config.ts` — `live-demo` in the static project.
- `e2e/screens.spec.ts` — the two panel screens.
- `apps/miniapp/src/lib/README.md` — one paragraph on the panel.
- `docs/tasks/F06e/*`, `docs/tasks/README.md`.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/live-demo.spec.ts` › "every room state from the panel: the room shows it, the mock agrees" | Each of the 14 rooms chosen in the panel; the room's `data-state`/`data-status` (or text) for it; the page's mock has the room's bids used and free bids, and its feed is above the last room's (D10). The mock's whole `/drops/{id}/me` is `align.test.ts`' |
| 1 | `e2e/live-demo.spec.ts` › "a bid after choosing a state is answered as chosen…" | not-yet → first bid (C1) → "Bid #1 placed.", the mock's feed at room seq + 1, Accepted (first) → leading; outbid → "Bid back · ETB 10" → 201 at seq + 1, Accepted → leading; free-bid → a free bid (the mock's free bids 2 → 1). ALREADY_LEADING, the fee and `paidWith` per room are `align.test.ts`' (below) |
| 1 | `e2e/live-demo.spec.ts` › "every next-bid answer from the panel" | Each 409 code, no answer, lost, slow: armed in the panel, one tap, the mock's log shows that answer (the scenario, status, the resend with the same key for NETWORK/LOST/429 3 s) |
| 1 | `e2e/live-demo.spec.ts` › "every event from the panel reaches the room" | bid → leader Meron_19 and seq + 1; accepted / accepted-first → "You're leading"; phase → the fake server sent it; silence → C10 then the room back; closed → the result; cancelled → its state |
| 1 | `align.test.ts` › "<room>: the mock answers as the room's server" (14) and "events move the mock" | `GET /drops/{id}/me`, `/wallet`, a `POST /bids` against `createMockApi` after `alignMock` |
| 1 | `panel.test.tsx` › "a room: mock reset and aligned, then the fake server reset and replied", "events carry the room's seq", "each answer arms its scenario once" | The control calls (scope, order, bodies) and the mock's handlers |
| 1 | `fake-live-server.test.ts` › "a page on this machine may use /control (CORS); another Origin may not" | Preflight 204 + headers for localhost/127.0.0.1; 403 for another Origin; POST with no Origin still 200 |
| 2 | `pnpm verify`'s live build check (`scripts/api-mode.mjs check --expect live`) + `api-mode.test.mjs` › "the demo panel's marker counts as mock code; a mock build without it fails" | The marker is in the mock `out/` and not in the live `out/` |
| 3 | `e2e/live-demo.test.ts` › "the CLI sets a room and pushes an event from the shared definitions" | `jiti e2e/live-demo.ts outbid` then `bid` against a fake server on its own port; a raw socket's `sub` gets the outbid room, then bid 313 |
| 3 | `demo.test.ts` › "the CLI's defaults send the seqs it sent before F06e" | Room and event seqs |
| 4 | `e2e/live-demo.spec.ts` › "collapsed, the pill never covers the bid button or the toast region" | Bounding boxes at 360 × 800 in outbid, not-yet, topup and after a bid; screenshots `live-demo-collapsed-{am,en}` |

## Risks
- **Mock code in a live build (security, budget):** lint (D8), the marker both ways in `api-mode.mjs`, the live
  build's `check --expect live` in `pnpm verify`; size-limit compared with F06b's 265.47 kB for `/drop/live`.
- **A local control surface (security):** CORS only for this machine's pages; Host check first; JSON only; body size
  limit unchanged; nothing new on the WS side.
- **Live/clock:** event seqs follow drop-state.ts' rules (D2), tested against the real client in Playwright; the room
  and the bid code are unchanged.
- **Money:** none in shipped code. The mock's alignment is tested against the mock's own handlers.
- **Accessibility:** dev tool; still real buttons ≥ 48 px, a labelled dialog with a close button, Escape closes it.

## Out of scope
- Any change to the bid, the room or their copy; a panel on other screens.
- Echoing a placed bid to the socket automatically (D5).
- Keeping the fake server's `reply` in step after events: only the panel's own silence re-sends the room (D10); any
  other reconnect brings back the room as chosen (follow-up, review L1).

## Sub-tasks
None: ≈ 900 changed lines, one area (dev tooling around the live room).
