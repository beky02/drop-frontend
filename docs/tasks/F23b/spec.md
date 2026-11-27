---
id: F23b
title: "Contract 0.13.5 → 0.13.9: sync and what it changes"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F25]
lane: B # the PM, 27 Nov 2026: before F28 and F29, so both build on the current contract
backend: [B16d, B16e, B19a, B19b]
owns: [contracts/** (pnpm contract:sync only), packages/api/src/schema.d.ts, packages/live/src/ws-types.ts,
  packages/api/src/implemented.gen.ts, packages/api/src/implemented.test.ts, packages/api/src/mocks/**,
  packages/api/src/queries/drops.ts (by-code: the typed code's normalisation), apps/miniapp/src/lib/use-drop-id.ts,
  apps/miniapp/src/lib/use-drop-id.test.ts, "apps/miniapp/src/features/fairness/fairness-view.ts (`dayOf` from endedAt)",
  "type-only fixes the sync forces elsewhere, each named in report.md", "docs/contract-requests/*.md: the status line only",
  docs/tasks/F23b/**]
frames: [] # no new screen
touches_money: true # money-reviewer: DropResult's winnerSpentSantim and the mocks' amounts
touches_live: false
touches_ui: false
touches_api: true # contract-keeper: the whole 0.13.6–0.13.9 delta
touches_security: true # security-reviewer: winnerPhoneMask only when opted in; the typed code before a logged path
---
# F23b — Contract 0.13.5 → 0.13.9: sync and what it changes

**Design frames:** —  
**Depends on:** F25 (0.13.5 on main)  
**Read first:** CLAUDE.md, `../drop-backend/contracts/CHANGELOG.md` 0.13.6–0.13.9, docs/tasks/BACKLOG.md's
0.13.7 and 0.13.8 rows, contracts/SYNC.md

## Goal
Bring the mini-app's contract copy from 0.13.5 to whatever drop-backend's `main` has (0.13.9 on 27 Nov 2026), with the
mocks and types honest to it, so F28 (the live room), F29 (waiting room, result) and F30 (Me) build on the current API.

## Scope
- `pnpm contract:sync` to drop-backend's `main` (the owner pre-approved "whatever drop-backend's main has").
- 0.13.6 (B16d): support's session revoke (admin only; nothing in the mini-app).
- 0.13.7 (B19a): drop codes, `GET /drops/by-code/{code}`, `/drop?code=` links; normalise a typed code before calling
  by-code (paths are logged); `Product.category`, `imageSmall`, `imageMedium` (left out when absent: show `image`),
  `referencePriceSantim` and `category` on DropSummary in the mocks.
- 0.13.8 (B16e): `PATCH /me/handle` served; its mock answers `503: ["INTERNAL"]` too (F30 builds the screen).
- 0.13.9 (B19b): every `DropResult` mock carries the seven required fields (`winnerPhoneMask: null` where not opted
  in or no winner); the bids mock serves `order=desc`, `beforeSeq` and the 422 mixes; `implemented.test.ts`'s
  marked-query case moves to another marked parameter; fairness's `dayOf` reads `endedAt`.

Out (do not build here): any screen (F28, F29, F30, F31 own them); reading the bid log newest first in the app
(deploy order: server first; F31 reads it once the server answers 0.13.9).

## Acceptance criteria
1. `contracts/VERSION` equals drop-backend main's; `pnpm contract:sync --check` reports no drift.
2. `mocks/contract.test.ts` and the typed fixtures pass with every required field; the bids mock's 422 cases are tested.
3. A typed code is normalised before the by-code path is built (test: case, spaces, missing `DR-`).
4. `pnpm verify` passes under the plan §2 lock; size-limit unchanged or explained.

## Notes
- The PM, 27 Nov 2026: one sync task instead of a sync inside F28, so the live room's review stays on the live room.
- Deploy order (report it): drop-backend's server first, and our sync ships with or after it.
