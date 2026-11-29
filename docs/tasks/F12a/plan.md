# F12a — plan (the combined re-review, BLOCKER fixes first)

**Auto-approved** (chain and lane mode, lane A; the PM's brief, 29 Nov 2026). Scoped by the lead: M, about 2 h.

## Understanding
Many fixes went in after a task's one review pass, each proven by a test that failed before it, but nobody looked at
them again. Before real users, this part gives the riskiest ones that second look: the BLOCKER fixes of F25, F26a,
F27b, F29b, F32a, F33, F34a, F34c and main's never-reviewed live-join fix, with four rows on the same files. Five
read-only reviewers read main's current code (the fixes merged long ago, and the code has moved), and mark each original
finding still fixed, regressed or moot. New BLOCKERs and MAJORs are fixed here, each proven red then green; every other
§1 row is triaged into the later pass F12c or closed with its proof.

## Doc conflicts and decisions
- **Split (the PM, 29 Nov 2026):** F12 → F12a (this), F12b (devices, telebirr UAT, real-backend journeys; after F11),
  F12c (the MAJOR-only rows; after F12a). Specs written; the README table and BACKLOG rows are the PM's.
- **Spec fixes:** F12's `depends_on` lists F11 and every V1 task, and its ACs are device work: F12a depends on F36
  only; F12b on F11 and F12a (F14 left out: deferred, superseded by V2).
- **Folded (the lead; the same files):** F27a (join), F26b (drops, home), F25b's Help half, the 0.13.25 auth-retry fix.
- **One review pass:** the panel is F12a's review. Its fixes are proven red then green and listed for a new §1 row,
  not re-reviewed (the owner's rule). spec-verifier checks the finished report against the ACs.
- **design-match left out** (the lead): F27b's D1 fix changed only the fake live server's scripts, and F36's panel
  ran design-match over those screens since. It joins only if a fix changes a screen (then `touches_ui` flips).
- **core-ts:** findings there stop and go to the PM first (lane B's F11b).
- **Asks for the owner (not blocking; defaults taken):** (a) closing superseded V1 rows on `git grep` proof instead of
  a reviewer — default: proposed in the report, the PM decides when editing §1; (b) whether F12c must finish before
  telebirr UAT — default: F12c runs next in lane A, the owner decides the order against F12b.
- **§1 drift for the PM:** F32a's row says "mock-sample only", but 298e81a changed app files too (in the panel); F29b's
  fix is 51f2c6d (01690dd is the report commit); F33's fixes are 01c9908..6f4f609, F34c's ef859df..fe28d2e.

## Design
No new feature. Per reviewer, the rows and files (from the lead's brief):
- **money:** F25 M1 (`apps/miniapp/src/config/**`, `lib/use-drop-id.ts`); F26a (`packages/api/src/mocks/areas/winners/**`,
  `features/home/winner-card.tsx`, `features/drops/{drop-card,drop-card-action,cheapest-fee}.ts*`); F27b M1, M2
  (`features/drop/**`, `features/join/join-sheet.tsx`); F29b S1=M2, M1 (`features/wait/**`); F34a
  (`features/{wallet,transactions}/**`, `mocks/areas/wallet/**`); F27a M1–M3 (`features/join/**`, `lib/owner.ts`,
  `features/live/use-bid.ts`); F26b M1.
- **live-clock:** F27b L1–L4 (`features/drop/{detail-stage,drop-detail,join-closed}.ts*`); F29b L1
  (`features/wait/wait-screen.tsx`, `wait/components/get-ready.tsx`); F33 C1's server-time offset
  (`packages/api/src/queries/me.ts`, `mocks/respond.ts`, `features/auth/{timed,login-state}.ts`,
  `features/my-drops/use-overdue.ts`); main's live-join fix (`features/live/room-screen.tsx`); F26a/F26b's clocks
  (`features/drops/{live-clock,live-slots}.tsx`, `packages/ui/src/kit/clock-panel/**`); F27a L1.
- **quality:** F25 Q1, S1=Q3, Q2, L1 (`config/**`, `use-drop-id.ts`); F29b Q1, Q2 (`features/wait/**`); F34c
  (`features/help/**`, `config/use-default-drop.ts`, `lib/{addis-date,links}.ts`); F32a's app half
  (`features/notifications/**`, `shell/use-shell-data.ts`, `queries/me.ts`); F25b's Help half; F26b Q1; F27a Q1.
- **security:** F33 (`lib/session.ts`, `lib/session-gate.tsx`, the gate's `next` in `features/auth/**`,
  `features/welcome/use-accept-consent.ts`); F12's SEC-E2 note (`features/locale/locale-sync.tsx`) and F02e's focus
  note (`lib/session-gate.tsx`).
- **contract:** F26a C1 (`mocks/areas/{winners,me}/**`); F32a C1–C4 (`mocks/areas/notifications/**`, `mocks/index.ts`,
  request 023); F33 C1–C3 (`packages/api/src/{problem,retry,index}.ts`, `mocks/respond.ts`, `mocks/areas/auth/**`);
  F34c C1 (`mocks/areas/support/**`, the 0.13.23 mock change); the 0.13.25 auth-retry fix.
- **Triage** (an Explore agent beside the panel): every other §1 row → F12c or closed, with the proof.

## Screens and states
None planned (no screen change). A fix that changes a screen adds its state to its area's e2e spec with
`checkScreen()` and flips `touches_ui`.

## Files
- `docs/tasks/F12/spec.md` (the parent note), `docs/tasks/F12{a,b,c}/spec.md` (the split), `docs/tasks/F12a/{plan,report}.md`.
- Fixes: only the files the panel's findings name, inside `owns`; each listed in the report.

## Acceptance criteria → tests
| AC | evidence | how |
|---|---|---|
| 1 | report.md "Every §1 row" | each row in, F12c or closed; a closed row's `git grep` or diff-is-tests proof |
| 2 | report.md "Verdicts" | per finding: still fixed / regressed / moot, file:line on 3da1317, the guarding test |
| 3 | report.md "Review findings", "Tests proven" | each new BLOCKER/MAJOR fixed red then green, or an F12c follow-up |
| 4 | `git diff --name-only main...HEAD` | nothing in `apps/admin`, `contracts/`, `packages/core-ts` |
| 5 | `pnpm check`; `pnpm verify` | the final runs in report.md |

## Risks
- **Money:** a regressed fee, spend or "ETB 0" line reaches real users: the money reviewer reads every money row's files.
- **Live/clock:** a countdown on the phone's clock or a lobby stuck after a resync: live-clock on each named file.
- **Security:** the session gate's `next` (an open redirect) and the hand-over notes: security on `lib/session*`.
- **Scope creep:** a finding past ~30 min becomes an F12c row, not work here; core-ts goes to the PM first.

## Out of scope
F12b's device and real-backend work; F12c's rows; `apps/admin`; screens and copy.

## Sub-tasks
F12a (this), F12b and F12c (specs written; the README table is the PM's).
