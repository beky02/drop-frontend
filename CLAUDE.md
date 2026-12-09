# CLAUDE.md — drop-frontend

DROP is a live product-auction **telebirr mini-app** for Ethiopia. This repo has two Next.js apps:
- `apps/miniapp` — the player app, built as a **static export** and served inside the telebirr WebView.
- `apps/admin` — the back office (normal Next.js server build, behind VPN).

The backend (`drop-backend`, FastAPI) owns the API. Our copy of its contract lives in `contracts/` (synced, never hand-edited).

Read before any task: `docs/design/design-spec.md` (v2: the order of truth and the corrections), `docs/handoff/` (the V2 design handoff), `docs/design/frames/` (the exported design boards), `docs/v2/plan.md` and `docs/v2/routes.md`, `docs/tdd.md` §0, §6, §9 (v1.2), `docs/prd.md`, `contracts/`, and the task's `docs/tasks/<ID>/spec.md`.

## Non-negotiable rules
1. **Mini-app is `output: 'export'`.** No Server Actions, no middleware/proxy, no cookies(), no rewrites/redirects/headers in next.config, no ISR, no dynamic route segments. Routes use **query params** (`/drop/live?id=…`) read with `useSearchParams` inside a `<Suspense>`. All data is fetched on the client. `images.unoptimized: true` (or a custom loader).
2. **The server is always right.** Never show an optimistic "You're leading" or deduct balance locally. The bid button locks (spinner) until `201`/`409` arrives. Live state comes from `packages/live` snapshot + events.
3. **Money is integer santim** from the API. Format only at the edge with `formatEtb()` → `ETB 1,250`. No floats.
4. **Clock maths only via `packages/core-ts`**, which must pass `contracts/golden/clock_cases.csv`, `phase_cases.csv` and `fee_ladder_cases.csv`. The countdown uses server time offset from `pong` (TDD §6.3).
5. **One idempotency key per user action** (UUID v4). Retries reuse it. Join after a low-balance top-up reuses the original key.
6. **Practice drop is client-only** (`packages/practice`) and clearly labelled. `packages/practice` must never import `packages/api` or `packages/live`, and apps must never mix practice bots into real drops.
7. **Price on the button, worst case first.** Every chargeable action shows its ETB amount on the button; the most a drop can cost (`maxSpendSantim`) is shown in the join sheet and the waiting room before the first bid. No sheet opens in the live room (the owner, 25 Nov 2026, O38).
8. **English by default, Amharic complete.** Default locale `en` (ADR-F08); a saved language always wins; all strings in `packages/i18n` messages in both (no hard-coded copy). Amharic body text ≥ 13 px, line-height ≥ 1.5.
9. **Privacy.** Never display a full phone number of anyone but the user themself (only on E1/E2, and on A2/A3 while they type their own number to log in). Show `phoneMask` only when the API provides it; otherwise "Verified · number hidden". The user's own screens show `Me.phoneMaskedOwn`.
10. **Budget.** Mini-app first load < 300 KB gzipped (size-limit in CI). Touch targets ≥ 48 px. Works at 360 × 800 with 3G latency.
11. **Paid bids only** (ADR-F09, 24 Nov 2026). No free bid tokens anywhere: every bid sends `useFreeToken: false`, nothing reads `freeTokens`, a user short of a fee tops up. **Joining stays open while a drop is live** (ADR-F10), built in F27/F28 on contract 0.13.0. **No watching without paying**: someone who hasn't joined sees only the lobby view (clock, phase, counts).
12. **Phase 1 = phone login + demo money** (the owner, 25 Nov 2026). telebirr login, top-ups and safer play (limits, breaks, self-exclusion, reality check) are hidden while `/config` says so (`flags.telebirrLogin`, `flags.topup`, `flags.saferPlay`); the code stays. No money ever goes back to telebirr (O1).

## Boundaries (ESLint `boundaries` / `no-restricted-imports`, enforced in `pnpm check`)
- Apps import packages; apps never import each other; packages never import apps.
- `packages/core-ts` is pure TS (no React, no fetch, no Date.now()).
- `packages/practice` → may import `core-ts`, `ui`, `i18n` only.
- `packages/api` is generated from `contracts/openapi.yaml` — never hand-edit `src/schema.d.ts`.

## How to work
- All feature work goes through **`/task <ID> [auto]`** (`.claude/skills/task/SKILL.md`): plan → (approval) → implement → verify → finish. One task = one branch (`task/<ID>-<slug>`) = one PR. Don't start feature code outside it; a small fix (typo, one-line bug) can be done directly but still ends with `pnpm check`.
- **What comes next is never a question.** The `project-lead` agent (project manager and senior frontend engineer) owns the flow between tasks: it picks the next task with its size and reason, scopes it before the plan and closes it out after (follow-ups into the backlog, README's "Next up"). **`/pm` runs the backlog on its own**: it starts each task in its own new session (`/task <ID> auto`, chain mode), the task merges itself into local `main` when its gate is green with no BLOCKER or MAJOR open (never pushed), and the next one starts. V2's tasks (F20–F37) run in **two lanes**: each task in its own worktree, two at once when their specs' `lane` and `owns` allow it, and the PM merges them (`docs/v2/plan.md` §2–§4). It stops only for what is the owner's call (product or copy decisions, doc conflicts, contract requests, a red gate). `/task next` runs one task by hand; `/next` shows where things stand; `node scripts/board.mjs` is the raw board. Every session ends by naming the next task, unasked.
- Each task's status lives in its `spec.md` frontmatter and the table in `docs/tasks/README.md`; its working files are `plan.md` and `report.md` next to the spec. New or split tasks start from `docs/tasks/_template.md`.
- **Small tests per task, one full test on main** (the owner, 9 Dec 2026): a task runs only its gate (`pnpm check-changed`, its own Vitest files, one build, its area's e2e specs, `pnpm size`), never the full `pnpm verify`. The PM runs one full `pnpm verify` plus the full smoke on main before every push.
- Verification ends in a panel of read-only reviewers (`.claude/agents/`), launched in parallel and chosen from the spec's `touches_*` flags and the diff: `spec-verifier` and `quality-reviewer` always; `design-match` for UI; `money-reviewer`, `live-clock-reviewer`, `security-reviewer`, `contract-keeper` when their area is touched. `a11y-i18n` and `perf-budget` are replaced by tests: `checkScreen()` and size-limit run in every `pnpm verify` (the owner, 26 Nov 2026).
- **Speed-up (the owner, 26 Nov 2026):** V2 UI and integration first, quality through tests. Each task starts in its own new session and worktree (the owner, 5 Dec 2026, replacing the rolling lane sessions); the PM archives the finished one after its merge. Screen tasks aren't split at 2 h (only past ~4 h). From F25 on, screen tasks also run their flow against drop-backend running locally (`docs/v2/plan.md` §2).
- UI tasks: match the design frame named in the spec (layout, spacing, colours, copy, every state). Attach Playwright screenshots at 360×800 for each state, in am and en, in `report.md`.
- If the design, design-spec, TDD or contract disagree, **list the conflict in `plan.md`** and ask. Known design gaps are listed in `docs/design/design-spec.md §2` — implement the corrected behaviour. Don't invent product rules (fees, limits, refunds, telebirr behaviour, copy about money).
- Need an API change? Don't fake it: `/contract-request` writes it up in `docs/contract-requests/` and links it from `report.md` under "Contract requests" for drop-backend.

## Commands
- `pnpm dev` — miniapp (:3000) + admin (:3001), MSW mocks by default (`NEXT_PUBLIC_API_MODE=mock`), or real backend with `=live`
- `pnpm check` — typecheck, lint (boundaries), unit tests (Vitest), golden tests, i18n key check
- `pnpm verify` — check + build (static export must succeed) + size-limit + Playwright e2e + axe a11y
- `pnpm screens [--grep <frame>]` — every frame/state at 360×800 in am and en → `e2e/screenshots/`
- `pnpm contract:sync` — copy `../drop-backend/contracts` (or `CONTRACTS_SRC`) into `contracts/` and regenerate `packages/api`; `--check` only reports drift
- `pnpm check-changed` — lint + typecheck on changed files (quick check while iterating)
- `pnpm vitest run path/to/file.test.ts -t name` — one test (prefer while iterating)

## Guards (`.claude/settings.json` hooks)
- **SessionStart** reports the branch, tasks in flight, whether F01 has built the workspace, contract drift against drop-backend, missing frames and dev servers.
- **Before an edit**: `contracts/`, `schema.d.ts`, `ws-types.ts` and `.env*` are blocked; `.claude/`, this file, the PRD, TDD, design-spec, frames and ADRs ask first.
- **After an edit**: Prettier formats the file (once F01 installs it).
- **On stop**: `pnpm check` runs if code changed and blocks the stop once on failure. `CLAUDE_STOP_GATE=off` disables it.

## Git
- Small commits: `F04: join sheet with one idempotency key per tap`. Never push, force-push or open a PR without asking. Never commit `.env*` (except `.env.example`), `test-results/` or `e2e/screenshots/`.

## When compacting
Keep: the current task ID and phase, the plan file path, acceptance-criteria status, failing checks and open review findings, and the list of files changed.

## Conventions
TypeScript strict · React 19.3 · Next.js 16.4 App Router · Tailwind CSS 4.3 with tokens from `packages/ui` (latest stable of each; exact versions in KICKOFF §2 and `pnpm-lock.yaml`; Tailwind v4 is CSS-first: `@import "tailwindcss"` + `@theme`, no `tailwind.config.js`) · TanStack Query for server state · zustand for client-owned state only (ADR-F11) · openapi-fetch · use-intl · Vitest + Testing Library · MSW · Playwright (screens checked with `checkScreen()` in en and am; no Storybook: out of the gate in F20a, removed by F38). Function components, no default exports except Next pages/layouts. Co-locate tests.
