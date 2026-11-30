---
id: F45
title: "Sync contract 0.13.27 (drop-backend B22f): the inbox's CLAIM_UPDATE and DEMO_CREDIT rows on the real server"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F43b (the PM, 30 Nov 2026)
depends_on: [F43b] # the lane's order only; drop-backend main a9e0d75 serves 0.13.27
backend: [B22f]
frames: ["V2Notifications"]
touches_money: true # DEMO_CREDIT's amount
touches_live: false
touches_ui: false # no renderer change expected (B22f: "no renderer change"); flip if one is needed
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/api/src/mocks/areas/notifications/** # only if 0.13.27's examples disagree with the mock's rows
  - apps/miniapp/src/features/notifications/** # a finding's fix only
  - e2e/live-backend.smoke.ts # the two rows on drop-backend
  - docs/tasks/F45/**
---
# F45 — Sync 0.13.27: the inbox's CLAIM_UPDATE and DEMO_CREDIT rows

**Read first:** drop-backend's CHANGELOG 0.13.27 and B22f's report §1; `apps/miniapp/src/features/notifications/
components/notification-row.tsx` (both types already render from the mock); `e2e/live-backend.smoke.ts` (F33's
sign-up, F12e's win and claim); memory `drop-backend-dev-quirks`.

## Goal
Integration first (the owner, 30 Nov 2026). drop-backend now serves the two inbox rows the mini-app has drawn from mocks
only: CLAIM_UPDATE (`{status}`, one per change of the claim's status, whoever made it; never UNCLAIMED; the same status
can come again) and DEMO_CREDIT (`{amountSantim}`, one at sign-up and one per admin credit; `dropId`, `dropCode` and
`productName` null for this type only; dev, test and staging only). Both are in the inbox as soon as their request
answered. Not breaking: no field, operation, error code, WS, golden or migration change.

## Scope
1. `pnpm contract:sync` to 0.13.27 (drop-backend main a9e0d75): the marks table loses its two B22f rows (only
   DROP_POSTPONED, B25, stays); the generated types regenerate; the mock's rows stay unless the new examples disagree.
2. **On drop-backend (the smoke):** a fresh sign-up's inbox holds one DEMO_CREDIT row with the server's amount (ETB 1,000)
   and no drop link; the win journey's claim leaves a CLAIM_UPDATE row with the claim's new status, unread (the bell up
   by one), and its link reads the claim from `GET /awards/{dropId}`. Fresh numbers; no `make test-credit` (a fresh
   account sits at the cap: 409 `BALANCE_CAP`).
3. Anything the real rows show that the mock didn't (a null the renderer doesn't expect, a repeated status): fixed in
   `features/notifications/**`, proven red then green.

Out: copy changes (none expected; any new line goes to the owner through the PM); B26b and later contracts; speed
work; `apps/admin`.

## Acceptance criteria
1. `contracts/VERSION` 0.13.27; `pnpm contract:sync --check` clean; `pnpm check` green.
2. The two smoke steps pass on drop-backend, each seen failing first (a wrong amount, a missing row).
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, money, quality, spec.

## Notes
- Size S (~1 h). F44 (the room over wss) follows it: both edit the smoke.
