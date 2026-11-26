# F21b — plan

**Auto-approved** (chain mode, lane A; `/task F21b auto` from the PM, 26 Nov 2026). The owner's answers given up front:
F21b split now into F21b (folders, the check, `exports`, types; the root still loads everything) and F21d
(`WithMessages`, the common-only root, the size table); F21c then depends on F21d. No product or copy decisions.

## Understanding
Today every string sits in two files, `packages/i18n/src/messages/{en,am}.json`, so the two V2 lanes would edit the
same file for every screen. This task moves each of the 20 V1 top-level namespaces into its own folder
`messages/<ns>/{en,am}.json` with an `index.ts` (`export const messages = { en, am }`), creates an empty folder for
each of the handoff's 34 namespaces (7 of them are V1 names and keep V1's copy), and makes the folders importable as
`@drop/i18n/messages/<ns>`. `app-config.ts` types `Messages` from every folder, the key check runs per folder, and
`e2e/routes.ts` reads the folders. The root provider still loads every namespace, so nothing a user sees changes;
F21d makes each page load its own.

## Doc conflicts and decisions
- **Split (the owner, 26 Nov 2026):** F21b = parent ACs 2 and 7; F21d (new spec from `_template.md`) = parent AC 6.
  F21b's spec is rewritten for the split (title, owns, ACs), F21c's `depends_on` becomes `[F21d]`.
- **AC1's proof of "no copy change"** (the lead's scope fix): `git diff --word-diff` can't show it when 2 files become
  47; the proof is a command that deep-equals each folder (key order too, `JSON.stringify`) with its namespace in
  `git show main:…/{en,am}.json`. Output in report.md.
- **F21c's `owns`** named `messages/common/*` for `placeholder.*`; V1's `placeholder` becomes its own folder, so it now
  names `messages/placeholder/*` (the lead's scope fix).
- **Each folder's file holds the namespace's inner object** (`live/en.json` is `{ "bid": … }`, not
  `{ "live": { … } }`): no folder can define another namespace's keys, and the check's messages still read
  `am live.bid: …`. Assumption, the lead's suggestion.
- **Same key, other copy** (`join.payTitle`, `fairness.pledge`, `fairness.logTitle`, `limits.breakBody`): V1's copy
  stays; the handoff's copy is not brought in at all (each screen task fills its own folder).
- **Empty handoff folders** hold `{}` in both languages; the check accepts an empty namespace (nothing to compare).
- **No new dependency.** The root aggregate (`all-messages.ts`) is a static list: Turbopack has no `import.meta.glob`.
- **e2e reads the folders from disk** (`node:fs`), not through `all-messages.ts`: the root is `"type": "module"` and
  Playwright's Node ESM loader may refuse a JSON import without `with { type: "json" }` (the lead's risk); reading
  the folders also picks up every later namespace with no edit, and survives F21d changing the root.

## Design
- `packages/i18n/src/messages/<ns>/en.json`, `am.json`: the namespace's object, written by a one-off script from
  main's two files (byte-for-byte the same values, same key order), `JSON.stringify(…, null, 2)` + newline (Prettier's
  JSON layout). 47 folders = 20 V1 + 34 handoff − 7 shared.
- `messages/<ns>/index.ts`: `import am from "./am.json"; import en from "./en.json"; export const messages = { en, am };`
- `packages/i18n/package.json` `exports`: `"./messages/*": "./src/messages/*/index.ts"` (the pattern; no barrel).
- `app-config.ts`: `import type <ns> from "./messages/<ns>/en.json"` × 47 and `export type Messages = { <ns>: typeof
  <ns>; … }`; the `use-intl` `AppConfig` uses it. A new folder needs one line here; nothing else types it.
- `all-messages.ts` (new): imports every folder's `messages`; `ALL_MESSAGES: Record<Locale, Messages>` built from a
  `NAMESPACES` object that `satisfies` `{ [K in keyof Messages]: { en: Messages[K]; am: Messages[K] } }` (a folder
  missing from it, or an `am.json` missing an `en` key, fails typecheck). The root loads it until F21d.
- `provider.tsx`: `MESSAGES` becomes `ALL_MESSAGES`; nothing else changes. `index.ts` exports `type Messages`.
- `scripts/check-i18n.mjs`: `checkFolders(dir)` reads `dir/*/`: a stray `*.json` at the top (the old layout) is an
  error; each folder needs `en.json`, `am.json` and `index.ts`; each JSON must parse and be an object; then
  `checkMessages({ en: { [ns]: en }, am: { [ns]: am } })` as today, so every rule and message stays per key with the
  namespace in front. No folder at all is an error (a wrong path must not pass). Output names the namespace count.
- `e2e/routes.ts`: `MESSAGES = { am, en }` built by reading `packages/i18n/src/messages/*/{am,en}.json`, typed
  `Record<Locale, Messages>` (type-only import from `app-config.ts`); `titleFor`'s cast uses `Messages`.
- No query keys, error codes, idempotency keys or ETB amounts: nothing about the API or money changes.
- i18n keys added: none. Moved: all 20 V1 namespaces, unchanged.

## Screens and states
No screen changes (frames: none). The V1 e2e specs (`pnpm verify`) prove no message went missing; no screenshots.

| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| — | every V1 route | as today | `pnpm verify`'s e2e (live, static, dev projects) | none (no change) |

## Files
- `packages/i18n/src/messages/{en,am}.json` — deleted (moved into folders).
- `packages/i18n/src/messages/<ns>/{en,am}.json`, `index.ts` × 47 — the folders.
- `packages/i18n/package.json` — the `./messages/*` export pattern.
- `packages/i18n/src/app-config.ts` — `Messages` from every folder's `en.json`.
- `packages/i18n/src/all-messages.ts` — every namespace, for the root until F21d.
- `packages/i18n/src/provider.tsx` — loads `ALL_MESSAGES`.
- `packages/i18n/src/index.ts` — exports `type Messages`.
- `packages/i18n/src/messages.test.tsx` — reads `ALL_MESSAGES`; new tests (folders ↔ types ↔ root, the exports
  pattern, the handoff's namespaces).
- `packages/i18n/README.md` — the messages layout and the rule for a new namespace.
- `scripts/check-i18n.mjs`, `scripts/check-i18n.test.mjs` — per folder; the failing cases.
- `e2e/routes.ts` — the message imports only.
- `docs/tasks/F21b/{spec,plan,report}.md` — this task.
- Outside F21b's `owns` (the PM's instruction for the split, lane A only): `docs/tasks/F21d/spec.md` (new),
  `docs/tasks/F21c/spec.md` (`depends_on`, the `placeholder` folder), `docs/tasks/F21/spec.md` (the split line).

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 | `check-i18n.test.mjs` › "passes the real messages and lists their TODO(am) keys" | the CLI on the real folders exits 0 |
| 1 | `check-i18n.test.mjs` › "fails on a namespace folder without am.json, and names it" | missing file → exit 1 + the folder named |
| 1 | `check-i18n.test.mjs` › "fails on an en key missing from am, and names it" | a key only in one language |
| 1 | `check-i18n.test.mjs` › "fails on a key that sits in another folder in am (cross-folder mismatch), and names both" | home's key in join's am → both named |
| 1 | `check-i18n.test.mjs` › "fails on a placeholder that differs in name" | ICU mismatch through the folders |
| 1 | `check-i18n.test.mjs` › "fails on the old top-level files, a folder without index.ts or JSON that isn't an object" | the layout guard |
| 1 | `check-i18n.test.mjs` › "fails on a folder with no namespace in it (a wrong path never passes) and on JSON that doesn't parse" | a wrong path or broken file never passes |
| 1 | `check-i18n.test.mjs` › "passes an empty namespace (a handoff folder its screen task hasn't filled yet)" | the 27 empty folders are allowed |
| 1 | the deep-equal command (report.md) | every moved namespace equals main's, key order too |
| 2 | `messages.test.tsx` › "@drop/i18n/messages/<ns> resolves by the package's name to the folder's index.ts (the exports pattern)" | Node resolves the `exports` pattern for all 47, no barrel; `live`'s module equals the root's `live` |
| 2 | `messages.test.tsx` › "the root loads every folder in both languages, each one as its files hold it" | folders on disk = `ALL_MESSAGES` keys (both languages), each equal to its files; `Messages` via `satisfies` (typecheck) |
| 2 | `messages.test.tsx` › "keys are typed" (existing) + a handoff-only namespace case | `@ts-expect-error` on a key not in `en.json` |
| 2 | `messages.test.tsx` › "has a folder for every namespace in the handoff (docs/handoff/i18n), so a screen task only fills its own" | `docs/handoff/i18n/en.json` keys ⊆ folders |
| 3 | `pnpm verify` e2e (live, static, dev); `pnpm size` | every V1 spec passes; every route before/after in report.md, growth only the module overhead, ≤ +3 kB, < 290 kB |
| 4 | `pnpm verify` | green, under the lock |

## Risks
- **A message goes missing at runtime** (a folder not in `all-messages.ts`): typecheck (`satisfies`) and the
  folders ↔ root test; the e2e specs read real screens.
- **Copy changes by accident in the move:** the script copies values, the deep-equal command proves it.
- **The `exports` pattern doesn't resolve in a tool** (TS bundler resolution, Turbopack, Vitest): Node resolution is
  tested; F21d is the first app import — a one-off check from `apps/miniapp` (tsc + vitest) goes in report.md.
- **Playwright loading JSON:** avoided (fs). Lane B's F20c reads `MESSAGES` unchanged in shape.
- Money, live/clock, privacy, security: not touched.
- **Bundle (measured in Phase 3, 26 Nov):** the same JSON, but Turbopack keeps each of the 94 files a module of its own
  (`e.i(id).default` + a wrapper, ≈ 1.1 kB; the `index.ts` files are inlined) and `all-messages.ts`'s glue (≈ 0.9 kB):
  +2.03–2.05 kB gzipped on every route, `/drop/live`
  283.25 kB. Under the +3 kB perf-budget trigger and 290 kB; temporary, F21d's per-page loading takes most namespaces
  off each route. AC3's size clause reworded (spec Notes); perf-budget added to the panel to check the reading.
- Accessibility: none (no screen). Amharic: unchanged copy; the check still enforces parity per folder.

## Out of scope
`<WithMessages>`, the common-only root, the admin's `common` + `admin`, loading only the active locale, the size
table (F21d); any V2 copy (screen tasks); routes and slots (F21c).

## Sub-tasks
Split done at the start (the owner): F21d. F21b stays one PR (~47 small folders written by a script, plus the check).
