---
name: next
description: Where the DROP frontend stands and what to do next. Covers the next task with its reason and size, what is still open (a merge, a task in flight), what can run alongside, and what is waiting on the owner or on drop-backend. Use when the user asks what's next, where things stand or what to work on, or at the start of a working session. Read-only.
---

# What's next

1. Launch the `project-lead` agent with mode `next` in the foreground. Don't read the board yourself: the
   agent reads it in its own context.
2. Show the user only the following, in this order, one line per item:
   - **Open:** what must be finished first (a done branch to merge, a task in flight to resume), if any.
   - **Next:** the ID, what it is, its size, why it is next, and the command to start it: `/task next`
     (or `/task <ID>`).
   - **Then:** the two tasks after it.
   - **Alongside:** a task that can run in its own session, with its conflict risk.
   - **Your asks:** the few-minute items that unblock something (raise contract request NNN, a copy
     decision, a contract sync, a merge).
   - **Board drift:** if the agent found stale entries, give one line. The next `/task` fixes them (the
     lead rewrites Next up when the task starts).
3. Change nothing, commit nothing and start no task. End with the two ways to start: `/pm` runs the chain
   (each task in its own new session, merged when green, then the next one), and `/task next` runs just
   this one here.
