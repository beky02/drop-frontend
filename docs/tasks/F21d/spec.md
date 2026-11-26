---
id: F21d
title: "V2 base: each page loads its own copy (WithMessages)"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F21b]
lane: A
backend: [] # nothing: which copy each page loads
owns: [packages/i18n/src/**, packages/i18n/README.md,
  "apps/miniapp/app/**/page.tsx (the `<WithMessages>` wrapper only)", apps/miniapp/app/layout.tsx,
  "apps/miniapp/app/providers.tsx (the root messages only; F21c adds the slots)", apps/admin/app/layout.tsx,
  "apps/admin/app/**/page.tsx (the `<WithMessages>` wrapper only)", "docs/tasks/F21d/**"]
frames: [] # no screen changes
touches_money: false
touches_live: false
touches_ui: true # every page's copy: a11y-i18n (a missing namespace is a missing message), design-match (nothing V1 changes)
touches_api: false
touches_security: false
---
# F21d — each page loads its own copy

**Design frames:** none  
**Depends on:** F21b (the `messages/<ns>/` folders and `@drop/i18n/messages/<ns>`)  
**Read first:** CLAUDE.md rules 1, 8 and 10, docs/v2/plan.md §3–§4, ADR-F05, ADR-F08,
`packages/i18n/src/{provider.tsx,all-messages.ts,app-config.ts}`, `packages/i18n/README.md`,
`apps/miniapp/app/providers.tsx`, `apps/admin/app/layout.tsx`, docs/tasks/F21/spec.md (the parent),
docs/tasks/F21b/report.md. Split from F21b (the owner, 26 Nov 2026).

## Goal
A page loads only the copy it shows, so the big namespaces (`live`, `fairness`, `limits`) stop riding in every
route's first load. No user-visible change.

## Scope
- **`<WithMessages add={{ …namespaces }}>`** in `packages/i18n`: merges the namespaces it is given (each
  `@drop/i18n/messages/<ns>`'s `messages`) into the nearest provider for the current locale; a namespace already
  loaded is kept, not replaced.
- **The root `I18nProvider`** loads only what the shell and `packages/ui` read on every route (`common`, `states`);
  each of the 14 mini-app `page.tsx` wraps its screen in `<WithMessages>` with the namespaces that screen and its
  components read. The admin root loads `common` and `admin` (2 pages). English stays the default (ADR-F08).
- The test helpers that mount `I18nProvider` (`apps/miniapp/src/test/*.tsx` and the feature tests that do) keep
  every namespace, or load the page's own: the plan says which, and why.

Out (do not build here):
- Any screen's V2 copy (its own task); routes, links, slots (F21c; its 23 new pages follow this task's rule).
- Changing any V1 copy or V1 rendering.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A `WithMessages` test: a namespace given to it renders in en and am; one not given is a missing message; the
   locale switch re-renders the added namespaces in the new language.
2. `pnpm size`: each route's first load before and after (14 routes), in report.md; none grows, and the common-only
   root shrinks the pages that don't use the big namespaces (`live`, `fairness`, `limits`).
3. Every V1 e2e spec still passes (no V1 screen changed, no missing message: the console has no use-intl
   `MISSING_MESSAGE`).
4. `pnpm verify` passes (one final run at a time across the lanes, docs/v2/plan.md §2).

## Notes
- Parent F21's AC 6 and 7; split from F21b (the owner, 26 Nov 2026).
- At the plan gate: BACKLOG "loading only the active locale" (`F07a P4`, also `F10a P1`) is the same provider and
  messages; take it or leave it (the owner: decided at this task's gate).
- The `useT()` call sites with no namespace (48 on main `2accc23`) read dotted keys from the root (`t("live.bid")`): each page's
  `WithMessages` has to cover the namespaces those keys name, not only the ones passed to `useT(ns)`.
- `e2e/routes.ts` reads the folders from disk (F21b), so it needs no change here.
- F21b's folders added +2.03–2.05 kB gzipped to every route (94 JSON modules, each a Turbopack module of its own,
  while the root loads them all; figures in docs/tasks/F21b/report.md). AC2's "before" is main before F21b
  (`2accc23`, F21b's table) and after F21b: name both.
