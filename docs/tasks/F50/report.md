# F50 report: sync 0.13.30 (drop-backend B23c), the delivery-photo consent and the Delivered pill

## Review brief
- **Contract:** `pnpm contract:sync` 0.13.29 → 0.13.30 (9d40867): `PUT /awards/{dropId}/photo-consent` built,
  `Claim.showDeliveryPhoto` and `Winner.deliveryStatus` (`DELIVERED | null`) required, `deliveryPhotoUrl` pending on
  B23f. The ws-types header and `implemented.gen.ts` were regenerated; no WS or golden change. Request 022 → synced.
- **H6's switch** (`features/claim/use-photo-consent.ts`, `status-screen.tsx`): one resend with the same key after no
  answer, a short 429 or a KeyBusy 503 (`resendKeyedWrite`, as every keyed write). CONSENT_REQUIRED goes to A1 through
  the app's QueryClient, with nothing shown under the switch. `show: false` is sent whatever the consent. The claim is
  read again when the write settles (unchanged). The fallback for a Claim without the field is read through `Partial`.
- **The pill** (`features/winners/delivered-pill.tsx`, `home/winner-card.tsx`, `winners/winners-screen.tsx`): shown only
  for `deliveryStatus === "DELIVERED"`, never "Delivery booked". It sits on Home's card (top-left over the photo),
  Winners' hero (top-right) and each row's first line, before the date. The word was copied by script from the
  approved `claimStatus.c4` into `home.delivered` and `winners.delivered`.
- **Mocks** (`packages/api/src/mocks/areas/{awards,winners}`): a `ctx.before` hook answers the body's 422, then
  CONSENT_REQUIRED (`show: true` only), ahead of the key. `deliveryStatus` comes from the result (FULFILLED →
  DELIVERED).
- **Where the risk is:** the consent rule (security), which must never gate hiding the photo; a public pill that must
  never say "booked"; key reuse on the resend.
- **Decisions:** the plan was auto-approved (D1–D8). The owner chose "DELIVERED only" (022's B).
- **Not done:** the smoke step (D7), which waits for lane A's F47b; the photo itself (B23f); new copy.

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | first run FAIL: two marks tests still pinned B23c's marks (the sync's fallout, fixed in 7aff863); then PASS (miniapp 1,890; root 251; 30 turbo tasks) |
| e2e (area) | `playwright test --project=static e2e/{winners,home,claim}.spec.ts` (mock build) | PASS, 85 (with `home-winner-delivered-{en,am}`, `winners-delivered-{en,am}`) |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route `/drop/live` 284.73 kB, `/` 282.78 kB, `/winners` 270.92 kB, `/claim/status` 271.05 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | `contracts/VERSION` 0.13.30; `pnpm contract:sync --check` clean (9d40867) |
| 2 | done | claim.test.tsx "H6's switch on the server" (3 tests) and the fallback; winners-strip and winners tests (the pill); the awards handler's tests (the order); `home-winner-delivered-{en,am}`, `winners-delivered-{en,am}` |
| 3 | pending | the smoke step waits for F47b (D7) |
| 4 | pending | the final `pnpm verify`; the panel |

## Tests proven
| test | how it went red |
|---|---|
| awards handler: "show: true while the rules wait → CONSENT_REQUIRED" | red against main's handler (200, the claim changed) |
| awards handler: "show: false is never gated" | the hook gating both values: red |
| awards handler: "a bad body is 422 before the consent" | the consent checked ahead of the body: red (CONSENT_REQUIRED) |
| claim: "on while the rules wait … asks for the consent" | the mock's consent gate removed: red (no consent asked, the switch on) |
| claim: "off while the rules wait … never gated" | the hook gating both values: red |
| claim: "a KeyBusy 503 … resent once with the same key" | red before the fix (no resend: the error shown, the switch off) |
| winners-strip / winners: the pill for DELIVERED | red with the pill never shown |
| winners-strip: no pill for null or a missing field | red with the pill shown whenever the field isn't null |

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Home (B1, Recent winners) | a delivered winner | `home-winner-delivered-am.png` | `home-winner-delivered-en.png` | yes: the green pill top-left over the photo, 26 px, bold |
| V2Winners (G3) | the hero and a row delivered | `winners-delivered-am.png` | `winners-delivered-en.png` | yes: the hero's pill top-right, opposite the date pill. A row's pill and date share its first line in Amharic at 360 px (a one-off capture below the fold, not committed) |
| E3Status (H6) | the switch on and off | the existing claim states | | unchanged |

## Review findings

## Gaps
- The smoke step (AC3) waits for lane A's F47b (the PM's order).
- **Until it lands, the smoke's F32b claim step will fail on a 0.13.30 backend.** At `e2e/live-backend.smoke.ts:2151` it
  asserts H6's "Coming soon" ("B23c isn't built"). With 0.13.30 the claim carries `showDeliveryPhoto` and the gate lets
  the write through, so H6 shows the switch. F50's smoke step (D7) replaces that line. `pnpm verify` doesn't run the
  smoke.
- Outside `owns`: `packages/api/src/implemented.test.ts` and `scripts/sync-contracts.test.mjs`, the sync's fallout (plan
  Files).

## Contract requests
- [022 — a delivery status on `Winner`](../../contract-requests/022-winner-delivery-status.md): synced (0.13.30).
