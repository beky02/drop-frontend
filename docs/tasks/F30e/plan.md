# F30e plan: Me on the real backend (sync contract 0.13.26)

auto-approved (chain and lane mode; lean: the PM's spec is the scope)

## Understanding
drop-backend 0.13.26 (B22d part 1) serves four of Me's fields and lets the preferences opt-outs through without the
current consent. The app synced to it reads them from `GET /me` instead of mock-only values, retires its tolerance of a
Me without them, and the mock behaves as the server now does.

## Doc conflicts and decisions
- **D1 The claim by status (approved as written: the owner via the PM, 29 Nov 2026; money-copy.md):** `pendingClaim` is now also a claim waiting on DROP. The
  smart button names it with the claim pages' approved lines: UNCLAIMED "Claim your prize" with its sub (as before);
  UNREACHABLE G7's `states.urTitle`; DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED H6's `claimStatus.c2`;
  DELIVERY_AGREED, OUT_FOR_DELIVERY `claimStatus.c3`; the sub is the product's name. Me's "1 prize to claim" and its
  badge stay only while the claim waits on the winner (UNCLAIMED, UNREACHABLE). The link stays `/claim`, which routes
  each status. Home shows no prize card (nothing to change there).
- **D2 The rename's "allowed now" (review Q1):** the server says "allowed" with the time of its answer, so the sheet
  judges on the server's clock: it reads `GET /me` with its `X-Server-Time` (under `/me`'s key, so it is read again
  with `/me`) and counts the server's now as that plus the time since (core-ts' offset clock); a phone clock hours wrong
  changes nothing. Until that read lands no block is shown (the server's TOO_SOON on Save answers).
- **D3 The opt-outs (confirmed by the owner via the PM, 29 Nov 2026: keep the terms screen first):** the client needs no
  gate change. A user without the current consent still lands on the consent
  view before Me (the session gate, as today); an opt-out that the server takes without consent is simply not refused.
  The mock: the body first (422 with or without consent), then the consent (an opt-out only passes, anything else 403
  and nothing changed); its 429 stays the `preferences:RATE_LIMITED` scenario's.
- **D4 The mock's `pendingClaim`** is derived from the claims on every `GET /me` (the one waiting on the winner first,
  then the oldest won), so it moves with a confirm or the call desk; tests that wanted no prize clear the claims.
- **D5 The mock's sample user (the PM's call, 29 Nov 2026; review C4):** a phone account, as every phase-1 account is:
  `verification: SMS` and no telebirr KYC name (`me.displayName: null`), so the sample claim is nameless and its name
  typed (`recipientName: null`, `nameEditable: true`; 0.13.16). The tests and e2e states that leaned on the KYC name
  type the name, or confirm under it; the telebirr variant (`displayName`, `TELEBIRR_KYC`, the claim's read-only name)
  is set only where a phase-2 case needs it (the KYC name read-only and NAME_LOCKED; H4's `confirm-kyc` state).

## Files
- Sync: `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`.
- Mock: `packages/api/src/mocks/areas/me/{fixtures,handlers,store}.ts` and `handlers.test.ts`;
  `areas/auth/handlers.ts` (a new account: SMS, renameable now, no prize).
- App: `features/me/{smart-button.ts,me-screen.tsx,components/{smart-button-link,profile-card,handle-sheet}.tsx}` and
  their tests; `features/wallet/wallet-screen.tsx` and its test.
- e2e: `e2e/me.spec.ts` (the `claim-calling` state), `e2e/live-backend.smoke.ts` (the F30e step).
- **Outside the spec's `owns`:** `packages/api/src/mocks/areas/auth/handlers.ts` (F33's; a new account is SMS, renameable
  now, with no prize: review S5); `packages/live/src/ws-types.ts` (the sync's generated header); `apps/miniapp/src/lib/page-messages.ts` (Me's page loads `claimStatus` for D1);
  `apps/miniapp/src/features/locale/locale.test.tsx` (its tests give the server the consent: a locale patch needs it);
  `packages/api/src/{client,implemented}.test.ts`, `mocks/{contract,store}.test.ts`, `scripts/sync-contracts.test.mjs`
  (0.13.26's required fields, marks and exact bodies); `e2e/back.spec.ts` (F40's: it waits for A3, the final verify's
  flake). For D5: `packages/api/src/mocks/areas/awards/{fixtures,requests}.ts` (the sample claim nameless, a claim's
  default request types the name), `areas/awards/handlers.test.ts`, `packages/api/src/queries.test.ts`,
  `apps/miniapp/src/features/claim/claim.test.tsx` and `e2e/claim.ts` (F32b's: the telebirr variant only where needed).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | the sync commit f66f06e (0.13.25 → 0.13.26 only); `pnpm check` |
| 2 | mock `handlers.test.ts` "Me on 0.13.26" (the fields, the ranking, the order); `me.test`, `wallet.test`, `handle-sheet.test`, `smart-button.test` (each proven red); `e2e/me.spec.ts` with `me-claim-calling` en + am through `checkScreen()` |
| 3 | `e2e/live-backend.smoke.ts` "F30e: Me on drop-backend" |
| 4 | the final `pnpm verify` |

## Out of scope
`Me.stats`, `Me.onboarding`, `homeChecklistHidden` (B22e); the inbox's CLAIM_UPDATE and DEMO_CREDIT (B22f).
