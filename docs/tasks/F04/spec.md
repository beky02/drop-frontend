---
id: F04
title: "Home, Detail, Join, edge states"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02, F03a, F03c]
frames: ["A2", "A3", "A4", "A4b", "G1", "G2", "G3", "G5"]
touches_money: true # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: false # true → security-reviewer
---
# F04 — Home, Detail, Join, edge states

**Design frames:** A2, A3, A4, A4b, G1, G2, G3, G5  
**Depends on:** F02 F03a F03c (narrowed from F03 at the F03 plan gate)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/` Home: chips, tabs (`GET /drops?status=`), DropCard, recent winners, BottomNav, G1 skeleton, G2 empty (+ `PATCH /me/preferences {newDropAlerts:true}`), G3 offline.
- `/drop?id=` Detail: per design-spec §4 (countdown to start, share via `GET /drops/{id}/share` + Web Share API fallback to copy), fee table from API (`ladderSantim`, `entryFeeSantim`, `maxSpendSantim`), phases, rules, sticky CTA; G5 when `registrationClosesAt` passed → "Watch live".
- Join sheets: A4 pay (`POST /drops/{id}/registrations` with a stored idempotency key), A4b low balance using `shortfallSantim` (round up to next preset) → top-up flow (stub until F07) → re-join with the same key; Joined sheet with reminder + SMS switch (`smsReminders`).
- Entry fee 0 → "Join drop · Free" and no entry rows (design-spec §8.5).

## Acceptance criteria
1. Each frame matches in am/en (screenshots).
2. Double-tapping "Pay ETB 10 & join" sends one request (button locks) and replays safely.
3. A4b → top-up mock → returns and joins with the same Idempotency-Key (assert in MSW).
4. Free-entry drop renders without entry rows.

## Notes
From F03a's review (20 Nov 2026): the A4 balance row ("ETB 85 → 75") needs a copy key for the arrow form (a bare "→"
is read as "right arrow"), and the A4 third row "Each bid ETB 2–40" a key with two amounts (a11y A7, design-match).

From F03c's review (21 Nov 2026): give Home `BOTTOM_NAV_SPACE` (the floating nav covers the last card otherwise) and
pass `next/link` as `BottomNav`'s `Link`; the first `DropCard` gets `priority` (eager photo, the page's largest paint);
a live card's badge must be its own small component reading `useNow`, so a tick never re-renders the card list;
G3 after a join's lost answer passes `retryAmountSantim` ("Try again · ETB 10"); watch the size figure — `States`
bundles all seven states (split the variants out if Home's figure jumps, perf P3); decide whether "Enter live" /
"Joined" become links (they navigate; a11y A6).
