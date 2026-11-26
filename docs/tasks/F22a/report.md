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
| **final, after the review fixes, `main` merged** | PASS: exit 0, 425 s (AC4 row) | `pnpm verify` on 1f50924 |

Size-limit before merging `main` (gzipped first load, budget 300 kB; after the merge every route is +0.05, F20b's): `/` 265.65 · `/claim` 265.55 · `/drop` 273.72 · `/drop/live`
279.50 (F20a: 279.49) · `/drop/result` 265.94 · `/drop/wait` 271.50 · `/practice` 252.42 · `/settings` 263.84 ·
`/settings/fairness` 265.48 · `/settings/help` 252.44 · `/settings/how` 258.30 · `/settings/limits` 264.55 ·
`/wallet` 252.41 · `/welcome` 256.36.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `pnpm check` green; `@drop/api` 12 files, 1,260 tests; `git diff --stat main...HEAD -- '*.test.*'`: `areas/areas.test.ts` (new, +203) and `contract.test.ts` (−78: the `REQUESTS` rows, now imported); "every user-facing operation in openapi.yaml has a handler, and no other" passes with 27 |
| 2 | PASS | `areas/areas.test.ts`, 5 tests passed (names in plan.md) |
| 3 | PASS | snapshot below |
| 4 | PASS | final `pnpm verify` on 1f50924 (`main` 914e192 merged, F20b in): exit 0 in 425 s; `@drop/api` 1,263 tests, `@drop/live` 222, miniapp 1,063, scripts 147; Playwright live 14, static 801 (3.3 min), dev 2, none retried; "api mode (live) OK" and "api mode (mock) OK". Size-limit equals main's (F20b's report): `/` 265.70, `/drop/live` 279.55 kB, every route +0.05 over the pre-merge figures, all of it F20b's class names: F22a adds nothing to the live build |

### AC3: the snapshot
A scratch Vitest file (not committed) wrote, at `now = 2026-11-25T12:00:00Z`, the key-sorted JSON of
`createMockApi().db`, `OPERATIONS`, `SCENARIOS`, `SCENARIO_NAMES`, `USER_OPERATIONS`, `WRITES` and every handler's
method and path, once on aced293 (before) and once on 531c64f (after):

| Part | Before = after |
|---|---|
| the whole state, key-sorted | identical |
| `OPERATIONS`, `USER_OPERATIONS`, `SCENARIOS`, `SCENARIO_NAMES`, `WRITES` | identical, key-sorted; the order of `OPERATIONS` (so `USER_OPERATIONS`, `SCENARIO_NAMES`) differs (D4): `GET /drops/{dropId}/result` and `/share` now come with drops, before the registrations |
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

Review fixes (67fd7b6), each a check that fails without it (areas.test.ts, 8 tests after):

| Test | What was broken | Result |
|---|---|---|
| "every composer lists all 13 areas, so filling an empty area never edits one" (Q1) | `...build(winners.createFixtures, sample)` removed from fixtures.ts | failed alone |
| "no area file imports a composer's values (a cycle that would load half-built)" (Q4) | join/store.ts value-imported `createMockDb` from `../../store` | failed alone |
| "the areas' sample data agree where they meet: join's spend, wallet's ledger and me's limits" (M1) | D2's entry in join's sample ETB 20 → 30 (the ledger still debits 20) | failed alone |
| "the 13 areas are listed, each with its five files, and no other folder" (Q2, loosened) | a co-located `wallet/x.test.ts`: passes (before the fix it would have failed); a sixth module `wallet/extra.ts` | passed; failed |

All restored; 8 passed.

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
Panel on 5af0d44: spec-verifier, quality-reviewer, money-reviewer, contract-keeper, all PASS; no BLOCKER or MAJOR.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| C1 | contract-keeper | MINOR | AC3 table called `OPERATIONS`, `USER_OPERATIONS`, `SCENARIO_NAMES` identical; only sorted, their order changed (D4) | fixed in the report (the AC3 row) |
| M1 | money-reviewer | MINOR | join's sample spend and wallet's ledger debits are pinned to literals, never to each other: a later edit to one would split limits from the balance | fixed in 67fd7b6: areas.test.ts compares them, and `me.limits` with the ledger |
| Q1 | quality-reviewer | MINOR | nothing checks the composers list all 13 areas; dropping an empty one passes until it is filled | fixed in 67fd7b6: a test reads each composer's source |
| Q2 | quality-reviewer | MINOR | the five-files check banned a co-located area test (CLAUDE.md: co-locate tests) | fixed in 67fd7b6: `*.test.ts` allowed |
| Q3 | quality-reviewer | MINOR | the "join split so F26 and F27 never share a file" comment is wrong (F26 owns me and winners; F27 owns join and drops) | fixed in 67fd7b6: reworded in areas/index.ts and join/operations.ts |
| Q4 | quality-reviewer | MINOR | "areas never import a composer's values" was only a convention | fixed in 67fd7b6: a test scans every area file's runtime imports |
| Q5 | quality-reviewer | MINOR | `FIXTURE_IDS` in sample.ts is a shared table later tasks would append to | fixed in 67fd7b6: its comment says a task keeps its own ids in its area's fixtures.ts |
| Q6 | quality-reviewer | MINOR | the counters comment in store.ts listed today's counters by hand | fixed in 67fd7b6 |
| S1 | spec-verifier | MINOR | the AC4 row was empty before the full verify | fixed: filled after the final `pnpm verify` |
| S2 | spec-verifier | MINOR | the split left `packages/api/package.json` unowned and didn't say each split carries its own verify AC | fixed in the parent's split note; F22b owns it |

Notes (no decision needed):
- contract-keeper: F26 (lane A) and F31 (lane B) both own `packages/api/src/mocks/areas/winners/**`: for the PM, if
  they overlap in time.
- contract-keeper: from a worktree `pnpm contract:sync --check` looks for `.claude/worktrees/drop-backend` and exits 2;
  it works with `CONTRACTS_SRC` set (drift to 0.13.1 is F23's).
- spec-verifier reproduced AC3 independently (jiti, both trees) and replayed all 27 happy-path requests on fresh
  mocks: status, data and the state after each identical (UUIDs aside). Scenario and error paths weren't replayed;
  the unchanged contract, store and scenario suites cover them.
- money-reviewer: worked the sample's arithmetic (ETB 85; spend 2,800 / 1,500 / 2,200; month 6,500; bid #5 → 7,500)
  against the code and the golden ladder; `book`, `ledgerEntry`, `myDropState`, `closeDrop`, `badAmount`, `mockUuid`
  and every money route are identical to aced293 (`diff -w`).
- Nobody re-reviewed 67fd7b6 (MINOR fixes only; each proved by its test above).

## Gaps
- The snapshot is a scratch check, not a committed test: the committed guards are the unchanged suites and
  `areas.test.ts`.

## What changed
- The MSW mock server is now 13 area folders under `packages/api/src/mocks/areas/` (auth, me, drops, join, bids,
  wallet, awards, support, live, public; config, winners, notifications empty for 0.13.x), five files each.
- `operations.ts`, `fixtures.ts`, `store.ts`, `handlers.ts` (and `areas/requests.ts` for `contract.test.ts`) compose
  every area with today's exports; no importer changed.
- Shared once: the area list and path rule, the sample story, the handler kit, the test-request helpers.
- `areas.test.ts` (8 tests) keeps it that way: every row in its path's area, the composers listing all 13, no
  composer cycles, no shared names, the samples agreeing where areas meet.
- F22 split into F22a (this), F22b (queries and the abort signal) and F22c (the `x-implemented` generator, with
  drop-backend's mark placements).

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
- For the PM: F26 and F31 both own `mocks/areas/winners/**` (contract-keeper's note): pair them apart, or split the
  area's files between them.
- `scripts/sync-contracts.mjs`: from a worktree the default `../drop-backend/contracts` misses (it resolves from the
  worktree); F22c owns the script and could resolve it from the main checkout, or the docs could say to set
  `CONTRACTS_SRC`.
