---
name: task
description: Run one frontend backlog task end to end — pick (project-lead), plan, implement, verify (spec, quality, money, live/clock, security, design, a11y/i18n, perf, contract), finish and hand over the next one. Start it only when the user, or a session the /pm project manager started, names a task or asks for the next one. Usage /task next, /task F04 or /task F04 auto
argument-hint: <task-id | next> [auto]
---

# Task workflow: pick → plan → implement → verify → finish

Task: **$0**. Mode: **$1** (`auto` = don't stop for plan approval; anything else = stop once after planning).
IDs are two digits (`F04`); treat `F4` as `F04`. Split tasks are `F04a`, `F04b`. `next`, `auto` alone or
no argument at all means "the next task": Phase 0 step 0 resolves it, and from then on **$0 means the
resolved ID** everywhere below.

The `project-lead` agent (`.claude/agents/project-lead.md`) is the project manager and senior frontend
engineer. It picks the task (Phase 0), scopes it before the plan (Phase 1) and closes it out after (Phase
4). You build it, and the reviewers review it. Never end a task without telling the user what comes next:
that is the lead's job, and Phase 4 hands its pick over.

**Chain mode.** The project manager (`/pm`, `.claude/skills/pm/SKILL.md`) starts each task in its own
session, and its first message says so. In chain mode:

- run as `auto`. Answers the owner gave up front in that message count as gate answers;
- stop only for what stops even auto mode (below). When you stop, ask your question and end your turn: the
  project manager is told when your turn ends, not while a question dialog is open;
- Phase 4 step 6 merges without asking when the task gate (3b) is green and no BLOCKER or MAJOR is open.
  Otherwise, ask as usual;
- never start another task and never push. The project manager starts the next one;
- the first sentence of your last message states the outcome: "<ID> done, merged into main `<sha>`.",
  "<ID> waiting for you: <the question>." or "<ID> blocked: <why>."

**Lane mode.** V2 tasks with `lane: A|B|free` (`docs/v2/plan.md` §2) are started by `/pm` in their own
worktree, and its message says "lane mode". In lane mode, as well as chain mode:
- work only in your worktree; never touch the main checkout;
- don't edit `docs/tasks/README.md` or `docs/tasks/BACKLOG.md`: the project manager owns them. Keep status in
  your spec's frontmatter, and follow-ups in report.md;
- stay inside your spec's `owns:` globs. A file outside them goes in plan.md with the reason, and the plan's
  summary names it, so the PM can check the other lane;
- skip Phase 4 step 3 (the lead's close-out) and step 6 (the merge). The PM does both after merging. Your
  last message starts "<ID> done, ready to merge `task/<branch>` at `<sha>`.";
- before the task gate's final run, merge `main` into your branch (`git merge main`). A conflict stops you:
  say which files.

You are the single agent that owns this task from plan to verified result. Work through the phases in
order. Keep `docs/tasks/$0/` up to date as you go — it is how the user (and you, after a compaction) knows
where things stand. Keep a task list with one item per phase and tick it off.

Stop and ask the user (even in auto mode) only when: the sources disagree in a way `design-spec.md §2`,
`docs/v2/backend-discussion.md` §2 and CLAUDE.md don't settle, a product rule is undecided (fees, ladders, limits, refunds, telebirr behaviour,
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

0. **Pick** (only when $0 is `next`, `auto` or empty). Launch `project-lead` with mode `next` in the
   foreground. Its OPEN line comes first: a done branch that isn't merged → ask the user to merge it (or
   go on without it) before anything new; a task in flight → that task is the pick, resumed. Otherwise
   take its NEXT. Mode not `auto`: show the pick in one line (ID, what, size, why) and ask with
   AskUserQuestion: "Start <ID>" / "<its THEN 1> instead" / "Stop". Mode `auto`: take the pick without
   asking. Carry the lead's ASKS FOR THE OWNER into the plan gate summary. From here, $0 is that ID.
1. Find `docs/tasks/$0/spec.md`. If it doesn't exist, stop and say so.
2. **Bootstrap checks.** Not a git repository, or no `main` branch → stop and ask the user to set it up
   (KICKOFF §5 step 1: `git init`, first commit on `main`). No `package.json` and the task is not `F01` →
   stop: F01 creates the workspace and every `pnpm` command.
3. **Resume?** If a branch `task/$0-*` exists (`git branch --list 'task/$0-*'`), switch to it, read the
   spec's `status`, `docs/tasks/$0/plan.md` and `report.md` if they exist, and `git log main..HEAD`, then
   continue at the phase matching the status: `in_progress` → Phase 1; `planned` → Phase 2 (first plan step
   without a commit); `verifying` → Phase 3; `blocked` → report the recorded reason and ask how to proceed.
   Skip steps 4–7.
4. **Fresh start.** Switch to `main`; `git status` must be clean (if not, stop and show what's dirty). In
   lane mode you are in a fresh worktree and `main` is checked out in the main checkout: don't switch to it.
   Branch from it instead, in step 7 (`git switch -c task/$0-<slug> main`), and read `main`'s files with
   `git show main:<path>`.
5. Check `depends_on` **on main**: each dependency's `spec.md` must say `status: done`. If not, stop and
   name it.
6. Check the stack (skip what F01 hasn't built yet when the task is F01):
   - Contract copy current: `pnpm contract:sync --check` (the SessionStart note also reports drift). If it
     differs, ask whether to sync first — a sync is its own PR, `contracts: sync <version>`
     (`contracts/SYNC.md`).
   - `pnpm check` on main. If it fails before you touched anything, report it and stop.
   - No mock server to start: the API is mocked by MSW (`NEXT_PUBLIC_API_MODE=mock`), the live socket by
     the fake WS server `e2e/fake-live-server.ts` (from F05).
7. Create branch `task/$0-<slug>` from main. Set `status: in_progress` in the spec and the README table
   (in lane mode: the spec only; the PM keeps the README table).

## Phase 1 — Plan

1. **Scope with the lead first.** Launch `project-lead` with mode `scope $0` in the foreground. It checks
   that the spec is ready to plan, sizes it, lists the backlog rows to take or leave (README § Backlog: "at
   a plan gate"), names spec fixes and the review panel to expect, and refreshes README's Next up. Its
   brief feeds the plan: its rows go into Design/Files or Out of scope, its spec fixes and owner decisions
   into "Doc conflicts and decisions", its split into "Sub-tasks". `READY TO PLAN: no` → stop and show the
   user what is missing.
   Then read, whole sections, not skims: `CLAUDE.md`; the spec; `docs/design/design-spec.md` (v2: the order
   of truth and the §2 corrections); `docs/v2/plan.md` (lanes, file ownership, the gate) and
   `docs/v2/routes.md`; for UI, the handoff's `05-design-system.md`, the `04-screens.md` sections for your
   screens, `03-flows.md`, `02-rules.md` and `06-acceptance.md`; the frames the spec lists in
   `docs/design/frames/` (one `.dc.html` per board, both languages in `renderVals()`; `LiveRoom.dc.html`
   renders the practice views via its `view` prop, `States.dc.html` G1–G7); TDD
   §0, §6, §9 and any section the spec names; the PRD sections behind the feature; `docs/decisions/` ADRs;
   the contract operations it calls in `contracts/openapi.yaml` (request, responses, every error code and
   example), `contracts/ws-events.schema.json` for live work, and the golden CSVs for `core-ts` work. Read
   the existing code you will touch and the `frontend-patterns` skill. For broad exploration use the
   Explore subagent to keep this context clean. Next.js here is newer than your training data — read the
   relevant page in `node_modules/next/dist/docs/` before using an API.
2. Write `docs/tasks/$0/plan.md` with exactly these sections:
   - **Understanding**: the goal in your own words, 3–5 sentences.
   - **Doc conflicts and decisions**: every disagreement between frame, design-spec, TDD, PRD, ADRs and
     contract. A design-spec §2 correction → implement the corrected behaviour and say which apply.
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
   - Mode not `auto`: show a short summary (the lead's size and time, decisions, conflicts, backlog rows
     taken, files, AC→test table, risks) and ask with AskUserQuestion: "Approve plan" / "Change something"
     / "Stop". Apply changes and re-ask until approved.
   - Mode `auto`: proceed, but record "auto-approved" at the top of plan.md. Conflicts still stop you.
4. Set `status: planned` in the spec and README table and commit the plan: `$0: plan`.

## Phase 2 — Implement

For each step of the plan:

1. Write the tests for the acceptance criteria the step covers first; run them and see them fail for the
   right reason. Always test first for `packages/core-ts` (golden CSV rows) and money paths (join, bid,
   top-up, return, fees, limits).
2. Implement until they pass. Follow CLAUDE.md non-negotiables and the `frontend-patterns` skill. UI:
   components first (`packages/ui`, or `features/<area>/components/` when one feature uses it), each state
   with a Vitest test; then screens. All copy goes through `packages/i18n` in the task's own namespace (am +
   en). Money lines come only from `docs/v2/money-copy.md`. While iterating, run `pnpm check-changed`,
   single tests and your area's e2e spec with `--grep`, not the full gate.
3. **Prove each new acceptance test.** Once it is green, break the behaviour it guards once (flip a
   comparison, reuse a new idempotency key, show the leader before the 201, drop an invalidation, return
   early), see the test fail, and restore. A test that stays green gets rewritten (the usual cause: it
   asserts before the data it checks has arrived). List each under "Tests proven" in
   `docs/tasks/$0/report.md`: test name, then what you broke.
4. **Look at the screens the step changed.** Add each state to your area's e2e spec (`e2e/<area>.spec.ts`
   with `checkScreen()`, from F20; before F20, `e2e/screens.spec.ts`), run `pnpm screens --grep "<frame>"`
   and open the PNGs (`e2e/screenshots/<frame>-<state>-<am|en>.png`, 360 × 800) next to the frame. Check:
   - every row of the plan's Screens and states table has both screenshots;
   - layout, spacing and copy match the frame (with the design-spec §2 corrections); the live room's bottom bar is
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
  from the API, otherwise "Verified · number hidden"; the user's own screens use `Me.phoneMaskedOwn`.
- **Copy:** every string via `packages/i18n` in am and en; none of the banned words (design-spec §7).
- **Screens:** every state has am and en screenshots (Phase 2, step 4).
- **Docs:** the plan's Files list and AC→tests names match the code.

### 3b. Automated gate

1. **Dev server.** Playwright may reuse a running `pnpm dev`, which may be the user's. Check it answers
   (`curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/`) before relying on it; never kill the
   user's server. If it's broken, say so and ask.
2. **The task gate: small tests only** (the owner, 9 Dec 2026: "we should not run huge full tests. lets do
   small tests and we will do one main test on the main branch"). A task never runs the full `pnpm verify`.
   The PM runs one full `pnpm verify` and the full smoke on main before a push. The task gate is:
   - `pnpm check-changed` (lint and typecheck on the changed files);
   - the Vitest files the task added or touched (`pnpm vitest run <paths>`);
   - one build: `pnpm build:mock` for the static e2e, or `pnpm build` where the area's specs need the live
     build;
   - the e2e specs for the task's area only, plus any spec file the diff touches
     (`pnpm exec playwright test <files> --project=static`);
   - `pnpm size` on that build. Every route must stay under 300 KB (CLAUDE.md rule 10); a route over it stops
     the task: say so.

   Run it before review, and fix and re-run until green (max 5 attempts; then stop and report what fails and
   why). Record the size-limit figures, because the next task's `perf-budget` review compares against them.
   A test that fails here outside your area and passes when run alone goes under Gaps as flaky, with its
   first error. It doesn't block the merge.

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
- `perf-budget`: a route's first load grew by more than 3 KB or is over 290 KB (compare the size-limit
  figures with the last task's), or the diff adds or upgrades a dependency.
- `contract-keeper`: `touches_api: true`, or the diff touches `packages/api`, `packages/live` types, MSW
  handlers or fixtures, or adds an API call.

Launch the chosen reviewers **in parallel in one message**. Give each: the task id, `docs/tasks/$0/spec.md`,
`docs/tasks/$0/plan.md`, `docs/tasks/$0/report.md` (the brief) and the diff command
`git diff main...HEAD`, and tell it: the gate has passed (don't run `pnpm check`, `pnpm verify`, builds
or `pnpm screens`; single tests are fine); stay in your lane; aim to finish in about 25 tool calls.
They review; they don't edit.

### 3d. Triage and fix

In `docs/tasks/$0/report.md`, under the brief:

- **Automated gate**: each check of the task gate (3b) with PASS/FAIL/WARN and the command, the e2e files run
  with their pass counts, and the size-limit figures.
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
- Run `pnpm screens --grep "<frames the fixes touched>"` after fixes. Then, with `main` merged into the
  branch, run the task gate (3b) once more before Phase 4 (max 5 attempts). No full `pnpm verify` (the
  owner, 9 Dec 2026). A test that passed only on retry goes under Gaps as flaky, with its first error.

Max 3 rounds; if a BLOCKER is still open after them, set `status: blocked` with the reason and stop.

## Phase 4 — Finish

1. Complete report.md: **What changed** (2–6 bullets), **Deviations from the design** (each with its
   reason and source), **Contract requests** (links to `docs/contract-requests/*`, or "none"),
   **Follow-ups**.
2. Set `status: done` (spec and README table). If this was a parent's last open split, set the parent
   `done` too.
3. **Close out with the lead.** Launch `project-lead` with mode `close $0` in the foreground. It moves the
   report's follow-ups into BACKLOG.md, ticks the rows this task did, adds the §1 row for fixes nobody
   re-reviewed, rewrites README's Next up and returns the next pick. Check its edits with
   `git diff --stat` and `git diff docs/tasks/`: only BACKLOG.md, README's Next up section, and any new
   follow-up spec with its table row. Undo anything else.
4. Final commit: `$0: verified` (it carries the board).
5. Report to the user, briefly:
   - what was built (2–4 bullets) and the branch name;
   - evidence: the task gate's results (the e2e files and counts), golden rows, screens checked, bundle size
     vs budget;
   - review findings fixed vs. rejected vs. follow-up (counts), which verdicts ran on an earlier commit,
     and which fixes nobody re-reviewed;
   - **Next:** the lead's pick in one line (ID, what, size, why), with ALONGSIDE if it has one;
   - **Your asks:** contract requests to raise in drop-backend, decisions, and the lead's other asks.
6. End with **one** question: "Merge `task/$0-…` into main?" with the options "Merge" and "Not yet". In
   chain mode, skip the question when the merge rule above holds. On a yes, or in chain mode:
   `git switch main`, `git merge --no-ff task/$0-<slug> -m "Merge task/$0-<slug>: $0 <title>"`, then
   `pnpm check` on main. A merge conflict or a red check stops you: say so and leave main as git left it
   (`git merge --abort` for a conflict). Once `pnpm check` on main is green, run `pnpm clean:test-caches`
   (the owner, 4 Dec 2026, F69). It trims the shared turbo cache and clears this checkout's test output under
   the final-verify lock, and it waits or refuses while anything builds or tests. Then name the next task in
   one line. In chain mode the project manager starts it. Otherwise `/pm` (it runs the chain) or
   `/task next` in a fresh session starts it. Push or open a PR only if the user asks.
