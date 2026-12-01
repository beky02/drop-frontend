# F54 plan: sync 0.13.32 (drop-backend B25 part 1), postponed drops on the server

auto-approved (chain + lane mode, lane B; the PM, 1 Dec 2026: "Run `/task F54 auto`"). Branch `task/F54-sync-0-13-32`
from local main 8097feb. Scoped by the PM's message and the spec (no project-lead scope: in lane mode the PM keeps the
board). The owner's four answers at B25's gate are in the spec.

## Understanding
drop-backend now serves the two-admin postpone. A moved drop stays SCHEDULED with a new `startAt` and its first start
in `postponedFromStartAt`, and the WS `postponed` carries both. Without them, `postponed` is the funding gate's stop
and refund (until B25a). The mini-app's readers were built against the mock in V2: the cards, Detail, the join sheet,
the waiting room, My drops and H3. So this task syncs the contract, proves each reader with a test (filling the gaps),
and proves the whole move on drop-backend in the smoke.

## Doc conflicts and decisions
- **D1 The sync (done, c0f241e):** the marks keep only `AdminPhase.kind` (B26c). The gate test's operation and WS
  property cases read synthetic marks, and the marks test pins none left (d6ee866). The mock's summary always sends
  `postponedFromStartAt` (null unless moved).
- **D2 The readers already exist** (an audit, 1 Dec):
  - **Covered, each to be proven red now:** the waiting room (`wait-room.test.tsx` "postponed (F29b AC4)", screens
    `wait-postponed` and `conn-wait-moved`), My drops ("a moved row", `my-drops-moved`), H3 (`notification-row.test.tsx`,
    the row in `notifications-all`), and the live client's two forms (`client.test.ts` "postponed with a new start
    moves the room's start and ends nothing; without one … it ends the drop").
  - **Gaps, filled here:**
    - the cards: `moved` for a joiner, `movedOpen` for anyone else, a unit test and a screen on Home;
    - Detail: the stage's `movedOpen` for someone not joined and the bar's `noteMoved` for a joiner, unit tests (the
      `detail-moved*` screens exist);
    - the join sheet's "Moved from …": a unit test and a screen.
- **D3 An API before 0.13.32** (scope 4): every reader tests the field for truthiness, so a missing field shows the
  plain view. Detail and the join sheet get one test with the field absent (the mock's Detail passes the db's drop
  through). The cards can't receive an absent field (the mock's summary sends null, as the contract requires), so null
  stands in there (review S1/Q5).
- **D4 Copy:** the approved §8 lines only (`dropCard.moved`, `dropCard.movedOpen`, `dropDetail.movedOpen`,
  `dropDetail.noteMoved`, `join.sheet.moved`, `waitingRoom.moved`, `notifications.moved`). No new copy.
- **D5 The smoke** (scope 6, rewritten after the review's C1/L1/Q1): one step after F44's gate (the room's context).
  - **Its own drop:** upcoming, never moved, at least 32 minutes out, from `make seed-drop MINUTES=45` run beside the
    usual seed. The contract only takes a new start 30 minutes or more away, and the cancel step needs the soon drop.
    The step joins it by API.
  - **The move:** a page in the room's context opens its waiting room, counting to the first start (±3 s). The two dev
    admins postpone it five minutes later (202 PENDING, then 200 with `postponedFromStartAt` = the first start).
  - **The gateway's message:** read on a socket of the account's own: `postponed` with both starts.
  - **Without a reload:** the moved banner, and the countdown at the new start (±3 s), still on the waiting room. The
    balance doesn't move.
  - **Then, read fresh:** Home's card ("Moved to … · your entry carries over…"), Detail's bar note, My drops' row, and
    H3's DROP_POSTPONED row (`rowOf` for the API).
  - **Skips** with its reason without the room's gate, admin tokens (or on a 401), or such a drop.
- **D6 Not here:**
  - `drop-state.test.ts` gaps (the `startAt` form straight in the reducer; the no-`startAt` form outside the room): that
    file isn't in `owns`, so they become a follow-up, and `client.test.ts` covers both forms.
  - Detail's and You're in's re-read on a live `moved` (`drop-detail.tsx`, `joined-screen.tsx`): a follow-up, unless a
    test is quick in the files touched.

## Design
- No app change expected: the readers stand. Mocks: nothing new (tests set a moved drop in the db, as the existing
  ones do).
- Tests:
  - `features/drops`: a card test (joiner, someone else, the field absent);
  - `features/drop`: Detail's stage and bar;
  - `features/join`: the sheet's "Moved from".
- Screens (e2e, inline states as the existing specs do):
  - `home-moved-{en,am}` in `home.spec.ts` (an upcoming card moved, joined);
  - `join-moved-{en,am}` in `detail.spec.ts` (the sheet on a moved drop).
- `e2e/live-backend.smoke.ts`: D5's step.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Home | `/` | a joined upcoming drop moved | the mock db: `postponedFromStartAt` and a later `startAt` | `home-moved-{en,am}` |
| V2Join | `/drop/?code=` + the sheet | the sheet on a moved drop | the same, not joined | `join-moved-{en,am}` |
| V2Detail | `/drop/?code=` | moved, not joined / joined | existing | `detail-moved`, `detail-moved-joined` |
| V2Waiting | `/drop/wait/?code=` | the moved banner, the new countdown | existing | `wait-postponed`, `conn-wait-moved` |
| V2MyDrops | `/me/drops/` | a moved row | existing | `my-drops-moved` |
| V2Notifications | `/me/notifications/` | DROP_POSTPONED row | existing | `notifications-all` |

## Files
- Done: `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts,implemented.test.ts}`,
  `packages/live/src/ws-types.ts`, `scripts/sync-contracts.test.mjs`, `packages/api/src/mocks/areas/drops/handlers.ts`.
- `apps/miniapp/src/features/drops/drops-screen.test.tsx`, `apps/miniapp/src/features/drop/drop-detail.test.tsx`: the
  readers' tests (the join sheet's are in V2 Detail's test, which opens the sheet).
- `e2e/home.spec.ts`, `e2e/detail.spec.ts`: the two screens.
- `e2e/live-backend.smoke.ts`: D5.
- `docs/tasks/F54/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `contracts/VERSION` 0.13.32; `pnpm contract:sync --check` clean; `pnpm check` |
| 2 | each reader's test red then green (D2); the two `postponed` forms' `client.test.ts` test red with each branch broken; the screens in en and am |
| 3 | the smoke's postpone step on drop-backend (`DEV_TLS=1`) |
| 4 | the final `pnpm verify`; the panel: contract-keeper, money, live-clock, quality, spec, design-match |

## Risks
- **Money:** the moved lines say the entry carries over and isn't refunded (approved). Nothing is charged or refunded
  by a move; the smoke checks the account's balance is unchanged.
- **Live:** the new countdown comes from the socket's `postponed`. The smoke checks it on drop-backend without a
  reload. The cancel step's timing grows by the two minutes.
- **The run:** the Mac on power (PM told); tickets (one page in the room's context).

## Out of scope
B25a (the funding gate's removal); the admin console's postpone (V14); new copy; speed work.

## Sub-tasks
None.
