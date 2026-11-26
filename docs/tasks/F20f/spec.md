---
id: F20f
title: "Storybook's real-browser checks on today's screens, and a typecheck for e2e/"
status: superseded # the owner, 26 Nov 2026: V1-only checks dropped, each moves onto its V2 screen (plan §2 speed-up) · todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20e]
lane: B # F22 → F20c → F20e → F20f → F23
backend: [] # nothing: e2e only
owns: ["e2e/{detail,topup,home,live-room}.spec.ts (the moved checks only)", e2e/tsconfig.json,
  "package.json: the `check` script's e2e typecheck step only (every other script edit is F20a's)",
  "e2e/imports.test.ts (new: the LOCAL_LIVE_* import ban, F20a Q7)",
  "type-only fixes the e2e typecheck finds in other e2e/ files, except e2e/routes.ts and e2e/smoke.spec.ts (F21's)",
  "e2e/v1-exempt.ts and its pin in e2e/check-screen.spec.ts (rows only, each in report.md)"]
frames: []
touches_money: false
touches_live: false
touches_ui: false # no screen changes
touches_api: false
touches_security: false
---
# F20f — Storybook's real-browser checks on today's screens, and a typecheck for `e2e/`

**Design frames:** none (no screen changes)  
**Depends on:** F20e (the area specs these checks join)  
**Size:** M (~1.5 h; split from F20c by the owner, 26 Nov 2026)  
**Review panel:** spec-verifier, quality-reviewer and a11y-i18n.  
**Read first:** docs/v2/plan.md §5, docs/tasks/F20a/report.md (the story checks that went dark; Q7),
`e2e/stories.spec.ts` as it was before F20a deleted it (`git show 45c4629^:e2e/stories.spec.ts`), BACKLOG's F12 row
"a typecheck for `e2e/`" and the F20a row on `LOCAL_LIVE_*` imports.

## Goal
What Storybook's e2e proved in a real browser comes back on today's real routes, and the e2e code is typechecked like
the rest of the workspace.

## Scope
- **Real-browser checks moved** from the deleted `stories.spec.ts` onto today's screens: Sheet focus trap, Escape and
  focus return → the join sheet (`detail.spec.ts`); amounts on one line → the top-up sheet's chips (`topup.spec.ts`);
  Tabs arrows/End/one stop and BottomNav slots/`aria-current` → Home (`home.spec.ts`); banner, skeleton and
  clock-pulse motion on and off → `live-room.spec.ts` and `home.spec.ts`. Its per-story axe, 48 px and Amharic loop
  is replaced by `checkScreen()` on the routes (F20c, F20e).
- **A typecheck for `e2e/`** (F12's BACKLOG row, its e2e half): `e2e/tsconfig.json` and one step in `pnpm check`; the
  type errors it finds are fixed with type-only edits.
- **F20a Q7:** `e2e/**` and `scripts/**` never import `LOCAL_LIVE_*` or `mocks/live-url` (4175 in Node, so a break shows
  only in a lane): a root grep test (`e2e/imports.test.ts`, picked up by the root Vitest), no lint config edit.

Out (do not build here):
- Any screen, copy or token change; Storybook's packages and component tests (F38); the Playwright config.
- The other half of F12's row (cap the fake server's scopes and frame logs, F05b SEC3): stays with F12.
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. report.md has the coverage table for every deleted `stories.spec.ts` test → the e2e test that now proves it, each
   real-browser check shown failing once on a deliberate break.
2. `pnpm check` typechecks `e2e/`: a deliberate type error in an e2e file fails it (shown).
3. `e2e/imports.test.ts` fails on a deliberate `LOCAL_LIVE_*` import in an `e2e/` and a `scripts/` file (shown).
4. `pnpm verify` passes (under the plan §2 lock); size-limit unchanged.

## Notes
- Parent F20c's AC3, AC4 and AC5, with F20a Q7 (the owner, 26 Nov 2026).
- F23 depends on F20f: it owns `live-room.spec.ts`, which this task edits.
- F24 moves F20f's BottomNav test out of `home.spec.ts` into `shell.spec.ts`; F26–F30 keep or move the others as they
  rebuild those screens.
