# F46 — report (sync 0.13.27 + 0.13.28; the phase word from `kind`)

## Review brief
- **The sync** (ab8705bc, generated only): contracts 0.13.26 → 0.13.28 from drop-backend main b85a3b8.
  - B22f: the inbox's CLAIM_UPDATE and DEMO_CREDIT rows. No app change: the renderer already draws them, and F45 proves them on the real server.
  - B26b part 1: `kind` required and nullable on `Phase`, the snapshot's phases and the lobby's phase; `AdminPhase` for admin create.
- **The word** (6208c1f8): from `kind` only, in the room (`phaseKindOf`), the cards and Detail's lobby (`cardPhase`). Null or missing shows no word: the reset clause alone in the room, no phase line on a card (today's behaviour), no red.
  - A live card no longer keeps the last word after a tick with no `kind`.
  - How it works keys by `fromS`.
  - A guard test keeps V1's index-based names (`PHASE_NAMES`, `assertPhase`, `PhaseBadge`) out of V2.
- **Samples:** named phases; `SAMPLE_PHASES_UNNAMED` (six, null); the demo's index-based kinds removed.
- **Outside `owns`** (told to the PM): core-ts (a type line), practice (two `?? undefined`), lib/live-demo, e2e/phase-kind.spec.ts.
- **Not done:**
  - the waiting room's "banner" (it has none: dropped);
  - a "Phase {n}" line for null (the contract suggests one; it's the owner's call, not shipped);
  - B26c.

## Tests proven
| test | what was broken | result |
|---|---|---|
| phase-line.test "the word is the kind's, never the index's…" and "the kind: the snapshot's, else…" (null, missing) | `phaseKindOf` returning the index's name | red, both |
| live-cards.test "a null kind… no phase word and no red" | `cardPhase` falling back to the index's name | red |
| live-cards.test "a word, then a tick with no kind: the word goes" | the code before the fix (`?? recalled?.phase`) | red ("Hot · resets to 1:00" kept), green after |
| drop-detail.test "the lobby's phase word is its kind's…" and "a null kind in the lobby…" | `cardPhase`'s lobby branch named by index | red, both |
| phase-names.test (the guard) | `PHASE_NAMES` imported into features/drops/live-clock.tsx | red (the file named) |
| e2e phase-kind.spec (en, am) | — | the drawing: the reset clause alone, no `data-phase`, no red (checkScreen) |

## Automated gate (lean, HEAD 40333f9c)
| check | result |
|---|---|
| `pnpm contract:sync --check` | in sync with drop-backend (VERSION 0.13.28) |
| `pnpm check` | turbo 30/30 (core-ts golden 12, live 237, api 1,691, ui 485, miniapp 1,849). Root: the marks test (scripts/sync-contracts.test.mjs) pinned 0.13.26's B22f marks and was updated to 0.13.27, so 44 pass. A slow chain run once showed 1 root failure I couldn't name; the rerun passed 248. i18n, generated types, format and static export pass. |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.66, `/drop` 284.31 kB gzipped (limit 290) |
| `pnpm build:mock` + the phase screens' e2e (phase-kind, live-room, home, drops, detail, info, live-demo) | PASS, 211 |

## Deviations
- **Scope 2 and AC 2's "the waiting room's `phase.soon` banner" is dropped:** the waiting room has none. `phase.soon` comes only mid-drop, and `PhaseBanner` lives in the room (the PM agreed, 30 Nov).
- **A null `kind`:** the reset clause alone (the spec, the PM). The contract's suggested "neutral phase, its number" is the owner's call, raised by the PM as a low-priority question.
