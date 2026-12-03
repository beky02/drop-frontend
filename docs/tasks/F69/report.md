# F69 report: test caches clean themselves up

## Review brief
- **The script** (`scripts/clean-test-caches.mjs`, `pnpm clean:test-caches`):
  - prunes the shared turbo cache (`<main checkout>/.turbo/cache`, or `TURBO_CACHE_DIR`) to `--cap-gb` (3), oldest
    entry first. An entry is a 16-hex hash's `.tar.zst`, `-meta.json` and `-manifest.json`; no other file is touched;
  - removes this checkout's `test-results/` and `playwright-report/`;
  - `--dry-run` lists what it would free.
- **Safety:**
  - the manual run takes `final-verify.lock` (an `owner` line), waits up to `--wait-min` (30), then refuses;
    `--no-wait` refuses at once;
  - it refuses while a build or test runs: a `turbo run` other than `dev`, `next build` or `playwright test`.
    For the shared cache that's any checkout of the repo; for the test output, a test in this checkout. A process
    belongs to the checkout with the longest path containing its folder (`lsof`);
  - every target is checked inside its root (the parent's real path); the cache folder must itself resolve inside
    the repo; `rm` removes a symlink, never its target.
- **Automatic** (`package.json`):
  - `verify` and `smoke` start with `--artifacts` (this checkout's output, no lock);
  - a green `verify` ends with `--after-verify`. That's the cache only, and it never waits for the lock, since the
    lane's own final verify holds it. It's skipped while any checkout builds;
  - neither mode ever fails the run.
- **Already so:** Playwright keeps traces on failure only, with no video and no screenshot; the smoke and budgets
  configs keep none. `playwright.config.ts` is unchanged.
- **README:** a "Test caches" paragraph, with the lanes' rule (run it after a merge).
- **Risk:** deleting the wrong thing (security leads), racing another lane, and a red verify from housekeeping.
- **Not done:** editing the `/task` skill's finish step (`.claude/` needs the owner's OK: the PM raises it), the smoke
  lock (a BACKLOG row), `.next/`, `out/`, `node_modules`, anything outside the repo.
- **Smoke: not relevant.** The task changes no API, socket, money, session or contract path; it's tooling.

## Automated gate
| check | command | result |
|---|---|---|
| tests | `pnpm vitest run scripts/clean-test-caches.test.mjs` | PASS 18/18; after the review fixes 31/31 |
| the reviewers' repro | `/bin/sh -c "trap … INT; node scripts/clean-test-caches.mjs --artifacts --dry-run && … --after-verify --dry-run && echo playwright test …"` | after the fix: the output is listed (not skipped); the prune skipped only for lane A's real Playwright (pids 84793…) |
| check | `pnpm check` | PASS: 30/30 turbo tasks, root tests included |
| dry run on this Mac | `node scripts/clean-test-caches.mjs --dry-run` | listed: cache 2.3 GB in 246 entries, under the 3.0 GB cap; `test-results/` 45 B. Lane A's Playwright was running: "a real run would refuse now … playwright in f28a-live-room-resume-e71013 (pid 72071) …" |
| check after the fixes | `pnpm check` | PASS: 30/30 |
| final verify | `pnpm verify` (main b78722e9, unchanged since the branch) | **PASS** (00:10–00:19): 30/30 turbo tasks; e2e 1,037 + 106 (live build) + 2 passed, none flaky; `/drop/live` 288.12 kB (limit 290). Its own first and last lines show the fix working in the real pnpm chain: `test-results/: freed 45 B` at the start (not skipped), `turbo cache: 2.3 GB in 246 entries, under the 3.0 GB cap` at the end (not skipped) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `clean-test-caches.test.mjs`: "prunes oldest first and stops once the rest fit the cap", "a run deletes the oldest entries' files down to the cap…"; the lock's four tests; the busy checks' five; "never touches a path outside the repo" (four) |
| 2 | PASS | the dry run above. The real run on this Mac (`pnpm clean:test-caches`, 4 Dec 00:19–00:22): `waiting for final-verify.lock…` (a lane held it), then `turbo cache: 2.3 GB in 246 entries, under the 3.0 GB cap`, `test-results/: freed 45 B`, `freed 45 B in all`, exit 0, the lock released. (The cache had been cleared the evening before, so it was under the cap; a `--no-wait` try a minute earlier refused while the lock was held, as designed.) |
| 3 | PASS | `pnpm verify` green, running the script at both ends; the panel (quality, spec, security): S1 BLOCKER fixed and confirmed, the minors fixed; none open |

## Tests proven
Each guard broken once in `clean-test-caches.mjs`, then restored (`cmp` clean):
| broken | red tests |
|---|---|
| prune sorted newest first | "prunes oldest first…", "a run deletes the oldest…" |
| no stop at the cap | the same two |
| the lock's EEXIST ignored (taken anyway) | "--no-wait: refuses at once", "waits while another holder…", "gives up after --wait-min" |
| no busy check for the cache | "the cache isn't pruned while another checkout builds", "after a green verify, another checkout's build skips…" |
| the cache's busy check limited to this checkout | the same two |
| no busy check for the test output | "test output: only a test in this checkout stops it" |
| `isInside` without the parent's real path | "isInside: inside its root only, by the real path of the parent" |
| `removeInside` without its check | "removeInside refuses a path outside its root" |
| the cache folder's own path not resolved (`isInside` for `livesInside`) | "a cache folder that resolves outside the repo isn't pruned…" (the first draft had this bug; the test found it) |
| any file an entry | "reads entries by hash…; other files aren't entries" |
| the dry run deleting | "--dry-run lists what it would free and deletes nothing" |
| **review fixes** | |
| S1: the run's own chain kept | "pnpm's verify shell is a test by its words…", "--artifacts at the start of its own verify clears…", "--after-verify at the end of its own verify prunes…" |
| SEC4: turbo counted only with `run` | "counts turbo's shorthand and a flag value before run…" |
| SEC3: a missing process list read as empty | "no process list or no checkout list…" |
| Q2: unknown arguments accepted | "a mistyped flag (--dryrun) deletes nothing and takes no lock" |
| SEC5a: an unsigned lock kept | "a lock it made but couldn't sign (a full disk) is removed…" |
| SEC5b: release unconditional | "its release leaves a lock that changed hands meanwhile…" |
| Q4: a vanished file rethrown | "a cache file that vanishes while it's read is skipped…" |
| a missing cache read as outside | "no cache folder yet: 'none', not a refusal" |
| SEC2: a failed git not refused | "the repo is the script's own…" (first green: the folder-mismatch guard also caught it; a case started from the script's own folder was added, then red) |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec (quality Q1 BLOCKER, security SEC1 MAJOR) | BLOCKER | pnpm runs a script as `sh -c "…"`; verify's and smoke's lines hold `playwright test`, and that shell (this script's parent) counted as a test here: `--artifacts` and `--after-verify` would always skip | fixed: the run's own parent chain is left out (`withoutAncestors`, from `ps` pid/ppid); three tests with a verify-shaped chain (red with the chain kept); the reviewers' `sh -c` repro now clears the output and skips the prune only for lane A's real Playwright |
| SEC2 | security (quality's note) | MINOR | the repo came from the cwd; a failed git fell back to the cwd (`realpath("")`) | fixed: git runs in the script's own repo, its answer must be that folder, a failure refuses; tests incl. started from the script's folder |
| SEC3 | security (quality Q6) | MINOR | a failed `ps` or `git worktree list` read as "nothing runs"; no timeouts | fixed: counted as a build running; 10 s timeouts on `ps`, `lsof`, `git`; test |
| SEC4 | security | MINOR | `turbo build` and `turbo -F x run build` weren't counted | fixed: any turbo unless only `dev`/`fake-live`/daemon; test |
| SEC5 / Q3 | security, quality | MINOR | an unsigned lock (owner write failed: ENOSPC) left behind; release removed a lock that changed hands; Ctrl-C skipped the release | fixed: removed when unsigned; released only while its owner line is ours; SIGINT/SIGTERM release; tests for the first two (the signal path isn't unit-tested) |
| Q2 | quality | MINOR | a mistyped `--dryrun` ran a real prune | fixed: unknown arguments refuse with the usage line; test |
| Q4 | quality | MINOR | a file vanishing mid-read made it say "none" and do nothing | fixed: that file is skipped; test |
| Q5 / S2 | quality, spec | MINOR | the bitwise `&`; a dry run refused for a test here; "nothing deleted" when the output was still cleared | fixed: two named results; the dry run lists and says "a real run would refuse now"; "turbo cache not pruned" |
| Q7 | quality | MINOR | the wait asserted ≥ 60 s; `playwright-report/` unchecked; a quiet-mode error untested; `lsof` parsing untested | fixed: exactly 60 s; both folders; a warning-and-0 test; `parsePs`/`parseLsof` fixtures |

**S1 re-check** (spec-verifier, on S1 alone, commit e5eace8b): CONFIRMED. Its `sh -c` simulation (pids 86398, 86592)
listed the output and skipped the prune only for lane A's real Playwright and a separate `pnpm check` in this checkout,
never its own shell. The other fixes are MINOR and weren't re-reviewed (their tests went red first).

Notes:
- Security: a missing cache folder printed "resolves outside the repo": now "turbo cache: none" (test).
- Security: the `final-verify.lock` with no owner since 23:27:34 is lane A's (its runs are live), not this script's.
- Quality: "oldest" is the oldest written, not the least recently used (Gaps).

## Gaps
- The busy check reads `ps` and `lsof` (macOS and Linux). A process whose folder `lsof` can't read counts as busy,
  which is the safe side.
- Age is a cache file's mtime: turbo writes an entry once and doesn't touch it on a hit. So "oldest" means the
  oldest written, not the least recently used.

## What changed
- `pnpm clean:test-caches`: the shared turbo cache pruned to 3 GB (oldest first), this checkout's `test-results/` and
  `playwright-report/` cleared; under `final-verify.lock`, refusing while any build or test runs; `--dry-run`.
- `pnpm verify` and `pnpm smoke` clear their test output first; a green `pnpm verify` prunes the cache last.
- README: "Test caches", with the lanes' rule.

## Deviations from the design
None (no UI). From the spec: the cache prune refuses while a build runs in **any** checkout (the spec said the same
checkout; the cache is shared: D2).

## Contract requests
None.

## Follow-ups
- The `/task` skill's finish step: run `pnpm clean:test-caches` after a merge (`.claude/`, the owner's OK; the PM).
- The smoke lock (BACKLOG): `pnpm smoke` could take `smoke.lock` itself, as this script takes `final-verify.lock`.
- Per-worktree `.next/` and `out/` (the PM deletes them by hand when space is short): outside this spec.
