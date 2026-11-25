# F20a — plan

**Auto-approved** (chain mode, `/task F20a auto`, 25 Nov 2026). The owner's answers came with the PM's message and count
as the gate's answers (below). The project-lead's scope (split, spec wording, backlog rows) also came in that message,
so it was not run again.

## Understanding
Two lanes (worktrees) are about to build and test at the same time. Today every checkout uses the same ports (static
4173, fake live 4175, dev 3000/3001), and Playwright's `reuseExistingServer` happily reuses another checkout's server,
so lane B's tests can run against lane A's `out/` or fake live server. This task gives every checkout its own block of
ports from its path (the main checkout keeps today's), makes the mock build point its live tickets at its own
checkout's fake live server, and makes the live build's mock-free check look for that address. It also settles the
Playwright config and root scripts once for all of V2: Storybook leaves the gate, the static project becomes a glob so
later tasks only add `e2e/<area>.spec.ts` files, and `live.spec.ts` becomes `live-build.spec.ts`. Finally the board
learns `superseded`, so the PM can retire F14, F10c, F10d and F08b.

## Doc conflicts and decisions
- **The owner's answers (25 Nov 2026, given up front):**
  1. Split: F20a keeps AC1, 2, 3, 4, 6, 7, stays alone, `touches_money: false`, keeps `touches_security`.
     [F20d](../F20d/spec.md) is new (from `_template.md`): AC5's fake timers in `kept-order.test.tsx` and
     `use-join.test.tsx`, S, `touches_money: true`, lane A after F20b, owning only those two files, with BACKLOG's F04f
     row "fake timers next to A11" folded in (its `welcome.test.tsx` part stays with F33). Done in the spec, F20's
     split table and the README table.
  2. Spec wording: Storybook's packages, the stories, `stories.test.tsx` and "component tests" point to F38, not F20b.
     Done in the Scope, Out and Notes. No behaviour change.
  3. BACKLOG's tooling row "A run id in `scopeFor()`" is folded in (AC2). "Cap the fake server's scopes and frame logs"
     (F05b SEC3) stays where it is.
- **The run-id row is already fixed on main.** F09 (`e72f3a3`, 24 Nov) added `RUN` to `scopeFor()`; the row was
  written on 23 Nov and never ticked. The before-run of `pnpm verify` (below) is green with this checkout's `pnpm dev`
  holding :4175 (a fake live server started 23 Nov, older than F07a and F13). What is left: a test that two runs give
  different ids for the same test (`e2e/live.test.ts`), and the log for AC2.
- **Turbo shares its local cache across git worktrees** (turbo 2.11: "Using shared worktree cache"). A worktree's mock
  build would restore the main checkout's `out/` (port 4175 baked in) on a cache hit. So `api-mode.mjs build` puts
  `NEXT_PUBLIC_FAKE_LIVE_PORT` in the build's environment, which is in the build task's hash (`NEXT_PUBLIC_*`), and
  the mock-mode check fails a build without this checkout's address.
- **Turbo runs tasks in strict env mode**: `DROP_PORT_BASE` reaches `pnpm dev`'s tasks and `next.config` only if
  turbo.json declares it (`globalEnv`).
- **Files outside `owns:`** (F20a runs alone, so no lane can collide): `apps/miniapp/next.config.ts`, which sets
  `NEXT_PUBLIC_FAKE_LIVE_PORT` for `next dev` and `next build` (the spec's "next.config imports both"); `e2e/live.test.ts`
  (new: AC2's test); the spec files of the split (F20a, F20d, F20) and the README table (not lane mode). Added to the
  spec's `owns:`.
- **Contract drift** (0.12.1 here, 0.13.0 in drop-backend): F23 syncs it (394892f). F20a calls no API.
- **Assumptions:**
  - Hashed blocks are 10 wide, at 20000 + 10 × (sha256(path) mod 1000), below every OS's ephemeral range; offsets
    static +0, fake live +1, mini-app dev +2, admin dev +3. `DROP_PORT_BASE=<n>` gives the same offsets from n (1024 ≤
    n ≤ 65532) and wins over the path, also for the main checkout.
  - "The main checkout" is any folder named `drop-frontend` (CI's too).
  - Package scripts read their port with `$(node ../../scripts/ports.mjs <name>)`: pnpm runs scripts with `sh` (macOS,
    CI's Ubuntu); nobody runs this repo on Windows.
  - `screens.spec.ts` joins the static project (the spec), so `pnpm verify` takes its 364 screenshot tests too, until
    F20c folds them into the area specs. Its wall time is measured.

## Design
No contract operation, query, screen, idempotency key, ETB amount or i18n key changes.

- **`scripts/ports.mjs`:** `portsFor(root = ROOT, env = process.env)` → `{ static, fakeLive, miniappDev, adminDev }`;
  `MAIN_PORTS`; a CLI: `node scripts/ports.mjs` prints the JSON, `node scripts/ports.mjs <name>` one number.
- **The browser's fake live address:** `packages/api/src/mocks/live-url.ts` reads
  `process.env.NEXT_PUBLIC_FAKE_LIVE_PORT` (default `"4175"`), and builds `LOCAL_LIVE_URL` from it as one string (the
  minifier folds it to a literal: the mock check proves it). `next.config.ts` sets the variable from `ports.mjs`, unless
  the shell set it (`api-mode.mjs build` does, from the same function). Vitest never sets it, so the unit tests keep
  4175.
- **`scripts/api-mode.mjs`:** `liveDevMarkers(ports)` → the old markers plus `127.0.0.1:<fakeLive>` and the default
  `127.0.0.1:4175`; `LIVE_DEV_MARKERS = liveDevMarkers(portsFor())`. `build` passes `NEXT_PUBLIC_FAKE_LIVE_PORT`.
  `checkApiMode(…, "mock")` also fails when no file has this checkout's fake live address, or when a worktree's build
  has 4175's (another checkout's server).
- **Node's side** reads `ports.mjs` directly: `playwright.config.ts` (static URL, fake-live health, dev URL),
  `e2e/live.ts` (`FAKE_LIVE_CONTROL`), `e2e/live-demo.ts` (its default control address), `e2e/dev.spec.ts` (both dev
  URLs), `e2e/fake-live-server.ts --listen`, `scripts/serve-static.mjs`'s default port, and the two apps' `dev`/`start`
  scripts. `turbo.json`: `scripts/ports.mjs` in `globalDependencies`, `DROP_PORT_BASE` in `globalEnv`.
- **Run scope:** `scopeFor()` unchanged (`RUN` per worker process, F09). `e2e/live.test.ts` loads `e2e/live.ts` twice and
  shows the same test gets two ids.
- **Playwright config:** projects `static` (`/\.spec\.ts$/` minus `live-build.spec.ts` and `dev.spec.ts`), `live`
  (`live-build.spec.ts`), `dev` (`dev.spec.ts`). `screens`, `stories`, `story-screens`, the Storybook web server and the
  `e2e/stories` import go; so do `e2e/stories.ts`, `stories.spec.ts`, `story-screens.spec.ts`.
- **Root scripts:** `verify` = check, build, size, live project, mock build, static project, dev project; `screens` =
  mock build + `playwright test --project=static` (`--grep` appends); `storybook` and `storybook:build` go.
- **Board:** `superseded` counts as done in `buildBoard` (dependencies, parents' open splits, the Done list); the
  template's status comment lists it.

## Screens and states
None: no screen changes (`touches_ui: false`). `pnpm screens` still writes every PNG it wrote before, minus the
`DesignSystem-*` story shots.

## Files
- `scripts/ports.mjs` (new): the ports per checkout and the CLI.
- `scripts/ports.test.mjs` (new): AC1's port tests.
- `scripts/api-mode.mjs`: `liveDevMarkers()`, the build's port env, the mock check for this checkout's address.
- `scripts/api-mode.test.mjs`: AC1's live-check test and the mock-address tests.
- `scripts/serve-static.mjs`: its default port from `ports.mjs`.
- `scripts/board.mjs`, `scripts/board.test.mjs`: `superseded` (AC6).
- `docs/tasks/_template.md`: the status comment.
- `turbo.json`: `scripts/ports.mjs` and `DROP_PORT_BASE`.
- `package.json`: the scripts (no Storybook, `screens` on the static project).
- `apps/miniapp/package.json`, `apps/admin/package.json`: the dev (and admin start) ports.
- `apps/miniapp/next.config.ts`: `NEXT_PUBLIC_FAKE_LIVE_PORT`.
- `packages/api/src/mocks/live-url.ts`: the port from the env.
- `packages/api/src/mocks/browser-support.test.ts`: the env test; no 4175 literal.
- `apps/miniapp/src/lib/live-demo/demo.ts`: no change needed (it already uses `LOCAL_LIVE_PORT`, its comment names no
  port).
- `apps/miniapp/src/lib/live-demo/panel.test.tsx`, `apps/miniapp/src/lib/live.test.tsx`: the address from
  `LOCAL_LIVE_PORT`/`LOCAL_LIVE_URL`, not a literal.
- `playwright.config.ts`: ports, the glob, no Storybook.
- `e2e/live.ts`, `e2e/live-demo.ts`, `e2e/dev.spec.ts`, `e2e/live-socket.spec.ts` (comment), `e2e/fake-live-server.ts`
  (`--listen`), `e2e/fake-live-server.test.ts` (a worktree-port origin).
- `e2e/live.test.ts` (new): AC2's run-id test.
- `e2e/live.spec.ts` → `e2e/live-build.spec.ts`.
- `e2e/stories.ts`, `e2e/stories.spec.ts`, `e2e/story-screens.spec.ts`: deleted.
- `docs/tasks/F20a/*`, `docs/tasks/F20d/spec.md`, `docs/tasks/F20/spec.md`, `docs/tasks/README.md` (table rows).
- Added at review: `README.md`, `KICKOFF.md` (`pnpm storybook` → `pnpm --filter @drop/ui storybook`, S2);
  `apps/admin/package.json`'s `start` back on 3001 (SEC2).

## Acceptance criteria → tests
| AC | Test or evidence | How it proves it |
|---|---|---|
| 1 | `scripts/ports.test.mjs` › "the main checkout keeps 4173, 4175, 3000 and 3001", "../drop-frontend-a and -b get different blocks", "DROP_PORT_BASE wins" | the ports per path; blocks never overlap |
| 1 | `scripts/api-mode.test.mjs` › "a live build with this checkout's fake live address fails the check" (also for a worktree's ports) | the live check follows the checkout's address |
| 1 | report.md: two worktrees (`../drop-frontend-a`, `-b`) run `pnpm verify` at once, both green; each log shows its own ports and `out/` | the lanes don't share servers |
| 2 | `e2e/live.test.ts` › "two runs give the same test different scope ids" | the run id |
| 2 | report.md: `pnpm verify` green with `pnpm dev` running here; the dev session's default scope is unchanged by it | no shared scope |
| 3 | report.md: `playwright test --list` with a throwaway `e2e/zz.spec.ts`, per project | the glob |
| 4 | report.md: the `verify` script and both runs' wall times | no Storybook step |
| 6 | `scripts/board.test.mjs` › "a task depending on a superseded one is ready", "superseded counts as done" (and a parent with a superseded split) | the board |
| 7 | report.md: the final `pnpm verify` summary and size-limit against the before-run | gate |

## Risks
- **Security (the live build's mock-free check):** the marker list follows the checkout's address and keeps 4175; a
  test per case. The mock check turns a minifier that stops folding the URL into a red build, not a silent pass.
- **Cross-lane interference:** the shared turbo cache (above); `reuseExistingServer` only finds this checkout's ports;
  two worktrees run `pnpm verify` at once.
- **A stale fake live server:** `pnpm dev` keeps the fake live server it started with; Playwright reuses it. Today's
  23 Nov server passes (the before-run). Not fixed here: noted for the README of the fake server (follow-up).
- **Lost checks:** the story projects' checks stop until F20c and F38: listed in report.md for them.
- **Money, live/clock, accessibility, bundle:** untouched (no app code beyond the env port); size-limit compared.

## Out of scope
Fake timers (F20d); Storybook's packages, stories and `stories.test.tsx` (F38); `checkScreen()`, the area specs and
the e2e typecheck (F20c); the fake server's caps (F05b SEC3); `.claude/` mentions of :3000/:3001/4175 (the SessionStart
hook, the task skill's curl, `launch.json`, frontend-patterns): editing `.claude/` asks first, so they are follow-ups;
README/KICKOFF/package READMEs that name the main checkout's ports (still true there).

## Sub-tasks
The owner's split: [F20d](../F20d/spec.md) (fake timers). Nothing else.
