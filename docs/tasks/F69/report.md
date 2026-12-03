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
| tests | `pnpm vitest run scripts/clean-test-caches.test.mjs` | PASS 18/18 |
| check | `pnpm check` | PASS: 30/30 turbo tasks, root tests included |
| dry run on this Mac | `node scripts/clean-test-caches.mjs --dry-run` | listed: cache 2.3 GB in 246 entries, under the 3.0 GB cap; `test-results/` 45 B. Lane A's Playwright was running: "a real run would refuse now … playwright in f28a-live-room-resume-e71013 (pid 72071) …" |
| final verify | `pnpm verify` | (after the review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `clean-test-caches.test.mjs`: "prunes oldest first and stops once the rest fit the cap", "a run deletes the oldest entries' files down to the cap…"; the lock's four tests; the busy checks' five; "never touches a path outside the repo" (four) |
| 2 | dry run PASS; real run pending | the dry run above; a real run's output goes here |
| 3 | pending | `pnpm verify` (it now runs the script at both ends); the panel: quality, spec, security |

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

## Review findings
(pending)

## Gaps
- The busy check reads `ps` and `lsof` (macOS and Linux). A process whose folder `lsof` can't read counts as busy,
  which is the safe side.
- Age is a cache file's mtime: turbo writes an entry once and doesn't touch it on a hit. So "oldest" means the
  oldest written, not the least recently used.

## Follow-ups
- The `/task` skill's finish step: run `pnpm clean:test-caches` after a merge (`.claude/`, the owner's OK; the PM).
