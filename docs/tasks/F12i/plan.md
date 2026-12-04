# F12i plan: the fifth combined re-review

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Start it in this worktree with /task F12i auto").
Branch `task/F12i-rereview` from local main 4892c201. Verdicts on that code. No project-lead scope in lane mode. Lean:
the reviewers launch in parallel once (the owner's weekly limit).

## Understanding
F72 merged with no review panel; F71, F73 and F62 each had only their own single pass, and their review fixes were never
re-reviewed. Review F72 for the first time and re-review the other three rows' fixes on main's code, as F12h did: for
every original BLOCKER and MAJOR (and, for F72, every change), does it hold, no longer apply, or has it regressed?
A small regression is fixed here, red then green; a larger one becomes its own task; MINORs go to a follow-up row.

## Doc conflicts and decisions
- **D1 The rows:** BACKLOG §1's F72, F71, F73 and F62 rows (lines 123–126 at 4892c201), each with the reviewers it names.
- **D2 BACKLOG.md** is the PM's in lane mode (the task skill; F12h D3): the rows to close or keep are listed in
  report.md for the PM to apply. The spec's `owns` names BACKLOG.md; lane mode wins.
- **D3 Six reviewers, once, in parallel:** security (lead on F72's session; F62's log), money (F72), live-clock (F71,
  F62, F73's lazy import), contract-keeper (F71), design-match (F72's legal line only), quality (every row). No second
  round: a fix here is proven red then green, as always.
- **D4 The commits:** F72 = the merge a4f432a8 (`a4f432a8^1..a4f432a8`, every change); F71 = the merge 16bc617c, its
  review fixes b0f51f5a; F73 = 8f6b4ac4, fixes 0ab5900b; F62 = 8e50b591, fixes fe23ca9a.

## Design
Per reviewer, per row: verdict (holds / no longer applies / regressed), file:line, guarding test. New findings above
MINOR are verified before any fix.

## Screens and states
None unless a fix changes a screen.

## Files
- `docs/tasks/F12i/{plan,report}.md`.
- A confirmed small regression's fix: listed here with its row when found.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | report.md's verdict table: every row, reviewer, verdict, file:line, test |
| 2 | no open BLOCKER or MAJOR; a regression fixed (red then green) or filed as its own task |
| 3 | `pnpm verify` green if code changed |

## Risks
F72 never reviewed: the session (security lead) and the money paths get their own reviewers first in the brief.

## Out of scope
New features; MINORs (follow-up rows); the frozen-WebView staging run (BACKLOG, waits for a push).

## Sub-tasks
None.
