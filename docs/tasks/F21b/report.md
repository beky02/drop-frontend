# F21b — report

## Review brief
- **What changed:** `packages/i18n/src/messages/{en,am}.json` became 47 folders `messages/<ns>/{en,am}.json` +
  `index.ts` (`export const messages = { en, am }`): V1's 20 namespaces moved as they are, the handoff's 34 each got a
  folder (7 shared with V1 keep V1's copy, 27 are `{}`). `package.json` exports `./messages/*` →
  `./src/messages/*/index.ts`. `app-config.ts` types `Messages` from every folder's `en.json`; `all-messages.ts` (new)
  gathers every namespace for the root, which `provider.tsx` loads as before (F21d makes pages load their own).
- **The check:** `scripts/check-i18n.mjs` reads every folder (`checkFolders`): all three files, objects only, no
  top-level JSON, at least one folder; then the existing per-key rules with the namespace in front. Tests:
  `scripts/check-i18n.test.mjs`, `packages/i18n/src/messages.test.tsx`.
- **e2e:** `e2e/routes.ts` reads the folders from disk (no JSON import), `MESSAGES = { am, en }` keeps its shape for
  lane B's F20c.
- **Risk:** a message going missing at runtime (a folder not loaded) — typecheck (`satisfies`) and the folders ↔ root
  test; copy changing in the move — the deep-equal command below.
- **The owner's decisions:** the split into F21b + F21d (given up front); no copy decisions. Specs: F21d new,
  F21c `depends_on: [F21d]` and its `placeholder` folder, F21's split line (outside F21b's owns, the PM's instruction).
- **Not done (F21d):** `<WithMessages>`, the common-only root, the admin's two namespaces, the size table.
- **Size:** every route +2.03–2.05 kB gzipped (≈ 1.1 kB the 94 JSON modules, ≈ 0.9 kB the root's glue, while the root
  loads every namespace). Under the +3 kB trigger and 290 kB; F21d removes it. AC3 reworded (spec Notes).

## Self-review
- Server is right, money, clock, idempotency: not touched (no app code). The "no message writes ETB" test now reads all
  47 folders through `ALL_MESSAGES`.
- New values: `ALL_MESSAGES` is read only by `provider.tsx` and `messages.test.tsx`; `Messages` types the use-intl
  `AppConfig`, `all-messages.ts` and `e2e/routes.ts` (grep).
- Async tests: the one async test awaits its `import()` before asserting.
- Static export: no app file changed; `pnpm build` writes the same routes and passes `check-static-export`.
- Boundaries: `packages/i18n` imports nothing new; `e2e/routes.ts` imports a type only from `packages/i18n` (it read
  the JSON by path before). A one-off probe in `apps/miniapp` (deleted) imported `@drop/i18n/messages/live` and
  `/dropCard`: Vitest 1 passed, `tsc --noEmit` exit 0, ESLint (boundaries) clean.
- Copy: no change (the deep-equal below). Screens: none changed (no screenshots, frames: none).
- Docs: plan's Files list and AC → tests names updated to the code's.

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| check-i18n › "fails on a namespace folder without am.json, and names it" | the `no <file>` error not pushed (also failed "…without index.ts…") |
| check-i18n › "fails on a key that sits in another folder in am (cross-folder mismatch), and names both" | folders merged without their namespace (`Object.assign(en, file)`) — 4 tests failed |
| check-i18n › "fails on the old top-level files, a folder without index.ts or JSON that isn't an object" | the top-level `*.json` check turned off (`if (false)`) |
| check-i18n › "fails on a folder with no namespace in it (a wrong path never passes) and on JSON that doesn't parse" | `namespaces.length === -1` |
| check-i18n › "passes an empty namespace (a handoff folder its screen task hasn't filled yet)" | an empty namespace refused (also failed "passes the real messages…") |
| check-i18n › the 7 rewritten folder cases | all 7 failed against main's script before it was changed (it read `messages/en.json`) |
| messages › "the root loads every folder in both languages, each one as its files hold it" | `winners` dropped from `all-messages.ts` (tsc failed too: `satisfies`) |
| messages › "@drop/i18n/messages/<ns> resolves by the package's name to the folder's index.ts (the exports pattern)" | the pattern pointed at `./src/messages/*.ts` |
| messages › "has a folder for every namespace in the handoff (docs/handoff/i18n), so a screen task only fills its own" | the `dropCard` folder and its line in `all-messages.ts` removed (only this test failed) |
| messages › "keys are typed" (the `liveRoom` case, reworded after review Q3) | `liveRoom/en.json` given a `noSuchKey`: tsc "Unused '@ts-expect-error'" (and `satisfies` caught am without it) |
| check-i18n › "fails on an index.ts that isn't the one template, a file wrapped in its own namespace, and a folder that isn't a name" (review Q1, Q6, a11y note) | red before the guards existed (exit 0); then each guard turned off alone (`index.ts` compare, the wrapped-file test, `NAMESPACE_NAME`): the test failed each time |

## No copy changed (AC1)
`node docs/tasks/F21b/same-copy.mjs` (every V1 folder vs `git show main:packages/i18n/src/messages/{en,am}.json`,
`JSON.stringify` equal, so key order too; every other folder `{}`; the file layout also equals
`JSON.stringify(…, null, 2)`, so Prettier left them as written):
```
en: 20 V1 namespaces, 488 messages, equal to main (key order too); 27 handoff folders are {}
am: 20 V1 namespaces, 488 messages, equal to main (key order too); 27 handoff folders are {}
SAME COPY: OK
```

## Size (`pnpm size`, gzipped first load, kB)
"main" is `2accc23` built in this worktree (main's `packages/i18n` checked out in place, then restored from HEAD);
it equals F21a's last column.

| Route | main 2accc23 | F21b | Δ |
|---|---|---|---|
| `/` | 267.32 | 269.36 | +2.04 |
| `/claim` | 267.21 | 269.25 | +2.04 |
| `/drop` | 275.41 | 277.45 | +2.04 |
| `/drop/live` | 281.21 | 283.25 | +2.04 |
| `/drop/result` | 267.59 | 269.63 | +2.04 |
| `/drop/wait` | 273.23 | 275.27 | +2.04 |
| `/practice` | 254.06 | 256.1 | +2.04 |
| `/settings` | 265.5 | 267.54 | +2.04 |
| `/settings/fairness` | 267.15 | 269.19 | +2.04 |
| `/settings/help` | 254.08 | 256.12 | +2.04 |
| `/settings/how` | 259.95 | 261.99 | +2.04 |
| `/settings/limits` | 266.21 | 268.25 | +2.04 |
| `/wallet` | 254.05 | 256.08 | +2.03 |
| `/welcome` | 258.01 | 260.05 | +2.04 |

Why (perf-budget's reconstruction of the built chunk, 2,081 B): ≈ 1.1 kB is the 94 JSON files, each a Turbopack
CommonJS module of its own (`,<id>,(e,t,r)=>{t.exports={…}}` plus an `e.i(<id>).default` at its use, ≈ 12 B gzipped
each; the 47 `index.ts` are inlined); ≈ 0.9 kB is `all-messages.ts`'s glue (47 bindings, the `NAMESPACES` map,
`Object.fromEntries`, compression lost across 94 small objects). By namespace, the 27 empty handoff folders are ≈ 1.0 kB
of it. Same bytes of copy (all messages: 14.9 kB gzipped, en 7.3, am 8.8).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check (lean gate) | PASS: typecheck, lint (boundaries), unit tests (i18n 22, miniapp 1063, ui 522, api 1305, live 222, core-ts 164, config 57, telebirr 15; root 178), i18n key check (47 namespaces, 1 `TODO(am)`: `admin.signInTitle`), contract types, Prettier, static export (source) | `pnpm check` |
| build | PASS: static export (out) OK, live build has no MSW | `pnpm build` |
| size | PASS, budget 300 kB; every route +2.03–2.05 kB (table above), largest `/drop/live` 283.25 kB | `pnpm size` |
| e2e (lean) | PASS: 410 passed, none flaky (smoke, a11y axe in en and am, welcome; they read every message through `e2e/routes.ts`) | `pnpm build:mock && playwright test --project=static e2e/smoke.spec.ts e2e/a11y.spec.ts e2e/welcome.spec.ts` |
| e2e loader | PASS: all 12 spec files load through the new `routes.ts` (817 tests listed) | `playwright test --list` |
| verify (final) | PASS in 339 s on `175405a` (`main` 2accc23 already in the branch), under the lock (taken 13:46:49 EAT, removed at the end): check (unit: miniapp 1063, ui 522, api 1305, live 222, core-ts 164, config 57, i18n 22, telebirr 15; root 179), build, size (as the table), e2e live 14 passed, static 801 passed, dev 2 passed; no flaky, no retry | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `node scripts/check-i18n.mjs`: "47 namespaces … OK"; `check-i18n.test.mjs` 19 passed, its missing-`am.json`, key-in-one-language (and cross-folder) and ICU cases proven red (Tests proven); `node docs/tasks/F21b/same-copy.mjs`: "SAME COPY: OK" (488 messages per language, key order too, against `2accc23`) |
| 2 | PASS | `messages.test.tsx` 9 passed: the exports pattern resolves all 47 by the package's name, no barrel; folders = `ALL_MESSAGES` = `Messages` (`satisfies`); `@ts-expect-error` twice (tsc); the apps' tools resolve it too (the deleted probe: Vitest, tsc, ESLint) |
| 3 | PASS | every V1 e2e spec passed in the final `pnpm verify` (817: live 14, static 801, dev 2; no missing message); size table above (+2.03–2.05 kB, under +3 kB and 290 kB), AC3 reworded (spec Notes) |
| 4 | PASS | `pnpm verify` exit 0 in 339 s on `175405a`, under the one-at-a-time lock |

## Review findings
Panel: spec-verifier PASS, quality-reviewer PASS, a11y-i18n PASS, perf-budget PASS (design-match not run: no screen or
app file changed). The first launch stalled at the owner's usage limit and finished later; duplicates started meanwhile
were stopped unread. No BLOCKER, no MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec-verifier | MINOR | plan's AC3 row still said "size equal before/after" | fixed in the review-fix commit |
| S2 | spec-verifier | MINOR | AC3 reworded without naming who accepted it | fixed: spec Notes say the implementing session did, under docs/v2/plan.md's size rules, not the owner; the PM carries it to the owner |
| S3 | spec-verifier | MINOR | F21d's AC2 didn't name its baseline | fixed: "none grows against main `2accc23` (before F21b)" |
| S4 | spec-verifier | MINOR | `same-copy.mjs` read `main:`, gone after the merge | fixed: pinned to `2accc23` |
| P1 | perf-budget | MINOR | the size "why" covered only half the growth | fixed: ≈ 1.1 kB JSON modules + ≈ 0.9 kB `all-messages.ts` glue (report, plan, F21d Notes) |
| P2 | perf-budget | MINOR | no cheap fix inside F21b | accepted until F21d: leaving the 27 empty folders out breaks "the root loads every namespace", the folders ↔ root test and `satisfies`, and puts screen tasks back in one shared file; a JSON loader rule is in `next.config` (outside owns) |
| Q1 | quality-reviewer (and a11y-i18n's note) | MINOR | `index.ts` checked for presence only; after F21d nothing would catch a swapped or wrong one | fixed: `check-i18n` compares each with one template (`INDEX_TS`), test proven |
| Q2 | quality-reviewer | MINOR | `e2e/routes.ts`'s comment says "what the root loads", false after F21d | fixed: "every namespace folder on disk (what the pages load between them)" |
| Q3 | quality-reviewer | MINOR | the `liveRoom.title` type case goes stale when F28 fills the folder | fixed: `liveRoom.noSuchKey`, proven |
| Q6 | quality-reviewer | note | a file wrapped in its own namespace (a paste from the handoff) passes | fixed (cheap guard), proven |
| A1 | a11y-i18n | note | folder names aren't checked to be identifiers (`live.room` would collide with dotted keys) | fixed: `NAMESPACE_NAME`, proven |
| Q4 | quality-reviewer | note | a new namespace edits two shared lists (`app-config.ts`, `all-messages.ts`) | no change: all 47 exist now; documented in the README |
| Q5 | quality-reviewer | note | `e2e/` is in no tsconfig, so `routes.ts`'s `Messages` types are editor-only | follow-up (F20f's e2e typecheck); runtime fails loudly on a missing file or key |
| Q7 | quality-reviewer | note | `.claude/skills/frontend-patterns/SKILL.md:220` still describes one `en.json` | follow-up (outside owns, `.claude/`) |

Notes (no decision needed): perf-budget P3, the runtime cost is nil (`ALL_MESSAGES` built once, stable identity);
the `admin` namespace ships in the mini-app bundle (as on main), F21d's root drops it; a11y-i18n, `fairness.pledge` is
an object in V1 and a string in the handoff, so F34 changes its call sites when it replaces the copy.

The fixes were not re-reviewed (MINORs only, docs/tasks skill); each code fix is proven by a break above.

## Gaps
- Turbopack resolving `@drop/i18n/messages/<ns>` from an app is not exercised yet (no app imports it until F21d);
  Node, Vitest, tsc and ESLint are. The pattern has no conditions, so Turbopack follows the same rule.
- `e2e/routes.ts`'s types aren't checked by any gate (Q5).

## What changed
- 47 namespace folders `packages/i18n/src/messages/<ns>/{en,am}.json` + `index.ts`: V1's 20 moved unchanged, one per
  handoff namespace (7 shared keep V1's copy, 27 `{}`); `@drop/i18n/messages/<ns>` through a package `exports` pattern.
- `Messages` typed from every folder (`app-config.ts`); `all-messages.ts` gathers them for the root provider, which
  loads every namespace as before.
- `check-i18n.mjs` per folder: the three files, the one `index.ts` template, objects only, names, no top-level JSON,
  then the existing rules with the namespace in front.
- `e2e/routes.ts` reads the folders from disk; `MESSAGES = { am, en }` keeps its shape.
- Split: F21d's spec (new), F21c depends on F21d and owns `messages/placeholder/*`, F21's split line.

## Deviations from the design
None: no screen changed (frames: none).

## Contract requests
none

## Follow-ups
- `.claude/skills/frontend-patterns/SKILL.md:220`: describe `messages/<ns>/` folders, which folder a screen task fills,
  and the two lines a new namespace needs (Q7; outside owns).
- `docs/tasks/F36/spec.md:12` owns `packages/i18n/src/messages/{en,am}.json`, which no longer exist: point it at the
  folders (quality-reviewer's note).
- e2e typecheck (F20f): `e2e/routes.ts`'s `Messages` cast is unchecked today (Q5).
- Screen tasks: V1 folders sit beside handoff folders for the same screen (`detail`/`dropDetail`, `how`/`howItWorks`,
  `wait`/`waitingRoom`, `live`/`liveRoom`, `claim`/`claimConfirm`/`claimStatus`, `settings`/`me`): each V2 screen task's
  plan says which it fills and when the V1 one goes (a11y-i18n's note).
- F34: `fairness.pledge` changes shape (object → string) when the handoff's copy replaces V1's.
- For the PM: README rows for F21b (title, status), F21c (depends on F21d), a new F21d row; BACKLOG `F07a P4` and
  `F10a P1` are the same item, both at F21d's gate; AC3's size rewording to the owner's summary (S2).
