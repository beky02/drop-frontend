# F46 — plan (auto-approved, lane A, chain mode)

## Understanding
`pnpm contract:sync` brings drop-backend's 0.13.27 and 0.13.28 (main b85a3b8):
- **0.13.27, B22f:** the inbox's CLAIM_UPDATE and DEMO_CREDIT rows are served. The renderer already draws them; F45 proves them on the real server.
- **0.13.28, B26b part 1:** a phase's `kind` is now required and nullable on `DropDetail.phases`, the snapshot's phases and the lobby's phase. It is null only for a 6–8-phase drop. A missing `kind` (during a deploy) reads like null.

The phase word and the FINAL/LAST red come from `kind` only. Null or missing shows no word: the reset clause alone in the room, and no phase line on the cards and Detail's lobby, as today.

## Doc conflicts and decisions
- **A null `kind`:** the contract (openapi `Phase.kind`, CHANGELOG 0.13.28) says "show a neutral phase, its number". The spec says no word, the reset clause alone, no new copy, and a "Phase {n}" line only as a draft for the owner. **The spec wins** (the PM's); the line is listed for the owner and not shipped.
- **The waiting room has no `phase.soon` banner.** `PhaseBanner` lives only in the room (the lead's scope). Scope 2 and AC 2's "the waiting room's banner" are dropped (told to the PM), on the assumption that phase.soon only comes mid-drop.
- **Outside `owns`** (told to the PM, 30 Nov):
  - `packages/core-ts/src/clock.ts`: one type line, `kind?: PhaseKind | null`. core-ts never reads it.
  - `packages/practice/src/engine.ts`: two `?? undefined`.
  - `apps/miniapp/src/lib/live-demo/**`: its index-based `withKinds` and `demoKindAt` are removed. They would name a null drop's phases by position, LAST twice for six. The samples carry kinds, and null stays null.
  - `e2e/phase-kind.spec.ts` (new): the null sample drawn in en and am.
  - `scripts/sync-contracts.test.mjs`: its marks test pins today's contract, so the sync moves it (B22f's and B26b's marks gone, AdminPhase.kind B26c; review S2, Q5).
  - Mocks: notifications/** is F45's and untouched. 0.13.27 needs no mock change.
- **The lead's folds:**
  - a live card kept the last word seen after a tick with no `kind` (live-clock.tsx) → it now shows none;
  - How it works keyed its rows by `kind` → keyed by `fromS`.
- **`room-state.ts`'s `isFinalPhase(index, count)`** (the top-up pause, a money rule) stays index-based on purpose: it's not a word or the red.

## Design
- **Sync:** contracts/, schema.d.ts, ws-types.ts and implemented.gen.ts (generated).
- **The word:**
  - `phaseKindOf` (room) reads the snapshot's `kind`, else the REST drop's, else null.
  - `cardPhase` (cards, Detail's lobby) reads the lobby's or the snapshot's `kind`; null or missing gives null.
  - `PhaseLine` with a null kind shows the clause alone; `ClockPanel` with no kind is not red.
- **Samples:**
  - `SAMPLE_PHASES` gets the five kinds.
  - `SAMPLE_PHASES_UNNAMED` (new): six phases, all null.
  - The demo's fast phases get kinds.
  - The lobby's kind is the phase's own, never the index's.
- **Guard:** `features/live/phase-names.test.ts` checks that no V2 file imports `PHASE_NAMES`, `assertPhase` or `PhaseBadge` (V1's Detail only).

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Live | /drop/live | a six-phase drop: null kinds on the socket, the current phase missing `kind` in REST | `SAMPLE_PHASES_UNNAMED`; REST held and set before the read | phase-kind-unnamed-{en,am} |

## Files
- `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`: the sync.
- `packages/core-ts/src/clock.ts`, `packages/practice/src/engine.ts`: types (above).
- `packages/live/src/testing/{samples,index}.ts`, `packages/live/src/ws-types.test.ts`: kinds, and the unnamed sample.
- `apps/miniapp/src/features/live/components/phase-line.tsx` (+ test): the type; the tests for kind-not-index, null and missing.
- `apps/miniapp/src/features/drops/live-clock.tsx`, `live-cards.test.tsx`: no stale word; the tests for null and kind-then-missing.
- `apps/miniapp/src/features/drop/drop-detail.test.tsx`, `detail.test.tsx`: the lobby's tests (kind-not-index, null); kinds.
- `apps/miniapp/src/features/how/how-screen.tsx`: the key.
- `apps/miniapp/src/features/live/phase-names.test.ts` (new): the guard.
- `apps/miniapp/src/lib/live-demo/{sim,demo,sim.test}.ts`, `phase-kinds.ts` (removed): no index-based kinds.
- `e2e/phase-kind.spec.ts` (new).
- `scripts/sync-contracts.test.mjs`: the marks test, re-pinned to 0.13.28.
- `docs/tasks/F46/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `contracts/VERSION` 0.13.28, `pnpm contract:sync --check`, `pnpm check` | the sync; admin compiles |
| 2 (room) | phase-line.test "the word is the kind's, never the index's…", "the kind: the snapshot's, else…" (null, missing) | red with index-based names |
| 2 (card) | live-cards.test "a null kind… no phase word and no red", "a word, then a tick with no kind: the word goes" | red with an index fallback; red before the stale-word fix |
| 2 (Detail's lobby) | drop-detail.test "the lobby's phase word is its kind's…", "a null kind in the lobby…" | red with an index fallback |
| 2 (guard) | phase-names.test | red with `PHASE_NAMES` imported into a V2 file |
| 3 | `pnpm verify`; e2e phase-kind.spec (en, am) | the gate; the drawings |

## Risks
- **Live:** the word is pure display; no clock maths changed (core-ts gets a type only).
- **Contract:** the sync is generated and checked by `--check`; the mocks stay inside the schema.
- **Copy:** none added.

## Out of scope
- The inbox rows' smoke (F45).
- The room over wss (F44).
- B26c (admin create with kinds).
- A "Phase {n}" line (the owner's).
- Speed work.

## Sub-tasks
None.
