---
id: F32b
title: "The claim on the kit (split from F32)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30]
lane: A # split from F32 at its plan gate (28 Nov 2026, the lead: F32 ~5–6 h, past ~4 h)
backend: [B23] # GET/POST claim served (0.13.16, recipientName); PUT photo-consent and showDeliveryPhoto are B23c's (mocks only)
owns:
  - apps/miniapp/app/claim/{page.tsx,called/page.tsx,status/page.tsx}
  - apps/miniapp/src/features/claim/** # claim-view.ts and use-claim-writes.ts kept and adapted; the V1 screen deleted
  - packages/i18n/src/messages/{claimConfirm,claimCallBack,claimStatus}/*
  - packages/api/src/queries/awards.ts
  - packages/api/src/mocks/areas/awards/**
  - e2e/claim.spec.ts
  - e2e/claim.ts # the claim e2e helper
  - apps/miniapp/src/routes.ts # the /claim* rows only
  - apps/miniapp/src/lib/page-messages.ts # the claim entries only
  - packages/ui/src/v1-files.txt # the deleted V1 claim files
frames: ["E1Confirm", "E2CallBack", "E3Status", "G7Unreachable"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: true # contract-keeper: GET /awards/{dropId}, POST …/claim (recipientName), PUT …/photo-consent
touches_security: true # the full own number on H4/H5 only, the recipient name never in a log or a snapshot
---
# F32b — The claim on the kit

**Design frames:** E1Confirm (H4), E2CallBack (H5), E3Status (H6), G7Unreachable (States board)  
**Depends on:** F30  
**Read first:** F32's spec (the parent: the claim), design-spec §2.12, §2.15, 03-flows.md §7, 02-rules.md §11, joint plan
Appendix A7, `docs/tasks/F32/copy.md`, `apps/miniapp/src/features/claim/claim-view.ts`.

## Goal
A winner who signed in by phone claims their prize by typing their name, follows its status and chooses whether their
delivery photo is shown.

## Scope
F32's scope for **H4, H5, H6 and G7** as written there, with:
- `?id=` links keep working beside `?code=` (`useDropId()`): Result, My drops and the smart button link `?id=` today;
- the claim mock takes a typed name (NAME_REQUIRED, NAME_LOCKED, the `claimName` rule) and the e2e claim states carry
  `confirmedAt` (F30c's follow-ups);
- the delete of V1's `claim-screen.tsx` and `claim.test.tsx`; V1's `claim` namespace stays (Result reads it).

## Acceptance criteria
1. F32's AC 5 (`claim.test.tsx`).
2. F32's AC 6 (`claim.spec.ts` `checkScreen()` en + am; a full number only on H4 and H5).
3. Gate output (plan §4).
