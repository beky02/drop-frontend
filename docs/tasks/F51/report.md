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
| bids.test "receipt ids are unique across drops" (C1, M1, L1, Q1) | the id from the drop id's shared prefix | red |
| bids.test "a fixture's bids below its log window…" (C2, M2, L2, Q2, Q3) | fill times before the start; then fills inside the window | red, both |
| bids.test "a cancelled drop…" (the whole not-registered answer; C3, M3, Q4) | only `bids: []` on a registered answer | red |
| bid-log.test "an API before 0.13.31…" waiting on `/me`'s answer (Q5) | a fallback by handle | red |
| smoke "F51: the account's receipts on drop-backend…" | a live build whose bid log never marks (you) | red: the receipts' rows expected, none had (you) |
| smoke "F34c: I5 Help…" (the sheet's count and the replay with the receipts' `bidIds`) | a live build whose report sends no receipts | red: "3 bids attached" never shown |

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
| the smoke on drop-backend (after F49; `DEV_TLS=1`, `make seed-drop`, `DROP_PORT_BASE=4173`, no `--grep-invert`) | PASS: 31 passed, 3 skipped (the admin-token steps); F51's receipts step (3 for 3 bids, spend = entry + fees, (you) on their rows) and F34c (the replay with the receipts' ids is the stored 201) |

## Final verify (HEAD 55a29d1a, main cd53934f merged with F49, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test |
| `pnpm check` | turbo 30/30 (miniapp 1,908), root 251, i18n, generated types, format, static export |
| size-limit | PASS: largest `/drop/live` 284.70, `/drop` 284.40 kB gzipped (limit 290) |
| Playwright | live 67, static 967, dev 2 |
| the smoke on drop-backend | PASS: 31, 3 admin-token skips (F34c included) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: VERSION 0.13.31; `--check` clean; `pnpm check` green | MET | 5a0530ba; in sync with drop-backend 0ff8aea; the marks test pins B23b's marks gone |
| 2: a test per reader (bid log, report, the room's refetch), each seen failing first; the FREE_TOKEN case | MET | bid-log.test (3), help.test (2 new + the older-API one), room-bid.test (1), bids.test (the mock's receipts); each red under its break |
| 3: the smoke step passes on drop-backend | MET | the full smoke green with F34c; each new check red on its broken live build (Tests proven) |
| 4: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below (main with F49 merged); the panel: contract-keeper, money, live-clock, quality, spec all PASS |

## Review findings
Panel: contract-keeper, money, live-clock, quality, spec: all PASS, no BLOCKER or MAJOR. Several found the same mock issues; one row each. The MINOR fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract-keeper (money M1, live-clock L1, quality Q1) | MINOR | receipt ids built from the drop id's prefix, which every fixture shares: the same seq, the same id in two drops | fixed in 23c6d335: the id's last 12 hex digits; a cross-drop test |
| C2 | contract-keeper (money M2, live-clock L2, quality Q2, Q3) | MINOR | the fill: times before the drop's start; a clamp to seq 1 could repeat ids or mark another's row; fills above a logged number broke oldest-first; nothing pinned the window | fixed in 23c6d335: only free seqs below the log, only numbers below her lowest logged, after the start; tests for numbers, order and no other's seq |
| C3 | contract-keeper (money M3, quality Q4) | MINOR | a cancelled drop answered registered with old counts and `bids: []` | fixed in 23c6d335: not registered, zero counts (B22b), no app test moved |
| C4 | contract-keeper | MINOR | the help test's cancelled stub was a shape the contract rules out | fixed in 4894083b |
| M4 | money | MINOR | test stubs' `spentSantim` counted fees a FREE_TOKEN receipt never paid | fixed in 4894083b: entry + BALANCE fees |
| Q5 | quality | MINOR | the older-API absence waited for `/me` to be asked, then slept | fixed in 4894083b: waits for the answer in the cache (red with a handle fallback) |
| Q6 | quality | MINOR | the bid counter was dead | fixed in 23c6d335 |
| Q7 | quality | MINOR | `meWith` untyped | fixed in 4894083b |
| L4 | live-clock (quality Q8) | MINOR | the room test's title claimed more than it checks | fixed in 4894083b: the title says what it pins |
| S1 | spec | MINOR | the spec still named My drops and the "ahead" read | fixed in 4894083b: frames, AC 2 and scope 3 record the plan's decisions |
| S2 | spec | MINOR | the plan claimed a "last 10" proof no test makes | fixed in 4894083b: the row says what's proven (the limit is the contract's `maxItems`) |
| L3 | live-clock | MINOR | Help builds the report from a cached `/me` while its mount refetch runs; a send inside that round trip can miss the newest receipt | follow-up: treat the receipts as ready once fetched after mount |

Notes:
- live-clock: the decision against the "ahead" read holds (no consumer in the room; it would risk loops on an older API or a cancel).
- money: the fixtures' spend equals entry + BALANCE fees for every sample drop (worked).
- contract-keeper: no contract request needed; a cancelled drop's `bidId`s for reports stay out of scope.

## Gaps
- **Help after a bid the room never confirmed** (L3): the report can carry the cached receipts for one round trip.

## What changed
- Contract 0.13.31: the player's own receipts on `GET /drops/{id}/me`.
- The bid log's "(you)" and Report a problem's bids are pinned to the server's receipts (FREE_TOKEN and cancelled cases included); the room's own 201 reads `/me` again.
- The mock's receipts are the 201s' own, `bidsUsed` of them, and a cancelled drop answers not registered.
- Request 017 synced.

## Deviations from the design
None (no UI change).

## Contract requests
None.

## Follow-ups
- Help: wait for `/me` fetched after mount before quoting receipts (L3).
