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

Set on 24 Nov 2026 (main `40bdbc0`), after the product owner walked the app and found it "disconnected", and decided
two product changes the same day: **paid bids only** (no free bid tokens, [ADR-F09](../decisions/ADR-F09-paid-bids-only.md))
and **joining stays open while a drop is live** ([ADR-F10](../decisions/ADR-F10-join-while-live.md)). F01–F06,
F07a, F08a, F09, F10a and F10b are done. Main thing first:

1. **[F13](F13/spec.md) — paid bids only.** Remove the free-bid path from the bid, Home, the live room, mocks and
   tests. Mostly deletions (S–M). First, because every task after it builds on one way to bid.
2. **[F06h](F06h/spec.md) — the connected demo drop (P0).** One drop from Home → join → waiting room → live → result
   → claim in `pnpm dev`, with the browser mock and the fake live server agreeing at every step: no "result isn't in
   yet" after a close, no bounce loop, the balance following the entry fee and bids (M–L; split at the gate if over a
   day).
3. **The money path, now on the critical path** (a user must top up to bid): **F07b** (top-up sheet and telebirr
   hand-off) → **F06c** (C9a; F7 waits in F06i for request 015) → **F04e** part A (part B once request 014 is answered) → **F10c** (the wallet,
   today a placeholder behind a bottom-nav tab). Real telebirr top-ups also wait for telebirr's bridge names
   (`docs/telebirr.md` Q1/Q2).
4. **[F14](F14/spec.md) — join while live**, once drop-backend answers contract request
   [019](../contract-requests/019-join-while-live.md) and the sync lands (blocked until then).
5. **Before real users:** the combined review pass over every fix nobody re-reviewed (backlog §1), then F12 (its
   non-money parts can start any time: bundle, a11y, timers, deploy checks).

**Can run alongside**, each in its own session and worktree:
- **F11**, the admin app: nobody can schedule, watch or cancel a drop, or work the claims call desk, without it. A
  separate app, so no file overlap with the mini-app.
- **F10d**, Help and Report a problem. Shares the i18n catalogues with the mini-app tasks, so expect merge conflicts in
  `packages/i18n` messages.

**Deferred: the practice drop.** **F08b** (A5a–c) stays in a later phase (the user's call, 24 Nov 2026). It has no
money by design and isn't affected by ADR-F09. F08 stays `in_progress` until it is done.

**Waiting on drop-backend:** raise contract requests [018](../contract-requests/018-paid-bids-only.md) (stop granting
free tokens, deprecate the token fields; F13 doesn't wait for it) and 019 (join while live; F14 waits for it), plus
014, 015 and 017 (backlog §2).

**Small chores, any time:** a shared `isDropId()` (F09 Q8) and updating the contract requests' statuses.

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
| [F06c](F06c/spec.md) | Split from F06: C9a's top-up (F7 moved to F06i) | C9a | F06b, F07b | verifying |
| [F06d](F06d/spec.md) | Follow-up to F06b: "Use free bids first?" once per drop | — | F06b | done |
| [F06e](F06e/spec.md) | Follow-up to F06b: an in-page demo panel for the live room in pnpm dev | — | F06b | done |
| [F06f](F06f/spec.md) | Follow-up to F06: live-room polish — the bid answer before a stopped room, hand-over and C1 tests, Amharic layout | C1, C4–C11 | F06b, F05g | done |
| [F06g](F06g/spec.md) | Follow-up to F06e: a simulated drop that runs by itself in pnpm dev (mock mode) | — | F06e, F06f | done |
| [F06h](F06h/spec.md) | Follow-up to F06g: a connected demo drop — one drop from Home to the result in pnpm dev | — | F13, F06g, F07a, F08a, F09 | done |
| [F06i](F06i/spec.md) | Split from F06c: F7, the reality check (waits for contract request 015) | F7 | F06c, F08a | blocked |
| [F07](F07/spec.md) | Waiting room, top-up, telebirr hand-off | B1–B4, G4 | F04, F04d | in_progress |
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
- **At finish:** copy the report's new follow-ups into the backlog under the task that should take them. The report
  keeps its own list.
- **Fold, don't spawn:** a small follow-up goes into the next task that touches the same files. Write a new follow-up
  task (`F0Xx`) only for a MAJOR, a money or live bug, or work that can't wait for that task.
- **Done:** tick the row with the task that did it. Remove ticked rows when that task merges; git keeps the history.
- **Unreviewed fixes:** add a row to the backlog's §1 whenever a task merges fixes that weren't re-reviewed.
