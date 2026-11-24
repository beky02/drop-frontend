---
id: F04b
title: "Split from F04: Detail, Join and G5"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04a]
frames: ["A3", "A4", "A4b", "G5"]
touches_money: true # true → money-reviewer (entry fee, join, top-up, max spend)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /drops/{id}, share, registrations, top-ups, preferences)
touches_security: false # true → security-reviewer
---
# F04b — Detail, Join, G5

> **Changed (24 Nov 2026):** joining stays open while a drop is live ([ADR-F10](../../decisions/ADR-F10-join-while-live.md)); [F14](../F14/spec.md) replaces the "joining closed → watch only" behaviour below once contract request 019 lands. Kept as history.

**Design frames:** A3, A4, A4b, G5 (and the Joined sheet)  
**Depends on:** F04a  
**Read first:** CLAUDE.md, docs/tasks/F04/spec.md and plan.md, docs/tasks/F04a/report.md, docs/design/design-spec.md
§3/§4/§6/§8, docs/tdd.md §5.5, contracts/ operations: `GET /drops/{dropId}`, `GET /drops/{dropId}/share`,
`POST /drops/{dropId}/registrations`, `POST /wallet/topups`, `GET /wallet/topups/{orderId}`, `PATCH /me/preferences`

## Goal
From a card a user reads one drop — product, fee table and phases from the API, the rules — and joins it: A4 pays
the entry fee with one Idempotency-Key, A4b tops up the shortfall and joins again with the same key, the Joined
sheet sets reminders and SMS; once joining has closed, G5 offers "Watch live".

## Scope
- `/drop?id=` Detail per design-spec §4: top bar "Starts {date, time}" (F04 plan Q1: no countdown until a server
  offset exists), share (`GET /drops/{id}/share` + Web Share API, fallback copy), fee table from `ladderSantim`,
  `entryFeeSantim`, `maxSpendSantim`, phases, rules, sticky CTA; "Joining opens at …" before `registrationOpensAt`;
  G5 once closed (status past SCHEDULED/POSTPONED, or `JOIN_CLOSED`) → "Watch live".
- A4 pay (`POST /drops/{id}/registrations`, the key created at the tap and kept in `sessionStorage` by drop id), A4b
  low balance from `shortfallSantim` (rounded up to the next preset 50/100/200) → top-up stub (`POST /wallet/topups`
  → telebirr bridge → poll) → re-join with the same key; Joined sheet with reminders + SMS switch (`smsReminders`).
- Entry fee 0 → "Join drop · Free" and no entry rows (design-spec §8.5).
- Join 429 `RATE_LIMITED`: wait `Retry-After` and resend the same key; G3 after a lost answer with
  `retryAmountSantim` ("Try again · ETB 10"); the A7 copy keys (balance arrow, two-amount range).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A3, A4, A4b, Joined and G5 match design-spec in am and en (screenshots).
2. Double-tapping "Pay ETB 10 & join" sends one request (button locks) and replays safely.
3. A4b → top-up mock → returns and joins with the same Idempotency-Key (asserted in MSW).
4. A free-entry drop's Detail and A4 render without entry rows.

## Notes
Split from F04 at its plan gate (21 Nov 2026). Its plan settles the top-up stub against F07 (which owns B2–B4, G4
and the return path), and ON_BREAK/EXCLUDED/LIMIT_REACHED on join (G6 needs a real server offset).

From F04a's review (21 Nov 2026), settle each in this task's plan:
- A join's success (201, or 200 `ALREADY_JOINED`) invalidates `queryKeys.wallet` as well as `queryKeys.allDrops` and
  the drop (money note).
- Keep the join's busy lock and its key with the action, not with a sheet that can unmount during a 429's
  Retry-After wait (up to 10 s): a reopened sheet must not re-enable the button for a new key (money note). A final
  `RATE_LIMITED` keeps the key (`isOutcomeUnknown`, F04a M1); assert the resend waited `Retry-After` (M3).
- POSTPONED: joining is open only while SCHEDULED (and 0.5.0 on drop-backend's B07 makes POSTPONED final), so Detail
  shows no priced join for it; Home's card still reads "Join · ETB 10" and links to Detail — decide its card with
  design (contract-keeper C5).
- Before `registrationOpensAt`: "Joining opens at …" from that field (0.3.0), not a join that answers `JOIN_CLOSED`;
  without a server clock the comparison is the phone's (contract request 010) — the server's answer still wins (C6).
- 503 `INTERNAL` with `Retry-After` (the global rule) on join: resend like a 429, or leave it to "Try again" (C7).
- Card/detail photos: one full-size `product.image`, no width or WebP variant (perf P3) — confirm sizes with
  drop-backend or raise a contract request.
