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
| e2e | runs in the final `pnpm verify` (no e2e area for `packages/api`) | |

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
    (`answerBy`'s signal is unused there). It runs on to its answer, as before F22b. Follow-up.
- **`invalidateQueries` on a read in flight that already has data** (TanStack's default `cancelRefetch`): the old
  request is now aborted before the refetch, instead of answering into nothing.
