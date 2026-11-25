---
id: F10c
title: "Split from F10: the wallet (F1)"
status: superseded # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F07b, F10a]
frames: ["F1"]
touches_money: true # true → money-reviewer (balance, ledger, waiting top-ups, top-up)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /wallet, GET /wallet/ledger)
touches_security: false # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** superseded by F34 (V2 wallet); docs/v2/plan.md §1.

# F10c — The wallet (F1)

**Design frames:** F1 (not exported: design-spec §4 and PRD S6 are the reference)  
**Depends on:** F07b (the top-up sheet the wallet opens), F10a (the limits it links to)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §4, PRD §5.3 S6 and §6, contracts/ operations: `GET /wallet`,
`GET /wallet/ledger`, `POST /wallet/topups`; `docs/tasks/F10/spec.md` (the parent)

## Goal
`/wallet`: balance, top up, today vs limit, and the ledger in the user's language, with money that is paid but not
yet credited shown as "paid, waiting". Since 24 Nov 2026 every bid is paid from the balance (ADR-F09, no free bids),
so the wallet is on the money path that comes right after F06h (README "Next up"); today `/wallet` is a placeholder
behind a bottom-nav tab.

## Scope
- F10's first scope bullet: balance, top-up (no free bids: ADR-F09, F13), today vs limit, ledger (`GET /wallet/ledger`, localised labels
  from the API), `waitingTopupSantim` as "paid, waiting" (not spendable; never promise a time). No return to telebirr
  (contract 0.8.0 removed `POST /wallet/returns`; design-spec §8.1 and `wallet.returnBtn` no longer apply).
- Backlog rows: D3's refund ledger label (`F01c M8`); drop the obsolete return items (`F01b`, `F01c`).

## Acceptance criteria
1. Every amount is the API's santim, formatted at render; "paid, waiting" is never added to the balance.
2. Frame F1 matches (am/en).

## Notes
- Split from F10 on 24 Nov 2026 (F10a's plan). Starts after F07b, in the money path's order.
