# F12h plan: the fourth combined re-review

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Lane B's next is F12h. Run `/task F12h auto`"). Branch
`task/F12h-rereview` from local main c85ef115. Verdicts on that code. No project-lead scope in lane mode.

## Understanding
Every review fix since F12g has had only its own task's single review pass. Before real users, the reviewers each row
names look again at those fixes on main's code, together: for every original BLOCKER and MAJOR, does the fix still hold,
no longer apply, or has it regressed? Money BLOCKER fixes first (F57 `fb9de994`, F57c `509dddb4`, F66a's). A small
regression is fixed here, red then green; a larger one becomes its own task; MINORs go to §4.

## Doc conflicts and decisions
- **D1 The rows** are BACKLOG §1's from F12g's own through F66b (lines 100–116 at c85ef115), plus F70b's (merged
  5a443bb3; MINORs only, no BLOCKER or MAJOR: quality looks at it with F70).
- **D2 The machine** (the PM, 4 Dec): the PM runs the full smoke on main on battery; the reviewers stay read-only and
  light (reading, a few single tests); no `pnpm verify` until the PM says the smoke is done or the Mac is on AC.
- **D3 BACKLOG.md** is the PM's in lane mode (the task skill): the rows to close or reopen are listed in report.md for
  the PM to apply. The spec's `owns` names BACKLOG.md; lane mode wins.

## Design
One pass, five reviewers in parallel (F12g's method), each over its rows (the spec's scope 1):
- **money:** F57 (BLOCKER M1 `fb9de994`), F57c (BLOCKER M1 `509dddb4`), F66a (BLOCKER M1, the tap latch), F57b, F54, F58.
- **live-clock:** F57, F57b, F59, F54, F55, F57c, F66a, F66b.
- **security:** F56, F58, F63, F64, F68, F61, F70 (+F70b); the session's refresh, sign-in, logout channel and
  `safeLinkHref` together.
- **contract-keeper:** F59, F64, F68, F66b.
- **quality:** every row (F12g's own through F66b, F70b), the guarding tests' strength.
Each returns, per original BLOCKER/MAJOR: verdict (still holds / no longer applies / regressed), file:line, guarding test.

## Screens and states
None unless a fix changes a screen.

## Files
- `docs/tasks/F12h/{plan,report}.md`.
- A confirmed small regression's fix: listed here with its row when found.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | report.md's verdict table: every row, reviewer, verdict, file:line, test |
| 2 | no open BLOCKER or MAJOR; a regression fixed (red then green) or filed as its own task |
| 3 | `pnpm verify` green if code changed (after the PM's go) |

## Risks
A missed regression in money or session code: the money BLOCKERs and the session paths get their own reviewers, first.

## Out of scope
New features; MINORs (to §4).

## Sub-tasks
None.
