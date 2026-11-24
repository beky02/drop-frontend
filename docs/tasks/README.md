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
order: F01 → F02 → F03 → (F04 ∥ F05) → F06 → F07 → F08 → F09 → F10 → F11 → F12 (KICKOFF §6). What comes next is
under [Next up](#next-up).

## Next up

Set on 23 Nov 2026 (main `b896ace`). F01–F06 are done (F06c left F06 for the money path). The user's call the same day: the
wallet stays, but the top-up and the telebirr hand-off wait, so work that doesn't touch them comes first.

1. **F06f** — live-room polish, L2 first, before F08 reuses the room.
2. **F07a** — the waiting room (B1), without a new top-up. *Done 23 Nov 2026 (branch `task/F07a-waiting-room`).*
3. **F08a → contracts 0.11.0 → F09** — the result screen, then the claim. **F08a** *done 24 Nov 2026 (branch
   `task/F08a-results`)*; contracts 0.11.0 synced; **F09** *done 24 Nov 2026 (branch `task/F09-claim`)*.
4. **F12's non-money parts** — bundle, a11y, timers, deploy checks (backlog §4).

**Can run alongside**, each in its own session and worktree:
- **F11**, the admin app. A separate app, so no file overlap with the mini-app.
- **F10's settings, limits and help** (F2–F6, G6). Its wallet screen (F1) waits with the top-up. It shares the i18n
  catalogues and navigation with the mini-app tasks, so expect merge conflicts in `packages/i18n` messages.

**Deferred: the practice drop.** **F08b** (A5a–c) moved to a later phase on 24 Nov 2026 at the user's request. F08 stays
`in_progress` until it is done; F09 depends on F08a only.

**Deferred: the money path**, in this order once the above is done: **F07b** (top-up sheet and telebirr hand-off) →
**F06c** (C9a and F7) → **F04e** (part A, then part B once request 014 is answered) → F10's wallet → F12's combined
review of every fix nobody re-reviewed (backlog §1). Real telebirr top-ups also wait for telebirr's real bridge names
(`docs/telebirr.md` Q1/Q2).

**Small chores, any time:** `contracts: sync 0.12.0` (its own PR; drop-backend's B11: public log, the result route with
an optional session, support cases, admin reports — F09's operations unchanged), a shared `isDropId()` (F09 Q8), and
updating the contract requests' statuses. (The run id in `scopeFor()` landed with F09.)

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
| [F04e](F04e/spec.md) | Follow-up to F04d: what its review left open in top-up and join (real top-ups wait for its part B) | A4b, G3, G4 | F04d | todo |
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
| [F06c](F06c/spec.md) | Split from F06: C9a's top-up and F7's reality check | C9a, F7 | F06b, F07b | todo |
| [F06d](F06d/spec.md) | Follow-up to F06b: "Use free bids first?" once per drop | — | F06b | done |
| [F06e](F06e/spec.md) | Follow-up to F06b: an in-page demo panel for the live room in pnpm dev | — | F06b | done |
| [F06f](F06f/spec.md) | Follow-up to F06: live-room polish — the bid answer before a stopped room, hand-over and C1 tests, Amharic layout | C1, C4–C11 | F06b, F05g | done |
| [F06g](F06g/spec.md) | Follow-up to F06e: a simulated drop that runs by itself in pnpm dev (mock mode) | — | F06e, F06f | done |
| [F07](F07/spec.md) | Waiting room, top-up, telebirr hand-off | B1–B4, G4 | F04, F04d | in_progress |
| [F07a](F07a/spec.md) | Split from F07: the waiting room (B1) | B1 | F04, F05 | done |
| [F07b](F07b/spec.md) | Split from F07: the top-up sheet and the telebirr hand-off (deferred) | B2–B4, G4 | F04d, F07a | todo |
| [F08](F08/spec.md) | Results + Practice drop | D1–D4, A5a–c | F06a, F06b | in_progress |
| [F08a](F08a/spec.md) | Split from F08: the result screen (D1–D4) | D1–D4 | F06a, F06b | done |
| [F08b](F08b/spec.md) | Split from F08: the practice drop (A5a–c) | A5a–c | F06a, F06b, F06f | todo |
| [F09](F09/spec.md) | Claim flow | E1–E3, G7 | F08a | done |
| [F10](F10/spec.md) | Wallet, Settings, limits, help | F1–F6, G6 | F04 | in_progress |
| [F10a](F10a/spec.md) | Split from F10: Settings, My limits and G6 | F2, F5, G6 | F04 | done |
| [F10b](F10b/spec.md) | Split from F10: How it works, Fairness and Help (F6 moved to F10d) | F3, F4 | F10a | verifying |
| [F10c](F10c/spec.md) | Split from F10: the wallet (F1) (deferred) | F1 | F07b, F10a | todo |
| [F10d](F10d/spec.md) | Split from F10b: Help and Report a problem | F6 | F10b | todo |
| [F11](F11/spec.md) | Admin app | — | F01, F03a | todo |
| [F12](F12/spec.md) | Hardening | all | all | todo |

## Backlog

[`BACKLOG.md`](BACKLOG.md) holds every open follow-up, so none stays buried in an old report.
- **At a plan gate:** read the backlog rows for this task. Take each one into the plan, or leave it with a reason.
- **At finish:** copy the report's new follow-ups into the backlog under the task that should take them. The report
  keeps its own list.
- **Fold, don't spawn:** a small follow-up goes into the next task that touches the same files. Write a new follow-up
  task (`F0Xx`) only for a MAJOR, a money or live bug, or work that can't wait for that task.
- **Done:** tick the row with the task that did it. Remove ticked rows when that task merges; git keeps the history.
- **Unreviewed fixes:** add a row to the backlog's §1 whenever a task merges fixes that weren't re-reviewed.
