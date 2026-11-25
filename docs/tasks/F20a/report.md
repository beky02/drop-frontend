# F20a — report

## Review brief
- **Ports per checkout** (`scripts/ports.mjs` + test): the folder `drop-frontend` keeps 4173/4175/3000/3001; any other
  path gets a block of 4 at 20000 + 10 × (sha256 mod 1000); `DROP_PORT_BASE` wins. Used by `playwright.config.ts`,
  `serve-static.mjs`, the fake server's `--listen`, `e2e/live.ts`, `e2e/live-demo.ts`, `e2e/dev.spec.ts`,
  `live-socket.spec.ts`, and the apps' `dev`/`start` scripts (`$(node ../../scripts/ports.mjs …)`).
- **The browser's fake-live address** (security: the live build's mock-free check): `live-url.ts` reads
  `NEXT_PUBLIC_FAKE_LIVE_PORT` (next.config sets it from ports.mjs; `api-mode.mjs build` sets it too, so it is in
  turbo's cache key: **turbo 2.11 shares its cache between worktrees**). `LIVE_DEV_MARKERS` = `liveDevMarkers(ports)`:
  the checkout's address plus 4175. The mock check now fails a build without the checkout's literal address, or a
  worktree's build with 4175's. It caught a real fold problem during the task (956babf).
- **E2e config once for V2**: static = `*.spec.ts` minus `live-build.spec.ts`/`dev.spec.ts` (screens.spec.ts joins it);
  `live.spec.ts` → `live-build.spec.ts`; the screens/stories/story-screens projects, the Storybook server and
  `e2e/stories*.ts` deleted; root `storybook*` scripts gone, `verify`/`screens` without Storybook.
- **Board**: `superseded` counts as done (deps, open splits, Done list); template comment.
- **Risk**: a regex or literal still on 4175 that fails only in a worktree (two found and fixed: 8a1b2c1); turbo's env
  strict mode (`DROP_PORT_BASE` in `globalEnv`); the split URL literal (956babf).
- **The owner's decisions** (PM's message): split → F20d (fake timers), `touches_money: false`; F38 not F20b for
  Storybook; the run-id row folded in (it was already fixed by F09).
- **Not done**: fake timers (F20d), Storybook's packages and stories (F38), `.claude/` port mentions (follow-ups).

## Automated gate
| Check | Result | Command |
|---|---|---|
| main before branching | PASS (128 root tests) | `pnpm check` |
| before-run of the gate on main's code | PASS, 267 s (check fully cached): live 14, static 437 (3.3 min), dev 2, stories 258 | `pnpm verify` (with this checkout's `pnpm dev` up) |
| `pnpm check` on the branch | PASS (root tests 144; lint: the same 7 warnings as main) | `pnpm check` |
| pre-review gate on 956babf | PASS, 408 s (check not cached: the mini-app's tests ran): live 14, static 801 (3.3 min), dev 2, no flaky | `pnpm verify` (with this checkout's `pnpm dev` up) |
| size-limit | unchanged: ±0.01 kB on `/` and `/settings/how` between builds; `/drop/live` 279.49 kB (the largest) | `pnpm size` (in verify) |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS (tests); lanes: see below | `scripts/ports.test.mjs` 6/6 (main checkout keeps 4173/4175/3000/3001; `../drop-frontend-a` → 29840–29843, `-b` → 27570–27573 here, apart); `scripts/api-mode.test.mjs` › "a live build with this checkout's fake live address fails the check, in the main checkout and in a worktree" PASS |
| 2 | PASS | `e2e/live.test.ts` › "two runs give the same test different scope ids…" PASS; `pnpm verify` green on 956babf with this checkout's `pnpm dev` (and its fake live server from 23 Nov) up; the dev session's default scope read `{"connections":[],"received":[],"subs":{},"violations":[]}` before and after the run |
| 3 | PASS | `playwright test --list` with a throwaway `e2e/zz.spec.ts` (below) |
| 4 | PASS (script); time: see below | the `verify` script: check, build, size, `--project=live`, build:mock, `--project=static`, `--project=dev`; no `storybook:build`, no `E2E_STORIES` |
| 5 | moved | to F20d (the owner, 25 Nov 2026) |
| 6 | PASS | `scripts/board.test.mjs` › "buildBoard: superseded (F20a AC6)" 4/4 |
| 7 | PASS (pre-review); final run below | `pnpm verify` exit 0 on 956babf; size-limit unchanged (gate table) |

AC3, `playwright test --list` per project (tests per file), with a throwaway `e2e/zz.spec.ts` and no config edit:
```
--project=static: a11y 376, live-demo 7, live-room 3, live-socket 3, mocks 7, screens 364, session 6, smoke 30,
                  wait-room 1, welcome 4, zz 1 — Total: 802 tests in 11 files
--project=live:   live-build.spec.ts 14 — Total: 14 tests in 1 file
--project=dev:    dev.spec.ts 2 — Total: 2 tests in 1 file
playwright test --list e2e/zz.spec.ts → [static] › zz.spec.ts:3:1 (1 test, static only)
Vitest's e2e/*.test.ts in Playwright's list: 0
```
Before: static listed 437 (no screens), screens 364 in its own project, live 14, dev 2, stories 258, story-screens.

## Tests proven
| Test | What was broken |
|---|---|
| `ports.test.mjs` › "the main checkout keeps 4173, 4175, 3000 and 3001" (and "DROP_PORT_BASE wins…") | the `drop-frontend` basename rule (renamed to `drop-frontend-x`): both red |
| `ports.test.mjs` › "../drop-frontend-a and -b get different blocks…" | the hash replaced by a constant: red |
| `api-mode.test.mjs` › "a live build with this checkout's fake live address fails the check…" (and the markers test) | the checkout's address dropped from `liveDevMarkers()`: both red |
| `api-mode.test.mjs` › "--expect mock fails unless the tickets point at this checkout's fake live server" | the own-address check disabled: red |
| `browser-support.test.ts` › "on this checkout's port: NEXT_PUBLIC_FAKE_LIVE_PORT…" | `live-url.ts` ignoring the env: red |
| `e2e/live.test.ts` › "two runs give the same test different scope ids…" | `RUN` made a constant: red |
| `board.test.mjs` › the four `superseded` tests | `CLOSED = ["done"]`: all four red |
| the mock-build check on the real build (`pnpm build:mock`) | live-url.ts's first version (a shared `const PORT`): the minifier kept `"ws://127.0.0.1:"+t+"/v1/live"` apart and `api mode (mock) FAILED: no 127.0.0.1:4175 found`; green after 956babf |

Fixes after review and after the first lane run (7772e88), each red without the fix and green with it:

| Test | Red without the fix |
|---|---|
| `ports.test.mjs` › "prints this checkout's ports…" (now with `FORCE_COLOR=1`) | before the fix: `console.log(29843)` printed a coloured number; both lanes' `pnpm dev` failed with `option '-p, --port <port>' argument '29843' is invalid` (L1) |
| `api-mode.test.mjs` › "a live build with this checkout's fake live address fails…" (a stray `ws://127.0.0.1:5555`) and the markers test | the `ws://127.0.0.1:` marker removed: both red (SEC1) |
| `api-mode.test.mjs` › "--expect mock fails unless the tickets point at this checkout's…" (fake live 41751) | `includes` in place of the digit boundary: red (Q5) |
| `api-mode.test.mjs` › "next.config inlines this checkout's fake live port, and refuses another" and "resolveFakeLivePort…" | a set `NEXT_PUBLIC_FAKE_LIVE_PORT` winning again: both red (Q4) |
| `e2e/live.test.ts` › "talks to this checkout's fake live server…" (now under `DROP_PORT_BASE=5100`) | `FAKE_LIVE_CONTROL` hard-coded to 4175: red, also in the main checkout (Q3) |

## Screens
None: no screen changes (`touches_ui: false`).

## Story checks that stop until F20c and F38
The `stories` and `story-screens` projects went with their files (e2e/stories.ts, stories.spec.ts, story-screens.spec.ts).
Until F20c and F38 these checks don't run (F20c starts from this list; docs/v2/plan.md §5 says where each comes back):
- per story, in am and en (258 tests): axe (WCAG tags), every target ≥ 48 px, nothing wider than 360 px, Amharic text
  ≥ 13 px with line-height ≥ 1.5 → `checkScreen()` (F20c);
- Sheet keeps focus off the page, closes on Escape, returns focus to its opener (am, en) → the join sheet (F20c);
- Amount chips keep each amount on one line at 360 px (am, en) → the top-up sheet (F20c);
- Phase banner, G1 skeleton shimmer and clock pulse with and without `prefers-reduced-motion` → am states with
  `reduce` (F20c);
- Tabs follow the arrow keys and End (am, en) → Home (F20c);
- BottomNav floats fully on screen in fixed slots with `aria-current` (am, en) → Home, then the shell (F20c, F24);
- the `DesignSystem-*` story screenshots of `pnpm screens` → the per-state PNGs of the area specs (F20c).
`packages/ui/src/stories.test.tsx` (Vitest, its `STATE` and `COVERAGE` checks) still runs in `pnpm check` until F38.

## Review findings
Panel: spec-verifier and quality-reviewer (always), security-reviewer (`touches_security`, `package.json`,
`next.config.ts`). Not chosen: money-reviewer (`touches_money: false`; no money code), live-clock-reviewer (no
`packages/live`, clock or room code; `live.test.tsx` changed one expected origin), design-match and a11y-i18n (no UI,
no i18n), contract-keeper (no handler, fixture or API call: the ticket's URL keeps its shape), perf-budget (±0.01 kB,
no dependency).

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| L1 | the AC1 lane run | (red gate) | `ports.mjs` printed `console.log(number)`: coloured under `FORCE_COLOR` (Playwright, turbo), so a worktree's `next dev -p $(…)` refused it; the main checkout never ran it (its `pnpm dev` is reused) | fixed in 7772e88 (`process.stdout.write`), test with `FORCE_COLOR=1` |
| SEC1 | security (quality's note too) | MINOR | build and check can disagree on the port: a stray `NEXT_PUBLIC_FAKE_LIVE_PORT` inlined a port no marker covered | fixed in 7772e88: next.config always uses ports.mjs and fails on another value (with Q4); the live markers add `ws://127.0.0.1:` on any port (no shippable source has it) |
| SEC2 | security | MINOR | the admin's production `next start` took a path-hashed port: on a deploy host not named `drop-frontend` it would miss the VPN or allowlist rules for 3001 (TDD §7.3) | fixed in 7772e88: `start` stays `next start -p 3001`; only `dev` moves (deviation from the spec's "dev and start port") |
| Q1 | quality | MINOR | two worktrees can hash to the same block (1 in 1000 per pair): Playwright would then reuse the other lane's servers | follow-up: servers report their checkout root, a `globalSetup` fails on another's (`DROP_PORT_BASE` is the way out today) |
| Q2 | quality | MINOR | the block test used this checkout's siblings: red by chance on 1 in 1000 paths | fixed in 7772e88: fixed paths |
| Q3 | quality | MINOR | `FAKE_LIVE_CONTROL` and next.config tests expected `portsFor()` itself, 4175 in main: blind to a worktree-only regression; the run-id test relied on real `Math.random` | fixed in 7772e88: `DROP_PORT_BASE=5100` stubs, `Math.random` stubbed |
| Q4 | quality | MINOR | next.config let a shell or `.env.local` port win: the dev app's tickets would miss `pnpm fake-live` | fixed in 7772e88 (`resolveFakeLivePort`) |
| Q5 | quality | MINOR | `includes("127.0.0.1:4175")` matched 41751 (`DROP_PORT_BASE=41750`) | fixed in 7772e88: a digit boundary |
| Q6 | quality | MINOR | `texts()` repeats `findLiveDevCode`'s filter; the mock check reads each file four times | follow-up (one pass returning each file's markers) |
| Q7 | quality | MINOR | `LOCAL_LIVE_*` from `@drop/api/mocks` is 4175 in Node: a future e2e file importing it breaks only in a lane | follow-up: a lint rule or a root grep test for `e2e/**`, `scripts/**` (with F20c's e2e typecheck) |
| Q8 | quality | MINOR | `pnpm screens` now runs the whole static project; the board test's title misdescribed F08b | board test fixed in 7772e88; `pnpm screens` = the static project is the spec's (later area specs take the screenshots, `--grep <frame>` reaches them) |
| S1 | spec | MINOR | the before and after wall times weren't like for like | fixed in the AC4 section below (cache state and per-step times) |
| S2 | spec | MINOR | README and KICKOFF still said `pnpm storybook` (root script gone) | fixed in 7772e88: `pnpm --filter @drop/ui storybook` |
| S3 | spec | MINOR | README table edits outside `owns:` and against Out | fixed in 7772e88 (owns, Out reworded) |
| S4 | spec | MINOR | F20's split row still listed fake timers under F20a | fixed in 7772e88 |
| S5 | spec | MINOR | the plan listed `demo.ts` as changed | fixed in 7772e88 |
| S6 | spec | MINOR | Gaps empty; the plan's follow-ups missing | fixed: Gaps and Follow-ups below |
| S7 | spec | MINOR | docs/v2/plan.md §3 and §5 still give Storybook's removal to F20b | follow-up for the PM (its doc): F38 |

Notes: none of the fixes was a BLOCKER, so none was re-reviewed (each has its red/green run above). The reviewers'
verdicts were on 58e71b9; the fixes in 7772e88 were not reviewed.

## Gaps
- **A stale fake live server:** `pnpm dev` keeps the fake live server it started with, and Playwright reuses it. This
  checkout's (started 23 Nov, before F07a and F13) passed every run here, but a change to the fake server's code or
  `packages/live/src/testing` needs a `pnpm dev` restart. Not checked by anything (follow-up).
- **Hash collisions** between two worktrees (Q1): not detected; `DROP_PORT_BASE` moves a lane by hand.
- **Next 16.4 writes `apps/admin/AGENTS.md`** on a first `next dev` (seen in the lane worktrees): an untracked file in
  each new worktree. Not ignored yet (follow-up: `.gitignore` or `agentRules: false`, which the static-export guard
  would have to allow for the mini-app).
- **`.claude/` still names the main checkout's ports**: the SessionStart hook's dev-server check (:3000/:3001), the task
  skill's `curl localhost:3000`, `launch.json`, frontend-patterns' 127.0.0.1:4175. Editing `.claude/` asks first.
- Windows: the apps' `$(node …)` dev scripts need sh (pnpm on Windows uses cmd.exe). Nobody runs this repo there.

## Self-review
- Server is right, money, clock, idempotency: no app behaviour changed; the only app-side change is where the mock's
  live tickets point (an inlined port).
- New values: `NEXT_PUBLIC_FAKE_LIVE_PORT` / `LOCAL_LIVE_PORT` are read in the browser only (`browser.ts`'s default
  ticket URL, `demo.ts`'s control address); every Node user reads `ports.mjs`. A grep for 4173/4175/3000/3001 and
  `127\.0` found two leftovers (the refused-handshake regex in `live-socket.spec.ts`, the panel test's error): fixed in
  8a1b2c1.
- Static export: `next.config` gained one `env` key; `check-static-export` passes.
- Boundaries and privacy: unchanged (`packages/api` reads one public env var; no phone numbers).
- Copy: none.
- Docs: the plan's Files list matches the diff (S5 corrected `demo.ts`); `e2e/live-socket.spec.ts` changed its regex as
  well as its comment.
