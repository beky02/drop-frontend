---
id: F12c
title: "The re-review's later pass: BACKLOG §1's MAJOR-only rows"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F12a]
frames: []
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: false
---
# F12c — The re-review's later pass (MAJOR-only rows)

**Depends on:** F12a  
**Read first:** docs/tasks/F12a/report.md (its row table), docs/tasks/BACKLOG.md §1

## Scope
- The §1 rows F12a marks F12c (the lead's scope, 29 Nov 2026): F27c, F28a, F31b, F30d, F35, F25b's sim half, F34b,
  F36, F23b, F21d, F20c; the V1 rows whose code still runs (F04d and F04e's join keys, with BACKLOG's "triage F04d
  probes", and F05d–F05g with the 0.10.0 sync in `packages/live`); and any F12a finding past ~30 min.
- Panel by area on the files each row names; fixes proven red then green.

## Acceptance criteria
1. Each row's findings marked still fixed, regressed or moot, with file:line and the guarding test.
2. No BLOCKER or MAJOR left open; `pnpm verify` green if app code changed.

## Notes
- Whether F12c must finish before the telebirr UAT is the owner's call (BACKLOG §1's header: "not decided yet").
