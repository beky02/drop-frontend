---
id: F12i
title: "The fifth combined re-review: BACKLOG §1's rows after F12h (F72, merged with no review at all; F71; F73; F62), before real users"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F73, once F71 and F62 have merged (the PM, 4 Dec 2026)
depends_on: [F72, F71, F73, F62]
touches_money: true # F72's MN1, MN2 and the pay tap's clock
touches_live: true # F71, F62, and F73 if a live-room import moved
touches_ui: false # flip if a fix changes a screen
touches_api: true
touches_security: true # F72's session changes; F62's log
owns:
  - docs/tasks/F12i/**
  - docs/tasks/BACKLOG.md # §1: the rows closed, kept or reopened
  - any file a confirmed regression's fix needs (listed in the plan, each with its row)
---
# F12i — The fifth combined re-review

**Read first:** BACKLOG §1 (the owner's rule: one review pass per task, each fix proven red then green, and **one
combined re-review before real users**); `docs/tasks/F12h/report.md` (the last re-review: its method and verdict table);
the reports of F72, F71, F73 and F62.

## Goal
F72 merged on 4 Dec 2026 with **no review panel at all** (the owner's stop for the weekly limit). F71, F73 and F62 each have
only their own single pass. Re-review them on main's code at once, as F12h did.

## Scope
1. **F72 first, as a first review** (it never had one): security (the session: SEC-N1, SEC-N2, C2; the release check's
   loopback pattern), money (MN1, MN2, the pay tap's monotonic clock), quality on all; design-match on the legal links'
   48 px targets.
2. Then the re-review of each later row's fixes, with the reviewers its row names:
   - live-clock: F71, F62, and F73 if a live-room import moved;
   - contract: F71 (0.13.38);
   - security: F62 (nothing secret in the log);
   - quality on all.
3. For each BLOCKER or MAJOR: a verdict (still holds, no longer applies, regressed) with file:line and the guarding test.
4. A regression is fixed here (red then green) only if it's small; otherwise it becomes its own task. MINORs go to a
   follow-up row.
5. BACKLOG §1: close each row on proof, and move the "still not re-reviewed" line past the last row reviewed.

## Acceptance criteria
1. A verdict table for every row in `report.md`: reviewer, verdict, file:line, test.
2. No open BLOCKER or MAJOR; any regression fixed and proven, or filed as its own task.
3. `pnpm verify` green if code changed.

## Notes
- Size M (~2 h; the reviewers run in parallel). Run it once F62 merges; if the owner wants it sooner, it can cover F72,
  F71 and F73 and leave F62 to its own pass.
