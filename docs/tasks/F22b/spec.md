---
id: F22b
title: "Queries per area, and every read aborts"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: B # or the free lane: it shares no file with F22a or F22c
backend: [] # nothing: a move on contract 0.12.1
owns: [packages/api/src/queries.ts, packages/api/src/queries/**, packages/api/src/queries.test.ts,
  packages/api/src/index.ts, packages/api/package.json]
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: true # contract-keeper: the reads are unchanged, each now with its signal
touches_security: false
---
# F22b — Queries per area, and every read aborts

**Design frames:** none  
**Depends on:** F20a  
**Read first:** docs/tasks/F22/spec.md (the parent), docs/tasks/F22a/spec.md (the 13 areas and the path → area
rule), docs/tasks/F04f/spec.md (A5), `packages/api/src/queries.ts`, `packages/api/src/queries.test.ts`,
`packages/api/src/client.ts`, `packages/api/src/index.ts`.

## Goal
Every V2 task adds its queries in its own area's file, so two lanes never edit the same query file, and a read that
nobody waits for any more (a screen left, a key cancelled) stops its request.

## Scope
- **Queries:** `packages/api/src/queries/<area>.ts` for the 13 areas of F22a (`auth`, `me`, `drops`, `join`, `bids`,
  `wallet`, `awards`, `support`, `live`, `public`, `config`, `winners`, `notifications`; empty ones too), each with
  its query options and its `queryKeys` part (and the key roots a spectator can hold); `queries/keys.ts` composes
  `queryKeys` and keeps `isUserScopedKey`; `queries/index.ts` lists every area; `queries.ts` re-exports it. A query a
  later task adds needs no edit outside its area's file (the package entry re-exports the barrel or lists it once).
- **Abort (F04f A5):** every `queryFn` takes TanStack's `signal` and passes it to openapi-fetch.

Out (do not build here):
- Mocks (F22a), the marks (F22c), any new query, key or answer.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every existing test passes, `queries.test.ts`'s existing tests unchanged (`git diff --stat` on `*.test.*`).
2. `queries.test.ts`: for each query, cancelling it (`queryClient.cancelQueries`) aborts its request (a test per
   query, red before the change).
3. Each area's file holds only its area's queries and keys (a test checks the 13 files are listed and each key's
   query reads a path of its area).
4. `pnpm verify` passes; size-limit recorded before and after (a few bytes for the signals).

## Notes
- Split from F22 on 25 Nov 2026 (project-lead scope; ~45 min).
- Takes BACKLOG §4's F04f A5 (aborted reads); tick it when this merges.
