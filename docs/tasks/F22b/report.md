# F22b — Queries per area, and every read aborts: report

## Review brief
- **What changed.** All of it is in `packages/api/src`.
  - `queries.ts` (221 lines) is split into `queries/<area>.ts`, one file per area of F22a's path rule (13, six of them
    empty). Each file has its query options, constants, types and one `<area>Part = { keys, spectatorRoots }`.
  - `queries/keys.ts` composes `queryKeys` and the spectator roots, and keeps `isUserScopedKey`.
  - `queries/index.ts` re-exports the 13 areas, `queries.ts` re-exports that, and the package entry has
    `export * from "./queries"` once (D1: the barrel; `package.json` is unchanged).
- **Abort (F04f A5).** Every `queryFn` takes TanStack's `signal` and passes it to `api.GET`. `dailyRootQuery`'s
  `queryFn` now sits before its `staleTime`, so TypeScript still infers its data type (see Tests proven).
- **Tests.**
  - `queries/test-kit.ts` turns each area's sample rows (`queries/<area>.test.ts`, 7 files) into three tests per
    query: path in area, cancel aborts, last observer leaving aborts.
  - `queries/areas.test.ts` checks the structure.
  - No existing test file changed (D4: the new tests sit per area so lanes don't share one table).
- **Risk.** The runtime change is that a cancelled read now aborts its request:
  - `cancelQueries` (owner.ts, detail-screen.tsx);
  - the last observer unmounting mid-read;
  - `removeQueries` at a hand-over;
  - `invalidateQueries` cancelling a refetch.
  Keys, paths, middleware (`asSpectator`) and answers are byte-for-byte the same code, moved.
- **Decisions.** None were the owner's (none needed). The planner's calls are D1–D8 in plan.md.
- **Not done.** `queries.test.ts`'s `isUserScopedKey` table is still one shared table (D5, AC1 froze it). Also not
  done: `use-topup-flow.ts`'s `readRoom` deadline cancel (app code), and the frontend-patterns skill's two
  `queries.ts` mentions.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check on main before the task | PASS (147 root tests; packages from turbo's cache) | `pnpm check` on fb13941 |
| check, before review | PASS, 3 min 21 s: 30/30 tasks; `@drop/api` 20 files, 1,305 tests; miniapp 54 files, 1,063; `@drop/live` 222; `@drop/ui` 501; `@drop/core-ts` 164; root 147 | `pnpm check` on 05eced2 |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS, every route +0.90 to +0.98 kB (below) | `pnpm size` |
| verify, before review (`main` with F20d merged) | PASS, 5 min 34 s; e2e live 14, static 801 (axe included), dev 2; none retried | `pnpm verify` on 52f67c0 |
| F20d's three files on the merge (they import `meQuery`, `queryKeys`) | PASS, 117 tests in 12.5 s | `pnpm vitest run` kept-order, use-join, fairness |
| **final, after the review fixes, `main` (e9a4bc1) merged** | **PASS, exit 0, 5 min 41 s**: 30/30 tasks; `@drop/api` 20 files, 1,305 tests; miniapp 54 files, 1,063; `@drop/live` 222; `@drop/ui` 501; `@drop/core-ts` 164; root 147; "api mode (live) OK" and "api mode (mock) OK"; Playwright live 14, static 801 (3.4 min), dev 2; none retried. Size-limit as in the table below (`/settings` 264.81, the rest equal) | `pnpm verify` on a5dd9a4 |

Size-limit, gzipped first load, budget 300 kB, before (fb13941) → after (05eced2):

| Route | Before | After | Δ |
|---|---|---|---|
| `/` | 265.70 | 266.63 | +0.93 |
| `/claim` | 265.61 | 266.52 | +0.91 |
| `/drop` | 273.77 | 274.73 | +0.96 |
| `/drop/live` | 279.55 | 280.52 | +0.97 |
| `/drop/result` | 265.99 | 266.90 | +0.91 |
| `/drop/wait` | 271.55 | 272.54 | +0.99 |
| `/practice` | 252.47 | 253.37 | +0.90 |
| `/settings` | 263.89 | 264.82 | +0.93 |
| `/settings/fairness` | 265.53 | 266.46 | +0.93 |
| `/settings/help` | 252.49 | 253.39 | +0.90 |
| `/settings/how` | 258.35 | 259.26 | +0.91 |
| `/settings/limits` | 264.60 | 265.52 | +0.92 |
| `/wallet` | 252.45 | 253.35 | +0.90 |
| `/welcome` | 256.42 | 257.32 | +0.90 |

**Why about 0.9 kB, not "a few bytes" (Deviations, size):**
- main's build already ships all ten factories on every route, in one shared chunk. Turbopack had concatenated
  `queries.ts` and inlined `queryOptions` (an identity function), giving `function(e,t){return{queryKey:…}}`.
- Split into 15 modules, Turbopack no longer merges them:
  - each area is its own module wrapper, with its own `e.i(…)` imports of TanStack and `problem.ts`;
  - `queryOptions` stays a call, `(0,t.f)({queryKey:…})`;
  - each part is a `{keys,spectatorRoots}` object.
- Measured in the chunk that holds 10 of them (`15-kswglh9j14.js`): the query modules are 961 B gzipped, and the
  chunk is 823 B smaller gzipped without them. The signals themselves (`signal:t` ×10) are a few dozen bytes.
- Below the perf-budget trigger (+3 KB) and the 290 KB stop. `/drop/live` has 19.48 kB left of the 300 budget.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | every suite green in `pnpm check` (05eced2) and `pnpm verify` (52f67c0, and the final run on a5dd9a4). `git diff --stat main...HEAD -- '*.test.*'`: `queries/areas.test.ts` +127, `awards.test.ts` +8, `bids.test.ts` +8, `drops.test.ts` +11, `join.test.ts` +8, `me.test.ts` +7, `public.test.ts` +7, `wallet.test.ts` +7: 8 files, 183 insertions, all new; `queries.test.ts`, `entry.test.ts` and every mini-app test unchanged |
| 2 | PASS | test-kit's "cancelling `<query>` aborts its request", 10 of 10, and "the last observer of `<query>` leaving mid-request aborts it", 10 of 10; all 20 red before the signal (Tests proven). They sit in `queries/<area>.test.ts`, not `queries.test.ts` (plan D4; the spec-verifier accepted it) |
| 3 | PASS | `queries/areas.test.ts`, 5 tests; test-kit's "every query the area exports has a sample row here, and no other" (7) and "`<query>` reads paths of the area, under a key root of the area's part" (10); each with a recorded break |
| 4 | PASS | final `pnpm verify` green on a5dd9a4 (Automated gate); size-limit before and after in the table above: +0.90 to +0.99 kB per route, not "a few bytes" (Deviations) |

## Self-review
- **Server is right / money / clock / idempotency:** no app code, no write, no money value, no clock changed. The
  wallet and `/me` reads send the same requests; only a cancelled one now stops.
- **New values:** the signal. All ten `queryFn`s destructure it (`grep "queryFn: ({"` = 10, `queryFn: ()` = 0) and
  pass it in the same `api.GET` init as their params and middleware.
- **Async tests:** each abort test waits for the request to reach the network (`arrived`) before asserting
  `aborted: [false]`, then cancels. Each path test awaits the fetch before reading `mock.log`.
- **Boundaries:** `test-kit.ts` imports the mocks and is imported only by `*.test.ts` files. `entry.test.ts` (no mocks
  reachable from the main entry) passes unchanged. `queries/` imports no mocks outside tests.
- **Static export, privacy, copy, screens:** not touched (no app, i18n or UI file in the diff). `asSpectator` is on
  the same five reads, and the existing spectator tests pass unchanged.
- **Docs:** the plan's Files list and its AC→tests names match the code (the names corrected to the final wording).

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| all 20 abort tests: "cancelling `<query>` aborts its request" and "the last observer of `<query>` leaving mid-request aborts it", for each of the 10 reads | the code before the signal (05eced2's move, no `{ signal }` yet) | 20 failed, `expected [ false ] to deeply equal [ true ]`: the request was sent and never aborted; the 17 other new tests passed |
| wallet's two abort tests | `walletQuery` without its signal | both failed, the rest passed |
| "dropMeQuery reads paths of the area, under a key root of the area's part" | `dropMeQuery` reading `/drops/{dropId}` (a drops path) | failed |
| "awardQuery reads paths of the area, under a key root of the area's part" | `awardQuery`'s key `["claim", id]`, not from its part | failed |
| "every query the area exports has a sample row here, and no other" | an extra `spareQuery` export in wallet.ts | failed |
| "the 13 areas each have a file, and there is no other" | a `queries/extra.ts` | failed |
| "the barrel and the package entry export every area's exports, as they are" | `export * from "./winners"` left out of `queries/index.ts` | failed |
| "queryKeys is exactly the areas' keys, and no key is in two areas" | the `me` key also in wallet's part | failed |
| "a spectator holds only the roots its areas declare, each a root of that area's own keys" | bids declaring `drops` as its spectator root; and, separately, keys.ts leaving `publicPart` out of `PARTS` | failed, both times |
| "every area with a query has its own test file, with a sample row per query" | `awards.test.ts` renamed away | failed |
| `queries.test.ts` (existing) "dailyRootQuery reads a day's root…" under `tsc` | `queryFn: ({ signal }) =>` after `staleTime: (query) => …` | `TS2339: Property 'date' does not exist on type '{}'` (the data inferred from `staleTime`); fixed by putting `queryFn` first |

Each break was made in the working tree, its test file run alone, then restored with `git checkout` (the tree clean
after).

## A5: the reads, and what cancels each
- **Every `useQuery` / `useInfiniteQuery` of the ten factories.** TanStack cancels and reverts a read when its last
  observer unsubscribes mid-request: a screen unmounts, or its key changes. With the signal consumed, that now aborts
  the request. The test-kit's observer test proves it for each of the ten.
- **A hand-over.** `lib/query-client.ts:53` `removeQueries({ predicate })` destroys every user-scoped query, which
  cancels it, and now aborts its request.
- **Reads outside an observer:**
  - `lib/owner.ts:36` `ensureQueryData(meQuery)`: `owner.ts:33` cancels it at its deadline, which now aborts it.
  - `features/drop/detail-screen.tsx:345` cancels the wallet read before its refetch (money M3), and `:351` cancels it
    at the deadline. Both now abort.
  - `features/topup/use-topup-flow.ts:187` `fetchQuery(walletQuery)` in `readRoom`: nothing cancels it at its deadline
    (`answerBy`'s signal is unused there). When it runs alone, it runs on to its answer, as before F22b. Corrected
    after review (Q3): when it joins a read an observer started and that last observer then leaves, the shared read is
    now cancelled with revert, so `readRoom` gets the cached wallet from before the read instead of a fresh one
    (before F22b only the retries stopped). `owner.ts` copes (it reads again on CancelledError); `readRoom` would use
    that room only while `here()` holds, and the observer leaving usually means the screen left too. Follow-up, with
    the deadline cancel.
- **`invalidateQueries` on a read in flight that already has data** (TanStack's default `cancelRefetch`): the old
  request is now aborted before the refetch, instead of answering into nothing.
- **A route change between two screens that read the same key** (review Q2). `useQuery` subscribes in an effect, and
  React runs the old page's cleanups before the new page's, so the observer count goes 1 → 0 → 1. If that read is in
  flight at that moment, it is now aborted and the new screen sends it again. Before F22b the new screen joined it.
  Places: detail → wait (`wallet`), wait → live (`wallet`, `drop`, `dropMe`). `me` isn't affected: `LocaleSync`
  observes it above the routes. Cost: one more round trip in that window, never wrong data (the new read's answer is
  the server's). Follow-up: keep one observer above the drop's screens if a device run shows it.

## Screens
None: no frame, and nothing a user sees changes (`touches_ui: false`).

## Review findings
Panel: spec-verifier (PASS), quality-reviewer (PASS), contract-keeper (PASS, no findings), money-reviewer (PASS; added
after the first three, because the diff touches the wallet, join and bids reads, which the panel rule names).

| id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| S1 / Q1 | spec-verifier, quality-reviewer | MINOR | `areas.test.ts` ended with a fixed list of today's ten query names: every later query would edit that shared list, against the spec's goal, and it guarded nothing `queries.test.ts`'s named imports don't | fixed in 8357fad: removed; proof below |
| S2 | spec-verifier | MINOR | report.md lacked the AC table, AC1's diff stat, the final verify summary and the Deviations section | fixed (this report) |
| S3 | spec-verifier | MINOR | D7 said "A5 whole", yet `readRoom`'s timed-out wallet read is still not aborted | fixed: D7 reworded (8357fad); `readRoom` is a follow-up, and A5 is ticked for `packages/api` only |
| Q2 | quality-reviewer | MINOR | a route change between screens reading the same key (detail → wait, wait → live) now aborts a read in flight and the new screen resends it: one more round trip, data still right | documented (A5 section); follow-up |
| Q3 | quality-reviewer | MINOR | `readRoom` (and `owner.ts`) joining an observer's read: if that last observer leaves, the read is now cancelled with revert, so `readRoom` can get the pre-read cached wallet | documented (A5 section, the report's first account corrected); follow-up with `readRoom`'s deadline cancel |
| M1 | money-reviewer | MINOR | the same `readRoom` case as Q3, confirmed against query-core 5.108 (a scratch simulation: a cached room of 50000 santim, the server's 12000; main's awaiter got 12000, F22b's got 50000 and the request was aborted). Latent: the sheet's own wallet observer sits in the same component as `useTopupFlow`, the wait room keeps two more, and `here()` drops the result on unmount, so it can't reach the screen today | follow-up, with Q3: `readRoom` returns null unless the wallet query's `dataUpdateCount` grew (or reads `/wallet` itself with `answerBy`'s signal), with a test (BALANCE_CAP, then the last wallet observer leaves mid-read: no cap note from the cache) |
| Q4 | quality-reviewer | MINOR | `export *` exposes the 13 `*Part` objects and `QueryPart` from `@drop/api`; the parts' keys are mutable | follow-up: on main `queryKeys` was mutable too, so not new; a lint rule on `Part$` imports, or freezing, is a small task of its own |
| Q5 | quality-reviewer | MINOR | no lint rule keeps `test-kit.ts` (it imports `mocks/node`) out of a build | rejected: `entry.test.ts` "the main entry imports neither the mocks nor msw" already fails if it is reachable. Shown: `export * from "./test-kit"` in `queries/index.ts` turned it red (`mocks/node.ts`, `mocks/handlers.ts`… in the graph) |
| Q6 | quality-reviewer | MINOR | nothing enforces that areas import only `keys.ts`'s type; a value import would make a cycle (a TDZ error) | follow-up (a lint rule); such a cycle throws at load in every test, so it can't pass the gate silently. Plan D2 now names the pattern (join builds on drops' part) |
| Q7 | quality-reviewer | MINOR | test-kit finds factories by their `…Query` suffix; one named otherwise gets no tests | fixed in 8357fad: the naming rule is in `queries/index.ts`'s header |
| Q8 | quality-reviewer | MINOR | stale comments: `client.ts:28` names `queries.ts`; the shim's stated reason is wrong (`./queries` would resolve to `queries/index.ts` without it); `keys.ts` named other areas' roots | fixed in 8357fad for `queries.ts` and `keys.ts`; `client.ts` is outside the spec's `owns` (follow-up) |

Notes, no decision needed:
- contract-keeper: each read calls the same operation with the same params, middleware and answer handling as main;
  each sits in its path's area; no contract, generated or mock file changed. `pnpm contract:sync --check` drift
  (0.12.1 against drop-backend's 0.13.1) was already on main.
- money-reviewer: nothing is shown, compared or acted on as server-confirmed when it isn't; no join, bid or top-up is
  sent, resent or blocked differently. The wait room's "answered here" count and the live room's `you`-vs-REST choice
  can't be moved by a revert (a revert never advances `dataUpdatedAt` or the update count). `ownerOf` with no cached
  `/me` now reads once more after a reverted read (its loop). An abort never reaches `QueryCache.onError`.
- quality-reviewer: no runtime cycle. The abort tests test the Request's own signal, and query-core 5.108 aborts only a
  consumed signal. owner.ts's CancelledError loop and detail-screen.tsx's `readWallet` keep their behaviour; only the
  request now stops too.

**Proof for S1 / Q1** (8357fad): a `spareQuery` added the right way (in `wallet.ts`, with its row in `wallet.test.ts`)
made "every area with a query has its own test file…" fail on 82be2ce's list (1 failed, 11 passed). With the list
removed it passes (12 passed). The spare query was then removed.

Fixes not re-reviewed (MINORs only, per the review rule): 8357fad (S1/Q1, Q7, Q8).

## Gaps
- Q2's extra round trip on a route change is reasoned from TanStack's and React's order of effects, not measured
  (MSW answers too fast for a read to be in flight across a navigation in e2e). A device run (F12) would show it.
- The abort tests use a transport that never answers; MSW's browser worker and a real 3G connection aren't exercised
  for aborts. A real `fetch` aborts when its Request's signal aborts, which is what the tests assert.

## What changed
- `packages/api/src/queries.ts` → `queries/<area>.ts`: 13 files by F22a's path rule (six empty), each with its
  queries, constants, types and its part of the keys. `queries/keys.ts` composes `queryKeys` and the spectator roots
  and keeps `isUserScopedKey`. `queries/index.ts` lists the areas once. The package entry re-exports it with one
  `export *`.
- Every `queryFn` passes TanStack's `signal`. A cancelled read, or one whose last observer leaves, now aborts its
  request (F04f A5, the `packages/api` part).
- Per-area tests through `queries/test-kit.ts`, and `queries/areas.test.ts`. A query a later task adds needs its
  factory and its sample row, both in its own area's files.

## Deviations from the design
- **Size:** every route +0.90 to +0.99 kB, not "a few bytes" (spec AC4's note). The cause is Turbopack no longer
  concatenating the queries into one module (Automated gate). It is within the budget (`/drop/live` 280.52 of 300)
  and below the perf-budget trigger (+3 KB). If F36 needs the kB back, fewer modules (empty areas folded until they
  have a read) is the lever.
- **AC2's tests** sit in `queries/<area>.test.ts`, not `queries.test.ts` (plan D4), so lanes don't share one table.

## Contract requests
None.

## Follow-ups
- `use-topup-flow.ts` `readRoom` (~line 186): cancel the wallet read at its deadline (as `owner.ts` and
  `detail-screen.tsx` do), and never take a joined read's reverted, pre-read answer as the room (Q3, M1): return null
  unless the wallet query's `dataUpdateCount` grew, or read `/wallet` with `answerBy`'s signal. Test: BALANCE_CAP,
  then the last wallet observer leaves mid-read, and no cap note comes from the cache. App code; F04f A5's remainder.
  Money path: money-reviewer on it.
- A route change between screens reading the same key aborts and resends a read in flight (Q2): keep one observer of
  `drop`, `dropMe` and `wallet` above the drop's screens if F12's device run shows the extra round trip. Candidates are
  F27 and F28, which rebuild those screens.
- Split `queries.test.ts`'s `isUserScopedKey` table per area (plan D5): it is still one table every new key edits.
- Lint: no `*Part` import from `@drop/api` in apps (Q4), and no value import of `./keys` inside `queries/` (Q6).
- `packages/api/src/client.ts:28` still says `asSpectator` is used in "(queries.ts)": make it `queries/<area>.ts`.
- `.claude/skills/frontend-patterns/SKILL.md` names `packages/api/src/queries.ts` twice (lines ~78, ~93): point
  them at `queries/<area>.ts`. This edits `.claude/`, so it asks the owner first.
