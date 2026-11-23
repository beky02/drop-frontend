# F06e — Live room demo panel in pnpm dev — report

## Review brief
- **Shared rooms/events** — `packages/live/src/testing/demo.ts` (`demoRoom`, `demoEvent`; moved from the CLI, same
  messages; `after` starts a room above the page's last seq, since the client ignores an older `you`). The CLI
  `e2e/live-demo.ts` is a thin layer over it (`FAKE_LIVE_CONTROL` for its test).
- **The panel** — `apps/miniapp/src/lib/live-demo/` (`panel.tsx` UI, `demo.ts` actions, `align.ts` mock ← room),
  loaded only by `api.ts`'s `loadLiveDemo` (`import()` behind `API_MODE`), rendered by `live-demo-slot.tsx` after mount
  from `app/drop/live/page.tsx`. Mock controls gain `clearScenarios()` and `liveScope` (`packages/api/src/mocks/browser.ts`).
- **Never in a live build** — lint fence (`packages/config/eslint.mjs`), marker `__dropLiveDemo__` both ways in
  `scripts/api-mode.mjs`. **Dev surface** — CORS on the fake server's `/control` for this machine's pages only.
- **Risk:** a mock-only control surface reaching a live build or another site; seq handling against drop-state.ts'
  rules (events at the room's seq, rooms above the last). The bid and the room are unchanged.
- **User's decisions:** plan approved; no automatic echo of a placed bid (D5, `accepted` by hand).
- **Not done:** auto-echo; a panel on other screens; realigning the mock after a page reload (choose the room again).
- 775 lines of code and config, 1,479 of tests and docs.

## Self-review
- Server is right: no product code changed; the panel only sets the mock's answers and the fake server's messages. ✓
- Money: no money path; `align.ts` copies the room's santim integers into the mock; no `formatEtb`, no literal fee. ✓
- Clock: no countdown or ticker; `Date.now()` only in the panel's actions (app code, injectable `now`), never core-ts. ✓
- Idempotency: unchanged; e2e asserts the one resend keeps the key (NETWORK, LOST, 429 3 s). ✓
- New values: event seqs from the room's (`bid` +1, lifecycle =), rooms from the highest seq sent; checked in
  `panel.test.tsx` and e2e (`lastSeq` relative to the room's). ✓
- Async tests: e2e waits for the new subscription and the data it reads (toast before the mock's feed). ✓
- Static export: no route or server feature; the slot is a client component that reads `location` at click time. ✓
- Boundaries/privacy: no practice change; no phone shown; the slot reads `sessionStorage["drop.mocks.demo"]` only in a
  mock build (after the `loadLiveDemo` null check). ✓
- Copy: English-only dev labels, no i18n keys (plan). ✓
- Screens: `live-demo-collapsed-{am,en}`, `live-demo-open-{am,en}`; the room's own screens without the pill. ✓
- Docs: plan Files list updated with the files added while implementing (`e2e/live-room.ts`, `eslint.test.ts`,
  `mocks.ts` comment, `liveScope`). ✓

## Automated gate
| Check | Result | Command |
|---|---|---|
| typecheck, lint (boundaries + the panel's fence), unit tests, golden, i18n keys, contract types, format, static export (source) | PASS | `pnpm check` (inside `pnpm verify`) |
| live build: static export; no mock code, no worker, no live dev tools, no `__dropLiveDemo__` | PASS | `pnpm run build` |
| size-limit | PASS | `pnpm run size` |
| Playwright live build | PASS (14) | `playwright test --project=live` |
| mock build: the worker, the mocks and the demo panel; the validator a lazy chunk | PASS | `pnpm run build:mock` |
| Playwright mock build (incl. `e2e/live-demo.spec.ts`, 5) | PASS (230) | `playwright test --project=static` |
| Playwright dev | PASS (2) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories | PASS (234) | `E2E_STORIES=1 playwright test --project=stories` |

First run, on `1e79324` (before the review fixes): `pnpm verify` exit 0, no test passed on retry.
**Size-limit (gzipped, budget 300 kB), first run:** `/drop/live` 265.90 kB (F06b 265.47, +0.43), `/` 257.53 kB (F06b
257.33, +0.20), the other routes +0.2 kB: the panel's Tailwind classes in the shared stylesheet and the inert slot in a
live build (review P1, P2) — against the spec's "size-limit unchanged". Fixed in `81e7e61`; the final run's figures are
below.

**Final run, after the review fixes (`81e7e61`):** `pnpm verify` exit 0, no test passed on retry. Root tests 118;
Playwright live 14, static 230 (incl. `e2e/live-demo.spec.ts` 5), dev 2, stories 234.
**Size-limit (gzipped, budget 300 kB), final:** `/drop/live` 265.53 kB (F06b 265.47: +0.06, the slot's empty client
reference), `/` 257.31 kB (F06b 257.33), `/drop` 265.27 kB, `/welcome` 248.21 kB, other routes 244.21–244.37 kB (as at
F06b). The panel's CSS and code are out of the live build; 60 bytes on `/drop/live` remain (see Deviations).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | pass | `e2e/live-demo.spec.ts` (mock build, 5 passed): "every room state from the panel…" (14 rooms, the room shows each, the mock agrees), "a bid after choosing a state is answered as chosen…" (not-yet first bid + C1, outbid, free-bid, Accepted → leading), "every next-bid answer…" (12 codes, no answer ×2 same key, lost → replayed 201 same key, slow 429 → 201 same key 3 s later, cleared by a room or another answer), "every event…" (bid, phase, silence → C10 → the room back, closed and cancelled → the result); `align.test.ts` (32: every room's REST state and bid answer against the mock's handlers); `panel.test.tsx` (16); `fake-live-server.test.ts` › CORS |
| 2 | pass | live build: `api mode (live) OK` with `__dropLiveDemo__` in `MOCK_MARKERS`; mock build: `api mode (mock) OK: … the demo panel` (the marker proven to survive); `api-mode.test.mjs` › "the demo panel (F06e)…"; `eslint.test.ts` › "the live room's demo panel only in mock mode (F06e)" (5); size-limit back to F06b's figures (final run) |
| 3 | pass | `e2e/live-demo.test.ts` (2: the CLI as a process sets *outbid* and pushes bid 313 on its own fake server; usage on an unknown state); `demo.test.ts` › "the CLI's defaults send the seqs it sent before F06e" |
| 4 | pass | `e2e/live-demo.spec.ts` › "collapsed, the pill never covers the bid button or its toast at 360 × 800 (AC 4)" (5 rooms + the toast, pill ≥ 48 px); screens `live-demo-collapsed-{am,en}` |

## Tests proven
Each broken once, its test seen failing, then restored.
- `packages/live/src/testing/demo.test.ts` › "the CLI's defaults send the seqs it sent before F06e" — `bid`'s CLI seq
  312 → 313 (red); › "%s: contract messages at the room's seq" — `bid` sent at the room's seq instead of seq + 1 (red).
- `e2e/live-demo.test.ts` › "sets a room…, then pushes an event" — the CLI's events sent at seq 313 + 1 (red: bid 314).
- `e2e/fake-live-server.test.ts` › "a page on this machine may use /control (CORS…)" — red before the change (404);
  then with the Origin check skipped (red: evil.example preflight 204).
- `apps/miniapp/src/lib/live-demo/align.test.ts` — the snapshot's feed not copied (7 red: the 201's seq); free bids and
  the leader not taken from `you` (15 red).
- `apps/miniapp/src/lib/live-demo/panel.test.tsx` — the room's seq not advanced by a pushed bid (events test red); one
  `bid:NETWORK` instead of two (answers test red); silence without re-aligning the mock (silence test red); "used"
  read from `every` instead of `some` (used test red).
- `packages/config/eslint.test.ts` › "the live room's demo panel only in mock mode (F06e)" — red before the rules (8).
- `scripts/api-mode.test.mjs` › "the demo panel (F06e): its marker in a live build fails it, and a mock build must have
  it" — red before the marker (2).
- `e2e/live-demo.spec.ts` › "a bid after choosing a state is answered as chosen…" and "collapsed, the pill never
  covers…" — a mock build without the mock alignment and with the pill at `bottom-24` (both red: no "Bid #1 placed.",
  pill over the bid button); sources restored, rebuilt.
- `panel.test.tsx` › "a room never goes back in seq" (and the silence test) — `after` not passed (2 red).
- `packages/live/src/testing/demo.test.ts` › "after: a room's seqs start above…" — new with the change (green); the
  e2e "every room state" failed on the seq rule before it (the not-yet `you` ignored after leading).
- After review (each fix undone once, its test red, restored; `apps/miniapp` `src/lib/live-demo`, 43 tests):
  - "a refusal…, and the room stays as it was" — the revert to the page's room skipped (Q1, L3: 2 red).
  - "a fake server that doesn't answer is named…" — the fetch error rethrown raw (Q2: red).
  - "silence keeps the armed answer…" — no re-arm after silence (Q3: red).
  - "ON_BREAK: the server's /me says so too…" — `/me.breakUntil` not set (C3: red).
  - "someone's bid waits until a placed bid… (push Accepted first)" — the check off (L4: red).
  - `align.test.ts` "events move the mock…" + the panel's events test — `closed` back to CLOSED (C1: 2 red).
  - "a room: the mock reset and aligned to it first…" — the fake server's reset before the alignment (Q4: 2 red).
  - "collapsed: one pill…" — a Tailwind class back on the pill (P1: red).
  - `eslint.test.ts` › "…nor from a sibling folder (../live-demo), and no import() with a computed path…" — red before
    the fence was widened (SEC1, Q9).

## Screens
No frame (dev tooling). The live room's own screens (F06a/F06b) are unchanged: `openRoom` turns the panel off.

| Frame | State | am | en | Matches |
|---|---|---|---|---|
| — | panel collapsed over C5 outbid | `live-demo-collapsed-am.png` | `live-demo-collapsed-en.png` | the pill at the right edge, 208 px down, clear of the bid bar; en clear of the feed's times; am (taller header) grazes the leader card's "bids" label |
| — | panel open | `live-demo-open-am.png` | `live-demo-open-en.png` | the panel over the room, English in both (plan) |

## Review findings
One review pass, run while the first gate ran (on `1e79324`); all six PASS, no BLOCKER or MAJOR. Fixed in `81e7e61`,
each proven by its test (above); the fixes were **not re-reviewed** (the user's standing rule).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| P1 | perf-budget | MINOR | the panel's one-off Tailwind classes in every route's stylesheet | fixed in `81e7e61`: styled inline, `@source not` its folder; size-limit back (final run) |
| P2 | perf-budget | MINOR | the inert slot's JS in a live build | fixed in `81e7e61`: `LiveDemoSlot` is `() => null` in a live build |
| SEC1 | security (+ quality Q9) | MINOR | lint misses `../live-demo/*` and computed `import()`; only panel.tsx carries the marker | fixed in `81e7e61`: `**/live-demo/*`, computed `import()` refused, `DEMO_MARKER` in demo.ts' errors |
| SEC2 | security | MINOR | any loopback port's page may drive `/control` | rejected: the plan's D7, approved; local dev tooling only, Host check first |
| S1 | spec-verifier | MINOR | the plan didn't describe the `after` seq shift | fixed in `81e7e61`: plan D10 (and D11 for the review fixes) |
| S2 | spec-verifier | MINOR | two AC→tests rows credited the e2e with `align.test.ts`' checks | fixed in `81e7e61`: rows corrected |
| Q1 | quality (+ live L3) | MINOR | a failed room change left the panel and mock on a room the page never got | fixed in `81e7e61` |
| Q2 | quality | MINOR | "Failed to fetch" when the fake server is down | fixed in `81e7e61`: names 127.0.0.1:4175 and `pnpm fake-live` |
| Q3 | quality | MINOR | silence cleared the armed answer | fixed in `81e7e61`: kept |
| Q4 | quality | MINOR | "mock first" order not asserted | fixed in `81e7e61` |
| Q5 | quality | MINOR | `clearScenarios` without a room unproven | fixed in `81e7e61`: e2e FEE_CHANGED → Placed → 201 |
| Q6 | quality | MINOR | e2e sleeps `healthyAfterMs` per room | follow-up: needs an observable (the fake server's connection age); the constant is imported, not copied |
| Q7 | quality | MINOR | open screenshot without waiting for the dialog | fixed in `81e7e61` |
| Q8 | quality | MINOR | `DEMO_EVENT_CLI_SEQ` comment read as sent seqs | fixed in `81e7e61` |
| Q10 | quality | MINOR | test hygiene (phase by class, a repeated assert, the off key copied) | partly: the repeat removed; the phase class is F06a's own e2e check; the off key left (follow-up) |
| L1 | live-clock | MINOR | after a push, a reconnect the panel didn't cause brings back the room as chosen (old seqs; after Accepted the `you` is ignored) | follow-up (fold pushes into the reply); the panel says "choose it again" |
| L2 | live-clock | MINOR | the panel's seq memory per mount, not per page | fixed in `81e7e61`: per mock (the page's life) |
| L4 | live-clock (+ contract note) | MINOR | "Someone bids" after an un-echoed 201 reused its seq | fixed in `81e7e61`: refused until Accepted is pushed |
| L5 | live-clock | MINOR | after silence only the mock was checked | fixed in `81e7e61`: Abel_77 gone from the page |
| C1 | contract | MINOR | `closed` set the mock's drop to CLOSED (reserved) | fixed in `81e7e61`: AWARDED / NO_WINNER |
| C2 | contract | MINOR | `cancelled` doesn't refund the mock's balance | follow-up (a refund ledger row); the panel says so |
| C3 | contract | MINOR | ON_BREAK without `/me.breakUntil` | fixed in `81e7e61` |
| C4 | contract | MINOR | the *ended* room's mock answers 201 (no clock rule) | rejected: the room sends nothing at 0:00 (F06b); the mock's missing clock rule predates F06e |

Notes: contract-keeper — no contract request needed; drift vs drop-backend is main's (the 0.10.0 sync PR).
Security — CORS refuses other sites, `null`, look-alike hosts; Host check first. Live-clock — nothing that ships
changed (no diff in `features/live`, `lib/live.tsx`, `packages/live/src` outside `testing/`).

## Gaps
- The review fixes weren't re-reviewed (one pass, the user's rule); each is proven by a test.
- A reconnect the panel didn't cause (tab hidden 30 s, network, a fake-server restart) brings back the room as first
  chosen, and after a push its `you` can be ignored (L1): choose the room again. A page reload resets the mock to the
  fixtures while the fake server keeps the room: choose it again.
- The mock has no clock or limit rules (C4, daily/monthly): the room's own state blocks those taps.
- Playwright needs the current fake live server: a `pnpm dev` started before F06e holds :4175 with the old code (no
  CORS) and Playwright reuses it. Restart `pnpm dev` after pulling.

## What changed
- A "Demo" pill on `/drop/live` in mock mode: 14 room states, 7 events and the next bid's answer (12 codes, no answer,
  lost, slow), with the browser mock kept in step so a bid is answered as the room's server would.
- The room states and events in one module (`@drop/live/testing` `demoRoom`/`demoEvent`), shared with the CLI.
- The fake live server's `/control` answers this machine's pages (CORS).
- Never in a live build: lint fence, the marker checked both ways, the slot `() => null`, the panel's CSS left out.

## Deviations from the design
None (no frame). The spec's "size-limit unchanged for the live build": every route as at F06b except `/drop/live`, +0.06
kB (the slot's client reference, a `() => null` in a live build; removing it would mean rendering the slot from the
room's own module, which the spec puts out of scope). Additions to the plan while implementing: D10 (rooms above the last seq), the room's own screenshots
without the pill (`sessionStorage["drop.mocks.demo"] = "off"`), `MockControls.liveScope`.

## Contract requests
None.

## Follow-ups
- Keep the fake server's reply in step after pushes (fold them into the room), so any reconnect returns the room as it
  now is (L1).
- Refund the mock's balance on `cancelled` (C2); clock and limit rules in the mock's bid handler (C4).
- Replace the e2e's fixed `healthyAfterMs` wait with an observable (Q6); share the panel's off key with e2e (Q10).
- Optional: echo a placed bid to the room automatically (D5, declined for now).
