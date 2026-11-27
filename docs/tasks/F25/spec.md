---
id: F25
title: "Fake server for the core loop, /config"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F23]
lane: B
backend: [B17, B18] # live: /config (B18); the fields below go live with B19, B20, B22, B24, B26
owns: ["packages/api/src/mocks/areas/{config,drops,join,bids,wallet,me}/**", packages/api/src/queries/config.ts,
  packages/api/src/queries/drops.ts (the by-code query and the `GET /drops` list's paging), apps/miniapp/src/config/**,
  apps/miniapp/src/lib/use-drop-id.ts, apps/miniapp/src/lib/use-drop-id.test.ts,
  apps/miniapp/src/lib/live-demo/sim.ts, apps/miniapp/src/lib/live-demo/sim.test.ts,
  packages/ui/src/phase/** (the fifth phase only), e2e/config.spec.ts,
  "safer-play hiding only: features/settings/settings-screen.tsx, app/settings/limits/page.tsx, features/live/room-state.ts, features/join/join-sheets.tsx"]
frames: [] # no new design: V1 rows hidden, V2 screens build on this
touches_money: true # the join's tick and check order, TEST_CREDIT in the ledger, the safer-play switch
touches_live: true # the 5-phase clock with LAST and the postponed drop in the sim
touches_ui: false # only hides today's limit rows and states (design-spec §2.10)
touches_api: true # every new fixture field and handler against 0.13.0
touches_security: true # /config is public and drives what the app shows; Me's phoneMaskedOwn
---
# F25 — Fake server for the core loop, `/config`

**Design frames:** none  
**Depends on:** F23 (0.13.0 synced, the gate, the 14 new operations stubbed)  
**Read first:** CLAUDE.md rules 2, 3, 5, 9, design-spec v2 §2.5, §2.9–§2.13, docs/decisions/ADR-F11, docs/v2/backend-discussion.md
§2 (O2, O3, O4, O6, O20), `../drop-backend/docs/v2-joint-plan.md` Appendix A1, A3, A4, A6, A7, A8, A9, the synced
`contracts/openapi.yaml` (`Config`, `DropSummary`, `DropDetail`, `Phase`, `DropResult`, `Me`, `LedgerEntry`, `POST
/drops/{dropId}/registrations`, `GET /drops/{dropId}/bids`, `GET /drops/by-code/{code}`), `packages/api/src/mocks/areas/`
(F22), `apps/miniapp/src/config/config-gate.tsx` (F21's slot), `apps/miniapp/src/lib/live-demo/sim.ts`.

## Goal
Every V2 screen of the core loop (Home → Detail → Join → Waiting → Live → Result) can be built and tested on the fake
server with the 0.13.0 shapes, and the app reads `/config` at boot to know what phase 1 shows: phone login, demo money,
no top-ups, no safer play.

## Scope
- **MSW `GET /config`** (area `config`): the default answer is phase 1: `flags {otpLogin: true, telebirrLogin: false,
  topup: false, paidBidding: true, saferPlay: false}`, `money.demo: true`, and `consent`, `phone`, `otp`, `handle`,
  `claimName`, `bid`, `live`, `support`, `links`, `defaultDrop` (the five default phases with kinds, ladder, fee, max
  spend) and `minAppBuild` from Appendix A1 and the contract's examples. Scenarios flip each flag, `money.demo` and
  `minAppBuild`.
- **`useConfig()`** (`apps/miniapp/src/config/use-config.ts`, `configQuery` in `queries/config.ts`): TanStack Query, 60 s
  stale. Until it answers, or when it fails, it returns the bundled fallback (`config/fallback.ts`): the same phase-1
  flags and `money.demo`, the rest from the contract's examples. Never in zustand (ADR-F11).
- **`ConfigGate`** (F21's slot): starts the query and, when `minAppBuild` is above `APP_BUILD`
  (`config/app-build.ts`, an integer raised by hand in the PR that needs old builds gone), reloads once. The value it
  reloaded for is kept in the tab store, so a second answer with the same value never reloads again.
- **`flags.saferPlay` off** hides, without deleting: Settings' "My limits" row, the `/settings/limits` page (it sends
  the user back to `/settings`), the join sheets' daily and monthly limit lines, and the live room's near-limit,
  daily-limit and monthly-limit states. MSW then never answers LIMIT_REACHED_* or ON_BREAK; `PUT /me/limits` and `POST
  /me/break` answer 409 FLAG_OFF.
- **Fixtures** (each in its area):
  - `DropSummary`: `code` (`DR-` + 5 Crockford), `joinOpen`, `postponedFromStartAt`, `product.category`,
    `imageSmall`, `imageMedium`, `referencePriceSantim`.
  - `DropDetail` and snapshots: `phases[].kind` on every phase; the Galaxy drop (the sim's) and `defaultDrop` have the
    five defaults (LAST resets to 0:10 from 60 min); `maxDurationS: null`.
  - `DropResult`: `code`, `endedAt`, `winningBid {seq, handle, acceptedAt}`, `bidderCount`, `winnerBidsUsed`,
    `winnerSpentSantim` (`winnerPhoneMask` only for a winner who opted in).
  - `Me`: `onboarding`, `stats`, `pendingClaim`, `phoneMaskedOwn`, `verification: "SMS"`, `entryFeeAcknowledged`,
    `unreadNotifications`.
  - The ledger: the sign-up's ETB 1,000 `TEST_CREDIT` (group TOPUP, a `DEMO-` reference), with the balance agreeing.
- **`GET /drops/by-code/{code}`**: case-insensitive, with or without `DR-`; 404 NOT_FOUND otherwise. `useDropId()`
  (F21) resolves a `?code=` through it, so today's pages open by code too.
- **The join** (area `join`): optional body `{acknowledgeNonRefundable: true}`; 409 ENTRY_FEE_ACK_REQUIRED until the
  account has acknowledged once (then `Me.entryFeeAcknowledged` is true); the check order of Appendix A4: FLAG_OFF →
  JOIN_CLOSED → ON_BREAK / EXCLUDED → ENTRY_FEE_ACK_REQUIRED → INSUFFICIENT_FUNDS → LIMIT_REACHED_DAILY / _MONTHLY,
  with ALREADY_JOINED and replays answering 200 first. Live mode sends the field only once the gate says B20 built it.
- **`GET /drops` paging** (`queries/drops.ts`, area `drops`): the list query for each `status` reads every page
  (`nextCursor` passed back as `cursor`, same `status`) so a caller can count and filter over the whole list (F26's
  Drops chips); MSW pages the list fixtures (pages of 20, as the contract says) and refuses a cursor from another
  status with 422 VALIDATION. F26 reads it and edits neither this file nor `areas/drops/`.
- **The bid log** (area `bids`): `order=asc|desc`, `beforeSeq` with desc, `afterSeq` with asc; mixing `afterSeq` with
  desc → 422 VALIDATION.
- **The sim:** fast mode gets five phases with kinds, every reset at least 10 s and never increasing, the last a LAST
  at 0:10; a "Postpone" step keeps the drop SCHEDULED, moves its start, sets `postponedFromStartAt` in the mock and
  sends WS `postponed` with the new `startAt`.
- **Today's phase components** (`packages/ui/src/phase/phases.ts`) accept a fifth phase and draw it as FINAL (name and
  colour) until F27 and F28 replace them: no new copy.

Out (do not build here):
- Any V2 screen; hiding telebirr login or top-ups on today's screens (V2 screens read `useConfig()` themselves).
- Handlers beyond the core loop: OTP and sign-up → F33; `/me/drops` and `/winners` → F26 (Home needs them first;
  F30 and F31 extend them); inbox → F32.
- Removing the hard stop from core-ts (F37).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `contract.test.ts`: every fixture and handler answer, the new fields and each `/config` scenario included, passes Ajv
   against 0.13.0.
2. `use-config.test.tsx`: the fallback while loading and on a 5xx; 60 s stale; a higher `minAppBuild` reloads once,
   and the same value again never reloads (fake reload); `rg zustand apps/miniapp/src/config` is empty.
3. `settings.test.tsx`, `limits.test.tsx`, `room-state.test.ts`, `join-sheets` tests: each hidden item is hidden with
   `saferPlay` off and shown with it on; `e2e/config.spec.ts` shows Settings both ways with `checkScreen()` in en and am.
4. `areas/join` tests: one test per step of the check order (each code wins over the next), ALREADY_JOINED first, the
   tick's 409 then 201 with the body, `entryFeeAcknowledged` after.
5. `areas/drops` and `areas/bids` tests: by-code in four spellings and a 404; desc pages with `beforeSeq`, and 422 on
   `afterSeq` + desc. `GET /drops` with more than 20 drops: the list query reads to the last page, no item twice, and
   a cursor from another status answers 422. `use-drop-id.test.ts`: a `?code=` link opens today's Detail (e2e).
6. A store test: the TEST_CREDIT row and the wallet balance agree.
7. `sim.test.ts`: the fast drop runs through all five phases to LAST and ends on the clock; a postponed drop stays
   SCHEDULED with the new start and today's waiting room counts down to it (e2e).
8. `pnpm verify` passes.

## Notes
- **The owner, 26 Nov 2026 (plan §2 speed-up):** F25 adds a real-backend smoke e2e: drop-backend running locally
  (`make dev` in `../drop-backend`), the mini-app with `NEXT_PUBLIC_API_MODE=live`, through phone login with demo money,
  the drop list, join and bid. It documents how to run it so each later screen task runs its own flow the same way.
- `APP_BUILD` vs `minAppBuild` (**the owner, 27 Nov 2026**): `APP_BUILD` is a hand-raised integer starting at 1, in one
  place in the code (`apps/miniapp/src/config/app-build.ts`), raised by hand only when a release must force old copies
  to reload; drop-backend's `minAppBuild` uses the same numbers.
- **Split at the plan gate (27 Nov 2026, past ~4 h):** F25 keeps `/config`, the fixtures, by-code and the smoke;
  [F25a](../F25a/spec.md) takes safer-play hiding and the join's tick and order (AC 3, 4); [F25b](../F25b/spec.md)
  takes paging, the bid log and the sim (AC 5's rest, AC 7).
- Plan §3 lists only F23 and F28 for `apps/miniapp/src/lib/live-demo/*`; this task edits `sim.ts` too (lane B, after
  F23, before F28), so the PM never pairs it with F28.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md.
