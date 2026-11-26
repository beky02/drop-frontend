# F22b — Queries per area, and every read aborts: plan

**Auto-approved** (chain mode, lane B, `/task F22b auto`; the owner's answers up front: none needed). Project-lead
scope: READY, S (~45–60 min), no split; backlog row taken: F04f A5 (BACKLOG §4, line 113). Expected panel:
spec-verifier, quality-reviewer, contract-keeper.

## Understanding
`packages/api/src/queries.ts` holds every query factory and the whole `queryKeys` table in one file, so two V2 lanes
adding reads would edit it at once. F22b moves each factory, its keys and the key roots a spectator can hold into
`queries/<area>.ts`, one file per area of F22a's path rule (13, six of them empty for now), composes `queryKeys` and
`isUserScopedKey` in `queries/keys.ts`, and lists the areas once in `queries/index.ts`, which `queries.ts` and the package
entry re-export with `export *`. A query a later task adds then needs no edit outside its area's file. Each `queryFn` also
takes TanStack's `signal` and hands it to openapi-fetch, so cancelling a read (a timeout's `cancelQueries`, a screen left,
a hand-over's `removeQueries`) aborts its request instead of leaving it open (F04f A5). Keys, answers and exports stay
as they are.

## Doc conflicts and decisions
- **D1. The barrel, not a `./queries` subpath.** `entry.test.ts` pins `package.json`'s `exports` to the four entries
  it has, so a subpath would change an existing test (AC1), and it would give every query two import paths. The package
  entry swaps its named list for `export * from "./queries"` (once); `queries.ts` is `export * from "./queries/index"`;
  `queries/index.ts` is `export *` of `keys` and of the 13 areas. `package.json` is unchanged.
- **D2. One part per area.** Each area file exports its query options, its types and constants, and one
  `<area>Part = { keys, spectatorRoots }` that `keys.ts` composes (`queryKeys` spreads the 13 `keys`; the spectator
  roots go into one set). Areas import only its `QueryPart` type (erased), so there is no runtime cycle; an area that
  builds on another's keys imports that area's part (join's `dropMe` from drops' `dropAll`), never `queryKeys`. `export *` can't hide a name, so the 13
  parts are exported from `@drop/api` too; their comment says features read `queryKeys`, never a part.
- **D3. Where each read goes** (F22a's `areaOf`): `me` → `meQuery`; `wallet` → `walletQuery`; `drops` → `dropsQuery`,
  `dropQuery`, `resultQuery`, `shareQuery` (the deprecated share, `/drops/{dropId}/share`, the PM's note), `DROPS_STALE_MS`,
  `DropsTab`, keys `allDrops`, `drops`, `dropAll`, `drop`, `result`, `share`, spectator roots `drops`, `drop`, `result`;
  `join` → `dropMeQuery`, key `dropMe` (built from drops' `dropAll`, so it stays under the drop's prefix by
  construction); `bids` → `bidLogQuery`, `BID_LOG_PAGE`, key and root `bidLog`; `awards` → `awardQuery`, key `award`;
  `public` → `dailyRootQuery`, `DailyRoot`, key and root `dailyRoot`. `auth`, `support`, `live`, `config`, `winners`,
  `notifications`: an empty part.
- **D4. The new tests sit per area, not in `queries.test.ts`** (AC2's wording names `queries.test.ts`). The spec's goal is
  that two lanes never edit the same query file; one table of every query in `queries.test.ts` would be exactly that
  file. So `queries/<area>.test.ts` holds its own area's sample calls (one row per query), and `queries/test-kit.ts`
  turns each row into the AC2 test (cancelling aborts its request) and the AC3 test (its requests read paths of the area,
  under a key root of the area's part). `queries/areas.test.ts` checks the structure (AC3). `queries.test.ts` is not
  touched, so its existing tests are unchanged (AC1). Planner's call, not a product rule: recorded here for the
  spec-verifier.
- **D5. Left as it is:** `queries.test.ts`'s `isUserScopedKey` table (`Record<keyof typeof queryKeys, …>`) still makes a
  new key add a row there, a file two lanes share. AC1 freezes that test, so moving its rows into the area tests is a
  follow-up (report.md), not done here.
- **D6. The app's cancels now abort.** `features/drop/detail-screen.tsx` (a timed-out `GET /wallet`) and `lib/owner.ts`
  (a timed-out `GET /me`) already call `cancelQueries`; until now that only dropped the answer. With the signal, the
  request is aborted too. TanStack v5 also aborts a read whose last observer leaves mid-request (its signal is
  consumed), which is A5's intent; React's dev double mount then aborts and resends a first read (dev only). The
  mini-app's tests and the e2e run show whether anything relied on the old behaviour.
- **D7. A5's `packages/api` part, plus the audit (project-lead scope, spec fix 1; reworded after review S3).** F04f AC2's "each screen's reads and what cancels them on unmount"
  is settled here without an app edit: once the signal is consumed, TanStack cancels and reverts a read when its last
  observer unsubscribes, so every `useQuery` read is covered at once. The test-kit proves it per query (an observer
  unsubscribes mid-request and the request is aborted), and report.md lists the reads no unmount cancels (`fetchQuery`
  / `ensureQueryData` outside a hook) and what cancels each. One of them, `use-topup-flow.ts`'s `readRoom`, still has
  nothing that cancels it at its deadline (app code, outside F22b's files), so A5 is ticked for `packages/api` and
  that read goes back as a follow-up.
- **D8. AC1's reading (lead, spec fix 2):** "existing tests unchanged" covers `queries.test.ts` and `entry.test.ts` (the
  barrel keeps `exports` as they are); new test files are added beside them.
- Backlog rows left (lead): F36's "remove `shareQuery`" (a caller until F31); F26/F31 both owning `queries/winners.ts`
  (the PM's scheduling, F22b only creates it empty); F04f SEC2, the 401 resend that may lose the signal
  (`lib/session.ts`, F33): the AC2 tests never go through a 401.
- Assumption: no contract change; every read keeps its path, params, middleware and answer handling. 0.12.1 only.

## Design
- Contract operations: unchanged (`GET /me`, `/wallet`, `/drops`, `/drops/{dropId}`, `/drops/{dropId}/me`,
  `/drops/{dropId}/share`, `/drops/{dropId}/result`, `/drops/{dropId}/bids`, `/awards/{dropId}`,
  `/public/hash/daily/{date}`).
- Each `queryFn` destructures `signal` (and `pageParam` for the bid log) and passes `{ signal }` with its params to
  `api.GET`. openapi-fetch spreads it into the `Request`, which the client's `fetch` hands to the network; nothing in
  `client.ts` changes.
- Query keys: identical values and names (`queryKeys` is the spread of the parts). `isUserScopedKey` unchanged in
  behaviour; its `SPECTATOR_ROOTS` set is the union of the parts' `spectatorRoots`.
- MSW handlers, fixtures, routes, UI, i18n, idempotency keys, ETB amounts: none touched.

## Screens and states
None: no frame, nothing a user sees changes (`touches_ui: false`).

## Files
| File | Why |
|---|---|
| `packages/api/src/queries/{auth,me,drops,join,bids,wallet,awards,support,live,public,config,winners,notifications}.ts` | the 13 areas: each one's queries with the signal, its constants and types, its part |
| `packages/api/src/queries/keys.ts` | composes `queryKeys` and the spectator roots; keeps `isUserScopedKey` |
| `packages/api/src/queries/index.ts` | `export *` of `keys` and the 13 areas, listed once |
| `packages/api/src/queries.ts` | becomes `export * from "./queries/index"` (its importers are unchanged) |
| `packages/api/src/index.ts` | the named query list becomes `export * from "./queries"` |
| `packages/api/src/queries/test-kit.ts` | test helper: an area's sample rows → the abort and path tests |
| `packages/api/src/queries/{me,wallet,drops,join,bids,awards,public}.test.ts` | each area's sample rows (AC2, AC3) |
| `packages/api/src/queries/areas.test.ts` | the structure (AC3) |
| `docs/tasks/F22b/{spec,plan,report}.md` | status, plan, report |

All inside the spec's `owns:` (`queries.ts`, `queries/**`, `queries.test.ts`, `index.ts`, `package.json`). Nothing in
another lane's files.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | every existing suite (`pnpm check`, then `pnpm verify`); `git diff --stat main...HEAD -- '*.test.*'` | only new test files under `queries/`; `queries.test.ts`, `entry.test.ts` and the mini-app's tests untouched and green |
| 2 | `queries/<area>.test.ts` → test-kit's "cancelling `<query>` aborts its request" and "the last observer of `<query>` leaving mid-request aborts it" (one each per query, 10 + 10) | a transport that never answers records the `Request`; after `queryClient.cancelQueries`, or the only observer unsubscribing, its `signal` is aborted. Red on today's code (the signal never reaches the request) |
| 3 | `queries/areas.test.ts`: "the 13 areas each have a file, and there is no other", "the barrel and the package entry export every area's exports, as they are", "queryKeys is exactly the areas' keys, and no key is in two areas", "a spectator holds only the roots its areas declare, each a root of that area's own keys", "every area with a query has its own test file"; test-kit's "every query the area exports has a sample row here, and no other" and "`<query>` reads paths of the area, under a key root of the area's part" | the file list against F22a's `AREAS`; each query's requests through the mock server mapped by `areaOf` |
| 4 | `pnpm verify`; `pnpm size` before (above) and after | report.md, Automated gate |

## Risks
- **Live/clock:** none touched. The only runtime change is aborting a cancelled read. Covered by the mini-app suites
  (join, top-up kept order, owner, identity hand-over, fairness) and the e2e run; D6 names the places that cancel.
- **Money:** no money path changes; the wallet read is the same request, now abortable.
- **Privacy/security:** `asSpectator` stays on exactly the same reads (the existing spectator tests check the header).
- **Bundle:** a few bytes for the signals, and `export *` must stay tree-shakeable (`sideEffects: false`). Before:
  `/` 265.70, `/drop` 273.77, `/drop/live` 279.55, `/drop/wait` 271.55, `/settings/fairness` 265.53 kB.
- **Lanes:** F20d (lane A) owns three mini-app tests that import `meQuery` and `queryKeys` from `@drop/api`: still
  exported, same values.

## Out of scope
- Mocks (F22a), the marks (F22c), any new query, key or answer; contract 0.13.x (F23).
- Splitting `queries.test.ts`'s `isUserScopedKey` table per area (D5, follow-up).
- Updating `.claude/skills/frontend-patterns/SKILL.md`'s two mentions of `queries.ts` (asks the owner: follow-up).

## Sub-tasks
None: about 1,100 changed lines (most of it the 221-line file moved, and 330 lines of new tests), one area of one
package.
