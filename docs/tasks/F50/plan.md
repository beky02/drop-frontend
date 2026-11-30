# F50 plan: sync 0.13.30 (drop-backend B23c), the delivery-photo consent and the Delivered pill

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "start F50 with `/task F50 auto`"). Branch
`task/F50-sync-0-13-30` from local main 22fa88a. F49 is parked on its own branch. The smoke step waits for lane A's
F47b to merge.

## Understanding
drop-backend 0.13.30 builds three things.
- **H6's delivery-photo switch on the server:** `PUT /awards/{dropId}/photo-consent {show}`, one Idempotency-Key, an
  answer of 200 `Claim`. `show: true` needs the current rules (403 CONSENT_REQUIRED); `show: false` is never gated.
- **`Claim.showDeliveryPhoto`**, now required.
- **`Winner.deliveryStatus`** (`DELIVERED | null`): the owner chose "DELIVERED only" (request 022's B).

This task:
- syncs the contract (done, 9d40867);
- makes H6's switch resend a KeyBusy 503 with the same key, and say nothing under itself when the app takes the user
  to the consent screen;
- shows the approved "Delivered" pill where the frames draw it;
- keeps the fallbacks for an API without 0.13.30;
- puts the server's order into the mock's consent route;
- marks request 022 synced.

## Doc conflicts and decisions
- **D1 Frames (spec fix):**
  - H6's switch is drawn in E3Status (there is no V2Claim).
  - The pill is drawn in three places: Home's winner card (top-left over the photo, V2Home), Winners' hero (top-right:
    our date pill holds the top-left, V2Winners) and each Winners row (the first line, before the date, V2Winners).
  - The pill: 26 px, a full pill, 12 px bold, `green-tint` and `green-text` (the frame's #E3F7EC and #11793F, our
    tokens).
- **D2 The copy:** the approved `claimStatus.c4` ("Delivered" / "ደርሷል") copied by script into `home.delivered` and
  `winners.delivered` (their pages load their own namespaces). No new copy; no "Delivery booked" (022's B).
- **D3 The switch:**
  - `resendKeyedWrite` + `keyedWriteResendDelayMs`: one resend with the same key after no answer, a short 429 or the
    busy 503 (KeyBusy). This takes BACKLOG's F42 row "use-photo-consent resend a busy 503 too".
  - On CONSENT_REQUIRED the app's QueryClient takes the user to A1 (`session.requireConsent`), and the switch shows
    nothing under itself.
  - The switch keeps showing the server's value: the claim is read again when the write settles (today's rule 2,
    kept).
  - `show: false` is sent whatever the consent; the client never checks consent first.
- **D4 Fallbacks until every API runs 0.13.30:**
  - A `Claim` without `showDeliveryPhoto`: "Coming soon", nothing sent (today's code, read through a `Partial`).
  - A `Winner` without `deliveryStatus`: no pill.
- **D5 The mock, in the server's order:** a `ctx.before` hook (as `PATCH /me/preferences`) answers the body's 422, then
  CONSENT_REQUIRED for `show: true` while the rules wait (`consentRequiredOf`), ahead of the key. Not the winner → 403
  in the handler. That comes after the key there, where the server checks it before a busy or reused key: a recorded
  gap that only a non-winner's own retries meet. A second recorded gap (review C1): the mock replays a key's stored
  Claim as it was, where the server reads `showDeliveryPhoto` and the personal fields as they are now. Every claim route
  shares it; the client re-reads the claim after each write, so nothing shown depends on it.
- **D6 The mock's winners:** `deliveryStatus` from the result's status (FULFILLED → DELIVERED, else null, so always
  null when forfeited), never invented. The pill's tests and screens set a result FULFILLED.
- **D7 The smoke (after F47b merges):** the won account's switch on and off on drop-backend, its Claim agreeing; a
  winner marked DELIVERED by the dev admins' PATCH shows the pill on Winners. It skips with its reason without admin
  tokens, without an award, or with a 404 consent route (an API not restarted onto fce2cd9).
- **D8 Request 022:** status `synced`.

## Design
- `features/claim/use-photo-consent.ts`: `retry: resendKeyedWrite`, `retryDelay: keyedWriteResendDelayMs`. On
  CONSENT_REQUIRED the session gate hands the page to A1 and draws nothing meanwhile, so no error line shows under the
  switch (`failed` itself is unchanged; review S2).
- `features/claim/status-screen.tsx`: the fallback read through `Partial<Claim>` with its retirement noted.
- `features/winners/delivered-pill.tsx` (new): the pill, by `deliveryStatus === "DELIVERED"`. Used by
  `home/winner-card.tsx`, and by the Winners hero and rows in `winners/winners-screen.tsx`.
- `packages/i18n/src/messages/{home,winners}/{en,am}.json`: `delivered`, copied by script from `claimStatus.c4`.
- `packages/api/src/mocks/areas/{awards,winners}/handlers.ts` (+ their tests).

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Home | `/` | a delivered winner on Recent winners | a result FULFILLED in the mock db | `home-winner-delivered-{en,am}` |
| V2Winners | `/winners` | the hero and a row delivered | the same | `winners-delivered-{en,am}` |
| E3Status (H6) | `/claim/status` | the switch on and off (existing states) | the mock's consent route | the existing claim states |

## Files
- `apps/miniapp/src/features/claim/{use-photo-consent.ts,status-screen.tsx,claim.test.tsx}`
- `apps/miniapp/src/features/winners/{delivered-pill.tsx,winners-screen.tsx,winners.test.tsx}`
- `apps/miniapp/src/features/home/{winner-card.tsx,winners-strip.test.tsx}`
- `packages/i18n/src/messages/{home,winners}/{en,am}.json`
- `packages/api/src/mocks/areas/{awards,winners}/handlers{,.test}.ts`
- `e2e/{home,winners}.spec.ts` (the screens); `e2e/live-backend.smoke.ts` (after F47b)
- `docs/contract-requests/022-winner-delivery-status.md`; `docs/tasks/F50/**`
- **Outside `owns`:** `packages/api/src/implemented.test.ts`, the sync's fallout (as F47's). Its live-mode gate used
  B23c's photo consent and `publicPhotoUrl` as its examples of marked things, and 0.13.30 built both. The operation
  case now uses B25's postpone, and the inline-body case keeps its request on a synthetic mark (no inline body field is
  marked any more). `scripts/sync-contracts.test.mjs` (the same): its marks test pinned B23c's mark as present; it now
  pins its absence and B25's postpone. Lane A owns neither.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `contracts/VERSION` 0.13.30, `pnpm contract:sync --check` clean (9d40867); `pnpm check` |
| 2 | `claim.test.tsx`: on with consent (the server's Claim); on without (CONSENT_REQUIRED → consent asked, nothing under the switch); off without consent (200, never gated); a KeyBusy 503 resent once with the same key; the fallback. `winners.test.tsx` / `winners-strip.test.tsx`: the pill for DELIVERED, none for null or a missing field. The mock's handler tests: the order. e2e screens en and am with `checkScreen()`. Each red first, or red with its rule broken. |
| 3 | the smoke step (after F47b), or its skip with the reason |
| 4 | the final `pnpm verify`; the panel (contract-keeper, security, quality, spec, design-match) |

## Risks
- **Security:** `show: false` never waits for consent; the public pill never says "booked"; no photo shown until B23f.
- **Key reuse:** one resend with the same key; a longer wait shows the error, and the next tap gets a new key. That is
  harmless, since `show` is absolute.
- **Layout:** the pill and the date share a Winners row's first line (~200 px). The pill never shrinks, and the date
  wraps. Checked in Amharic at 360 px.

## Out of scope
The photo itself (B23f); admin (V14); speed work; new copy.

## Sub-tasks
None (the smoke step may become an F50b if F47b is still open when the rest is green: the PM's call).
