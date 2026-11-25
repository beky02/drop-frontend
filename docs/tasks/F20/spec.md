---
id: F20
title: "Storybook out, one screen-quality check, lanes made safe"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded (parent: open while a split is)
depends_on: []
lane: alone
backend: [] # nothing: test and tooling only
owns: [] # the splits own every file: F20a, F20b, F20c, F20d
frames: []
touches_money: true # union of the splits' flags: F20d (fake timers in kept-order and use-join)
touches_live: false
touches_ui: true # F20b (pixel identity across the token rename)
touches_api: false
touches_security: true # F20a (the live build's mock-free check on the per-checkout fake-live port)
---
# F20 — Storybook out, one screen-quality check, lanes made safe

**Design frames:** none (no screen changes)  
**Depends on:** —  
**Read first:** docs/v2/plan.md §1–§5, then the split you run.

## Goal
Every later V2 task checks its screens the same way, in one place, and two lanes can build and test at once without
touching each other's servers. Storybook goes (the owner: no Storybook); what it proved moves to `checkScreen()` on
the real routes and to the components' own Vitest tests, with nothing lost.

## Split
Split into F20a, F20b, F20c (25 Nov 2026, project-lead: ~8 h as one task). Every scope item and acceptance criterion
of the single task is in one of them (renumbered), and no file is owned by two of them except the root
`package.json` (Notes).

| Split | What | Lane | Depends on | Size |
|---|---|---|---|---|
| [F20a](../F20a/spec.md) | Lanes made safe: ports per checkout, a scope per run, `superseded`, the Playwright config and root scripts (the e2e glob) | alone | — | M |
| [F20b](../F20b/spec.md) | V1 token aliases: free the three names V2 reuses | A | F20a | S |
| [F20c](../F20c/spec.md) | `checkScreen()` and one e2e spec per area | B | F20a | M–L |
| [F20d](../F20d/spec.md) | Fake timers in the kept-order and use-join tests (split from F20a by the owner, 25 Nov 2026) | A | F20b | S |

F20a runs alone because both lanes depend on it. Storybook's removal (stories, deps, `stories.test.tsx` → component
tests) moved to [F38](../F38/spec.md) in the hardening phase, by the owner's order: UI first. Then lane A runs F20b → F21 → F24 and lane B runs F22 → F20c → F23 →
F25: F20c fills lane B's wait for drop-backend's B17.

## Notes
- Root `package.json`: F20a makes every script edit except F20c's one `check` step for the e2e typecheck (F12's
  row). F20c runs after F20a, and no lane-A task edits the root `package.json` meanwhile.
- This parent is done when F20a, F20b, F20c and F20d are done; flipping it is the PM's (board files).
