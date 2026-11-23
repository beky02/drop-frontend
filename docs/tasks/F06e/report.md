# F06e — Live room demo panel in pnpm dev — report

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
