# F51 — report (sync 0.13.31: the player's own bid receipts)

## Review brief
- **The sync** (5a0530ba, generated only): contracts 0.13.30 → 0.13.31 from drop-backend main 0ff8aea, whose contracts are daffd9f's (B23b). `MyDropState.bids` is required; B23b's marks go. The fallout is in e8707f16: test literals with their receipts, the mock's not-registered `bids: []`, and the marks test pinning B23b's marks gone.
- **The readers already read `bids`** (F31a, F10d); F51 pins them, each test seen failing first:
  - the bid log's "(you)" is exactly the receipts' seqs, never by handle, a FREE_TOKEN receipt too, and none from an API before 0.13.31 (7a521936);
  - Report a problem quotes the last 10 receipts' ids, a FREE_TOKEN one too; a cancelled drop's `[]` sends the drop alone (2e922fa3);
  - the room reads `/me` again after its own 201 (use-bid's invalidation, eda0fbfa).
- **The mock** (5f787f78):
  - one receipt id per drop and seq, the same in the 201 and in `/me`;
  - the ladder's fee (no `?? 0`, `minimum: 1`);
  - `bidsUsed` receipts, filled below a fixture's log window, so no visible row is marked;
  - none for a cancelled drop.
- **Decisions** (plan):
  - My drops isn't a reader (the lead).
  - No "you.bidsUsed ahead" read in the room: nothing there draws receipts, and the readers read `/me` fresh on open.
- **Request 017:** synced (e86825f0).
- **Not done yet:** the smoke step (scope 6) and F34c's replay with the receipts' ids. Both wait for lane B's F49 (the smoke), the PM's order.
- **Risk:** money (only the server's ids quoted; FREE_TOKEN not spent), live (no new refetch loop), contract (the mock's receipts).

## Tests proven
| test | what was broken | result |
|---|---|---|
| bids.test "the 201's receipt is /me's own…" | the mock before: a counter id in the 201, a seq id in `/me`; then the log window's missing bids | red (id mismatch; then length 2 of 5) |
| bids.test "a cancelled drop: no receipts…" | the mock before | red |
| bid-log.test "(you) on exactly the receipts' seqs, never by handle" and "a FREE_TOKEN receipt…" | "(you)" by handle | red, both |
| bid-log.test "an API before 0.13.31 (no `bids`): no row says (you)" | a fallback by handle when `bids` is missing | red |
| help.test "no receipts (a cancelled drop…): the drop goes alone" | `[]` sent as `bidIds: []` | red |
| help.test "a FREE_TOKEN receipt… its id goes" | FREE_TOKEN receipts left out | red |
| room-bid.test "after its own 201 the room reads /me again…" | `/me` dropped from use-bid's invalidation | red |

## Self-review
- **Server is right:** no receipt is made locally; the room's 201 refetches `/me`; the report quotes the server's ids only.
- **Money:** a FREE_TOKEN receipt is never counted as spent (no reader sums fees); the report's ids are the receipts', at most 10.
- **Live, clock:** no new timer or refetch loop.
- **Idempotency:** unchanged (the report's key per send, the bid's per tap).
- **New values:** `bids` is read only by the bid log and the report.
- **Async tests:** each waits for its rows, the report's line, or the mock's log after the 201; the older-API absence waits for `/me` to have been asked.
- **Static export, boundaries, privacy, copy:** unchanged; no copy.
- **Docs:** the plan's Files and AC→tests match.

## Automated gate (lean, HEAD e86825f0)
| check | result |
|---|---|
| `pnpm check` | turbo 30/30 (api 1,708, miniapp 1,908), root 251, i18n, generated types, format, static export |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.70, `/drop` 284.40 kB gzipped (limit 290) |
| `pnpm build:mock` + e2e (bid-log, info, live-room, acceptance) | PASS, 112 |
| the smoke on drop-backend | waits for lane B's F49 (the PM's order) |
