---
id: F12a
title: "The combined re-review of the unreviewed fixes (BACKLOG §1), BLOCKER fixes first"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F36]
frames: []
touches_money: true
touches_live: true
touches_ui: false # flip (and bring in design-match) if a fix changes a screen
touches_api: true
touches_security: true
owns:
  - apps/miniapp/src/**
  - packages/api/src/mocks/**
  - packages/api/src/queries/**
  - packages/api/src/{problem,retry,index}.ts
  - packages/live/src/** # only for a finding there
  - packages/ui/src/kit/clock-panel/**
  - e2e/** # test fixes only
  - docs/tasks/F12a/**
  - docs/tasks/F12/spec.md
  - docs/tasks/F12b/spec.md
  - docs/tasks/F12c/spec.md
---
# F12a — The combined re-review (BACKLOG §1), BLOCKER fixes first

**Design frames:** —  
**Depends on:** F36 (every row's task is done)  
**Read first:** CLAUDE.md, docs/tasks/BACKLOG.md §1, each row's report, docs/tasks/F12/spec.md

## Goal
Before real users, the fixes that went in without a second look get one. The owner's rule (22 Nov 2026) was one
review pass per task, each fix proven by a test that fails before it; "not reviewed again is not the same as passed
review". This part re-reviews, on main's current code, the BLOCKER fixes and the main live-join fix, with the rows
that share their files, and triages every other §1 row.

## Scope
- **In (the PM's nine, 29 Nov 2026):** F25, F26a, F27b, F29b, F32a, F33, F34a, F34c, and main's live-join fix
  (8335a9b). **Folded (the same files):** F27a, F26b, F25b's Help half, the 0.13.25 auth-retry fix.
- **Panel by area (read-only):** money, live-clock, quality, security, contract on the files each row names. Each
  original BLOCKER or MAJOR is marked still fixed, regressed or moot, with file:line and the test that guards it.
- **Fixes after the panel**, each proven red then green. A finding needing more than ~30 min goes to F12c.
- **Triage of every other §1 row:** later pass (F12c) or closed with its proof (the fixed code is gone, or the fix was
  tests or docs only after a MINOR-only panel).

Out (do not build here):
- `apps/admin/**`, `packages/i18n/src/messages/admin/**` (lane B, F11); `packages/core-ts/**` without the PM's OK
  (lane B's F11b); `contracts/`.
- Devices, telebirr UAT, real-backend journeys, Lighthouse (F12b). The MAJOR-only rows (F12c).

## Acceptance criteria
1. `report.md` has a table of every §1 row, each marked in (with its verdicts), F12c, or closed with its proof (a
   `git grep` showing the fixed code is gone, or the diff tests or docs only).
2. Each in-row finding is marked still fixed, regressed or moot, with its file:line on the branch base and the test
   that guards it.
3. No BLOCKER or MAJOR stays open: each new one is fixed (failing before, passing after, in the report) or, past ~30
   min, a follow-up for F12c. F12a's own fixes are listed for a new §1 row.
4. Nothing touched in `apps/admin`, `contracts/` or `packages/core-ts` (unless the PM agreed).
5. `pnpm check` is green; `pnpm verify` is green if app code changed.

## Notes
- Split from F12 at its plan (29 Nov 2026, the PM): F12a now; F12b (devices, UAT) after F11; F12c (the MAJOR-only
  rows) after F12a.
