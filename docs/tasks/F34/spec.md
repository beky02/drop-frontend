---
id: F34
title: "Wallet, transactions, How it works, Fairness, Help"
status: in_progress # split into F34a (wallet, transactions) and F34b (how it works, fairness, help, limits; after F31a) at its plan gate (29 Nov 2026, the lead: ~7–9 h); todo → in_progress → planned → verifying → done | blocked
depends_on: [F30]
lane: A
backend: [B24, B16a]
owns:
  - apps/miniapp/app/me/{wallet,transactions,limits}/page.tsx
  - apps/miniapp/app/{how-it-works,fairness,help}/page.tsx
  - apps/miniapp/app/wallet/** # deleted
  - apps/miniapp/app/settings/** # deleted (how, limits, fairness, help)
  - apps/miniapp/src/features/{wallet,transactions,help}/**
  - apps/miniapp/src/features/{how,fairness,limits}/** # V1 screens deleted; fairness-view.ts and use-limits.ts kept
  - packages/i18n/src/messages/{wallet,transactions,howItWorks,fairness,help,limits}/*
  - packages/api/src/queries/{wallet,support,public}.ts # public: the daily root only
  - packages/api/src/mocks/areas/{wallet,support}/**
  - packages/api/src/mocks/areas/public/** # the daily root only
  - e2e/{wallet,info}.spec.ts
  - apps/miniapp/src/routes.ts # the rows of the routes above only
frames: ["V2Wallet", "V2Transactions", "V2TransactionsEmpty", "F3HowItWorks", "F4Fairness", "F6Help", "F5Limits"]
touches_money: true # true → money-reviewer (balance, demo label, ledger amounts and grouping, cost box from config)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /wallet, /wallet/ledger?group&q, POST /support/cases)
touches_security: true # true → security-reviewer (support links, the report's bids, the own mask)
---
# F34 — Wallet, transactions, How it works, Fairness, Help

**Design frames:** V2Wallet (H1), V2Transactions, V2TransactionsEmpty (H2), F3HowItWorks (I1), F4Fairness (I2),
F6Help (I5), F5Limits (I3, hidden)  
**Depends on:** F30 (Me, which links here)  
**Read first:** CLAUDE.md rules 3, 9, 11; docs/design/design-spec.md §2.9, §2.10, §2.13; docs/v2/routes.md (H1, H2,
I1–I5 and the old routes); docs/handoff/04-screens.md H1, H2, §I; 02-rules.md §9; joint plan Appendix A1
(`defaultDrop`, `support`, `money.demo`) and A9; docs/tasks/F10c/spec.md, F10d/spec.md.

## Goal
A player sees their demo balance and every money movement, grouped so a drop reads as one story, and the rules,
fairness and help pages work on the V2 kit with numbers from the API. Takes over F10c and F10d; `/wallet` and
`/settings/*` go.

## Scope
- **H1 `/me/wallet`** (`features/wallet/`), demo variant: BackBar "Wallet"; balance card with `balanceSantim`
  (formatEtb), the "Demo money" label while `config.money.demo` (money-copy.md line), the eye toggle "Hide balance"
  (F24's device-prefs store), "History" → `/me/transactions`, the own mask `Me.phoneMaskedOwn` with the verification
  word from `Me.verification` (no telebirr line in phase 1); **Recent**: the last 3 ledger rows + "See all". The preset
  grid, Other amount, the top-up button and the PIN line render only with `flags.topup`; the limit note only with
  `flags.saferPlay`. A `waitingTopupSantim` above 0 is shown apart and never added to the balance (F10c).
- **H2 `/me/transactions`** (`features/transactions/`): BackBar; balance summary ("Top up" only with `flags.topup`);
  SearchField "Search by reference" → `?q=` (reference prefix, debounced); FilterChips All · Top-ups · Entry fees ·
  Bids · Refunds → `?group=TOPUP|ENTRY|BID|REFUND` (OTHER under All only); cursor paging.
  - days: "Today", "Yesterday", then "Mon, 23 Nov" in Addis time, newest first.
  - rows from `group`, `productName`, `bidNumber`, `reference`, time; `label` is the fallback while B24's fields are
    `x-implemented: false`. Spend is "− ETB X" in indigo, credits "+ ETB X" in green, all from santim.
  - consecutive BID rows of one `dropCode` on one day fold into one row "Bids #1–2 · product" with their total and
    expand to the single rows; REFUND rows of one drop fold into "Refund · product" (entry + N bids) with the total.
  - the top-up footer ("Still missing? Chat with us") only with `flags.topup`; empty ("No transactions yet"), no
    results for a search or chip, loading, error, offline.
- **I1 `/how-it-works`** (`features/how/`, F3HowItWorks on the kit): the 4 steps with ladder chips and phase resets
  from `config.defaultDrop` (`ladderSantim`, `phases[].kind`/`resetS`), the cost box from `entryFeeSantim`, the
  ladder sum and `maxSpendSantim`, never hard-coded; the refund line from money-copy.md; "Try a practice drop" shows
  only once the `/practice` row of `routes.ts` has its `headingKey` (F35, which runs alongside: never edit its rows).
- **I2 `/fairness`** (`features/fairness/`, F4Fairness on the kit): the pledge, how the winner is decided, "Every bid
  is on record" → `/winners`, and "For experts: today's verification code" from `GET /public/hash/daily/{date}`
  through `fairness-view.ts` (found, missing, error).
- **I5 `/help`** (`features/help/`, F6Help on the kit): question search over the FAQ; **Report a problem with a drop**
  prefilled from `?code=` (drop, date, the user's bids from `GET /drops/{id}/me` receipts), category and message per
  the contract, `POST /support/cases` with one key per send (the same on Try again after no answer), 201 → "Sent"
  with `caseId`; 403, 422, 429 (`Retry-After`) and 503 with their own lines (F10d). Chat with us
  (`config.support.chatUrl`, `https:` only) and Call us (`tel:` + `config.support.phone`); Common questions, with a
  log-out-everywhere answer (drafted; it matches Me's "Help can log you out of every device") pointing at Report a
  problem with the ACCOUNT category. Money answers
  only from money-copy.md.
- **I3 `/me/limits`:** today's limits screen moved here unchanged, rendered only with `flags.saferPlay`; with the flag
  off the route sends to `/me`. No restyle (V11, P5).
- Delete `/wallet` and `/settings/{how,limits,fairness,help}` (pages, V1 screens and their tests); keep
  `fairness-view.ts`, `use-limits.ts`, `limit-input.ts`.

Out (do not build here):
- Top-ups, the telebirr hand-over (H1b) and the presets' "covers" maths (phase 2, F04g); breaks, self-exclusion and
  the reality check (P5).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `wallet.test.tsx`: the balance is the API's santim formatted once; "Hide balance" masks it and survives a reload
   (the store's storage wrapper); no preset, button or PIN line with `flags.topup` off; `waitingTopupSantim` is never
   added.
2. `ledger-groups.test.ts`: two adjacent bids of one drop fold to "Bids #1–2" with their sum; a bid of another drop
   between them breaks the fold; a cancelled drop's refunds fold to entry + N bids; days split in Addis time.
3. `transactions.test.tsx`: a chip sets `?group=`, a search sets `?q=` after the debounce, both reach the request
   and survive Back; the `label` fallback renders when `group` is missing.
4. `how.test.tsx`: the cost box and chips change with a mocked `config.defaultDrop`; no fee literal (`ETB 10`,
   `158`, `168` or their santim) in `features/how/` (grep in the report).
5. `help.test.tsx`: the report prefills the drop and its bids from `?code=`; one key per send, the same on Try again;
   each error code shows its line; only `https:` chat links render.
6. `/me/limits` with `flags.saferPlay` off lands on `/me`; with it on it renders (test).
7. `wallet.spec.ts` `checkScreen()` en + am at 360×800: H1 (demo, hidden balance, loading, error, offline), H2 (list
   with folds, a fold opened, each chip, search, no results, empty, offline). `info.spec.ts`: I1, I2 (code found,
   missing), I5 (default, report filled, sent, error).
8. `/wallet` and every `/settings/*` path return the not-found page.
9. Gate output (plan §4). F10c and F10d close with this task.

## Notes
- **Split again (29 Nov 2026, F34b's plan gate):** F34c takes I5 Help and the report (AC 5, AC 7's I5); F34b keeps I1,
  I2, I3 and the `/settings/*` deletes.
- **Split (29 Nov 2026, the lead's scope):** F34a builds H1, H2 and deletes `/wallet` (ACs 1–3, 7 wallet.spec, 8 `/wallet`);
  F34b builds I1, I2, I5, I3 and deletes `/settings/*` (ACs 4–6, 7 info.spec, 8 `/settings/*`), after F31a merges (it
  rewrites `features/fairness/**` and `mocks/areas/public/**`). This spec is done when both are.
- The handoff's Wallet copy ("Paid from your telebirr", "Top up ETB 200 with telebirr") belongs to phase 2 and stays
  out of the phase-1 screens.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
