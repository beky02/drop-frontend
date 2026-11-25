---
id: F20c
title: "checkScreen() and one e2e spec per area"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: B # fills lane B's wait for drop-backend's B17 (F22 → F20c → F23)
backend: [] # nothing: e2e only
owns: [e2e/check-screen.ts, e2e/check-screen.spec.ts, e2e/fixtures.ts, e2e/tsconfig.json,
  "e2e/a11y.spec.ts, e2e/screens.spec.ts (deleted, folded into the area specs)",
  "e2e/{home,detail,topup,result,claim,settings,fairness,routes}.spec.ts (new)",
  "e2e/{welcome,session,live-room,wait-room,live-demo}.spec.ts (each state test ends in checkScreen())",
  "e2e/{home,detail,topup,result,claim,settings,fairness,welcome,live-room,wait-room}.ts (state helpers, where a state moves)",
  "package.json: the `check` script's e2e typecheck step only (every other script edit is F20a's)",
  "type-only fixes the e2e typecheck finds in other e2e/ files, except e2e/routes.ts and e2e/smoke.spec.ts (F21's)"]
frames: []
touches_money: false
touches_live: false
touches_ui: false # no screen changes: checkScreen() only reads the screens (a11y-i18n is on the panel all the same)
touches_api: false
touches_security: false # the phone rule is a test-side check of CLAUDE.md rule 9; no app code changes
---
# F20c — `checkScreen()` and one e2e spec per area

**Design frames:** none (no screen changes)  
**Depends on:** F20a (the static project's `*.spec.ts` glob, `pnpm screens`, the deleted story specs)  
**Size:** M–L (split from F20, 25 Nov 2026)  
**Review panel:** spec-verifier, quality-reviewer and a11y-i18n (the axe, 48 px, Amharic and motion rules are its
area), even though `touches_ui` is false.  
**Read first:** CLAUDE.md rules 8–10, docs/v2/plan.md §4–§5, docs/tasks/F20/spec.md (the parent), F20a's report.md
(the story checks that went dark), `playwright.config.ts` as F20a left it, `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`,
`e2e/routes.ts`, `e2e/stories.spec.ts` as it was before F20a deleted it (`git log --diff-filter=D -1 --
e2e/stories.spec.ts`), BACKLOG's F12 row "a typecheck for `e2e/`".

## Goal
Every later V2 task checks its screens the same way, in one place: one `checkScreen()` call at the end of each state
test proves accessibility, touch targets, width, Amharic sizing, motion, console health, copy and privacy, and writes
the screenshot. What Storybook's e2e proved in a real browser comes back on today's real routes.

## Scope
- **`checkScreen(page, testInfo, { name, locale, ownPhone? })`** in `e2e/check-screen.ts`, with an auto fixture in
  `e2e/fixtures.ts` that records console errors, page errors and use-intl's `MISSING_MESSAGE` from page creation.
  At 360 × 800 it fails on:
  - an axe violation (`WCAG` tags from `e2e/routes.ts`);
  - a visible target under 48 × 48;
  - any element wider than 360 or a horizontal scroll;
  - Amharic text under 13 px or line-height under 1.5;
  - a running animation outside `[data-essential-motion]`, checked only when the page runs with
    `reducedMotion: "reduce"` (every am test does; en keeps motion on);
  - a console or page error or a missing message;
  - visible `TODO(am)` or a raw key (`ns.key` text);
  - a full phone number: `+251` and 9 digits, or 9–10 bare digits not inside a longer alphanumeric run (so fairness
    hashes and seeds pass), unless `ownPhone` (E1/E2 only).

  Then it writes `e2e/screenshots/<name>-<locale>.png`.
- **One spec per area:** today's `a11y.spec.ts` and `screens.spec.ts` loops fold into `e2e/<area>.spec.ts` (home,
  detail, topup, result, claim, settings, fairness, routes, plus the existing welcome, session, live-room, wait-room,
  live-demo), each state test ending in `checkScreen()` in en and am. The drop detail's area spec is
  `e2e/detail.spec.ts` (F27 keeps that name). `routes.spec.ts` loops over every row of `ROUTES`, so F21's new
  placeholders join with no edit. `a11y.spec.ts` and `screens.spec.ts` go. F20a's glob picks the new files up with no
  config edit.
- **`e2e/routes.ts` is read, not edited:** F21 (lane A, possibly running alongside) edits it for its message imports
  and `needsDrop`. A helper this task needs goes in `check-screen.ts` or the area spec.
- **Real-browser checks moved** from the deleted `stories.spec.ts` onto today's screens: Sheet focus trap, Escape and
  focus return → the join sheet (`detail.spec.ts`); amounts on one line → the top-up sheet's chips (`topup.spec.ts`);
  Tabs arrows/End/one stop and BottomNav slots/`aria-current` → Home (`home.spec.ts`); banner, skeleton and
  clock-pulse motion on and off → `live-room.spec.ts` and `home.spec.ts`. Its per-story axe, 48 px and Amharic loop
  is replaced by `checkScreen()` on the routes.
- **A typecheck for `e2e/`** (F12's BACKLOG row): `e2e/tsconfig.json` and one step in `pnpm check`; the type errors
  it finds are fixed with type-only edits.

Out (do not build here):
- Any screen, copy or token change; Storybook's packages and component tests (F20b); ports, the Playwright config and
  every other root script (F20a).
- Migrating a V1 screen test beyond adding `checkScreen()` (V1 tests are deleted with their screens, plan §4).
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/check-screen.spec.ts`: one `page.setContent` fixture per rule fails `checkScreen()` with that rule's message,
   and a clean page passes; a full number passes only with `ownPhone`; a 64-character hex hash, a 10-digit run inside
   a longer alphanumeric string and a `DR-` code pass the phone rule; a running animation fails only under
   `reducedMotion: "reduce"`.
2. Every route-state that `a11y.spec.ts` and `screens.spec.ts` covered runs `checkScreen()` in en and am and writes its
   PNG (state count before = after, listed).
3. report.md has the coverage table for every deleted `stories.spec.ts` test → the e2e test that now proves it, each
   real-browser check shown failing once on a deliberate break.
4. `pnpm check` typechecks `e2e/`: a deliberate type error in an e2e file fails it (shown).
5. `pnpm verify` passes; size-limit unchanged.

## Notes
- Every later area spec (F21's routes, F24's shell, F26–F35's screens) ends its state tests in `checkScreen()`; F23,
  F26–F29 then own the area specs named here as they rebuild those screens.
- Gate: docs/v2/plan.md §4. No copy in this task.
