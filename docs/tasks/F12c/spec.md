---
id: F12c
title: "The re-review's later pass (BACKLOG §1's other live rows) and free entry"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F12a]
frames: ["V2Detail", "V2Join", "V2JoinLive", "V2Joined", "V2Waiting"]
touches_money: true
touches_live: true
touches_ui: true
touches_api: true
touches_security: true
owns:
  - apps/miniapp/src/features/drop/detail-bar.tsx
  - apps/miniapp/src/features/drop/drop-detail.tsx # the toast's and the cost line's entry argument only (F40 owns its back controls)
  - apps/miniapp/src/features/join/{join-sheet,joined-screen,entry-label}.ts*
  - apps/miniapp/src/features/wait/components/get-ready.tsx
  - apps/miniapp/src/features/{drop,join,wait}/**/*.test.tsx
  - packages/i18n/src/messages/{dropDetail,join,waitingRoom}/{en,am}.json
  - docs/v2/money-copy.md # the Free rows, once the owner approves them
  - e2e/{detail,join,wait-room}* # the free states
  - the 28 rows' globs (docs/tasks/F12a/report.md "F12c's rows"), for a finding's fix only, never F40's back controls
  - docs/tasks/F12c/**
  - docs/tasks/F12d/spec.md
---
# F12c — The re-review's later pass, and free entry

**Depends on:** F12a  
**Read first:** docs/tasks/F12a/report.md (its row table and "F12c's rows"), docs/tasks/BACKLOG.md §1,
docs/tasks/F12c/free-entry-lines.md

## Goal
The second half of the combined re-review: the 28 BACKLOG §1 rows whose fixed code still runs get their one more look
before real users. And the owner's call (29 Nov 2026): a free entry reads "Free" everywhere its fee shows, never "ETB 0".

## Scope
- **Free entry first** (the owner, through the PM): Detail's bar and cost card, the join sheet, its toast, the waiting
  room's Get ready row, the You're-in screen. Lines drafted by script from approved strings, checked once by the owner
  before they ship (`free-entry-lines.md`). Folded: F12a M2 ("Plenty left" tested shown too) and F29b D1's weak guard
  (a waiting-room screenshot with a four-digit balance).
- **The panel** (read-only) over the 28 rows (F12a's triage) and the free-entry diff: money, security, live-clock,
  quality, contract, design-match, spec-verifier. Fixes proven red then green.

Out (do not build here):
- F12a's MINORs and weak guards, its notes, the waiting room's D5 latch (F12d, after F40).
- F40's back controls (`lib/back.tsx`, the Back links of drop-detail, room-screen, wait-screen and the other screens);
  contract syncs (lane B's F30e); `packages/core-ts` without the PM's word; `apps/admin`.

## Acceptance criteria
1. One report row per §1 row of the 28: its verdict (still fixed / regressed → fixed / moot / code gone), file:line on
   the review commit, the guarding test and the reviewer. The PM edits §1 from that list.
2. No BLOCKER or MAJOR left open; `pnpm verify` green.
3. With `entryFeeSantim` 0 (before the join) or `entryPaidSantim` 0 (after it), every place shows its approved Free
   line in en and am, never "ETB 0"; a paid entry's lines don't change. One unit test per place (exact text in both
   languages, no "ETB 0"); `checkScreen()` states for the free Detail, join sheet and waiting room in en and am.
4. The exact line list went to the owner and was approved before the commit that ships it; the approved rows are in
   `docs/v2/money-copy.md`.

## Notes
- Split at the plan (29 Nov 2026, the lead's scope): F12d takes F12a's MINORs after F40 merges.
