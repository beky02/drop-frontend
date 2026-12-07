---
id: F90b
title: "V3 drop and kit pages, part 2: sync 0.13.45 (drop-backend B36) and fill in the rich prize content F90 hides"
status: done # verified 7 Dec 2026 (pnpm verify green); B36 merged into drop-backend's local main 7 Dec (90177a2, 0.13.45); the owner's OK to sync given 7 Dec ("Yes, sync it"); F90 merged into local main 7 Dec
lane: B # the PM ran it in lane B (7 Dec); it runs alone (the sync owns contracts/ and packages/api)
depends_on: [F90]
frames: ["Mix · drop, upcoming (signed in)", "Mix · business kit, upcoming (signed in)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # the new text shown as text, https-only item and thumbnail pictures
owns:
  - docs/tasks/F90b/**
  - contracts/** # through `pnpm contract:sync` only
  - packages/api/** # regenerated
  - apps/miniapp/src/features/drop/**
  - "packages/i18n/src/messages/dropDetail/**: the joined line's key"
  - "packages/i18n/src/messages/dropMore/**: the lower blocks' keys"
  - docs/contract-requests/027-rich-prize-content.md # marked synced
  - e2e/live-backend.smoke.ts # AC 4: one appended step (shared file)
  - e2e/*detail*.spec.ts
---
# F90b — fill in the rich prize content (0.13.45)

**Read first:**
- F90's spec, plan and report, and its design copy in `docs/tasks/F90/design/`;
- `docs/contract-requests/027-rich-prize-content.md`, the shapes agreed with drop-backend's PM on 7 Dec 2026 (B36).

## Why
F90 hides the blocks 0.13.44 has no data for. B36 adds them to the contract in 0.13.45:
- `description`;
- `keyFacts`;
- `highlights`;
- KitItem `note`, `valueSantim` and `imageSmall`;
- `businessIdeas`;
- DropDetail `joinedLastHour`.

## Scope
1. **Sync 0.13.45.** Its own commit, `contracts: sync 0.13.45`. The owner's OK was given on 7 Dec 2026: "Yes, sync it".
   Mark request 027 `synced`.
2. **The blocks, as the board:**
   - "About the prize": the description, with its line breaks kept, as text.
   - The 4 key-fact tiles.
   - Products: Highlights.
   - Kits:
     - each row's note and value: `valueSantim` is the row's total, formatted with `formatEtb`;
     - each row's picture: `imageSmall` (https only), else the category picture;
     - "Start your business".
   - "N joined in the last hour":
     - the count only, with **no avatars**, since the contract has no joiners' initials;
     - hidden under launch mode below `minPlayersToShow`, like the player count;
     - hidden at 0.
   - The photo thumbnails use `imagesSmall[i]` when the list is given, else `images[i]` (B36 scope 11).
   - `specs` render in the order received (B36 scope 10: the server keeps the admin's order).
   - Each block hides when its field is null or `[]`, as in F90.
3. **Mocks and tests:**
   - the MSW sample drops gain the fields, from the board's samples;
   - unit tests for each block, present and absent;
   - the kit rows add up to the "Total value" line.

Out: the live board and the guest kit board (their own tasks); en/am pairs (the owner's call on request 027's language
question).

## Acceptance criteria
1. Both boards at 360 × 800 in en and am, with every block shown, matching the board, and `checkScreen()` green.
2. Unit tests, red first, for each block present and absent, launch mode for the joined line, and the kit's row total.
3. `pnpm verify` green.
4. The smoke's detail step, against local drop-backend with a B36 product.

## From drop-backend's changelog (0.13.45)
- **Staging runs 0.13.44 until the owner's redeploy** (migration 0028). The hosted app reads staging, and TypeScript
  won't catch a missing member. So read every new member as possibly absent (`?? null`, `?? []`, `?? 0`) until staging
  answers 0.13.45. Then a push before the redeploy shows the page as F90 does, never a crash.
- **Every mock needs the new members.** `KitItem` and `AdminProduct` are `additionalProperties: false`, and
  `DropDetail.joinedLastHour` and `Product`'s five new members are required. That covers the `GET /drops` cards'
  `product.items`, the drop page and admin.
- **Spec order:** a JavaScript object puts integer-like keys ("2", "2024") first, whatever the JSON's order. Spec keys
  are words today. Render `Object.entries(specs)` as received, and add a test with word keys in a non-alphabetical
  order.
- `valueSantim` is the row's total (2 × PS5 = 13600000), not a unit price. Never multiply it by `qty`.

## Notes
- **Size:** M, about 2 h.
- **Reviewers:**
  - always: spec-verifier, quality-reviewer;
  - UI: design-match;
  - the sync: contract-keeper;
  - security-reviewer: the new text is shown as text, never as HTML.
