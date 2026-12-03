# F69 plan: test caches clean themselves up

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "lane B has a small task while it waits for F66b… Run
`/task F69 auto` now"). Branch `task/F69-clean-test-caches` from local main b78722e9. No project-lead scope in lane mode.

## Understanding
The disk filled four times in four days. Two things grew without anyone pruning them: the turbo cache in the main
checkout (every worktree writes its builds there, 10–20 GB a day) and a worktree's `test-results/`, which killed
Playwright runs leave full of hidden `.playwright-artifacts-*` folders (5.2 GB once). This task adds one script that
prunes the cache to a cap (oldest first) and clears the checkout's test output. The gate runs it by itself: verify and
smoke clear their output at the start, and a green verify prunes the cache at the end. A person (or the PM) can run
`pnpm clean:test-caches` at any time, safely.

## Doc conflicts and decisions
- **D1 Where the cache is:** `<main checkout>/.turbo/cache`, found from `git rev-parse --git-common-dir` (a worktree
  writes there too; this worktree has no `.turbo`), or `TURBO_CACHE_DIR` when set. An entry is a 16-hex hash with up to
  three files (`<hash>.tar.zst`, `<hash>-meta.json`, `<hash>-manifest.json`); only files of that shape are ever deleted.
  Its age is its newest file's mtime (turbo doesn't touch a file it reads).
- **D2 "Refuses while a build runs":** for `test-results/`, a `playwright test` in the same checkout. For the shared cache,
  any turbo (unless it only runs `dev`/`fake-live` or is the daemon), `next build` or `playwright test` in **any**
  checkout of the repo (the spec says "the same checkout"; the cache is shared, so another lane's build would lose
  entries mid-run). A command line is read per shell step, so another lane's `pnpm verify` shell counts too. A process
  belongs to the checkout with the longest path containing its working directory (`lsof`), so the main checkout doesn't
  claim its worktrees' processes. **This run's own chain** (pnpm's `sh -c "…playwright test…"` that started it) is left
  out (review S1). When `ps` or `git worktree list` fails, it acts as if a build runs.
- **D3 The lock:** the manual run takes `final-verify.lock` (`mkdir`, an `owner` file with "clean:test-caches", the
  branch and the time, as docs/v2/plan.md §2 says), waits while another holder has it (up to `--wait-min`, default 30),
  then refuses. `--no-wait` refuses at once.
- **D4 After a green verify** (`--after-verify`, the verify's last step): only the cache prune. A lane runs its final
  verify **inside** the lock, so this step never waits for it: it prunes when no build or test runs in any checkout,
  else skips with a line saying why. It never fails a green verify (exit 0, a warning on error).
- **D5 At the start of verify and smoke** (`--artifacts`): this checkout's `test-results/` and `playwright-report/`, no
  lock (they're this checkout's own), skipped if a `playwright test` already runs here.
- **D6b The repo** is the one the script lives in (git run there, its answer checked against that folder), never the
  folder it was started from; a failed git refuses (review SEC2). Unknown arguments refuse before anything (Q2).
- **D6 Safe paths:** every target is checked to be inside its root (the cache folder, or the checkout) before it is
  removed; the cache folder must itself resolve inside the repo (a cache moved elsewhere by a symlink isn't pruned);
  `rm` removes a symlink, never what it points to.
- **D7 Smaller artifacts:** `playwright.config.ts` already keeps traces only on failure (`retain-on-failure`), takes no
  video or screenshot, and the smoke and budgets configs keep none at all: no change.
- **D8 The lanes' rule** (scope 4) goes in the README; the `/task` skill isn't edited (`.claude/` needs the owner's OK):
  the PM raises it.

## Design
- `scripts/clean-test-caches.mjs`, pure parts exported for the tests:
  - `cacheEntries(dir)` → `[{ hash, files, bytes, mtimeMs }]`; `planPrune(entries, capBytes)` → the entries to delete,
    oldest first, until the rest fit the cap;
  - `checkoutOf(cwd, worktrees)`; `busyIn(processes, worktrees, { checkout, anyCheckout, kinds })`;
  - `assertInside(path, root)`; `removeInside(path, root)` (lstat, then `rmSync`);
  - `takeLock(dir, { waitMs, pollMs, sleep, owner })` / release;
  - `main(argv, deps)`: the modes (default, `--artifacts`, `--after-verify`), `--dry-run`, `--cap-gb`, `--no-wait`,
    `--wait-min`; prints what it frees.
  - The system parts (`ps -axo pid=,command=`, `lsof -a -d cwd -Fpn`, `git worktree list --porcelain`) sit behind
    `deps`, so tests feed their own.
- `package.json`: `clean:test-caches`; `verify` starts with `--artifacts` and ends with `--after-verify`; `smoke` starts
  with `--artifacts`.
- `README.md`: a "Test caches" paragraph (what runs by itself, the command, the lanes' rule).

## Screens and states
None (no UI).

## Files
- `scripts/clean-test-caches.mjs` (new): the script.
- `scripts/clean-test-caches.test.mjs` (new): its tests (the root Vitest picks up `scripts/**/*.test.mjs`).
- `package.json`: the command; verify's first and last steps; smoke's first step.
- `README.md`: the paragraph.
- `docs/tasks/F69/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `clean-test-caches.test.mjs`: "prunes oldest first and stops at the cap"; "refuses while the lock is held" (and waits, then takes it when freed); "refuses while a build or test runs" (same checkout for the artifacts, any checkout for the cache; another repo's process ignored); "never touches a path outside the repo" (a target outside its root, a symlinked `test-results/` pointing outside, a cache folder resolving outside, a stray file in the cache) |
| 2 | `--dry-run` test (lists, deletes nothing); a real `pnpm clean:test-caches` on this Mac, its output in report.md |
| 3 | `pnpm verify` green (it now runs the script at both ends); the panel: quality, spec, security |

## Risks
- **Deleting the wrong thing** (security): only hash-shaped files in the cache, only two named folders in the checkout;
  every path checked inside its root; symlinks removed, never followed; the tests cover each.
- **Racing another lane:** the lock, plus the busy check across every checkout for the shared cache.
- **A slower gate:** listing ~1,000 cache files and a `ps`/`lsof` call: well under a second.
- **A red verify from housekeeping:** `--after-verify` and `--artifacts` never fail the run.

## Out of scope
Anything outside the repo (Docker, simulators, app caches), `node_modules`, the pnpm store, `.next/` and `out/`
(builds), `e2e/screenshots/` (the screens' PNGs), editing `.claude/` (the `/task` finish step: the PM raises it), the
smoke lock (a BACKLOG row, not this spec).

## Sub-tasks
None.
