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

The owner's standing rules for the chain (asked for on 25 Nov 2026):

- One task at a time, in this checkout, with no worktree. Each task branches from `main` and merges back
  before the next one starts. `/task` switches branches, so this session runs no git commands while a
  task session is working.
- A task session merges its own branch into local `main` when its final `pnpm verify` is green and no
  BLOCKER or MAJOR is open (`/task`, chain mode). Never push, and never open a PR.
- Anything that is the owner's call stops the chain: a product or copy decision, a doc conflict, a
  contract request or sync, an open BLOCKER, a red gate after its attempts, a merge conflict.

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
3. **Start.** Start the pick in its own new session, with a short title (`<ID> — <what>`) and this prompt:

   ```
   /task <ID> auto

   Started by the project manager session (/pm): chain mode. If this message didn't start the /task
   skill, invoke it with the Skill tool (skill "task", args "<ID> auto"). The project-lead's pick:
   <its one-line NEXT, with the split and size>. The owner's answers given up front: <answers | none>.
   Merge per chain mode when you finish. Don't start another task: the project manager does that.
   ```

   - In the desktop app, use `start_session`: initiation `user_asked` (the owner asked for the chain),
     context `fresh`, `use_worktree: false`. Tell the owner in one line, with the session's link, then end
     your turn. The session's note wakes you when it ends a turn.
   - Without a session tool (the CLI): run the task here with the Skill tool (`task`, `<ID> auto`), then
     go on to step 4 when it ends.
4. **When the task session reports.** A note is its report, not proof. Check `git log --oneline -3 main`
   and `node scripts/board.mjs` (the task `done`, no branch left unmerged).
   - Done and merged: write one line to the owner (what was built, the merge commit, the fixes nobody
     re-reviewed). Then start the next round at step 1, unless the limit is reached.
   - Waiting for the owner: write one line saying what it asks, with the link to that session, and end
     your turn. Go on when its next note says it is done, or when the owner says they answered.
   - Blocked or failed: stop the chain. Say why in two lines and what the owner can do.
5. **Stop.** When the chain stops (limit reached, nothing ready, or the owner needed), end with: what ran
   (IDs and merge commits), the next task (the lead's NEXT), and the owner's asks. Never end without
   naming the next task.

Parallel tasks (the lead's ALONGSIDE) don't run in the chain: `/task` switches branches in this checkout,
so two at once would collide. Offer one to the owner as its own session in a worktree only if they ask
for parallel work.
