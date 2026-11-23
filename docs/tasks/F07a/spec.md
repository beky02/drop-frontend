---
id: F07a
title: "Split from F07: the waiting room (B1)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04, F05]
frames: ["B1"]
touches_money: true # true → money-reviewer (the readiness card's numbers)
touches_live: true # true → live-clock-reviewer (countdown, registered events, auto-route)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: false # true → security-reviewer
---
# F07a — The waiting room

**Design frames:** B1  
**Depends on:** F04 (Join), F05 (`useLiveDrop`)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, PRD §5 (Waiting room), contracts/,
`docs/tasks/F07/spec.md` (the parent)

## Goal
A user who has joined a drop waits for it in `/drop/wait?id=`: they see the countdown, how many have joined and
whether their balance covers the drop, and they land in the live room when it starts.

## Scope
- `/drop/wait?id=`: countdown to start (server offset, `core-ts`), joined count (`registered` events), readiness
  card (balance vs the remaining ladder: `maxSpend − spent` from `core-ts`), SMS reminder toggle; auto-route to
  `/drop/live?id=` on `started`.

Out (do not build here):
- The top-up sheet (B2–B4), the telebirr hand-off and G4: [F07b](../F07b/spec.md). The readiness card's "Top up"
  button: decide at the plan gate (hide it, or reuse A4b's existing top-up unchanged). Don't build a new top-up.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The readiness card's numbers match `core-ts` (`maxSpend − spent`).
2. `started` routes to the live room once, with no flash of the waiting room after it.
3. B1 matches design-spec in am and en at 360 × 800.

## Notes
Split from F07 on 23 Nov 2026 at the user's request: the wallet stays, but the telebirr hand-off and the top-up
wait until other tasks are done.
