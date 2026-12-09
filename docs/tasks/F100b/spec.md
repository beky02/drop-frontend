---
id: F100b
title: "Winners' stats row and category chips (request 028 / B37, contract 0.13.46): sync and fill F100's slots"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F101] # lane B after F101; F100's slots for the stats and chips
frames: ["Desktop · Winners", "Desktop · Winners · guest"]
touches_money: true # total prize value and average spent
touches_live: false
touches_ui: true
touches_api: true # the 0.13.46 sync; /winners' stats, filters, category/kind
touches_security: false
owns:
  - docs/tasks/F100b/**
  - "contracts/** and packages/api/src/schema.d.ts: only through `pnpm contract:sync` (the owner's OK, 9 Dec 2026)"
  - "packages/api/**: the winners query gains category/kind; the winners mock gains stats and filters"
  - apps/miniapp/src/features/winners/**
  - "packages/i18n/src/messages/winners/**: chip and stat labels"
  - e2e/winners*.spec.ts
  - e2e/desktop-winners*.spec.ts
---
# F100b — Winners' stats row and category chips

**The owner's OK for the contract sync:** "Yes, sync it" (9 Dec 2026, in the PM's session), for 0.13.46: drop-backend's
B37, merged into its local main at 0e9f8c8.

**Read first:**
- `docs/contract-requests/028-winners-stats-and-category-filter.md`, and drop-backend's `contracts/CHANGELOG` 0.13.46.
- F100's spec and report: the stats slot and chips it left hidden.
- The F90b spec's "From drop-backend's changelog" section, for how a sync is done here.

## Goal
Fill what F100 left hidden on desktop Winners:
- the stats row (prizes won · in prizes · average a winner spent), shown from 10 winners;
- the category chips (All · Phones · TVs · … · Kits, with counts, empty ones left out), with the URL on `?type=…`.

## Scope
1. **The sync:** `pnpm contract:sync`, from `../drop-backend/contracts`, at 0.13.46. Its own commit:
   `contracts: sync 0.13.46`.
2. **The stats row:** shown when `stats` is non-null; the server's own threshold is 10.
   - Values: `prizesWon`, `totalPrizeValueSantim`, `averageSpentSantim`, each via `formatEtb()`.
   - Null hides the row: later pages, under 10, a count that didn't finish in time.
3. **The chips:** from `filters`. All first, then each entry, exactly one of `{category}` or `{kind: "kit"}`, with its
   count, in the server's order.
   - Labels are app copy, in both languages.
   - The URL follows the chip (`?type=…`, read with `useSearchParams` in `<Suspense>`).
   - The query sends `category=` or `kind=kit`. A cursor is used only with its own chip: another chip's cursor, or none,
     is a 422 `loc: cursor`.
   - Null filters hide the chips.
4. **Mocks:** the winners mock answers `stats` and `filters` on the first page and null on later ones (both are
   required members, and the object is `additionalProperties: false`).
5. **Old servers:** staging still runs 0.13.44 until the owner's redeploy. Until it answers 0.13.46, treat `stats` and
   `filters` as possibly absent: no crash, no row, no chips (F90b's approach).

## Acceptance criteria
1. At 1440, 1280 and 1024 px in en and am, the stats row appears with 10 or more winners and hides below. The chips
   filter the cards and follow the URL. `checkScreen()` passes.
2. A unit test covers `stats` and `filters` being null or absent: no row, no chips.
3. An e2e test pages within a chip with that chip's cursor and never mixes cursors.
4. Request 028 is set to `synced`.
5. **The task gate is green:** small tests only (the owner, 9 Dec 2026). That's `pnpm check-changed`, the touched Vitest
   files, `pnpm build:mock`, the winners e2e and `pnpm size`.

## Notes
- **Size:** S–M.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and contract-keeper.
- Lane B, after F101. Merge yourself into local main when green (never push).
