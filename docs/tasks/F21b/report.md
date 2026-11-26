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
- **Size:** every route +2.03–2.05 kB gzipped (94 JSON modules, each its own Turbopack module while the root loads
  all; `index.ts` files are inlined). Under the +3 kB trigger and 290 kB; F21d removes it. AC3 reworded (spec Notes).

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
| messages › "keys are typed" (the `liveRoom` case) | `liveRoom/en.json` given a `title`: tsc "Unused '@ts-expect-error'" (and `satisfies` caught am without it) |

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

Why: the built chunk holds each namespace as `{en:e.i(<id>).default,am:<var>.default}` — the 47 `index.ts` and
`all-messages.ts` are inlined, but the 94 JSON files stay modules of their own (an id and a wrapper each, where main had
2). Same bytes of copy.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check (lean gate) | PASS: typecheck, lint (boundaries), unit tests (i18n 22, miniapp 1063, ui 522, api 1305, live 222, core-ts 164, config 57, telebirr 15; root 178), i18n key check (47 namespaces, 1 `TODO(am)`: `admin.signInTitle`), contract types, Prettier, static export (source) | `pnpm check` |
| build | PASS: static export (out) OK, live build has no MSW | `pnpm build` |
| size | PASS, budget 300 kB; every route +2.03–2.05 kB (table above), largest `/drop/live` 283.25 kB | `pnpm size` |
| e2e (lean) | PASS: 410 passed, none flaky (smoke, a11y axe in en and am, welcome; they read every message through `e2e/routes.ts`) | `pnpm build:mock && playwright test --project=static e2e/smoke.spec.ts e2e/a11y.spec.ts e2e/welcome.spec.ts` |
| e2e loader | PASS: all 12 spec files load through the new `routes.ts` (817 tests listed) | `playwright test --list` |
| verify (final) | pending: after the review fixes, with `main` merged, under the lock | `pnpm verify` |
