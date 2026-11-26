# F22a — Mocks per area: report

## Review brief
- **What changed:** the mock server moved, unchanged, into `packages/api/src/mocks/areas/<area>/` (13 areas, three
  empty for 0.13.x), five files each: `operations.ts`, `fixtures.ts`, `store.ts`, `handlers.ts`, `requests.ts`.
- **Shared, once:** `areas/index.ts` (the list, `areaOf(path)`, `build`), `areas/sample.ts` (ids, own phone, time
  units, ladder, the live drop's timeline), `areas/kit.ts` (`HandlerKit`, `unknownDrop`, `badAmount`, `mockUuid`),
  `areas/request-kit.ts`, `areas/requests.ts` (composes `REQUESTS`).
- **Composers with today's exports:** `mocks/{operations,fixtures,store,handlers}.ts`; `index.ts`, `respond.ts`,
  `scenarios.ts`, `browser*.ts`, `node.ts`, `chain.ts` untouched. `contract.test.ts` imports `REQUESTS` from the areas.
- **Where the risk is:** money handlers now in three areas (join and bids call wallet's `book`; one `ctx.db()`);
  `me`'s limits read join's sample (D5); import cycles (D1); key order of the state and of `OPERATIONS` (D4).
- **Proof it's a move:** a fixed-clock snapshot of the whole state, `OPERATIONS`, `SCENARIOS`, `WRITES` and the
  routes is identical before and after (below); no test file changed but `contract.test.ts`'s moved rows.
- **Decisions:** the split into F22a/b/c and F22c's mark placement (plan, "Doc conflicts"), auto-approved; no owner
  answers. **Not done here:** queries (F22b), the marks generator (F22c), F06h SEC1 (not ours).

## Automated gate
| Check | Result | Command |
|---|---|---|
| typecheck, lint, unit, golden, i18n, contract types, prettier, static export | PASS (lint: 0 new warnings) | `pnpm check` |
| live build (mock-free) | PASS: "api mode (live) OK: no MSW code, no worker file and no live dev tools in out/" | `pnpm build` |
| size-limit | PASS, unchanged against F20a's figures (below) | `pnpm size` |
| mocks and live-demo e2e (mock build) | PASS: 14 passed (2.3 min) | `pnpm build:mock && playwright test --project=static e2e/mocks.spec.ts e2e/live-demo.spec.ts` |

Size-limit (gzipped first load, budget 300 kB): `/` 265.65 · `/claim` 265.55 · `/drop` 273.72 · `/drop/live`
279.50 (F20a: 279.49) · `/drop/result` 265.94 · `/drop/wait` 271.50 · `/practice` 252.42 · `/settings` 263.84 ·
`/settings/fairness` 265.48 · `/settings/help` 252.44 · `/settings/how` 258.30 · `/settings/limits` 264.55 ·
`/wallet` 252.41 · `/welcome` 256.36.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `pnpm check` green; `@drop/api` 12 files, 1,260 tests; `git diff --stat main...HEAD -- '*.test.*'`: `areas/areas.test.ts` (new, +203) and `contract.test.ts` (−78: the `REQUESTS` rows, now imported); "every user-facing operation in openapi.yaml has a handler, and no other" passes with 27 |
| 2 | PASS | `areas/areas.test.ts`, 5 tests passed (names in plan.md) |
| 3 | PASS | snapshot below |
| 4 | | |

### AC3: the snapshot
A scratch Vitest file (not committed) wrote, at `now = 2026-11-25T12:00:00Z`, the key-sorted JSON of
`createMockApi().db`, `OPERATIONS`, `SCENARIOS`, `SCENARIO_NAMES`, `USER_OPERATIONS`, `WRITES` and every handler's
method and path, once on aced293 (before) and once on 531c64f (after):

| Part | Before = after |
|---|---|
| the whole state, key-sorted | identical |
| `OPERATIONS`, `USER_OPERATIONS`, `SCENARIOS`, `SCENARIO_NAMES`, `WRITES` | identical |
| the handlers' routes | identical |
| the state's top-level key order | differs, as D4 says: before `me,wallet,drops,results,myDrops,leaders,bids,ledger,claims,topups,topupPendingPolls,topupOutcome,supportCases,counters,idempotency,auth`; after `me,drops,results,myDrops,leaders,bids,wallet,ledger,claims,auth,topups,topupPendingPolls,topupOutcome,supportCases,counters,idempotency` |

A line check of the four old files and the old `REQUESTS` against everything under `mocks/` found every line but the
imports, the wiring the composers replaced (`http`, `db`, `at`), the constants now in `sample.ts` (`feed` →
`LIVE_FEED`, `HOUR`, `DAY`, `LADDER`, `sum`), the return lists, and four reworded comments.

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| "every operation row, handler and test request sits in the area its path belongs to" | the `drops` rule moved before `join` and `bids` in `areaOf` | failed (and the 0.13.1 paths test) |
| "0.13.1's user-facing paths map to their areas, and a path no area claims throws" | same | failed |
| "no two areas share a sample, state or counter name, and the mock's state is exactly theirs" | awards' fixtures also returned `leaders` | failed alone |
| "the 13 areas are listed, each with its five files, and no other folder" | an `areas/extra/` folder | failed alone |
| "the composed tables are exactly the areas' rows, none in two areas" | share's `OPERATIONS` row moved from drops to join | failed (with the placement test) |

All restored; 5 passed again.

## Self-review
- Server is right, money: no handler logic changed (line check, snapshot); one `ctx.db()` for every area; `book` is the
  only place a balance moves, called by join, bids and wallet as before.
- Money in santim, clock, idempotency: untouched (`respond.ts` unchanged; no `/ 100`, no new amount).
- New values: none; `me.limits` read join's sample through the same pure function (D5), snapshot identical.
- Async tests: `areas.test.ts` loads every area before its tests run (async `describe`); each break above failed.
- Static export, boundaries: only `packages/api/src/mocks/**`; the live build is mock-free.
- Privacy: the request log's redaction (`respond.ts`) unchanged; no phone number added.
- Copy, screens: none (no UI).
- Docs: plan.md's Files and AC → tests names match the code.

## Screens
None: no screen changes.

## Review findings
(after the panel)

## Gaps
- The snapshot is a scratch check, not a committed test: the committed guards are the unchanged suites and
  `areas.test.ts`.

## What changed
(Phase 4)

## Deviations from the design
None (no screens).

## Contract requests
None.

## Follow-ups
- For the PM: README table rows for F22a, F22b, F22c (lane mode leaves the board to you); F22b and F22c share no file
  with F22a or each other, so either can run in the other lane.
- For the PM: F06h SEC1 (`drop.mocks.sim` in `api-mode.mjs`'s markers) has no BACKLOG row yet (only F06h's report);
  the lead suggests F12, after proving `live-demo/flag.ts` stays out of the live build.
- The owner may add `implemented.gen.ts` to `.claude/hooks/protect-files.mjs` when F22c lands.
