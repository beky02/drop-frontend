# F51 — plan (auto-approved, lane A, chain mode)

## Understanding
drop-backend 0.13.31 (B23b) serves `MyDropState.bids`: the player's own receipts on `GET /drops/{id}/me`. They come oldest first, at most 10, as each 201 gave them, and are `[]` when not registered (a cancel's refund included).
- **The app already reads `bids` optionally where it matters:**
  - the bid log's "(you)";
  - Report a problem's `bidIds`, with F10d's "drop attached" fallback when there are none.
- **The room's own bids** already refetch `/me` (use-bid's `onSettled`).
- **What F51 does:**
  - syncs;
  - pins those readers with tests seen failing first, the FREE_TOKEN and cancelled cases included;
  - makes the mock's receipts the 201s' own;
  - adds the smoke steps once lane B's F49 is merged.

## Doc conflicts and decisions
- **The sync:** drop-backend main is 0ff8aea (board only after daffd9f); its contracts are daffd9f's (0.13.31). Committed alone (5a0530ba). The fallout is in e8707f16.
- **Spec fixes (the lead, at the plan):**
  - My drops isn't a reader: it reads `GET /me/drops`'s `mine` and the live `you`. It is dropped from the owns and AC 2.
  - The owns gain `scripts/sync-contracts.test.mjs`, `features/join/joined-screen.test.tsx`, `e2e/info.spec.ts` (Help's e2e) and `e2e/bid-log.ts`.
- **The room (scope 3):** nothing in the room draws receipts; its "(you)" in the feed matches the handle.
  - After its own 201 or 409, use-bid already invalidates `/me`. A test now pins it, seen failing first.
  - **No "you.bidsUsed ahead" read is added:** nothing on screen during the room would use it. The two readers (the bid log and Help) read `/me` fresh whenever they open (staleTime 0), so a bid from another phone shows there.
  - Told to the PM.
- **FREE_TOKEN** (test data from before 0.13.2, no money moved): no reader adds up receipt fees.
  - The rule pinned: such a receipt is still the user's own bid ("(you)") and still a `bidId` to quote.
  - Only the smoke's `spentSantim` check leaves it out, as the contract says.
- **A cancelled drop:** `bids` is `[]`, so the report sends `dropId` alone, quoting the wallet's per-bid reference as today. The mock serves `bids: []` for a cancelled drop.
  - The mock answering "not registered, zero counts" there (B22b's rule) may ripple into the wait and live rooms: backlog.
- **While an API without 0.13.31 answers,** a `MyDropState` without `bids` keeps F10d's fallback: no "(you)", and the drop attached. Already so, and already tested.
- **The smoke** waits for lane B's F49:
  - F34c's replay gets the receipts' `bidIds`;
  - the receipts step is scope 6.
  - Until then lanes run with `--grep-invert F34c` (the PM).
- **Taken from the backlog:**
  - §3's F51 sync row;
  - §2's request 017 wait;
  - F50's follow-up on F34c.
- **Left in the backlog:**
  - §1's F31b and F12e re-review rows;
  - F34c's other follow-ups;
  - F10b's bid-log speed;
  - the mock's cancelled "not registered".

## Design
- **Readers:**
  - `features/bid-log/bid-log-screen.tsx`: "(you)" on the receipts' seqs. Comment updated; logic unchanged.
  - `features/help/use-report-drop.ts`: `bidIds` from the last 10 receipts; none → the drop attached. Comments updated; logic unchanged.
- **Room:** `features/live/use-bid.ts`'s `onSettled` invalidation of `["drop", id, "me"]`, pinned by a test.
- **Mock** (`packages/api/src/mocks/areas/{bids,join}`):
  - one receipt id per bid (the drop's id prefix and the seq), the same in the 201 and in `/me`;
  - each receipt's fee is the ladder's (no `?? 0`: `minimum: 1`);
  - a cancelled drop's `bids` is `[]`.
- **Smoke** (after F49): F34c's replay with the receipts' ids. The receipts step checks:
  - count, `bidNumber`, fees from the ladder;
  - `spentSantim` = entry + BALANCE fees;
  - "(you)" on exactly those rows;
  - the report sheet's count.
- `docs/contract-requests/017-…`: status synced.
- No new copy, no new API call.

## Screens and states
None new (no UI change). The e2e that draw the bid log and Help run as before.

## Files
- `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`: the sync.
- `scripts/sync-contracts.test.mjs`, the MyDropState literals in tests: the fallout.
- `packages/api/src/mocks/areas/{bids/handlers,join/store}.ts` (+ tests): the receipts' ids, fees, cancelled.
- `apps/miniapp/src/features/bid-log/**` (comment, tests), `apps/miniapp/src/features/help/**` (comments, tests), `apps/miniapp/src/features/live/**` (the room's refetch test).
- `e2e/live-backend.smoke.ts` (after F49).
- `docs/contract-requests/017-my-bid-receipts-and-ended-at.md`: synced.
- `docs/tasks/F51/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | VERSION 0.13.31; `--check`; `pnpm check` (the marks test) | the sync |
| 2 (bid log) | bid-log test: "(you)" on exactly the receipts' seqs; a FREE_TOKEN receipt too; none without `bids` | red with "(you)" from another source |
| 2 (report) | help test: the last 10 receipts' ids; a FREE_TOKEN receipt's id; a cancelled drop (`[]`) sends the drop alone | red with `[]` sent as `bidIds` and with FREE_TOKEN ids left out (the 10-receipt limit is the contract's `maxItems`; no test sends 11: review S2) |
| 2 (room) | room test: after the room's own 201, `/me` is read again (its receipts) | red without use-bid's invalidation |
| 2 (mock) | the 201's `bidId` is `/me`'s receipt id; fees ≥ 1; a cancelled drop's `bids` `[]` | red before |
| 3 | the smoke step on drop-backend (after F49) | — |
| 4 | `pnpm verify`; contract-keeper, money, live-clock, quality, spec | — |

## Risks
- **Money:** the report quotes only the server's receipt ids; no receipt is invented; FREE_TOKEN never counted as spent.
- **Live:** no new refetch loop (none added); use-bid's invalidation is pinned.
- **Contract:** the mocks inside the schema (`minimum: 1`, `[]` when not registered or cancelled).

## Out of scope
- A cancelled drop's `bidId`s (a new request through the PM).
- The "ahead" read.
- The mock's cancelled "not registered".
- Speed work; copy.

## Sub-tasks
None.
