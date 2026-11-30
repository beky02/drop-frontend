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
- **Smoke (D7, after F47b merged):** `photoSwitchOnServer` runs H6's switch on drop-backend in F12e's claim (the
  account's own award) and in F32b's (the seed's). A last step takes the account's award to DELIVERED through the dev
  OPS admin and looks for the pill on Winners; it skips with its reason while `PRIZE_FULFILLMENT_ENABLED` is off.
- **Not done:** the photo itself (B23f); new copy.

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | first run FAIL: two marks tests still pinned B23c's marks (the sync's fallout, fixed in 7aff863); then PASS (miniapp 1,890; root 251; 30 turbo tasks) |
| e2e (area) | `playwright test --project=static e2e/{winners,home,claim}.spec.ts` (mock build) | PASS, 85 (with `home-winner-delivered-{en,am}`, `winners-delivered-{en,am}`) |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route `/drop/live` 284.73 kB, `/` 282.78 kB, `/winners` 270.92 kB, `/claim/status` 271.05 kB |
| final | `pnpm verify` under the lock, after merging main 8695f7c (F47b) | PASS: unit miniapp 1,890, api 1,706, root 251; e2e live 67, static 967, dev 2, no flakes; build; size, the largest route 284.73 kB. Since then: main's docs-only board commits merged, and the smoke file (not in verify; `format:check` PASS) |
| smoke | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke --grep-invert F34c` on drop-backend main 4005a55 (0.13.31) | PASS: 27 passed, 2 skipped (below). A full run first failed on F34c, which isn't F50's (Gaps) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | `contracts/VERSION` 0.13.30; `pnpm contract:sync --check` clean (9d40867) |
| 2 | done | claim.test.tsx "H6's switch on the server" (3 tests) and the fallback; winners-strip and winners tests (the pill); the awards handler's tests (the order); `home-winner-delivered-{en,am}`, `winners-delivered-{en,am}` |
| 3 | done | On drop-backend, F12e's claim runs H6's switch: "F50: H6's switch on drop-backend — on and off, two keys, the server's Claim and GET /awards agreeing, the replay stored". The delivered step skipped with its reason: REACHED and DELIVERY_AGREED were taken, then OUT_FOR_DELIVERY was refused while `PRIZE_FULFILLMENT_ENABLED` is off (the claim is left at DELIVERY_AGREED). F32b skipped: the seed's award has fallen off `GET /winners`' first page |
| 4 | done | the final `pnpm verify` green; the panel: five PASS, every MINOR fixed or a follow-up |

## Tests proven
| test | how it went red |
|---|---|
| awards handler: "show: true while the rules wait → CONSENT_REQUIRED" | red against main's handler (200, the claim changed) |
| awards handler: "show: false is never gated" | the hook gating both values: red |
| awards handler: "a bad body is 422 before the consent" | the consent checked ahead of the body: red (CONSENT_REQUIRED) |
| claim: "on while the rules wait … asks for the consent" | the mock's consent gate removed: red (no consent asked, the switch on); the session gate keeping the route on screen: red (the switch still there; review S1/Q1) |
| claim: "off while the rules wait … never gated" | the hook gating both values: red |
| claim: "a KeyBusy 503 … resent once with the same key" | red before the fix (no resend: the error shown, the switch off) |
| winners-strip / winners: the pill for DELIVERED | red with the pill never shown |
| winners-strip: no pill for null or a missing field | red with the pill shown whenever the field isn't null |
| winners handler: "deliveryStatus is DELIVERED for a FULFILLED drop only" (review S3) | FORFEITED mapped to DELIVERED: red |

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Home (B1, Recent winners) | a delivered winner | `home-winner-delivered-am.png` | `home-winner-delivered-en.png` | yes: the green pill top-left over the photo, 26 px, bold |
| V2Winners (G3) | the hero delivered | `winners-delivered-am.png` | `winners-delivered-en.png` | yes: the hero's pill top-right, opposite the date pill (10 px in, as our date pill; the frame's 12: D3) |
| V2Winners (G3) | a row delivered (review D1) | `winners-delivered-row-am.png` | `winners-delivered-row-en.png` | yes: the pill and the date share the row's first line, space-between, in Amharic too |
| E3Status (H6) | the switch on and off | the existing claim states | | unchanged |

## Review findings
Five reviewers (contract-keeper, security, quality, spec, design-match): all PASS, no BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 / Q1 | spec, quality | MINOR | The CONSENT_REQUIRED test's "no error line" was an exact-text query that could never match, and the switch's state was checked only on the mock db | fixed: it asserts A1's hand-off (`replace` to `/welcome?next=`), no switch and no alert. Red with the session gate keeping the route on screen |
| S2 | spec (quality, contract-keeper) | MINOR | The plan said "`failed` false for CONSENT_REQUIRED", but the session gate unmounting the page is what hides the line | fixed (plan Design) |
| S3 | spec | MINOR | Nothing tested the mock's `deliveryStatus` at the handler; FORFEITED → null was untested | fixed: a winners handler test (AWARDED null, FULFILLED DELIVERED, FORFEITED null); red with FORFEITED → DELIVERED |
| Q2 | quality | MINOR | The pill test gave two winners one `dropId` (duplicate React keys) | fixed: the third winner has its own drop |
| Q3 / D1 | quality, design-match | MINOR | The Winners e2e skipped the photo wait, and no screenshot showed a row's pill | fixed: the photos are waited for, and `winners-delivered-row-{en,am}` is captured with a row in view |
| C1 | contract-keeper | MINOR | The mock replays a key's stored Claim as it was; the contract reads `showDeliveryPhoto` and the personal fields as they are now | recorded as a mock gap (plan D5). Every claim route shares it, and the client re-reads after each write. Follow-up: a replay hook for the claim routes |
| SEC1 | security | MINOR (existed before F50) | While the rules wait, the session gate sends every route to A1, so a winner can't reach the withdrawal (H6 off, or the masked-phone opt-out) without accepting the new rules first | follow-up for the owner, through the PM, before B23f publishes photos: let the "off" controls through without A1, or offer them on A1. Outside F50's files (`lib/session-gate.tsx`). F50's test covers the case where the session doesn't know about the new rules yet |
| Q4 | quality | NOTE | The two `Partial` fallbacks have no backlog row to retire them | follow-up (the PM's backlog) |

Notes, no decision needed:
- D2 (design-match): with a two-digit hour, an Amharic row's date can drop under the pill (it wraps, never clips). Plan Risks names this.
- C2 / C3 / SEC2: the mock's order differs from the server's only in ways no client meets (D5); its `before` hook runs ahead of the sign-in check, as `PATCH /me/preferences` does.
- contract-keeper: the mock waits for an in-flight request with the same key, where the contract says 503 at once (since 0.13.22). This existed before F50; a backlog line for the PM.
- spec N2: README shows F50 as `todo` with frame V2Claim, and BACKLOG's F42 row "use-photo-consent resend a busy 503 too" is done by D3: both are the PM's files.

## Follow-ups (for the PM)
- SEC1: the withdrawal controls (H6 off, the masked-phone opt-out) reachable while the rules wait, before B23f. The
  owner's call.
- C1: the mock's claim routes replay the personal fields and `showDeliveryPhoto` as they are now.
- The mock answers a same-key request still in flight with 503 at once (0.13.22), not after waiting.
- Q4: retire the two 0.13.30 fallbacks (`status-screen.tsx`, `delivered-pill.tsx`) and their "older API" tests once
  every API runs 0.13.30.
- BACKLOG's F42 row "use-photo-consent resend a busy 503 too": done by F50 (D3).

## Smoke on drop-backend
- **H6's switch** (`photoSwitchOnServer`, in F12e's claim and F32b's): the switch shows the server's value; on, then
  off, one PUT per tap with its own v4 key, each 200 Claim on the switch and `GET /awards` agreeing; the last key's
  replay is the stored 200. An API without 0.13.30 is told apart by the field's absence ("Coming soon"). Main's old line
  ("Coming soon", "B23c isn't built") fails on any API at fce2cd9, with or without F50: main's app draws the switch as
  soon as the claim carries the value.
- **The pill** (the last step): the dev OPS admin logs a REACHED call, agrees a slot, sends the prize out and records
  it delivered (an ID-checked proof photo); `GET /winners?q=` must then say DELIVERED with no photo, and Winners' hero
  must show the pill. It skips with its reason without a token (401) or while `PRIZE_FULFILLMENT_ENABLED` is off (409
  FLAG_OFF). It skipped on the second: proving the pill on drop-backend needs that flag on in its dev stack
  (`make flags-on` there also switches the paid flags, so that's drop-backend's PM's call, never ours).
- Runs: 3 (each after `make seed-drop`, fresh admin tokens). Run 1 failed on F34c and skipped the rest (serial). Run 2
  (without F34c) passed 27, but F32b skipped (no seeded award on page 1), so the switch didn't run. The switch then moved
  into a helper that F12e's claim runs too. Run 3: 27 passed, the switch green, 2 skipped (F32b, the pill's flag).
- Not shown red: the switch step against a backend without 0.13.30 (none is running). The unit tests prove each rule
  red.

## Gaps
- **F34c fails on any drop-backend at 0.13.31 (B23b, merged today), with or without F50.** Its replay of Help's report
  sends the body "it should have sent" with no receipts ("no receipts while B23b is unbuilt"). The app now sends
  `bidIds`, read from `MyDropState.bids`, which 0.13.31 serves, so the same key with another body is 422. That's lane A's
  F51 (the 0.13.31 sync): the replay should add the receipts' ids.
- The pill isn't proven on drop-backend while `PRIZE_FULFILLMENT_ENABLED` is off in its dev stack (above).
- The smoke runs left two awards at DELIVERY_AGREED in drop-backend's dev database (the delivered step's skip point).
- Outside `owns`: `packages/api/src/implemented.test.ts` and `scripts/sync-contracts.test.mjs`, the sync's fallout (plan
  Files).

## Contract requests
- [022 — a delivery status on `Winner`](../../contract-requests/022-winner-delivery-status.md): synced (0.13.30).
