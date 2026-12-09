---
id: F102
title: "Desktop code off the phone's first load: the top bar, footer and desktop layouts load only at 1024 px and wider (room under the 300 kB gate)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F100] # main 8ab9eeac: /drops 298.68, / 298.43 of 300 kB
frames: [] # no visual change
touches_money: false
touches_live: false
touches_ui: true # the desktop chrome must look exactly as today
touches_api: false
touches_security: true # next.config.ts (the PM, 9 Dec)
owns:
  - docs/tasks/F102/**
  - apps/miniapp/src/shell/** # the desktop top bar, footer and chrome decision
  - "apps/miniapp/src/features/*/desktop/**: only their lazy boundaries and what the phone's first load pulls in"
  - "apps/miniapp/src/features/home/**, features/drops/**, features/drop/**, features/winners/**, features/how/**, features/fairness/**, features/help/**: only the imports that put desktop code in the phone's first load"
  - .size-limit.js # read only, unless a new route entry is needed
  - apps/miniapp/next.config.ts # experimental.cssChunking only (the PM, 9 Dec)
  - apps/miniapp/src/lib/page-messages.ts # /drops' Home keys (the PM, 9 Dec)
  - e2e/desktop-off-phone.spec.ts # AC3
---
# F102 — desktop code off the phone's first load

**Read first:**
- `.size-limit.js` and F100's report figures: `/drops` 298.68, `/` 298.43 and `/drop` 296.99 kB of the 300 kB gate
  (CLAUDE.md rule 10).
- F93's to F100's desktop work: `shell/` (the top bars, `desktop-pages.ts`, `use-desktop.ts`, the footer) and each
  `features/*/desktop/` folder with its `*-lazy.tsx` boundary.
- F98's loading pattern: the first paint is decided by CSS, and the skeleton markup is in the HTML.
- The memory on route-gate chunking lessons. Turbopack regroups chunks when a lazy chunk or a package import moves.

## Goal
Phones in telebirr never show the desktop chrome, but since F93 every desktop page has added about 1.2 kB to every
route's first load. The next desktop page (F103, the winner page) would push `/` and `/drops` past 300 kB. Load the
desktop-only code only at 1024 px and wider, so phones stop paying for it. Nothing changes on screen.

## Scope
1. Measure what the phone's first load carries for desktop: the top bars, the footer, the desktop-page list, and the
   desktop skeleton markup and CSS. Use the build's chunk lists and size-limit per route.
2. Move each desktop-only piece behind a lazy boundary loaded only when the desktop media query matches:
   - the signed-in and guest top bars, and the footer;
   - each page's desktop part, where it isn't already lazy.
   - Keep F98's rule: at 1024 px and wider, the first paint is desktop-shaped by CSS (a light placeholder for the top
     bar is fine). No layout jump when the lazy part arrives.
3. Keep a small CSS-only skeleton in the HTML where F98 needs it. Large desktop skeleton markup goes in the lazy part if
   the first paint stays right.
4. Report the per-route figures before and after in `report.md`.

Out:
- any visual or copy change;
- raising the gate (the owner's call, not asked here);
- phone code trims unrelated to desktop.

## Acceptance criteria
1. ~~`/`, `/drops` and `/drop` each drop by at least 4 kB of first load.~~ Amended (the PM, 9 Dec 2026; see Decided):
   every route gets lighter and none grows. `/` and `/drop` drop by at least 1.7 kB, `/drops` by at least 4 kB (with the
   payload trim).
2. At 1440 px every desktop page looks exactly as before: its screens pass unchanged, including F98's first-paint and
   no-jump checks. At 360 px, the phone screens pass unchanged.
3. A phone-width load (360 px) fetches no desktop-only chunk. An e2e test checks the network.
4. **The task gate is green:** small tests only (the owner, 9 Dec 2026). That's `pnpm check-changed`, the touched Vitest
   files, `pnpm build:mock`, the desktop and the phone Home/Drops/drop e2e specs, and `pnpm size`.

## Decided (9 Dec 2026, the PM)
- **This is a technical call, made by the PM** (memory: the PM decides technical calls). The owner was asked "trim or
  raise" and moved on to new pages. Trimming keeps CLAUDE.md rule 10 without asking for more. Raising stays the owner's
  decision.
- **AC1 amended (9 Dec 2026, the PM), after F102's measurements (plan.md):**
  - Removing every desktop byte, F98's first paint included, takes only 4.65 kB off `/drop`. F98's first-paint
    skeleton is about 1.3 kB of that.
  - So AC1 now reads: every route lighter, none grows; `/` and `/drop` by at least 1.7 kB; `/drops` by at least 4 kB.
  - Built as A + C:
    - **A:** `cssChunking: graph` (requestCost 1000) and the shell split. A desktop page's CSS stays on its own route
      from now on.
    - **C:** `/drops`' page messages trimmed to the Home keys it reads. It's a phone-bundle trim with no visual change,
      for the same goal. `apps/miniapp/src/lib/page-messages.ts` and `apps/miniapp/next.config.ts` join `owns`.
  - Not B: lightening F98's first paint changes its loading screens, which is the owner's call. AC2 stands.
  - The `next.config.ts` change adds security-reviewer to the panel. CLAUDE.md rule 1 allows a CSS-chunking option: it
    isn't a rewrite, redirect or header.

## Notes
- **Size:** S–M.
- **Reviewers:** spec-verifier, quality-reviewer and perf-budget (the bundle).
- Lane A. Merge yourself into local main when the task gate is green (never push). F103, the winner page, follows it in
  lane A.
