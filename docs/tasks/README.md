# Tasks

Each folder here is one unit of work for the `/task` workflow (`.claude/skills/task/SKILL.md`):
**plan → implement → verify → finish**, on its own branch `task/<ID>-<slug>`, ending in one reviewable PR.

- `<ID>/spec.md` — the task: frontmatter (status, dependencies, frames, which reviewers it needs) + scope
  and acceptance criteria. New or split tasks (`F04a`, `F04b`) start from [`_template.md`](_template.md).
- `<ID>/plan.md` — written in Phase 1: decisions, conflicts, screens and states, files, AC → tests.
- `<ID>/report.md` — written in Phase 3–4: review brief, gate results, AC evidence, tests proven,
  screenshots, review findings, deviations, contract requests, follow-ups.
- [`BACKLOG.md`](BACKLOG.md) — every open follow-up across tasks, by the task that should take it (see
  [Backlog](#backlog)).

Status: `todo` → `in_progress` → `planned` → `verifying` → `done`, or `blocked`. `/task` keeps the spec's
frontmatter and this table in step. A parent task (F07) stays `in_progress` until its last split is done. Original
order: F01 → F02 → F03 → (F04 ∥ F05) → F06 → F07 → F08 → F09 → F10 → F11 → F12 (KICKOFF §6); F13 and F14 were added
on 24 Nov 2026 for the product changes (ADR-F09, ADR-F10). What comes next is
under [Next up](#next-up).

## Next up

Kept by the `project-lead` agent (`.claude/agents/project-lead.md`). `/task` rewrites it when a task
starts and when it finishes. `/next` reads it, and `/pm` runs it task by task. To change the order, add a
line under "Owner's notes" and the agent follows it.

Updated 25 Nov 2026, main `aa919b6`.

- **In flight:** [F04e](F04e/spec.md) — done, merging into local `main` (fixes `20ee01b` not re-reviewed, BACKLOG §1).
- **Next:** [F04f](F04f/spec.md) part 1 — A4's monotonic deadlines, SEC1/SEC2 at the 401 resend, M4's create resend
  (M, ~1.5 h). Money path; with F04e's rows the spec is L, so split at its gate (BACKLOG §4).
- **Then:** [F04f](F04f/spec.md) part 2 — A5 aborted reads, A11 + Q6 fake timers, A13 G3's wrap, A14;
  [F10c](F10c/spec.md) — the wallet (F1); [F10d](F10d/spec.md) — Help and Report a problem.
- **Alongside, own session:** [F11](F11/spec.md) — admin, a separate app (auth and roles first); risk: `packages/ui`,
  the lockfile. F04f part 2's A13 and F10d edit `packages/i18n`: they conflict with every mini-app task.
- **Your asks:** raise [020](../contract-requests/020-repeat-while-in-progress.md) and 014, then 019, 015, 017, 018 in
  drop-backend; yes to `contracts: sync 0.12.2`; confirm or overturn F04e's A1 (BACKLOG §2); `BALANCE_CAP` before F10c.
- **Disk nearly full:** about 800 MB free during F04e's `pnpm verify` (`ENOSPC` retries); free space before F04f.
- **Waiting on others:** drop-backend: 014 → [F04g](F04g/spec.md) and real top-ups; 019 → [F14](F14/spec.md); 015 →
  [F06i](F06i/spec.md); 017 → F10d's receipts. Ethio Telecom: telebirr's bridge names → real top-ups.
- **Before real users:** the combined review pass over [BACKLOG](BACKLOG.md) §1 (now with F04e), after triaging
  security's F04d probes; then [F12](F12/spec.md), whose non-money parts can start any time.
- **Deferred:** [F08b](F08b/spec.md) — the practice drop, the owner's call on 24 Nov 2026; F08 stays open until it is
  done.

## All tasks

| ID | Title | Frames | Depends on | Status |
| --- | --- | --- | --- | --- |
| [F01](F01/spec.md) | Monorepo skeleton, apps, tooling, CI, contract sync | — | — | done |
| [F01a](F01a/spec.md) | Split from F01: workspace, apps and gates | — | — | done |
| [F01b](F01b/spec.md) | Split from F01: contract sync and API client | — | F01a | done |
| [F01c](F01c/spec.md) | Split from F01b: MSW mocks | — | F01b | done |
| [F01d](F01d/spec.md) | Split from F01c: API mode and the mock-free live build | — | F01c | done |
| [F02](F02/spec.md) | core-ts, i18n, telebirr bridge, session | A1 | F01 | done |
| [F02a](F02a/spec.md) | Split from F02: core-ts against the golden CSVs | — | F01 | done |
| [F02b](F02b/spec.md) | Split from F02: i18n, telebirr bridge and session | — | F01 | done |
| [F02c](F02c/spec.md) | Split from F02: A1 Welcome and consent | A1 | F02b, F03a | done |
| [F02d](F02d/spec.md) | Follow-up to F02b/F05b: the session's identity signal — live rebuild and query cache | — | F02b, F05b | done |
| [F02e](F02e/spec.md) | Follow-up to F02d: hand-over hardening — mounted state and spectator reads | — | F02d | done |
| [F03](F03/spec.md) | UI kit from the design system | DesignSystem, DesignSystem2 | F01 | done |
| [F03a](F03a/spec.md) | Split from F03: tokens, Storybook harness and shared primitives | DesignSystem | F01 | done |
| [F03b](F03b/spec.md) | Split from F03: live-room kit | DesignSystem, DesignSystem2 | F03a | done |
| [F03c](F03c/spec.md) | Split from F03: navigation, cards, rows and edge states | DesignSystem, DesignSystem2, G1–G7 | F03a | done |
| [F04](F04/spec.md) | Home, Detail, Join, edge states | A2–A4b, G1–G3, G5 | F02, F03a, F03c | done |
| [F04a](F04a/spec.md) | Split from F04: Home and its edge states | A2, G1–G3 | F02, F03a, F03c | done |
| [F04b](F04b/spec.md) | Split from F04: Detail, Join and G5 | A3, A4, A4b, G5 | F04a | done |
| [F04c](F04c/spec.md) | Fix: a write belongs to its tap — identity, and a join that may have charged | — | F04b, F02e | done |
| [F04d](F04d/spec.md) | Split from F04c: one top-up that telebirr may pay — kept order, lock, honest button | A4b, G4 | F04c | done |
| [F04e](F04e/spec.md) | Follow-up to F04d: the join's keys and the session's resend (real top-ups wait for F04g) | — | F04d | done |
| [F04f](F04f/spec.md) | Split from F04e: part A's second half — clocks, aborted reads, fast tests, G3's wrap | G3 | F04e | todo |
| [F04g](F04g/spec.md) | Split from F04e: part B — a top-up order that may still be paid (waits for contract request 014) | A4b, G4 | F04d, F07b | blocked |
| [F05](F05/spec.md) | packages/live | — | F02 | done |
| [F05a](F05a/spec.md) | Split from F05: live client — ticket, socket, seq, time sync, useLiveDrop | — | F02 | done |
| [F05b](F05b/spec.md) | Split from F05: fake live server and mini-app wiring | — | F05a | done |
| [F05c](F05c/spec.md) | Follow-up to F05a/F02d: the live client's close() aborts its ticket and stays closed | — | F05a, F02d | done |
| [F05d](F05d/spec.md) | Follow-up to F05c: bound the wait for a token — session and live client | — | F02e, F05c | done |
| [F05e](F05e/spec.md) | Follow-up to F05d: refresh rules and sign-in limit (safe core) | — | F02e, F05c, F04c, F04d | done |
| [F05f](F05f/spec.md) | Follow-up to F05e: screen reset after a failed refresh, false offline | — | F05e | done |
| [F05g](F05g/spec.md) | Follow-up to F05: the live rules contract 0.6.0–0.10.0 added (feed order, error, 4409, pausedAt, refetch jitter) | — | F05f, F06b | done |
| [F06](F06/spec.md) | Live room — every state | C1–C11, F7 | F03a, F03b, F05, F05e, F05f | done |
| [F06a](F06a/spec.md) | Split from F06: the live room and every state the server's state produces | C1, C4–C11 | F03a, F03b, F05, F05e, F05f | done |
| [F06b](F06b/spec.md) | Split from F06: the bid — one tap, one key, the server's answer | C1–C3, C8 | F06a | done |
| [F06c](F06c/spec.md) | Split from F06: C9a's top-up (F7 moved to F06i) | C9a | F06b, F07b | done |
| [F06d](F06d/spec.md) | Follow-up to F06b: "Use free bids first?" once per drop | — | F06b | done |
| [F06e](F06e/spec.md) | Follow-up to F06b: an in-page demo panel for the live room in pnpm dev | — | F06b | done |
| [F06f](F06f/spec.md) | Follow-up to F06: live-room polish — the bid answer before a stopped room, hand-over and C1 tests, Amharic layout | C1, C4–C11 | F06b, F05g | done |
| [F06g](F06g/spec.md) | Follow-up to F06e: a simulated drop that runs by itself in pnpm dev (mock mode) | — | F06e, F06f | done |
| [F06h](F06h/spec.md) | Follow-up to F06g: a connected demo drop — one drop from Home to the result in pnpm dev | — | F13, F06g, F07a, F08a, F09 | done |
| [F06i](F06i/spec.md) | Split from F06c: F7, the reality check (waits for contract request 015) | F7 | F06c, F08a | blocked |
| [F07](F07/spec.md) | Waiting room, top-up, telebirr hand-off | B1–B4, G4 | F04, F04d | done |
| [F07a](F07a/spec.md) | Split from F07: the waiting room (B1) | B1 | F04, F05 | done |
| [F07b](F07b/spec.md) | Split from F07: the top-up sheet and the telebirr hand-off | B2–B4, G4 | F04d, F07a | done |
| [F08](F08/spec.md) | Results + Practice drop | D1–D4, A5a–c | F06a, F06b | in_progress |
| [F08a](F08a/spec.md) | Split from F08: the result screen (D1–D4) | D1–D4 | F06a, F06b | done |
| [F08b](F08b/spec.md) | Split from F08: the practice drop (A5a–c) | A5a–c | F06a, F06b, F06f | todo |
| [F09](F09/spec.md) | Claim flow | E1–E3, G7 | F08a | done |
| [F10](F10/spec.md) | Wallet, Settings, limits, help | F1–F6, G6 | F04 | in_progress |
| [F10a](F10a/spec.md) | Split from F10: Settings, My limits and G6 | F2, F5, G6 | F04 | done |
| [F10b](F10b/spec.md) | Split from F10: How it works, Fairness and Help (F6 moved to F10d) | F3, F4 | F10a | done |
| [F10c](F10c/spec.md) | Split from F10: the wallet (F1) | F1 | F07b, F10a | todo |
| [F10d](F10d/spec.md) | Split from F10b: Help and Report a problem | F6 | F10b | todo |
| [F11](F11/spec.md) | Admin app | — | F01, F03a | todo |
| [F12](F12/spec.md) | Hardening | all | all | todo |
| [F13](F13/spec.md) | Paid bids only: remove free bids from the mini-app | A2, C1, C3, C5 | F06d, F06g | done |
| [F14](F14/spec.md) | Join a drop while it is live (waits for contract request 019) | A2, A3, A4, A4b, G5 | F13, F04b, F06a, F07a | blocked |

## Backlog

[`BACKLOG.md`](BACKLOG.md) holds every open follow-up, so none stays buried in an old report.
- **At a plan gate:** read the backlog rows for this task. Take each one into the plan, or leave it with a reason.
  The `project-lead` agent's scope brief lists them (`/task` phase 1).
- **At finish:** copy the report's new follow-ups into the backlog under the task that should take them. The report
  keeps its own list. The `project-lead` agent does this in its close-out (`/task` phase 4).
- **Fold, don't spawn:** a small follow-up goes into the next task that touches the same files. Write a new follow-up
  task (`F0Xx`) only for a MAJOR, a money or live bug, or work that can't wait for that task.
- **Done:** tick the row with the task that did it. Remove ticked rows when that task merges; git keeps the history.
- **Unreviewed fixes:** add a row to the backlog's §1 whenever a task merges fixes that weren't re-reviewed.
