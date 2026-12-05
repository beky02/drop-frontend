---
id: F84
title: "The bottom nav on the guest Home too (the owner, 5 Dec 2026)"
status: planned # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F80] # starts when F80 merges, before F76
frames: ["V3 Guest home (hero slides)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F84/**
  - apps/miniapp/src/shell/app-shell.tsx # and its test
  - apps/miniapp/src/features/home/guest-home.tsx # bottom spacing only, if needed
  - e2e/home*.spec.ts # the guest Home's nav and screens
---
# F84 — The bottom nav on the guest Home too

**Read first:**
- `apps/miniapp/src/shell/app-shell.tsx`, where F77's plan D6 hides the nav on a settled guest's Home;
- `docs/tasks/F77/plan.md` D6;
- `docs/v3/plan.md`.

## Goal
The owner, 5 Dec 2026: "the bottom navigation should be there even if the user was not signed in." A guest on Home sees
the same floating bottom nav (Home · Drops · Winners · Me) as everyone else. This overrides the V3 board, which draws
the guest Home without it, and F77's D6.

## Scope
1. **Show the nav on every tab route,** guest Home included. The guest Home keeps its own header (F77) and gets the nav's
   bottom spacing, so the footer and the final card aren't hidden under it.
2. **Me for a guest** behaves as it already does from Drops and Winners, which a guest already sees with the nav. If
   that's a bare page, it opens the sign-in sheet instead (`reason=general`, `next=/me`). Write down what it does.
3. **No flash while the session starts:** the nav is there from the first paint on the four tab routes, with no
   appear-then-hide.
4. **Unchanged:**
   - the hero's fixed height and the button below it (F78);
   - Sign up free as the only strong button;
   - the sign-in sheet dims the nav with the page.

## Acceptance criteria
1. The shell's test is red first: a settled guest on Home gets the nav, as on the other tabs.
2. The guest Home's screens at 360×800 in en and am show the nav, with nothing hidden under it at the bottom.
   `checkScreen()` is green.
3. `pnpm check` green, plus the guest Home and auth e2e. A small fix, so no full verify; the next task's verify
   covers it.

## Notes
- Size S (~45 min). Reviewers: quality-reviewer, design-match.
