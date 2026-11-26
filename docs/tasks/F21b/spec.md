---
id: F21b
title: "V2 base: i18n per namespace, each page loads its own copy"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F21a]
lane: A
backend: [] # nothing: copy files and their loading
owns: [packages/i18n/package.json, packages/i18n/src/**, scripts/check-i18n.mjs, scripts/check-i18n.test.mjs,
  "apps/miniapp/app/**/page.tsx (the `<WithMessages>` wrapper only)", apps/miniapp/app/layout.tsx,
  "apps/miniapp/app/providers.tsx (the root messages only; F21c adds the slots)", apps/admin/app/layout.tsx,
  "e2e/routes.ts (the message imports only)", "docs/tasks/F21b/**"]
frames: [] # no screen changes
touches_money: false
touches_live: false
touches_ui: true # every page's copy: a11y-i18n (namespaces, parity), design-match (nothing V1 changes)
touches_api: false
touches_security: false
---
# F21b — i18n per namespace

**Design frames:** none  
**Depends on:** F21a (lane A's order; no file in common)  
**Read first:** CLAUDE.md rules 1 and 8, docs/design/design-spec.md §3, docs/v2/plan.md §3–§4,
`docs/handoff/i18n/{en,am}.json` (keys only), ADR-F05, ADR-F08, `packages/i18n/src/{provider.tsx,app-config.ts,index.ts}`,
`scripts/check-i18n.mjs`, docs/tasks/F21/spec.md (the parent). Split from F21 (the owner, 26 Nov 2026).

## Goal
Each screen's copy lives in its own folder, so the two lanes fill their own namespaces without touching one file,
and a page loads only the copy it shows. No user-visible change.

## Scope
- **i18n per namespace:** `packages/i18n/src/messages/<ns>/{en,am}.json` plus `index.ts` (`export const messages =
  { en, am }`), imported as `@drop/i18n/messages/<ns>` (a package `exports` pattern, no barrel). Today's top-level keys
  move as they are (same keys, same copy, no call-site change). A folder is created now, empty (`{}`), for every
  namespace in `docs/handoff/i18n/en.json` (minus `_meta`), so screen tasks only fill their own; where a handoff name
  equals a V1 one (`common`, `home`, `join`, `result`, `wallet`, `fairness`, `limits`) the V1 copy sits there until
  that screen's task replaces it. Same key, other copy in V1 and the handoff (`join.payTitle`, `fairness.pledge`,
  `fairness.logTitle`, `limits.breakBody`): V1's copy stays. `app-config.ts` types `Messages` from every folder's
  `en.json` (type-only), so no later task edits it.
- **Loading:** the root `I18nProvider` loads only what the shell and `packages/ui` read on every route (`common`,
  `states`); each page wraps its screen in `<WithMessages add={{ …namespaces }}>`, which merges them into the nearest
  provider for the current locale. The admin root loads `common` and `admin`. English stays the default (ADR-F08).
- **`check-i18n.mjs`** globs `messages/*/`: each folder has both files, en/am parity, ICU arguments, Ethiopic in
  Amharic, the `TODO(am)` list, as today, per namespace. Its tests cover a missing file and a cross-folder mismatch.

Out (do not build here):
- Any screen's V2 copy (its own task); routes, links, slots (F21c).
- Changing any V1 copy or V1 rendering.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `node scripts/check-i18n.mjs` passes; its tests fail on a missing `am.json`, a key only in one language, and an
   ICU mismatch; `git diff --word-diff` of the moved messages shows no copy change.
2. `pnpm size`: each route's first load before and after, in report.md; none grows, and the common-only root shrinks
   the pages that don't use the big namespaces (`live`, `fairness`, `limits`).
3. Every V1 e2e spec still passes (no V1 screen changed, no missing message).
4. `pnpm verify` passes.

## Notes
- Parent F21's ACs 2, 6 and 7. If the plan goes past 2 h, AC2 (`WithMessages` loading) becomes its own split (the
  owner, 26 Nov 2026).
- At the plan gate: BACKLOG "loading only the active locale" (`F07a P4`) is the same provider and messages; take it or
  leave it there (the project-lead, F21 scope).
