---
id: F50
title: "Sync contract 0.13.30 (drop-backend B23c): the delivery-photo consent on the server, the winners' \"Delivered\" pill"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026: before F49 (both edit the smoke; the sync first)
depends_on: [F48] # the lane's order; its smoke step after F47b merges
backend: [B23c]
frames: ["E3Status", "V2Winners", "V2Home"] # H6 is drawn in E3Status (no V2Claim; plan D1)
touches_money: false
touches_live: false
touches_ui: true # the Delivered pill on winner cards (existing word)
touches_api: true
touches_security: true # the consent rule (show: true needs the current rules; false never does)
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated (no WS change expected)
  - packages/api/src/mocks/** # `showDeliveryPhoto` on every Claim, `deliveryStatus` on every Winner; the consent route's order
  - apps/miniapp/src/features/{claim,winners,home}/** # the consent switch's rules, the pill
  - packages/i18n/src/messages/{winners,home}/{en,am}.json # the pill, copied by script from the approved "Delivered"
  - e2e/live-backend.smoke.ts # one step, after F47b merges
  - e2e/{claim,winners,home}*.spec.ts
  - docs/contract-requests/022-winner-delivery-status.md # → synced
  - docs/tasks/F50/**
---
# F50 — Sync 0.13.30: the delivery-photo consent and the Delivered pill

**Read first:** drop-backend's CHANGELOG 0.13.30 and B23c's report (main fce2cd9, migration 0022);
`docs/contract-requests/022-winner-delivery-status.md`; `features/claim/{status-screen.tsx,use-photo-consent.ts}` (H6's
switch, F32b), the winner cards on Home (B1) and Winners (G3, F31); `claimStatus.c4` "Delivered" (approved).

## Goal
Integration first (the owner, 30 Nov 2026). drop-backend now serves:
- **`PUT /awards/{dropId}/photo-consent {show}`** with an Idempotency-Key → 200 `Claim`: the winner only (403
  `FORBIDDEN` for anyone else, an unknown drop included); `show: true` needs the current rules (403 `CONSENT_REQUIRED`),
  **`show: false` never does: the withdrawal is never gated behind the consent screen**; allowed any time (UNCLAIMED,
  past the deadline, forfeited); the same value a 200 no-op; 429 in the claim routes' bucket; a 503 `KeyBusy` at once
  (retry with the same key).
- **`Claim.showDeliveryPhoto`** (required; a replay reads it now). **`Winner.deliveryStatus`** (required,
  `DELIVERED | null`). `Winner.deliveryPhotoUrl` stays null until B23f (the photo's publishing): no photo on the card.
- **Request 022, the owner's answer (word for word): "B: DELIVERED only (Recommended)"**: the winner cards show a
  "Delivered" pill only, never "Delivery booked".

## Scope
1. `pnpm contract:sync` (drop-backend main fce2cd9, 0.13.30); the generated types; the marks (the consent operation,
   `Claim.showDeliveryPhoto`, `publicPhotoUrl` go; `Winner.deliveryPhotoUrl`'s pending row names B23f).
2. H6's switch on the server: on → 403 `CONSENT_REQUIRED` takes the user to the consent screen; off → never gated; one
   key per tap, a 503 `KeyBusy` resent with the same key (`resendKeyedWrite`); the switch follows the server's 200
   `Claim`, never flipped locally before it (rule 2).
3. The "Delivered" pill on Home's Recent winners and the Winners tab when `deliveryStatus` is DELIVERED, nothing when
   null; the word copied by script from the approved `claimStatus.c4` (en and am), no new copy.
4. While an API without 0.13.30 can answer: a `Claim` without `showDeliveryPhoto` and a `Winner` without
   `deliveryStatus` keep today's behaviour (the fallback stays until every API runs 0.13.30).
5. Mocks: `showDeliveryPhoto` and `deliveryStatus` everywhere; the consent route answers in the server's order
   (CHANGELOG 0.13.30) with `CONSENT_REQUIRED`.
6. **The smoke (after F47b merges):** the won account's switch on and off on drop-backend (the Claim agrees); a winner
   marked DELIVERED (the dev admin's `PATCH /admin/claims/{dropId}` with `status: DELIVERED`, no `publicPhotoUrl`) shows
   the pill on Winners; skipped with its reason when no admin tokens.
7. `docs/contract-requests/022-…`: status `synced`.

Out: the photo itself (B23f, waiting on the owner's answer about where DROP's media lives); admin (V14, on hold);
speed work; any new copy.

## Acceptance criteria
1. `contracts/VERSION` 0.13.30; `pnpm contract:sync --check` clean; `pnpm check` green.
2. Tests: the switch on with consent, on without (→ consent screen), off without consent (never gated), a KeyBusy
   resend with the same key, the pill shown and hidden (en, am, `checkScreen()`); each seen failing first.
3. The smoke step passes on drop-backend (or skips with its reason).
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, security, quality, spec, design-match.

## Notes
- Size M (~1.5–2 h). F49 follows it in lane B.
