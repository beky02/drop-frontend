---
id: F20b
title: "V1 token aliases: free the three names V2 reuses"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: A
backend: [] # nothing: tokens and a mechanical class rename
owns: [packages/ui/tokens.css, packages/ui/styles.css, packages/ui/src/tokens.test.ts,
  apps/miniapp/src/lib/live-demo/panel.tsx (the token rename only),
  "V1 *.tsx under packages/ui/src, apps/*/app, apps/*/src: the three token renames only"]
frames: []
touches_money: false
touches_live: false
touches_ui: true # design-match proves pixel identity across the rename
touches_api: false
touches_security: false
---
# F20b — V1 token aliases: free the three names V2 reuses

**Design frames:** none (no screen changes: every PNG stays pixel-identical)  
**Depends on:** F20a  
**Size:** S (split from F20, 25 Nov 2026. The Storybook removal moved to F38, the hardening phase, by the owner's
"UI first" order.)  
**Read first:** CLAUDE.md, docs/v2/plan.md §2–§4, docs/tasks/F20/spec.md (the parent), `packages/ui/tokens.css`,
`packages/ui/styles.css`, `packages/ui/src/tokens.test.ts`, `docs/design/design-spec-v1.md` §2.

## Goal
The three token names V2 reuses with other values are freed, with no V1 screen changing by a pixel, so F21 only has
to give them their V2 values.

## Scope
- **The three token names V2 reuses with other values** (the `--c-text-2` / `--c-text-3` swap; `--e-sheet` changes):
  - Every V1 use moves to the role aliases `v1-secondary` (#55557a), `v1-body` (#3d3d5c) and `v1-sheet`, kept at
    today's values in `packages/ui/tokens.css` and the `@theme` (the 3 uses in `packages/ui/styles.css`).
  - The V1 uses: `text-text-2` ×105, `text-text-3` ×34, `border-text-2`, `bg-text-2`, `shadow-sheet` ×12, the inline
    `var(--c-text-2)` in `apps/miniapp/src/lib/live-demo/panel.tsx`, and any direct `var(--e-sheet)` such as
    `Sheet.tsx`'s.
  - A mechanical rename with no rendering change.
- **Lane order:** the rename touches the V1 live and waiting rooms, which F23 edits later in lane B. The PM doesn't
  start F23 while this is open (plan §2).
- **Tests:** a pin test holds the aliases to their values. `tokens.test.ts` (on `docs/design/design-spec-v1.md` since
  planning) accepts the three aliases as v1 §2's own values.

Out (do not build here):
- Storybook removal and the component tests that replace `stories.test.tsx` (F38).
- Any screen, copy or token value change (V2 values are F21's); V2 components (F24).
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `pnpm screens` before and after the rename, on the same base: every PNG pixel-identical (the diff command and its
   output in report.md).
2. The alias pin test fails if `v1-secondary` takes `#3d3d5c` (shown).
3. `rg` finds none of these left in `packages/ui/src`, `apps/*/app` or `apps/*/src`:
   - the utilities `text-text-2`, `text-text-3`, `*-text-2`, `shadow-sheet`;
   - `var(--c-text-2)`, `var(--c-text-3)`, `var(--e-sheet)`.
4. `pnpm verify` passes; size-limit unchanged.

## Notes
- Runs in lane A beside F22 and then F20c (lane B): neither touches `packages/ui` or a V1 screen.
- Gate: docs/v2/plan.md §4. No copy in this task.
