---
id: F09
title: "Claim flow"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F08a] # narrowed from F08 on 24 Nov 2026: F08b (practice) was deferred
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

## Contract 0.11.0 (synced 24 Nov 2026)
The changelog's **Frontend** items for this task (contracts/openapi.yaml `Claim` and `/awards/…` are the detail):
- **The entry:** offer the claim when `GET /drops/{id}/me` says `isLeader` on an AWARDED, FULFILLED or FORFEITED drop.
  `GET /awards/{id}` answers 403 FORBIDDEN to everyone else, also for a drop without an award or an unknown id: read
  it as "not yours", never as "not found".
- **Status → screen** (the `Claim` description): UNCLAIMED → E1; DETAILS_CONFIRMED, CALLBACK_REQUESTED → E2; CALLING,
  DELIVERY_AGREED, OUT_FOR_DELIVERY, DELIVERED → E3 (with `agreedSlot`, `deliveredAt`); UNREACHABLE → G7; FORFEITED →
  the prize was forfeited.
- **E1:** while UNCLAIMED, `recipientName` is the KYC name and `contactPhone` the account's own number: prefill with
  it. The body is exactly `{contactPhone}`, `^\+251[79][0-9]{8}$` in ASCII digits. Later calls change the number until
  DELIVERY_AGREED; one sent while UNREACHABLE (new or the same) also asks for a call.
- **G7 "call me again":** UNREACHABLE or CALLING → CALLBACK_REQUESTED; DETAILS_CONFIRMED and CALLBACK_REQUESTED → 200,
  unchanged.
- **Errors on both writes:** 401, 403 `CONSENT_REQUIRED` / `FORBIDDEN`, 409 `INVALID_STATE` (from DELIVERY_AGREED on,
  ended, or after `claimDeadline`), 422, 429 `RATE_LIMITED`, 503 `INTERNAL` (retry with the same key).
- **Deleted personal data:** `contactPhone` is null 90 days after the claim ended and for an award forfeited before it
  was claimed ("number deleted": needs approved copy); `agreedSlot.place` can be null too. A replay with the same key
  returns these fields as they are now.
- **The mock** (`packages/api` MSW) follows these rules, with two gaps: it answers a call without a session 403
  FORBIDDEN (the backend: 401), and it replays a write word for word (the backend re-reads the personal fields).
