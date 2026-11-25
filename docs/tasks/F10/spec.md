---
id: F10
title: "Wallet, Settings, limits, help"
status: done # todo → in_progress → planned → verifying → done | blocked | superseded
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
- `/wallet`: balance, top-up (no free bids since 24 Nov 2026: ADR-F09), today vs limit, ledger (`GET /wallet/ledger`, localised labels from API), `waitingTopupSantim` as "paid, waiting" (not spendable; never promise a time). No return to telebirr: contract 0.8.0 removed `POST /wallet/returns` (drop-backend ADR-016), so design-spec §8's F1 item and the copy's `wallet.returnBtn` no longer apply.
- `/settings` (F2) with language, reminders, show-my-number (default OFF), help; `/settings/how` (F3), `/settings/fairness` (F4: pledge, link to public log CSV and daily hash), `/settings/limits` (F5: `PUT /me/limits`, `POST /me/break`, self-exclusion caution sheet), `/settings/help` (F6: FAQ + `POST /support/cases`).
- G6 "On a break" screen with live countdown to `breakUntil`, shown wherever join/bid is attempted.

## Acceptance criteria
1. Raising a limit shows "takes effect in 24 h" with the pending value; lowering applies immediately.
2. Show-my-number toggle reflects the server value and defaults OFF for new users.
3. Frames F1–F6, G6 match (am/en).

From F03c's review (21 Nov 2026): G6 needs a real server offset outside the live room — name its source in the plan
(the HTTP `Date` header, exposed with `Access-Control-Expose-Headers: Date`, or a `serverTime` on `/me` by contract
request); 0 trusts the phone's clock (live-clock L3). Refetch `/me` from G6's `onEnded` (no `setTimeout`: a 30-day
break overflows it). `EXCLUDED` → `breakUntil={me.excludedUntil}` (the problem has no end time; `null` shows G6
without a countdown) — design-spec §6 says "G6 with breakUntil" for both: list that conflict; G6's copy for an
operations exclusion and the 6-month self-exclusion is still open.

## Notes
- **Split on 24 Nov 2026** (F10a's plan): **F10a** Settings, My limits and G6 (F2, F5, G6); **F10b** How it works,
  Fairness and Help (F3, F4, F6), after `contracts: sync 0.12.0`; **F10c** the wallet (F1), deferred after F07b. F10
  stays `in_progress` until all three are done.
