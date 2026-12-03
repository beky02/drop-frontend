---
id: F69
title: "Test caches don't fill the disk: prune the turbo cache and clear test artifacts automatically after each verify; a `pnpm clean:test-caches`"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, while lane B waits for F66b (the PM, 3 Dec 2026)
depends_on: []
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: false
owns:
  - scripts/clean-test-caches.mjs # new
  - scripts/clean-test-caches.test.mjs # new
  - package.json # the script, and the verify's last step
  - playwright.config.ts # only the artifacts' retention (traces/videos on failure only) if not already so
  - README.md # one paragraph
  - docs/tasks/F69/**
---
# F69 — Test caches don't fill the disk

**Read first:** the PM's memory of 30 Nov, 1 Dec and twice on 3 Dec: the disk filled each time.
- `.turbo/cache`, shared by every worktree, grows 10–20 GB a day.
- A worktree's `test-results/` reached 5.2 GB of leftover `.playwright-artifacts-*` folders from stopped runs.
- Lanes stopped final verifies at 2.4–2.7 GB free.

Also read `package.json`'s `verify` and `smoke`, `playwright.config.ts` and `playwright.smoke.config.ts` (trace, video
and screenshot settings, `outputDir`), and `$(git rev-parse --git-common-dir)/final-verify.lock`.

## Goal
The owner, 3 Dec 2026: "from our test run if there are caches. it always use disk space". Make the repo clean up after
its own tests, so the PM doesn't have to ask the owner to delete caches every day.

## Scope
1. **`scripts/clean-test-caches.mjs`** (`pnpm clean:test-caches`):
   - prunes `.turbo/cache` (in the main checkout, shared) to its newest entries up to a cap (default 3 GB, a flag to
     change it), deleting the oldest first;
   - removes `test-results/` and `playwright-report/` in the checkout it runs from.
   - Safe by construction:
     - it takes `final-verify.lock` (waits while another holder has it);
     - it refuses while a `turbo run` build or test, `next build` or `playwright test` is running in the same checkout;
     - it touches nothing outside the repo and its worktrees' own artifacts;
     - it prints what it freed.
2. **Automatic:** `pnpm verify` and `pnpm smoke` clear their own `test-results/` and old `.playwright-artifacts-*` at
   the start (Playwright normally cleans `outputDir`, but a killed run leaves the hidden artifact folders). After a
   green final verify, the turbo cache is pruned to the cap.
3. **Smaller artifacts:** traces, videos and screenshots kept only for failed tests (`retain-on-failure`), if not
   already so. A passing run leaves nothing big.
4. **Lanes' rule:** the task's finish step runs `pnpm clean:test-caches` after a merge. Record it in the README's lane
   section and in this task's report. The `/task` skill isn't edited here (`.claude/` needs the owner's OK); the PM
   raises that.

Out:
- Anything outside the repo (Docker, simulators, app caches: the owner's).
- `node_modules` or the pnpm store.

## Acceptance criteria
1. Unit tests, each seen failing first:
   - the prune deletes oldest first and stops at the cap;
   - it refuses while the lock is held or a build runs;
   - it never touches a path outside the repo.
2. A dry run (`--dry-run`) lists what it would free. A real run on this Mac reports the space freed.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: quality, spec, security (deleting files).

## Notes
- Size S (~1 h). No smoke (not a real-server path).
