# F25b plan: drops paging, the sim's five phases and postpone, the owner's two Help points

> **auto-approved** (chain and lane mode, lane B, the PM, 29 Nov 2026). One lean task: one panel, one verify. The
> spec dates from 27 Nov: only what main 692e86a lacks is built (the lead's scope, 29 Nov 2026).

## Understanding
Home, Drops, Me and the wallet read each drop list's first page only (20 per status): `GET /drops` pages, and the list
query must read every page (the cursor passed back with the same status). The dev sim ("Run a drop") still plays four
phases with a 6 s reset and a hard stop, and can't postpone; the fake live drop (`liveStory`) has four phases while the
REST fixture has five, and the bids mock works out a bid's deadline by hand. The owner also asked for two Help changes
from F34c: the first answer quotes the drop's own figures when Help is opened from one, and the demo-money answer names
the chip exactly. F25a's remainder is all on main: it is marked superseded with the evidence.

## Doc conflicts and decisions
- **D1 Already on main (no work):** the bid log's `order`/`beforeSeq`/`afterSeq` and its 422 mixes (F23b,
  `bids.test.ts`); the postponed waiting room's e2e (`e2e/wait-room.ts` pushes `story.postponed` with a new start);
  `PHASE_KEYS` is gone (F28a names phases by kind; `phase-line.test.tsx` covers LAST and its banner); the REST fixture's
  five phases (`PHASES_V2`).
- **D2 Paging:** `dropsQuery` reads every page, `nextCursor` back as `cursor` with the same `status`, items kept once by
  id (a drop that moves between pages while reading isn't counted twice), and stops at 10 pages (200 drops) or at a
  cursor it has seen (a bad server can't loop it). The answer keeps its shape (`items`, `nextCursor: null`), so the
  five callers don't change. The mock pages by 20 with an opaque cursor tied to its status; a cursor from another
  status or a malformed one is 422 VALIDATION (the contract).
- **D3 The sim's fast drop:** five phases with kinds, resets never increasing and at least 10 s, the last LAST at 0:10
  (`withKinds` names them); no hard stop (`maxDurationS: null`, the V2 rule). **Postpone** (scheduled only): the start
  moves on by the lead time, the mock drop keeps SCHEDULED with `startAt` new and `postponedFromStartAt` the first start,
  and WS `postponed` goes out with both (B25's shape; `packages/live` already reads it as `moved`). A panel button.
- **D4 The fake live drop (live-clock L4):** `SAMPLE_PHASES` and `liveStory` get the fifth phase, LAST 0:10 from 3600 s,
  as the REST fixture; the bids mock's `deadlineAfterBid` calls core-ts `newDeadline` (the boundaries allow `api` →
  `core-ts`; `packages/api/package.json` gets the workspace dependency).
- **D5 Help from a drop (the owner, via the PM):** the first answer quotes that drop's own entry fee and max
  (`GET /drops/by-code`'s `DropDetail`: one drop's numbers in one line; **confirmed by the PM, 29 Nov 2026**: the line
  names the opened drop's worst case), else the default drop's; a free drop hides the question (F34c's rule); the answer waits for the drop's read (no default first,
  then a swap).
- **D6 The demo-money answer:** "Report a problem and choose “My balance or a payment”, or call us. The DROP team can add
  more."; am with the chip's own am pasted by script (`help.cat.PAYMENT`), native-review draft.
- **D7 F25a superseded** (the PM): the join tick (F27a), limits/break FLAG_OFF (F34c), Me's limits row, the join meter,
  the live room's states and `/me/limits`' redirect (each tested both ways on main); its Settings e2e targets a deleted
  screen; no config preset is needed (`e2e/settings.ts` and `e2e/live-demo.spec.ts` turn safer play on).
- **Spec fixes (the lead):** `owns` drops `live-room-screen.tsx` and `e2e/wait-room.spec.ts`; adds the panel, Help's
  files and messages, the drops query test; `touches_money` true (Help quotes max spend); ACs rewritten (below).

## Design
- `packages/api/src/queries/drops.ts`: `dropsQuery`'s `queryFn` loops pages (D2). Test in `drops.test.ts`.
- `packages/api/src/mocks/areas/drops/handlers.ts`: `GET /drops` pages by 20 (`cursor` = `<status>:<offset>`, plain and opaque to the app),
  422 for a foreign or malformed cursor. Tests in `areas/drops` (> 20 drops: every item once across pages; 422).
- `apps/miniapp/src/lib/live-demo/sim.ts`: `SIM_PHASES.fast` five phases; `FAST_MAX_DURATION_S` → null; `postpone()`
  on `SimulatedDrop` (state `startAt` updated; the start timer rescheduled; `postponed` sent through the fake live
  control). `panel.tsx`: a "Postpone" button while scheduled (the panel is a dev tool in English, as its other controls).
- `packages/live/src/testing/samples.ts`: the fifth phase; the lobby's kinds include LAST.
- `packages/api/src/mocks/areas/bids/store.ts`: `deadlineAfterBid` through `newDeadline`.
- Help: `use-report-drop.ts` carries the drop's `entryFeeSantim` and `maxSpendSantim`; `help-screen.tsx`'s questions
  read them over `defaultDrop`; `help/{en,am}.json` a.6.
- No new query key, no new copy key, no idempotency change.

## Screens and states
No frame: the demo panel's button and Help's existing states. Help's `help-default`/`help-filled` e2e shots are re-taken
(the a.6 line, the drop's figures in the open answer of `help-filled`).

## Files
- `packages/api/src/queries/drops.ts`, `drops.test.ts`; `packages/api/src/mocks/areas/drops/{handlers.ts,*.test.ts}`.
- `packages/api/src/mocks/areas/bids/store.ts` (+ test); `packages/api/package.json`, `pnpm-lock.yaml` (the workspace dep).
- `packages/live/src/testing/samples.ts`; tests that count four phases, if any.
- `apps/miniapp/src/lib/live-demo/{sim.ts,sim.test.ts,panel.tsx,panel.test.tsx}`.
- `apps/miniapp/src/features/help/{help-screen.tsx,use-report-drop.ts,help.test.tsx}`, `packages/i18n/src/messages/help/*`.
- `docs/tasks/F25b/**`, `docs/tasks/F25a/spec.md` (status superseded, the evidence).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `drops.test.ts` "dropsQuery reads every page …"; `areas/drops` "GET /drops pages by 20 …", "a cursor from another status is 422" | paging, no item twice, 422 |
| 2 | `sim.test.ts` "the fast drop runs through five phases to LAST and ends on the clock"; "Postpone keeps it SCHEDULED, moves the start, sends postponed" | the sim |
| 3 | `bids` store test "deadlineAfterBid past 3600 s is LAST's 0:10 (core-ts)"; samples' five phases | L4 |
| 4 | `help.test.tsx` "from a drop the first answer quotes that drop's entry and max; without one the default's"; "the demo answer names the chip" | Help |
| 5 | the lean gate, the panel, the final verify | — |

## Risks
- **Live/clock:** the fifth phase only acts past 3600 s of story time; tests counting four phases are updated, not
  weakened. `newDeadline` throws at or after the deadline: the mock's caller refuses TOO_LATE first.
- **Paging in live mode:** the page cap and the repeated-cursor stop; the same shape for callers.
- **Money:** Help's figures from the server only (`formatEtb`), waiting for the drop's read.
- **Bundle:** the query loop is a few lines; the mock code isn't in the live build.

## Out of scope
The bid log (on main), the waiting room's postponed e2e (on main), the busy-503 helper, the inbox cursor, F34c Q4's fake
timers (not these tests' risk).

## Sub-tasks
None (M, ~1.5–2 h; the sim moves to an F25c only if this runs past 2 h).
