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

## Gaps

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
- Docs: plan's Files list matches the diff, plus `e2e/live-socket.spec.ts`'s regex (listed there for its comment).
