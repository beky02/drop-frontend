---
id: F109
title: "Claim your prize, phone and desktop (the owner's final design, 10 Dec 2026): phone row 12 and Desktop row 6"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F107
depends_on: [F107]
frames: ["Final · Claim your prize · check name and phone", "Final · Claim · we'll call you", "Final · Claim · prize status", "Desktop · Claim ×3"]
touches_money: true # the won line shows the server's spend (the lead's scope fix 3)
touches_live: false
touches_ui: true
touches_api: false # the claim reads and writes as today (`/me/claims…`), the photo consent, /me, /config
touches_security: true # the own full number (rule 9: E1/E2 only), the name, the photo consent
owns:
  - docs/tasks/F109/**
  - apps/miniapp/src/features/claim/**
  - "packages/i18n/src/messages/claim/**, claimConfirm/**, claimCallBack/** and claimStatus/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/claim`, `/claim/called` and `/claim/status` only"
  - e2e/claim*.spec.ts
  - e2e/desktop-claim*.spec.ts
---
# F109 — Claim your prize, phone and desktop

**Read first:** `docs/tasks/F109/design/` — `V3Claim.dc.html` (phone, `step` = confirm | called | status) and
`DkClaim.dc.html` (desktop), the `FinClaim*` and `DeskClaim*` wrappers and their PNGs (EN and Amharic); the canvas note
"Row 12 · Joining, Claim your prize, My limits"; today's `features/claim/` (confirm, called, status, the writes with one
key, the KYC name lock, the photo consent); F97's top bar (the avatar pill active), F93's footer, F98/F102's desktop
first paint and lazy chunks; CLAUDE.md rules 5, 8, 9 and 12.

## Goal
Restyle the three claim pages on the phone to row 12, and give them the desktop layout from Desktop row 6 at 1024 px and
wider: breadcrumb "Your account › …", H1, the main card on the left, the prize card and "What happens next" (or the
photo consent and the Telegram card) on the right.

## Scope
1. **Check your name and phone** (`/claim`): Full name and Phone number with their help lines, mint **Confirm & request
   a call**, **Not now**; the prize card (YOU WON, product, "Won on … · N bids · spent ETB X" from the claim/result data);
   What happens next (3 steps).
2. **We'll call you** (`/claim/called`): as the board, from today's called screen.
3. **Prize status** (`/claim/status`): the product and contact line, **Change name or phone**, the 4-step timeline
   (claim received · we call · delivery arranged · delivered) from the claim's status, the photo consent switch (today's
   `use-photo-consent`), the Telegram card (`support.chatUrl`, hidden when null).
4. **States:** the KYC-locked name (read-only, as today), errors and offline as today, loading desktop-shaped.

## Acceptance criteria
1. Boards matched at 360 px and at 1440/1280/1024 px, in en and am. `checkScreen()` passes.
2. **Rule 9:** the full own number only on `/claim` and `/claim/called`. **Prize status shows `Me.phoneMaskedOwn`**
   (the board draws the full number there: rule 9 wins, a planned deviation).
3. One idempotency key per action, retries reuse it (today's tests stay green).
4. Every route under the 300 kB gate; past it, stop and tell the PM.
5. **Gate:** `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the claim and desktop e2e, `pnpm size`.

## Decided (the PM, 10 Dec 2026)
- No contract change: the claim, its status and `showDeliveryPhoto` are served today.
- **Delivery and call wording:** use the boards' lines ("We call you within 24 hours", "Delivery is free", and the
  rest as drawn), in en and am. The owner's answer to F99's question, 10 Dec 2026: the PM asked "Use the final boards'
  delivery wording on the result and claim pages?", the owner said "Yes, use it".
- New strings from the boards in en and am, the am copied literally.

## Notes
- **Size:** M–L. **Reviewers:** spec-verifier, quality-reviewer, design-match, security-reviewer.
- Playwright `--workers=2`, turbo `--concurrency=2`. Merge yourself into local main when green (never push).
