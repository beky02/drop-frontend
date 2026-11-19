---
id: F10
title: "Wallet, Settings, limits, help"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04]
frames: ["F1–F6", "G6"]
touches_money: true # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F10 — Wallet, Settings, limits, help

**Design frames:** F1–F6, G6  
**Depends on:** F04  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/wallet`: balance, free bids, top-up, today vs limit, ledger (`GET /wallet/ledger`, localised labels from API), **Return unused balance** (`POST /wallet/returns`, confirm sheet with amount).
- `/settings` (F2) with language, reminders, show-my-number (default OFF), help; `/settings/how` (F3), `/settings/fairness` (F4: pledge, link to public log CSV and daily hash), `/settings/limits` (F5: `PUT /me/limits`, `POST /me/break`, self-exclusion caution sheet), `/settings/help` (F6: FAQ + `POST /support/cases`).
- G6 "On a break" screen with live countdown to `breakUntil`, shown wherever join/bid is attempted.

## Acceptance criteria
1. Raising a limit shows "takes effect in 24 h" with the pending value; lowering applies immediately.
2. Show-my-number toggle reflects the server value and defaults OFF for new users.
3. Frames F1–F6, G6 match (am/en).
