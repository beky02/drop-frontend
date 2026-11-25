---
id: FXX
title: "Short imperative title"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: []
frames: [] # design frames this task builds, e.g. ["A3", "G5"]
touches_money: false # true → money-reviewer (fees, joins, bids, wallet, top-up, limits, refunds)
touches_live: false # true → live-clock-reviewer (clock, phases, socket, bid lock, practice engine)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: false # true → security-reviewer (session, telebirr, phone numbers, config, admin auth)
---
# FXX — Title

**Design frames:** —  
**Depends on:** —  
**Read first:** CLAUDE.md, docs/design/design-spec.md §…, docs/tdd.md §0/§6/§9, contracts/ operations: `GET /…`

## Goal
One paragraph: what a user can do when this is done, and why it matters.

## Scope
- …

Out (do not build here):
- …

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. …
2. …

## Notes
Open questions, decisions taken during the task (with date), contract requests, follow-up tasks.
