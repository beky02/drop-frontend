---
id: F34a
title: "Wallet and transactions (split from F34)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30]
lane: A # split from F34 at its plan gate (29 Nov 2026, the lead: F34 ~7–9 h)
backend: [B24, B16a] # GET /wallet, GET /wallet/ledger (group, q, cursor; B24's fields since 0.13.12) served
owns:
  - apps/miniapp/app/me/{wallet,transactions}/page.tsx
  - apps/miniapp/app/wallet/** # deleted
  - apps/miniapp/src/features/{wallet,transactions}/**
  - packages/i18n/src/messages/{wallet,transactions}/*
  - packages/api/src/queries/wallet.ts # and its test
  - packages/api/src/mocks/areas/wallet/**
  - e2e/wallet.spec.ts
  - e2e/session.spec.ts # its `/wallet/` visits move to `/me/wallet/`
  - apps/miniapp/src/routes.ts # the /me/wallet, /me/transactions and /wallet rows only
  - apps/miniapp/src/lib/page-messages.ts # the wallet and transactions entries only
frames: ["V2Wallet", "V2Transactions", "V2TransactionsEmpty"]
touches_money: true # balance, demo label, ledger amounts, folds and sums
touches_live: false
touches_ui: true
touches_api: true # GET /wallet, GET /wallet/ledger?group&q&cursor
touches_security: true # the own mask
---
# F34a — Wallet and transactions

**Design frames:** V2Wallet (H1), V2Transactions, V2TransactionsEmpty (H2)  
**Depends on:** F30  
**Read first:** F34's spec (the parent: H1, H2), `docs/tasks/F34/copy.md`, money-copy.md §§ wallet, transactions, demo.

## Goal
A player sees their demo balance and every money movement, grouped so a drop reads as one story.

## Scope
F34's scope for **H1 `/me/wallet`** and **H2 `/me/transactions`** as written there, and the delete of `/wallet`, with:
- the search sends the trimmed text as `q` (a reference prefix or a whole drop code); a 422 shows "no results"
  (BACKLOG's F34 row);
- `label` is the row text for OTHER and ADMIN_ADJUSTMENT rows (B24's `group` is served and required, so it is never
  missing);
- no waiting-top-up line while `flags.topup` is off (no approved phase-1 line); it is never added to the balance.

Out: How it works, Fairness, Help, limits and `/settings/*` (F34b); top-ups (phase 2).

## Acceptance criteria
1. F34's AC 1 (`wallet.test.tsx`).
2. F34's AC 2 (`ledger-groups.test.ts`).
3. F34's AC 3 (`transactions.test.tsx`), with the `label` row for OTHER/ADMIN_ADJUSTMENT and a 422 search → no results.
4. F34's AC 7, H1 and H2 (`wallet.spec.ts`).
5. `/wallet` returns the not-found page.
6. Gate output (plan §4). F10c closes with this task.
