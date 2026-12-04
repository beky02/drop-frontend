---
id: F12h
title: "The fourth combined re-review: BACKLOG §1's rows after F12g (F12g's own, F55, F56, F54, F58, F57, F59, F57b, F63, F64, F57c, F66a, F68, F61, F70, and F66b once merged), before real users"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F57c, once F63, F64 and F66 have merged (the PM, 3 Dec 2026); the release-readiness review's blocker
depends_on: [F64, F63, F66b, F68, F61, F70, F70b]
touches_money: true
touches_live: true
touches_ui: false # flip if a fix changes a screen
touches_api: true
touches_security: true
owns:
  - docs/tasks/F12h/**
  - docs/tasks/BACKLOG.md # §1: the rows closed, kept or reopened
  - any file a confirmed regression's fix needs (listed in the plan, each with its row)
---
# F12h — The fourth combined re-review

**Read first:** BACKLOG §1 (the owner's rule: one review pass per task, each fix proven red then green, and **one
combined re-review before real users**); `docs/tasks/F12g/report.md` (the last re-review: its method and verdict table);
the reports of F55, F56, F54, F58, F57, F59, F57b, F63, F64, F57c, F66a, F68, F61, F70 and F66b (each row's fixes and
commits); the release-readiness review of
3 Dec 2026 (NO-GO for real users: these rows are its first blocker).

## Goal
Every review fix since F12g has had only its own task's single review pass. F57's money BLOCKER fix (`fb9de994`) is among
them. Before real users, re-review them all on main's code at once, as F12a/c/f/g did.

## Scope
1. For each row from F12g's own to the last merged (F57b, F63, F64, F57c, F66a, F68, F61, F70, and F66b), the reviewers
   the row names, on main's code. **The money BLOCKER fixes first**: F57 (`fb9de994`), F57c and F66a.
   - money: F57, F57b, F54, F58, F57c, F66a;
   - live-clock: F57, F57b, F59, F54, F55, F57c, F66a, F66b;
   - security: F56, F58, F63, F64, F68, F61, F70 (the session's refresh, sign-in and logout paths together);
   - contract: F59, F64, F68, F66b;
   - quality on all.
2. For each original BLOCKER or MAJOR, a verdict: still holds, no longer applies, or regressed. Give the file:line and
   the guarding test.
3. A regression is fixed here (red then green) only if it's small; otherwise it becomes its own task.
4. BACKLOG §1: close each row on proof, and move the "still not re-reviewed" line past the last row reviewed.

Out:
- New features. MINORs go to a follow-up row, not fixes here (as F12d did).

## Acceptance criteria
1. A verdict table for every row in `report.md`: reviewer, verdict, file:line, test.
2. No open BLOCKER or MAJOR; any regression fixed and proven, or filed as its own task.
3. `pnpm verify` green if code changed.

## Notes
- Size M (~2 h; the review pass runs the reviewers in parallel).
