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
