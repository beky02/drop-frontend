---
name: pm
description: The project manager on autopilot. It picks the next task with the project-lead agent, starts that task in its own new session (/task <ID> auto), and when the task session has finished and merged, starts the next one. It keeps going until something needs the owner or nothing is ready. Use when the user asks to run the backlog, to keep going on its own, or to let the project manager start tasks. Usage /pm, or /pm <n> to stop after n tasks.
argument-hint: "[max tasks]"
---

# Project manager on autopilot

This session is the project manager's desk, and it builds nothing itself. The `project-lead` agent picks
the work, each task gets its own new session (`/task <ID> auto`, chain mode), and this session keeps the
chain going. It tells the owner only what needs them. Limit: **$0** tasks. Empty means: until something
needs the owner or nothing is ready.

The owner's standing rules for the chain (asked for on 25 Nov 2026; lanes added the same day for V2,
`docs/v2/plan.md` §2–§4):

- **Lanes.** A spec's `lane:` says where it runs:
  - `A` or `B`: a lane runs one task at a time;
  - `alone`: runs with nothing else in flight;
  - `free`: takes whichever lane is idle;
  - no `lane:` (pre-V2 tasks): runs alone.
  Two tasks run at once only when they sit in different lanes and their `owns:` globs don't overlap.
- **Lane tasks run in worktrees.** A lane task gets its own session with its own worktree
  (`use_worktree: true`). This checkout stays on `main` and belongs to this session. This session is the only one
  that merges into `main` and edits `docs/tasks/README.md` and `BACKLOG.md`.
- **Small tests per task, one full test on main** (the owner, 9 Dec 2026). Tasks never run the full `pnpm verify`.
  Before every push, this session runs the full `pnpm verify` once and the full smoke on main, and pushes only
  when both are green and the owner says so.
- **A lane task doesn't merge itself.** When its task gate (small tests only, `/task` 3b) is green and no BLOCKER or MAJOR is open,
  it reports `<ID> done, ready to merge task/<branch> at <sha>`. This session then:
  1. merges it (`git merge --no-ff`, then `pnpm check` on `main`);
  2. sets the README row to `done`;
  3. runs the lead's `close <ID>`;
  4. commits the board (`<ID>: merged`).
- **An `alone` task** (F20, F36, older tasks) runs in this checkout with `use_worktree: false` and merges
  itself, as before (`/task`, chain mode). While it works, this session runs no git commands.
- Never push, and never open a PR.
- **What stops the chain** is anything that is the owner's call:
  - a product or copy decision;
  - a doc conflict;
  - a contract request, or a sync the owner hasn't pre-approved (0.13.0 and B26's golden patch are
    pre-approved);
  - an open BLOCKER;
  - a red gate after its attempts;
  - a merge conflict.
  A stop in one lane doesn't stop the other lane.

## Each round

1. **State.** Run `git branch --show-current` and `git status --short`. `main` must be checked out, and
   only board files (`docs/tasks/README.md`, `docs/tasks/BACKLOG.md`) may be dirty. Otherwise, tell the
   owner what is in the way and stop.
2. **Pick.** Launch `project-lead` with mode `next` in the foreground.
   - OPEN names a done branch that isn't merged: merge it (`git merge --no-ff`, then `pnpm check`) if its
     report shows a green gate and no open BLOCKER or MAJOR. Otherwise stop and ask.
   - OPEN names a task in flight: resume it. It is the pick.
   - No NEXT (nothing ready): stop, and list the owner's asks and what is waiting.
   - An owner decision the pick needs at its gate (OWNER DECISIONS, or an ask that names the pick): ask it
     now with AskUserQuestion, before the start, and put the answers in the prompt. That way the task
     runs through without stopping. Asks that don't block the pick get listed once in your message, and
     you don't wait for them.
3. **Start.** Start the pick, and the lead's ALONGSIDE when the lane rules allow it, each in its own new
   session. Give each a short title (`<ID> — <what>`) and this prompt:

   ```
   /task <ID> auto

   Started by the project manager session (/pm): chain mode<, lane A|B: lane mode>. If this message
   didn't start the /task skill, invoke it with the Skill tool (skill "task", args "<ID> auto"). The
   project-lead's pick: <its one-line NEXT, with the split and size>. The owner's answers given up front:
   <answers | none>. <Alone: merge per chain mode when you finish. | Lane: don't merge and don't edit
   docs/tasks/README.md or BACKLOG.md; report "ready to merge" and the project manager merges.> Don't
   start another task: the project manager does that.
   ```

   - In the desktop app, use `start_session`: initiation `user_asked` (the owner asked for the chain),
     context `fresh`, `use_worktree: true` for a lane task and `false` for an alone task. Tell the owner
     in one line, with each session's link, then end your turn. A session's note wakes you when it ends a
     turn.
   - Without a session tool (the CLI): run the task here with the Skill tool (`task`, `<ID> auto`), then
     go on to step 4 when it ends.
4. **When a task session reports.** A note is its report, not proof. Check `git log --oneline -3 main`
   and `node scripts/board.mjs`.
   - A lane task is ready to merge: check its report (a green task gate, no open BLOCKER or MAJOR),
     then merge it as the lane rules say. Then treat it as done and merged.
   - Done and merged: write one line to the owner (what was built, the merge commit, the fixes nobody
     re-reviewed). Then start the next round at step 1 for the lane that is free, unless the limit is
     reached. The other lane keeps running.
   - Waiting for the owner: write one line saying what it asks, with the link to that session, and end
     your turn. Go on when its next note says it is done, or when the owner says they answered.
   - Blocked or failed: stop the chain. Say why in two lines and what the owner can do.
5. **Stop.** When the chain stops (limit reached, nothing ready, or the owner needed), end with: what ran
   (IDs and merge commits), the next task (the lead's NEXT), and the owner's asks. Never end without
   naming the next task.

Parallel tasks run only under the lane rules above. A pre-V2 task with no `lane:` never runs beside
another one.
