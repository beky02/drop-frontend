---
id: F91
title: "The two red e2e tests: the smoke's Home step on a hidden match, and live-joined-toast's flake"
status: done # verified 7 Dec 2026 (pnpm verify green, no flaky); todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F90b] # merged d1b53117
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: false
owns:
  - docs/tasks/F91/**
  - e2e/live-backend.smoke.ts
  - e2e/live-room.spec.ts
  - e2e/live-room.ts # the joined-toast case (the lead's scope, plan.md)
  - e2e/home.spec.ts # C2's kit fixtures only
  - e2e/home-hero.spec.ts # C2's kit fixtures only
---
# F91 — the two red e2e tests

**Read first:** `docs/tasks/BACKLOG.md` "From F90b" (the three rows marked → F91), F90b's `report.md` Gaps, and the
memories on smoking from a worktree (`DROP_PORT_BASE=4173`) and the Node PATH for builds.

## Why
Every push needs a green full smoke on main, and the smoke's Home step is red. Main has F90 and F90b unpushed, 47
commits ahead of origin. `live-joined-toast` has flaked in six final verifies in a row: F62, F75, F85, F86, F90 and
F90b.

## Scope
1. **The smoke's Home step** (`e2e/live-backend.smoke.ts:627`, "the live app's Home lists drop-backend's drops"):
   - `getByText(listed[0].product.name).first()` lands on a hidden `<span class="truncate">` now that a kit is listed
     first.
   - Match a visible element instead (`.filter({ visible: true })`, or Home's region).
2. **`e2e/live-room.spec.ts` `live-joined-toast-{en,am}`:**
   - F90's reading: the test's URL listener attaches after the join sheet's own `?sheet=join` navigation.
   - Confirm that it's the test, not the join-while-live room (F28a L3), then fix the test.
   - **If it's the app,** stop and report it to the PM as a bug. Don't paper over it in the test.
3. **C2, only if it stays e2e-fixture-only:** the kits in `e2e/home.spec.ts:394-405` and `e2e/home-hero.spec.ts:55-66`
   clone the TV, with two `imagesSmall` and highlights. A KIT's highlights are always empty, so give them one small
   photo and no prize text, by 0.13.45's rules.

Out: any app code; the full smoke on main before a push (the PM's step, after F91).

## Acceptance criteria
1. **The smoke's Home step is green** against local drop-backend with a kit listed first (`--grep "Home lists"`), from
   the worktree with `DROP_PORT_BASE=4173`. If drop-backend is down, say so; never start it yourself.
2. **`live-joined-toast-{en,am}` is green 30 times in a row** (`--repeat-each=30`), with `--workers` at the verify's
   count so the load matches.
3. `pnpm verify` is green, with no flaky retry on `live-joined-toast`.

## Notes
- **Size:** S, about 45 min. e2e only, so the reviewers are spec-verifier and quality-reviewer.
- Merge yourself into local main when green (never push). The PM then runs the full smoke on main and asks the owner
  about a push.
