---
id: F21b
title: "V2 base: i18n per namespace folders"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F21a]
lane: A
backend: [] # nothing: copy files and their check
owns: [packages/i18n/package.json, packages/i18n/README.md, packages/i18n/src/**, scripts/check-i18n.mjs,
  scripts/check-i18n.test.mjs, "e2e/routes.ts (the message imports only)", "docs/tasks/F21b/**"]
frames: [] # no screen changes
touches_money: false
touches_live: false
touches_ui: false # no screen or app file changes; a11y-i18n runs on the diff (packages/i18n: namespaces, parity)
touches_api: false
touches_security: false
---
# F21b — i18n per namespace folders

**Design frames:** none  
**Depends on:** F21a (lane A's order; no file in common)  
**Read first:** CLAUDE.md rule 8, docs/design/design-spec.md §3, docs/v2/plan.md §3–§4,
`docs/handoff/i18n/{en,am}.json` (keys only), ADR-F05, ADR-F08, `packages/i18n/src/{provider.tsx,app-config.ts,index.ts}`,
`scripts/check-i18n.mjs`, docs/tasks/F21/spec.md (the parent). Split from F21 (the owner, 26 Nov 2026), then split
again into F21b and [F21d](../F21d/spec.md) (the owner, 26 Nov 2026, at this task's start).

## Goal
Each screen's copy lives in its own folder, so the two lanes fill their own namespaces without touching one file.
The root still loads every namespace; [F21d](../F21d/spec.md) makes each page load its own. No user-visible change.

## Scope
- **i18n per namespace:** `packages/i18n/src/messages/<ns>/{en,am}.json` plus `index.ts` (`export const messages =
  { en, am }`), imported as `@drop/i18n/messages/<ns>` (a package `exports` pattern, no barrel). Today's 20 top-level
  keys move as they are (same keys, same copy, no call-site change). A folder is created now, empty (`{}`), for every
  namespace in `docs/handoff/i18n/en.json` (34, minus `_meta`), so screen tasks only fill their own; where a handoff
  name equals a V1 one (`common`, `home`, `join`, `result`, `wallet`, `fairness`, `limits`) the V1 copy sits there
  until that screen's task replaces it. Same key, other copy in V1 and the handoff (`join.payTitle`, `fairness.pledge`,
  `fairness.logTitle`, `limits.breakBody`): V1's copy stays. 47 folders. `app-config.ts` types `Messages` from every
  folder's `en.json` (type-only), so no later task edits it.
- **Loading (unchanged):** the root `I18nProvider` loads every namespace, as today; `e2e/routes.ts` reads the folders
  and keeps its `MESSAGES = { am, en }` export the same shape (lane B's F20c reads it).
- **`check-i18n.mjs`** reads `messages/*/`: each folder has both files, en/am parity, ICU arguments, Ethiopic in
  Amharic, the `TODO(am)` list, as today, per namespace. Its tests cover a missing file and a cross-folder mismatch.

Out (do not build here):
- `<WithMessages>`, the root loading only `common` and `states`, the admin loading `common` and `admin`, the size
  table: [F21d](../F21d/spec.md).
- Any screen's V2 copy (its own task); routes, links, slots (F21c).
- Changing any V1 copy or V1 rendering.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `node scripts/check-i18n.mjs` passes; its tests fail on a missing `am.json`, a key only in one language, and an
   ICU mismatch; a command shows every moved folder deep-equal (key order too) to its namespace in
   `git show main:packages/i18n/src/messages/{en,am}.json`, so no copy changed.
2. `@drop/i18n/messages/<ns>` resolves through the package `exports` pattern (a test resolves it by the package's
   name); `Messages` covers every folder (a test compares it with the folders on disk) and rejects a key that isn't in
   `en.json` (`@ts-expect-error`).
3. Every V1 e2e spec still passes (no V1 screen changed, no missing message). `pnpm size`: every route's first load
   before and after in report.md; the only growth is the per-namespace module overhead (Turbopack keeps each JSON
   file a module of its own), under the perf-budget trigger (+3 kB) and 290 kB, and F21d's per-page loading removes it.
4. `pnpm verify` passes (one final run at a time across the lanes, docs/v2/plan.md §2).

## Notes
- Parent F21's ACs 2 and 7. F21's AC 6 (each page loads its own copy, the size table) went to F21d (the owner,
  26 Nov 2026): past 2 h, `WithMessages` became its own split.
- AC3's size clause first read "no route change"; measured on 26 Nov, the 94 JSON modules add +2.03–2.05 kB gzipped to
  every route while the root loads them all (main `2accc23` built in place for the "before" figures). Reworded then by
  the implementing session, under docs/v2/plan.md's size rules (+3 kB perf-budget trigger, 290 kB stop), not by the
  owner: the PM's summary carries it to the owner. Figures in report.md; F21d's AC2 measures against `2accc23`.
- BACKLOG "loading only the active locale" (`F07a P4`, also `F10a P1`) is F21d's plan gate (the owner).
