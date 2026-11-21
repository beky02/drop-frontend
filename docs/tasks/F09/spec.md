---
id: F09
title: "Claim flow"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F08]
frames: ["E1–E3", "G7"]
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F09 — Claim flow

**Design frames:** E1–E3, G7  
**Depends on:** F08  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/claim?id=`: E1 name read-only (from KYC), contact phone editable with Ethiopian number validation → `POST /awards/{id}/claim`; E2 "We'll call you" (support number from API); E3 status timeline from `GET /awards/{id}`; G7 when `UNREACHABLE` → `POST /awards/{id}/callback` or edit phone.

## Acceptance criteria
1. Name field cannot be edited (design-spec §8.2).
2. Each claim status renders the right step; polling every 30 s while on the page.

From F03c's review (21 Nov 2026): G7 is `<States state="unreachable" phoneMasked={maskMsisdn(claim.contactPhone) ?? …}>`
— the number that was called, masked (rule 9; `Me.phoneMasked` is the telebirr number, wrong once the contact phone
changed). G7 never shows a string with more than 6 digits (it drops the number), but the binding must still be the
masked one. A server-side `contactPhoneMasked` on `Claim` would keep the full number off every screen but E1/E2
(possible contract request).
