---
name: task
description: Run one frontend backlog task end to end — plan, implement, verify (spec, quality, money, live/clock, security, design, a11y/i18n, perf, contract), finish. Usage /task F04 or /task F04 auto
argument-hint: <task-id> [auto]
disable-model-invocation: true
---

# Task workflow: plan → implement → verify → finish

Task: **$0**. Mode: **$1** (`auto` = don't stop for plan approval; anything else = stop once after planning).
IDs are two digits (`F04`); treat `F4` as `F04`. Split tasks are `F04a`, `F04b`.

You are the single agent that owns this task from plan to verified result. Work through the phases in
order. Keep `docs/tasks/$0/` up to date as you go — it is how the user (and you, after a compaction) knows
where things stand. Keep a task list with one item per phase and tick it off.

Stop and ask the user (even in auto mode) only when: the sources disagree in a way `design-spec.md §8` and
CLAUDE.md don't settle, a product rule is undecided (fees, ladders, limits, refunds, telebirr behaviour,
copy about money), the task needs a contract change, or something irreversible is required (push, PR,
deleting data, changing `contracts/golden/`).

**TDD §12.3** describes this workflow in the backend's terms. Here: `make verify` = `pnpm verify`; the
backend's `ledger-money` reviewer = `money-reviewer`, `concurrency-clock` = `live-clock-reviewer`; and a
contract change is never made in this repo's `contracts/` — it is a `/contract-request` to drop-backend.
**TDD §9** predates ADR-F01: where it says Vite/Preact or `/drop/:id`, CLAUDE.md and ADR-F01 win (Next.js
static export, query params). That is settled, not a conflict to raise.

Status values in the spec's frontmatter: `todo` → `in_progress` → `planned` → `verifying` → `done`, or
`blocked`. Mirror every change in the table in `docs/tasks/README.md`.

## Phase 0 — Start or resume

1. Find `docs/tasks/$0/spec.md`. If it doesn't exist, stop and say so.
2. **Bootstrap checks.** Not a git repository, or no `main` branch → stop and ask the user to set it up
   (KICKOFF §5 step 1: `git init`, first commit on `main`). No `package.json` and the task is not `F01` →
   stop: F01 creates the workspace and every `pnpm` command.
3. **Resume?** If a branch `task/$0-*` exists (`git branch --list 'task/$0-*'`), switch to it, read the
   spec's `status`, `docs/tasks/$0/plan.md` and `report.md` if they exist, and `git log main..HEAD`, then
   continue at the phase matching the status: `in_progress` → Phase 1; `planned` → Phase 2 (first plan step
   without a commit); `verifying` → Phase 3; `blocked` → report the recorded reason and ask how to proceed.
   Skip steps 4–7.
4. **Fresh start.** Switch to `main`; `git status` must be clean (if not, stop and show what's dirty).
5. Check `depends_on` **on main**: each dependency's `spec.md` must say `status: done`. If not, stop and
   name it.
6. Check the stack (skip what F01 hasn't built yet when the task is F01):
   - Contract copy current: `pnpm contract:sync --check` (the SessionStart note also reports drift). If it
     differs, ask whether to sync first — a sync is its own PR, `contracts: sync <version>`
     (`contracts/SYNC.md`).
   - `pnpm check` on main. If it fails before you touched anything, report it and stop.
   - No mock server to start: the API is mocked by MSW (`NEXT_PUBLIC_API_MODE=mock`), the live socket by
     the fake WS server `e2e/fake-live-server.ts` (from F05).
7. Create branch `task/$0-<slug>` from main. Set `status: in_progress` in the spec and the README table.

## Phase 1 — Plan

1. Read, whole sections, not skims: `CLAUDE.md`; the spec; `docs/design/design-spec.md` (§1 principles, §2
   tokens and §3 components when building UI, §4 the routes, §5 for anything in the live room, §6 for every
   error code, §8 corrections); the frames the spec lists in `docs/design/frames/` if exported
   (`LiveRoom.dc.html` C-states and A5 via its `view` prop, `States.dc.html` G1–G7, `Result.dc.html`); TDD
   §0, §6, §9 and any section the spec names; the PRD sections behind the feature; `docs/decisions/` ADRs;
   the contract operations it calls in `contracts/openapi.yaml` (request, responses, every error code and
   example), `contracts/ws-events.schema.json` for live work, and the golden CSVs for `core-ts` work. Read
   the existing code you will touch and the `frontend-patterns` skill. For broad exploration use the
   Explore subagent to keep this context clean. Next.js here is newer than your training data — read the
   relevant page in `node_modules/next/dist/docs/` before using an API.
2. Write `docs/tasks/$0/plan.md` with exactly these sections:
   - **Understanding**: the goal in your own words, 3–5 sentences.
   - **Doc conflicts and decisions**: every disagreement between frame, design-spec, TDD, PRD, ADRs and
     contract. A design-spec §8 correction → implement the corrected behaviour and say which apply.
     Anything else → list it and **ask the user now** (CLAUDE.md). Plus every assumption you make.
   - **Design**: contract operation → `packages/api` call and query hook → MSW handler and fixtures →
     feature module → `packages/ui` components → route (query params, `useSearchParams` in `<Suspense>`).
     For live work: the `useLiveDrop` fields read and the events that change them. Query keys; the error
     codes handled and the screen or state each maps to (design-spec §6); where each idempotency key is
     created and when it is reused; every ETB amount shown and where it comes from; i18n keys added (am +
     en).
   - **Screens and states**: table, frame | route or sheet | state | how a test reaches it (MSW scenario,
     fake-WS script) | screenshot name. Every state the spec or frame lists has a row.
   - **Files**: every file to create or change, one line each on why.
   - **Acceptance criteria → tests**: table, AC # | test file + test name | how it proves the AC. Every AC
     in the spec needs at least one row. Include the screens that show it.
   - **Risks**: money, live/clock, privacy and security, accessibility, bundle budget; how each is covered.
   - **Out of scope**: what you will deliberately not do.
   - **Sub-tasks**: if the task is too big for one reviewable PR (> ~1,500 changed lines or several
     unrelated areas), split it into `docs/tasks/$0a/spec.md`, `$0b/spec.md` from
     `docs/tasks/_template.md`, each with its own acceptance criteria, add them to the README table, then
     continue with only the first one.
3. Plan gate:
   - Mode not `auto`: show a short summary (decisions, conflicts, files, AC→test table, risks) and ask with
     AskUserQuestion: "Approve plan" / "Change something" / "Stop". Apply changes and re-ask until approved.
   - Mode `auto`: proceed, but record "auto-approved" at the top of plan.md. Conflicts still stop you.
4. Set `status: planned` in the spec and README table and commit the plan: `$0: plan`.

## Phase 2 — Implement

For each step of the plan:

1. Write the tests for the acceptance criteria the step covers first; run them and see them fail for the
   right reason. Always test first for `packages/core-ts` (golden CSV rows) and money paths (join, bid,
   top-up, return, fees, limits).
2. Implement until they pass. Follow CLAUDE.md non-negotiables and the `frontend-patterns` skill. UI:
   components first (`packages/ui`, Storybook story + test), then screens; all copy through
   `packages/i18n` (am + en).
3. **Prove each new acceptance test.** Once it is green, break the behaviour it guards once (flip a
   comparison, reuse a new idempotency key, show the leader before the 201, drop an invalidation, return
   early), see the test fail, and restore. A test that stays green gets rewritten (the usual cause: it
   asserts before the data it checks has arrived). List each under "Tests proven" in
   `docs/tasks/$0/report.md`: test name, then what you broke.
4. **Look at the screens the step changed.** Add each state to `e2e/screens.spec.ts`, run
   `pnpm screens --grep "<frame>"` and open the PNGs (`e2e/screenshots/<frame>-<state>-<am|en>.png`, 360 ×
   800) next to the frame. Check:
   - every row of the plan's Screens and states table has both screenshots;
   - layout, spacing and copy match the frame (with the §8 corrections); the live room's bottom bar is
     pinned;
   - Amharic is translated and readable: ≥ 13 px body, line-height ≥ 1.5, no `TODO(am)` text leaking on
     screen;
   - the price is on every chargeable button; amounts read `ETB 1,250`;
   - touch targets ≥ 48 px; nothing overflows or truncates at 360 px;
   - no full phone number of anyone but the user (E1/E2 only).
5. Run `pnpm check` (the Stop hook also runs it). Fix the root cause of failures; never weaken a test, add
   `// @ts-expect-error`, `eslint-disable`, `.skip` or `.only`, loosen the boundaries rules or a size
   budget to get green without saying so in the plan.
6. Commit: `$0: <what this step did>`.

Rules while implementing:

- Stay inside the plan's file list. If you must go outside it, add the file to plan.md with the reason.
- Need something the contract lacks? Stop and ask; if approved, write it up with `/contract-request`.
  Never invent a response shape, add a field to an MSW fixture that the contract doesn't have, or call an
  endpoint that isn't in `contracts/openapi.yaml`.
- Don't touch `contracts/`, `packages/api/src/schema.d.ts`, `packages/live/src/ws-types.ts` or
  `contracts/golden/` (the protect-files hook blocks it).

## Phase 3 — Verify

Set `status: verifying`.

### 3a. Self-review

About five minutes, before the gate and the reviewers. Fix what fails, then record one line per item
under "Self-review" in report.md.

- **Server is right:** nothing shows "You're leading", a lower balance, spent, bids left or joined before
  the server says so; the bid button stays locked until the `201`/`409`; join, top-up and return wait for
  the server; after success the affected queries are invalidated, never patched.
- **Money:** integer santim end to end; `formatEtb()` only at render; no `/ 100`, `toFixed`, `parseFloat`
  on a money path; fees, ladder and max spend come from the API or `core-ts`, never a literal (`168`, `10`,
  `2`).
- **Clock:** every countdown goes through `core-ts` with the server offset and the one shared ticker; no
  `Date.now()` in `core-ts`, no per-component `setInterval`.
- **Idempotency:** one key per user action, created at the tap; the same key on retry and on the re-join
  after a low-balance top-up; a new action gets a new key; a test asserts the key in MSW.
- **New values:** for each value the task introduces or rewires, grep where it is shown or compared; each
  place uses it, not a neighbour (e.g. the balance shown where the next fee belongs).
- **Async tests:** every test waits for the data it asserts on, not for something already on screen.
- **Static export:** no Server Actions, cookies, middleware, dynamic segments or `next.config` rewrites;
  `useSearchParams` inside `<Suspense>`; the build writes one HTML per route.
- **Boundaries and privacy:** `packages/practice` imports only `core-ts`, `ui`, `i18n`; `phoneMask` only
  from the API, otherwise "Verified telebirr user · number hidden".
- **Copy:** every string via `packages/i18n` in am and en; none of the banned words (design-spec §7).
- **Screens:** every state has am and en screenshots (Phase 2, step 4).
- **Docs:** the plan's Files list and AC→tests names match the code.

### 3b. Automated gate

1. **Dev server.** Playwright may reuse a running `pnpm dev`, which may be the user's. Check it answers
   (`curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/`) before relying on it; never kill the
   user's server. If it's broken, say so and ask.
2. Run `pnpm verify` (check, static export build, size-limit, Playwright e2e, axe). All must pass. Fix and
   re-run until green (max 5 attempts; then stop and report what fails and why). A test that passed only
   on retry goes under Gaps as flaky, with its first error. Record the size-limit figures. The next task's
   `perf-budget` review compares against them.

### 3c. Review brief and panel

Write a **Review brief** at the top of report.md, at most 12 lines: what changed, grouped by concern, with
the files; where the risk is; which decisions were the user's (plan gate answers); what is deliberately
not done. Reviewers start from it.

Choose the panel from the spec's frontmatter and the diff (`git diff --name-only main...HEAD`,
`git diff main...HEAD`):

- `spec-verifier`: always.
- `quality-reviewer`: always.
- `money-reviewer`: `touches_money: true`, or the diff touches wallet, join/registrations, bids, top-up,
  returns, fees, ladders, limits, refunds, `formatEtb` or any component that renders santim.
- `live-clock-reviewer`: `touches_live: true`, or the diff touches `packages/live`, the clock or phase
  code in `packages/core-ts`, `packages/practice`, the clock capsule or shared ticker, the bid button, the
  live room or the waiting room.
- `security-reviewer`: `touches_security: true`, or the diff touches session/auth, `packages/telebirr`,
  the `packages/api` client or middleware, `next.config.*`, `package.json`, `pnpm-lock.yaml`,
  `.env.example`, admin auth/RBAC, anything that shows a phone number, `sessionStorage`/`localStorage`,
  `dangerouslySetInnerHTML`, `window.location`, `window.open` or an `href` built from data.
- `design-match`: `touches_ui: true`; name the frames and states.
- `a11y-i18n`: `touches_ui: true`, or the diff touches `packages/i18n`.
- `perf-budget`: the diff touches `apps/miniapp/**`, a package the mini-app bundles (`ui`, `live`, `api`,
  `core-ts`, `i18n`, `telebirr`, `practice`) or dependencies.
- `contract-keeper`: `touches_api: true`, or the diff touches `packages/api`, `packages/live` types, MSW
  handlers or fixtures, or adds an API call.

Launch the chosen reviewers **in parallel in one message**. Give each: the task id, `docs/tasks/$0/spec.md`,
`docs/tasks/$0/plan.md`, `docs/tasks/$0/report.md` (the brief) and the diff command
`git diff main...HEAD`, and tell it: the gate has passed (don't re-run `pnpm check`, `pnpm verify`,
builds or `pnpm screens`; single tests are fine); stay in your lane; aim to finish in about 25 tool calls.
They review; they don't edit.

### 3d. Triage and fix

In `docs/tasks/$0/report.md`, under the brief:

- **Automated gate**: each check with PASS/FAIL/WARN and the command; paste the final `pnpm verify`
  summary and the size-limit figures.
- **Acceptance criteria**: AC | status | evidence (test name + result, command + output excerpt, or
  screenshot file).
- **Tests proven**: from Phase 2, test name, then what was broken to see it fail.
- **Screens**: frame | state | am | en | matches the frame? (deviation → the Deviations section).
- **Review findings**: BLOCKER, MAJOR and MINOR findings: id | reviewer | severity | summary | decision
  (fixed in <commit> / rejected because … / follow-up). A finding several reviewers raised gets one row,
  with the others named in it. Notes go below the table, one line each, with no decision needed.
- **Gaps**: anything not verified (e.g. no frames exported, behaviour MSW or the fake WS server can't
  simulate, a flaky test) and the risk it leaves.

Fix every BLOCKER and MAJOR finding (a test first where it's a behaviour bug). Reject a finding only with a
concrete reason (it contradicts a higher source, or it's out of scope) written in the table. A MINOR
finding is fixed only if it takes under about five minutes in a file the task already touches; otherwise it
is a one-line follow-up.

After fixes there is no full re-review:

- Each fix needs a test that fails without it and passes with it; record both runs in report.md. That
  confirms the fix. (For a finding about a weak test, the proof is the strengthened test failing against
  the bug it now guards.)
- Re-run a reviewer only for a BLOCKER it raised, and only on that finding: give it the finding id, the
  fix commit and the test, and ask it to confirm that finding alone. It does not review the diff again.
- MINOR findings and notes never trigger a re-review.
- Run `pnpm check` and `pnpm screens --grep "<frames the fixes touched>"` after fixes; the full
  `pnpm verify` runs once more, before Phase 4.

Max 3 rounds; if a BLOCKER is still open after them, set `status: blocked` with the reason and stop.

## Phase 4 — Finish

1. Complete report.md: **What changed** (2–6 bullets), **Deviations from the design** (each with its
   reason and source), **Contract requests** (links to `docs/contract-requests/*`, or "none"),
   **Follow-ups**.
2. Set `status: done` (spec and README table).
3. Final commit: `$0: verified`.
4. Report to the user, briefly:
   - what was built (2–4 bullets) and the branch name;
   - evidence: `pnpm verify` result, test count, golden rows, screens checked, bundle size vs budget;
   - review findings fixed vs. rejected vs. follow-up (counts, plus anything important);
   - what the user must do next: review and merge `task/$0-…` (offer to push and open a PR titled
     `$0: <title>` with `gh`, only after they say yes), any contract requests to raise in drop-backend,
     anything they must decide;
   - the next task that is now unblocked (KICKOFF §6 order).
