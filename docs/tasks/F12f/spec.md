---
id: F12f
title: "The second combined re-review: BACKLOG §1's rows after F40 (F12a to F42, then F12e), the last pass before real users"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026 (mini-app first)
depends_on: [F42] # F12e's row joins when F12e merges (below)
frames: []
touches_money: true
touches_live: true
touches_ui: false # flip (and bring in design-match's screens) if a fix changes a screen
touches_api: true
touches_security: true
owns:
  - the rows' globs below, for a finding's fix only
  - e2e/** # test fixes only; never F12e's smoke or scripts while F12e is open
  - docs/tasks/F12f/**
---
# F12f — The second combined re-review

**Read first:** docs/tasks/BACKLOG.md §1 (the note at its top, and the rows after F40: F12a, F12c, F12d, F30e, F41, F39,
F42; F12e's once it merges); docs/tasks/F12a/report.md and F12c's (how the first pass recorded a verdict); memory
`no-re-review-for-bug-fixes`.

## Goal
The owner's rule (22 Nov 2026): fixes merged without a second look get one combined review pass before real users. F12a
and F12c covered every row through F40. This pass covers the rest, so F12b (the owner's phone and telebirr) starts with
nothing unreviewed.

## Scope
- **The rows and their reviewers** (each row's "Re-review:" names them):
  - F12a: live-clock on `features/live/room-screen.tsx` (the resync's retries), quality on `src/config/**`;
  - F12c: money on the free-entry branches (detail, join, wait, result);
  - F12d: live-clock on the silent-socket "ended" latch, quality on the per-part room boundaries;
  - F30e: quality on `features/me/components/handle-sheet*`, contract on the mock "me" area;
  - F41: live-clock on the exits by the page's own code, security on the old-link redirect, money on
    `resendKeyedWrite`'s callers;
  - F39: design on G4/G6 and the kit's Skeleton, security on `deploy/nginx/render.mjs`, quality on `checkScreen()`'s
    rules;
  - F42: money on G5's vouched body and My drops' plurals, security on the style refusal and `style-src-attr 'none'`,
    quality on `checkScreen()`'s containing-block rule;
  - F12e's row, added when F12e merges: the lane merges main before its final verify and runs its reviewers then.
- Read-only reviewers on main's code. Each finding's fix is proven red then green, in the row's files only.

Out (do not build here): F12e's files while it's open (`e2e/live-backend.smoke.ts`, `scripts/api-mode.mjs`,
Lighthouse, the nginx syntax script); new features; the follow-ups in BACKLOG §4 unless a reviewer raises one as a
BLOCKER or MAJOR; `apps/admin`; `packages/core-ts` without the PM's word; contract syncs.

## Acceptance criteria
1. One report row per §1 row: its verdict (still fixed / regressed → fixed / moot / code gone), file:line on the
   review commit, the guarding test and the reviewer. The PM edits §1 from that list.
2. No BLOCKER or MAJOR left open; `pnpm verify` green.
3. F12e's row covered, or named as the one row still open if F12e hasn't merged when this task's other rows are done
   (the PM decides whether to wait).

## Notes
- The disk was at 99% during F42's verify (`ENOSPC` flakes): check `df -h` before the final verify, and tell the PM if
  it's under 10 GB free rather than cleaning anything outside this worktree.
