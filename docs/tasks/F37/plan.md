# F37 plan: the clock without a hard stop, synced to contract 0.13.14

**auto-approved** (chain mode, lane B, 28 Nov 2026). The PM's message (28 Nov) sets the sync target: whatever
drop-backend's main has, which is 0.13.13. The owner pre-approved that and B26's golden patch. The lead's size: M,
about 1.5–2 h, no split.

## Understanding
drop-backend has moved from 0.13.9 to 0.13.13, and 0.13.11 regenerated three golden files. There is no hard stop,
five default phases end in Last call (0:10 from 60 min), `new = max(current, now + reset)` and a resume
`now + max(left, reset)` are uncapped. core-ts must match bit for bit in the same PR, so one task carries the sync
and the clock change together; the sync alone turns core-ts' golden tests red. The rest of the delta must not break
anything either:
- 0.13.10: `GET /winners` is served;
- 0.13.12: the ledger's presentation fields;
- 0.13.13: join while live (`joinOpen`, `maxBids`, WS `registered`, NO_BIDS_LEFT).

The mocks, test pins and types must stay honest to these. The screens are already built for them.

## Doc conflicts and decisions
- **D1: the version.** The spec says "B26's 0.13.x patch". The PM's message widens it to drop-backend's main, which
  is 0.13.13 (contracts unchanged since `9f9cacf`; main `b6f3b76` only adds board commits).
  - The commit is `contracts: sync 0.13.13`.
  - The spec's "any other change … beyond types: listed and asked about" now reads "beyond types, test pins and mock
    validity (pre-approved by the PM, 28 Nov)". New behaviour stays out.
  - The spec's title and AC 1 name 0.13.13 (spec edited).
- **D2: `Phase.kind` and `maxDurationS` stay B26b's.** `Phase.kind` is still marked and `DropDetail.maxDurationS`
  is still in the contract (always null later). The spec's fallout line "Phase.kind required, maxDurationS null"
  doesn't apply yet. core-ts' `Phase` gains an optional `kind` (spec), and nothing reads it.
- **D3: AC 4 narrowed.** `rg 'hardStop|maxDurationS' … apps` would match the contract's `DropDetail.maxDurationS` in
  the mocks and in lane A's `lib/live-demo/sim.ts`. That field stays until B26b. AC 4 is read as: no `hardStop`
  anywhere, and no `maxDurationS` input to `newDeadline` (core-ts and its callers).
- **D4: `resume_cases.csv` gets no reader.** core-ts has no resume function, and CLAUDE.md rule 4 names clock,
  phase and fee ladder only. The practice engine (F35) adds one if it needs it. The synced file is unread
  (follow-up row).
- **D5: the hash-chain goldens keep their four phases** (`hash_chain_cases.csv`, `daily_root_cases.csv`
  unchanged). No frontend test reads them.
- **D6: `touches_money: true`.** The ledger mock's references, `maxBids` and the join mock bring in
  money-reviewer, as the PM's panel says.
- **D7: files outside `owns`** (the spec gets these globs; for the PM):
  - `packages/api/src/mocks/**`: the ledger rows' five fields and patterns, `MyDropState.maxBids`,
    `DropSummary.joinOpen` always sent, the winners 503, the Galaxy's phases from the five-phase header;
  - `packages/api/src/implemented.test.ts`, `scripts/sync-contracts.test.mjs`: their marked-operation and
    marked-query cases (the B23 and B24 marks are gone);
  - `packages/live/src/testing/samples.ts`, `packages/live/src/ws-types.test.ts`: `maxBids` on snapshot and you
    (in owns as `packages/live/**`);
  - in `apps/miniapp`:
    - `features/drop/cta.test.ts` and `features/drops/drop-card-action.test.ts`: the "older server without
      `joinOpen`" cases, now a cast;
    - `features/join/joined-screen.test.tsx`: `maxBids` in a typed fixture;
  - **lane A's files** (one line each, type fallout): `lib/live-demo/sim.ts` (`maxBids` in snapshotOf and youOf)
    and `features/live/user-state.test.ts` (`maxBids` in a typed fixture);
  - `e2e/live-backend.smoke.ts`: "Recent winners" is now served (0.13.10). Plus the bid step if the real backend
    allows it (the PM).
- **D8: the join mock's order.** 0.13.13 orders the 409s FLAG_OFF | JOIN_CLOSED | EXCLUDED | ON_BREAK | … and
  answers ALREADY_JOINED before any of them. The mock is checked against that. A difference is fixed only where a
  test pins it, and listed otherwise.
- **D9: the smoke.**
  - drop-backend's API comes up (the PM is starting `make dev`). Once the sync lands, `pnpm smoke` runs.
  - The F26a test's "Recent winners hidden" becomes "shown when the server has a won drop".
  - The bid step is written if the seed has a LIVE drop with `joinOpen` and the demo balance covers it.
  - If the API isn't up by the final verify, the run goes under Gaps.

- **D10: drop-backend moved to 0.13.14 mid-task** (B23e, the share page, `38af5f5`), so the drift check was no
  longer clean against main. The owner's pre-approval is "whatever drop-backend's main has", and AC 1 needs a clean
  check, so a second sync commit stands alone: `contracts: sync 0.13.14`. Its fallout follows the changelog:
  - the share host's page (`GET /share/{code}`) is left out of the mocks' user-facing operations (type and coverage
    filter; the count stays 41; its 404 is HTML);
  - the share mock's `url` is the share page `https://drop.test/d/<code>`, with two tests that pinned the old url
    (`queries.test.ts` and the V1 host `features/drop/detail.test.tsx`).
- **D11: the smoke's bid step** goes through the API: the join while LIVE, `maxBids` and bid 1 at the ladder's first
  fee, one paid bid and its same-key replay. The V2 room is lane A's and still changing. It runs only while a LIVE
  drop is open (`make seed-drop`, B27b, the owner's by-hand target; a seeded live drop lasts about 5 min with no
  bids), and otherwise skips naming that. Home's list step reads every list (V2 Home asks for live first, which is
  empty once the seed's live drop ends).

## Design
- **Commit 1: `contracts: sync 0.13.13`.** `CONTRACTS_SRC=../drop-backend/contracts pnpm contract:sync`, run once:
  contracts/, `schema.d.ts`, `ws-types.ts`, `implemented.gen.ts`. Nothing else.
- **core-ts (`src/clock.ts`):**
  - `hardStop()` goes, with its export and the `index.test.ts` row;
  - `newDeadline(clock & { currentDeadlineMs, phases })` returns `max(current, now + reset)`;
  - `Phase.kind?` is added.
  - `README.md` states the rule.
- **core-ts tests:**
  - `clock.test.ts` parses `# phases=[…] no hard stop; new=max(cur,now+reset)` strictly: no `max_duration_s`, five
    phases, LAST (3600, 10). A changed comment fails, shown with a unit test of the parser.
  - `phase_cases.csv`'s new comment carries the same phases, pinned to clock's.
  - Every golden row runs.
  - Property tests: a bid never shortens; it always gives at least its phase's reset (no cap); in LAST the deadline
    is exactly `max(current, now + 10 s)`, so at most `now + 10 s` whenever the current deadline is.
  - `nextPhaseAt`'s "last phase" case moves to LAST (3600 s).
  - `golden.test.ts` counts clock 15 and phase 11.
- **Mocks:** as D7. `fixtures.test.ts`'s Galaxy builds its phases from the golden header, which already ends in
  LAST: no extra LAST, and no `max_duration_s`.
- **No screen, no copy, no query key, no error mapping changes.** WS `registered` while LIVE and `maxBids` are read
  where they're needed by F28 (lane A); nothing here reads them.

## Screens and states
None (no UI). The live room's and the waiting room's area specs run in the final verify on the sim's five phases
(AC 5).

## Files
- `contracts/**`, `packages/api/src/schema.d.ts`, `packages/live/src/ws-types.ts`,
  `packages/api/src/implemented.gen.ts`: the sync (commit 1).
- `packages/core-ts/src/clock.ts`, `index.ts`, `index.test.ts`, `clock.test.ts`, `test/golden.test.ts`, `README.md`.
- `packages/api/src/mocks/areas/wallet/{fixtures,store}.ts`, `join/store.ts`, `drops/handlers.ts`,
  `winners/operations.ts`, `mocks/fixtures.test.ts`, `mocks/contract.test.ts` (the DEMO pattern).
- `packages/api/src/implemented.test.ts`, `scripts/sync-contracts.test.mjs`.
- `packages/live/src/testing/samples.ts`, `packages/live/src/ws-types.test.ts`.
- `apps/miniapp/src/features/drop/cta.test.ts`, `features/drops/drop-card-action.test.ts`,
  `features/join/joined-screen.test.tsx`, `features/live/user-state.test.ts` (lane A), `lib/live-demo/sim.ts`
  (lane A).
- `e2e/live-backend.smoke.ts`, and any e2e or fake-live test the samples' `maxBids` fixes don't already fix (listed
  as found).
- `docs/tasks/F37/{spec,plan,report}.md`.

- Also touched (review S4), all inside the spec's `owns`:
  - `packages/api/src/mocks/areas/join/{handlers,operations,join.test}.ts` (D8's order; the `maxBids` ladder test);
  - `packages/api/src/mocks/areas/wallet/ledger.test.ts` (new: exact references for rows with no drop);
  - `packages/api/src/mocks/operations.ts`, `packages/api/src/queries.test.ts`,
    `apps/miniapp/src/features/drop/detail.test.tsx` (D10's share page);
  - **lane A's** `apps/miniapp/src/lib/live-demo/align.test.ts` (one line: `maxBids` in the pinned `MyDropState`).
  - `e2e/live-build.spec.ts`: Home now reads `GET /winners` in the live build (0.13.10 served it), so the spec
    answers it as an empty backend, as it does `/drops` (found by the final verify's first run).

## Acceptance criteria → tests
| AC | test | how it proves it |
| --- | --- | --- |
| 1 | the commits `contracts: sync 0.13.13` and `contracts: sync 0.13.14` (each only the synced and generated files); `pnpm contract:sync --check` | clean against drop-backend main (0.13.14) |
| 2 | `clock.test.ts` "clock_cases.csv" (15 rows), "phase_cases.csv" (11 rows), "the parameter comment is read strictly" | every row passes; `golden.test.ts` counts 15 and 11 without the parser; a comment with `max_duration_s=` or four phases throws |
| 3 | `clock.test.ts` properties: "a bid never shortens…", "a bid always gives at least its phase's reset (no cap)", "in Last call the deadline is max(current, now + 10 s)" | seeded random clocks past the old 3 h stop, LAST covered ≥ 50 times |
| 4 | `rg -n 'hardStop' packages apps`; `rg -n 'maxDurationS' packages/core-ts` | nothing outside the generated types (D3) |
| 5 | `pnpm verify` | live-room, wait-room and live-demo specs on the sim's phases |

## Risks
- **Clock (live):** a deadline rule that differs from the server's shows a wrong countdown. That is covered by every
  golden row plus the property tests. Nothing in the app clamps today (F23), so the runtime doesn't change.
- **Money:** the mocks' ledger references and `maxBids` follow the contract's patterns (`mocks/contract.test.ts`
  validates every fixture with ajv). No app amount changes.
- **Cross-lane:** lane A's `sim.ts` and `user-state.test.ts` get one line each, and `samples.ts` changes for every
  live test. The PM was told (28 Nov) to merge F37 before F28b.
- **Bundle:** no app code beyond one sim line; size-limit runs in the gate.

## Out of scope
- Any screen keyed on `kind`, `maxBids` or `registered` (F28/F29, lane A).
- The winners screen and exact-code search (F31).
- The wallet mock's `group`/`q` filtering and its 422s (F34).
- A resume reader in core-ts (D4).
- B26b's `Phase.kind`.

- 0.13.13 items with no code here (review S5), each with its owner:
  - `DropDetail.registrationClosesAt` is only the start time now. Only V1's unrouted `detail-screen.tsx` still
    reads it ("Joining closes at …"); it goes with V1 (F36). V2 Detail reads `joinOpen`.
  - a live join's 503 with `Retry-After`: F27a's `use-join.ts` already resends with the same key.
  - "after joining a live drop, `sub` again for `you`": `packages/live/src/client.ts` already does (F28's room).
- 0.13.11's "don't infer Last call from a short reset or from index 4": the room's phase words are F28's
  (`kind` with B26b).

## Sub-tasks
None.
