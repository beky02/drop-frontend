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
| phase-line.test "the word is the kind's, never the index's: a drop whose kinds don't follow the index" (a three-phase WARMUP, HEATING, FINAL drop after review C1) | `phaseKindOf` returning the index's name | red |
| phase-line.test "no word: the clause alone, its first letter capital by style" (review D1) | — (a style: the class asserted) | green; the drawing below |
| live-cards.test "a null kind… no phase word and no red" (index 2 after review Q3) | `cardPhase`'s lobby branch with an index fallback (`kind ?? NAMES[index]`) | red |
| live-cards.test "a word, then a tick with no kind: the word goes" (a missing kind on the production path after review C2) | the code before the fix (`?? recalled?.phase`) | red ("Hot · resets to 1:00" kept), green after |
| drop-detail.test "the lobby's phase word is its kind's…" and "a null kind in the lobby…" (index 2 after Q3) | `cardPhase`'s lobby branch named by index | red, both |
| phase-names.test (the guard; a positive control on every import form and on V1's Detail after review Q2) | `PHASE_NAMES` imported into features/drops/live-clock.tsx; then `export … from` not matched | red, both |
| e2e phase-kind.spec (en, am; waits for REST after review Q1) | REST left naming phase 2 HOT | red: "Hot · each bid puts the clock back to 1:00" once REST landed |

## Automated gate (lean, HEAD 40333f9c)
| check | result |
|---|---|
| `pnpm contract:sync --check` | in sync with drop-backend (VERSION 0.13.28) |
| `pnpm check` | turbo 30/30 (core-ts golden 12, live 237, api 1,691, ui 485, miniapp 1,849). Root: the marks test (scripts/sync-contracts.test.mjs) pinned 0.13.26's B22f marks and was updated to 0.13.27, so 44 pass. A slow chain run once showed 1 root failure I couldn't name; the rerun passed 248. i18n, generated types, format and static export pass. |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.66, `/drop` 284.31 kB gzipped (limit 290) |
| `pnpm build:mock` + the phase screens' e2e (phase-kind, live-room, home, drops, detail, info, live-demo) | PASS, 211 |

## Final verify (HEAD 2aca23b5, main d948dc67 merged, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0) |
| `pnpm check` | turbo 30/30 (core-ts 179 incl. golden 12, live 237, api 1,691, ui 485, practice 137, miniapp 1,856); root 248 (S4: no failure this time); i18n, generated types, format, static export |
| size-limit | PASS, 31 entries: largest `/drop/live` 284.71, `/drop` 284.44, `/` 282.64 kB gzipped (limit 290) |
| Playwright | live 67, static 951 (phase-kind en and am among them), dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: the sync; `pnpm check`; admin compiles with `AdminPhase` | MET | `contracts/VERSION` 0.13.28; `pnpm contract:sync --check` in sync; `pnpm check` in the final verify below; admin has no phase code (grep) |
| 2: the word and the red from `kind` only; null or missing shows none | MET | the room: phase-line.test (kind-not-index, null, missing); the cards: live-cards.test (null at index 2, a missing kind after a word); Detail's lobby: drop-detail.test (LAST at index 1, null at index 2); the guard: phase-names.test. All red with an index fallback. The waiting room's banner: dropped (Deviations). |
| 3: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below; the panel: 5 PASS, MINORs only |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Live | a six-phase drop: null kinds on the socket, the current phase missing `kind` in REST | `e2e/screenshots/phase-kind-unnamed-am.png` | `e2e/screenshots/phase-kind-unnamed-en.png` | yes: the reset clause alone ("Each bid puts the clock back to 1:00", its first letter capital), no word, no red, the clock normal |

## Review findings
Panel: spec-verifier, quality-reviewer, live-clock-reviewer, design-match, contract-keeper. All PASS; no BLOCKER or MAJOR. MINOR fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match | MINOR | the lone clause started lowercase ("each bid puts…") | fixed in 5acb1247: `first-letter:uppercase` when there's no word (a style, no new copy) |
| C1 | contract-keeper | MINOR | the kind-not-index test used [LAST, WARMUP], a drop the contract can't send | fixed in 5acb1247: [WARMUP, HEATING, FINAL], phase 2 is Final where V1's index says Hot |
| C2 | contract-keeper (spec S3 the same) | MINOR | the card's "tick with no kind" sent `kind: null` (a 6–8-phase drop's), not a missing one (a deploy's) | fixed in 5acb1247: the tick's kind is missing, on the production path (the dev validator drops it) |
| C3 | contract-keeper | MINOR | the contract suggests "a neutral phase, its number" for a null kind | rejected: the spec and the PM chose the clause alone; "Phase {n}" is the owner's (Deviations) |
| Q1 | quality | MINOR | the e2e didn't wait for REST, so its REST half was unproven | fixed in 168b19a8: waits for the product's name; red with REST naming phase 2 |
| Q2 | quality | MINOR | the guard missed `export … from`, `@drop/ui`'s namespace and `import()`; no positive control | fixed in 168b19a8: whole statements, those forms, a positive control. An ESLint rule instead: follow-up |
| Q3 | quality | MINOR | the null-kind tests at index 5 pass with an unclamped index fallback (V1 has five names) | fixed in 168b19a8: index 2 (red with a fallback) |
| Q4 | quality | MINOR | demo.ts's `messages: built.messages` did nothing | fixed in 168b19a8 |
| Q5 | quality | MINOR | the marks test didn't pin B26b's kind marks going or AdminPhase.kind's B26c | fixed in 168b19a8 |
| L1 | live-clock | MINOR | `SAMPLE_PHASES_UNNAMED` disagrees with `liveStory`'s `SAMPLE_PHASES` past 3300 s | its comment says so (snapshot override only); a `phases` option for `liveStory`: follow-up |
| L2 | live-clock | MINOR | the dev validator drops a snapshot or lobby whose phase lacks `kind` | dev only (production applies it, read like null): under Gaps |
| S1 | spec | MINOR | the report lacked ACs, Screens, Contract requests, Gaps | fixed here |
| S2 | spec | MINOR | the marks test is outside `owns` and not in the plan | fixed in 168b19a8 (plan: Files, Outside owns) |
| S4 | spec | MINOR | an unnamed root failure in one slow run | the final verify below |

Notes:
- `room-state.ts`'s `isFinalPhase(index, count)` (the top-up pause) stays index-based: a money rule, not the word (plan; `flags.topup` is off in phase 1).
- A 6–8-phase drop never gets the `phase.soon` banner (no kind to name), so its 0:10 phase starts unannounced: with the owner's "Phase {n}" question.
- `phaseKindOf` falls from a snapshot's null to REST's kind for the same index: both are the server's, and agree.
- demo.ts's stale "four phases" comment (before this diff) reworded.

## Contract requests
None.

## Gaps
- **A missing `kind` on the socket** is proven on the card (production path, live-cards.test) and in the room by a cast (phase-line.test). Detail's lobby shares the card's `cardPhase` branch. In e2e and dev builds the validator drops a message without `kind` (it's required in 0.13.28), so a dev build against a backend mid-deploy shows the last good state instead (L2). Production has no validator.
- **The cards' and Detail's null kind** are unit-tested only. The e2e draws the room.

## Follow-ups
- "Phase {n}" for a null kind, and the 6–8-phase drop's unannounced last phase: the owner's (the PM is asking).
- The guard as an ESLint `no-restricted-imports` rule (Q2).
- `liveStory` takes `phases` (L1).

## Deviations
- **Scope 2 and AC 2's "the waiting room's `phase.soon` banner" is dropped:** the waiting room has none. `phase.soon` comes only mid-drop, and `PhaseBanner` lives in the room (the PM agreed, 30 Nov).
- **A null `kind`:** the reset clause alone (the spec, the PM). The contract's suggested "neutral phase, its number" is the owner's call, raised by the PM as a low-priority question.
