# F25 — plan

**Auto-approved** (chain + lane mode, lane B; the owner's answers of 27 Nov 2026 given up front by the PM).

## Understanding
The app reads `GET /config` at boot to know what phase 1 shows (phone login, demo money, no top-ups, no safer play),
holds old builds out with `minAppBuild`, and the fake server carries the 0.13 fields every V2 core-loop screen needs
(drop codes and categories, five phases with kinds, the result's winning bid, Me's stats and onboarding, the sign-up
credit in the ledger), so screens are built against the right shapes. A `?code=` link opens a drop. A real-backend
smoke e2e checks the live app against drop-backend running locally, documented so every later screen task runs its
own flow the same way.

## Doc conflicts and decisions
- **D1 — `APP_BUILD` (the owner, 27 Nov 2026):** a hand-raised integer starting at 1, in one place
  (`apps/miniapp/src/config/app-build.ts`), raised by hand only when a release must force old copies to reload;
  drop-backend's `minAppBuild` uses the same numbers. In the spec's Notes and the report.
- **D2 — the smoke (the owner, 27 Nov 2026; superseded by D10 after the 0.13.5 sync):** drop-backend's `make dev` (Docker), the mini-app's live build. On
  0.13.4 it covers `/config` (`otpLogin` true), phone sign-up and login with the OTP from drop-backend's SMS sink
  (`http://127.0.0.1:9091/messages`), and the drop list. A new account starts at ETB 0 until B16a: the join and bid
  steps are written behind a skip naming B16a; no faked balance. Out of `pnpm verify` (it needs the backend); a
  `pnpm smoke` command and a README section; run once here, output in the report.
- **D3 — split (past ~4 h, the owner's line):** F25 keeps `/config` (MSW, `useConfig`, `ConfigGate`), the fixtures
  and today's phase components accepting a fifth phase, by-code links, and the smoke. **F25a** (new spec): safer-play
  hiding with the mocks' FLAG_OFF, and the join's tick and check order (both money paths). **F25b** (new spec):
  `GET /drops` paging, the bid log's order, the sim's five phases and postpone. Each part keeps `main` green.
- **D4 — five phases in the fixtures:** `defaultDrop` and the Galaxy drop carry the five defaults (LAST 0:10 from 60
  min, the contract's `Phase.kind` text); today's `PhaseBadge`/`PhaseBar` draw a fifth phase as FINAL (name, colour),
  no new copy, until F27/F28.
- **D5 — lane A's F24b** builds the AppShell (its slot in `providers.tsx`); F25 fills only `ConfigGate`
  (`apps/miniapp/src/config/**`), no shared file.

- **D6 — the ETB 1,000 sign-up credit (Phase 2):** the design's sample story keeps Selam_42's ETB 85 (14 files, the
  V1 screens and their screenshots read it). A new phone account is its own fixture, `createDemoAccount()` in
  `areas/wallet/fixtures.ts`: one `TEST_CREDIT` row of ETB 1,000 (group TOPUP, `DEMO-7K2Q9A`, the label from
  drop-backend's own label, "Demo money") and the balance it makes; a test or screen that shows a new account sets
  `db.wallet` and `db.ledger` from it (F33's sign-up screens, F30's history). Every ledger row gets its `group`; drop
  rows also get `dropCode`, `productName`, `bidNumber` and the `DRP-…-E` / `DRP-…-B04` reference.
- **D7 — fixture codes (Phase 2):** F23's `dropCode()` read the uuid's first 25 bits, which every fixture id shares
  (`d0000000-…`), so all six drops had one code (found by the by-code e2e opening Galaxy for the TV's code). It reads
  the last 25 bits now; a test checks every sample drop's code is its own.
- **D8 — by-code in live mode:** the contract marks it B19 (not built), so live mode's gate refuses it before any
  request and a `?code=` reads as not available there until B19; the mocks answer it. `useV1DropId()` suspends while
  a code resolves (the V1 pages' `<Suspense>` shows their loading state, never a flash of "not available").
- **D9 — `/config` in the live-build spec:** `ConfigGate` reads `/config` at boot, so `e2e/live-build.spec.ts`
  answers it as a phase-1 backend would (`defaultConfig()`), the way it already answers `/drops`.
- **D10 — the smoke runs through the API for sign-up, login and join** (the V2 phone-login and join screens are F33
  and F27): the app's part is `/config` across CORS and Home's list. After 0.13.5 (the PM, 27 Nov 2026) it checks the
  ETB 1,000 of demo money and joins the seeded drop; the bid is skipped naming B20 (no drop a new account can bid in
  during a run: joining closes at the start before B20, and an admin drop starts 30 minutes ahead at the earliest). The spec is `e2e/live-backend.smoke.ts` (not `.spec.ts`, so the default
  config never runs it) with `playwright.smoke.config.ts`, served on the static port + 8.

## Design
- MSW `GET /config` (area `config`): the phase-1 default (F23's), five default phases, served from `db.config` state
  (built in Phase 2 instead of named `config:<flag>` scenarios, which answer only error codes in this mock): a node
  test sets `mock.db.config.flags.*`, `money.demo`, `minAppBuild`; a browser preset for e2e is F25a's (its spec).
- `configQuery(api)` (`queries/config.ts`, key `["config"]`, 60 s stale, public: no token) → `useConfig()`
  (`config/use-config.ts`): the answer, else the bundled `config/fallback.ts` (same phase-1 flags and `money.demo`).
- `ConfigGate`: runs the query; `minAppBuild > APP_BUILD` → `location.reload()` once; the value it reloaded for is kept
  in `sessionStorage` (`drop.config.reloadedFor`), so the same value never reloads again.
- Fixtures: `DropSummary.code` (stable `DR-XXXXX` per fixture), `joinOpen`, `postponedFromStartAt`, `product.category`,
  `imageSmall`, `imageMedium`, `referencePriceSantim`; `DropResult.code`, `endedAt`, `winningBid`, `bidderCount`,
  `winnerBidsUsed`, `winnerSpentSantim`; `Me.onboarding`, `stats`, `pendingClaim`, `phoneMaskedOwn`,
  `verification: "SMS"`, `entryFeeAcknowledged`, `unreadNotifications`; the ledger's ETB 1,000 `TEST_CREDIT` (group TOPUP,
  `DEMO-` reference) with the balance agreeing.
- By-code: `GET /drops/by-code/{code}` case-insensitive, with or without `DR-`, 404 otherwise; `useDropId()` resolves
  `?code=` through `dropByCodeQuery` (the V1 pages open by code).

## Screens and states
No screen changes (the phase components' fifth phase looks like FINAL; checked by unit tests).

## Files
`packages/api/src/mocks/areas/{config,drops,me,wallet,join}/**`, `packages/api/src/queries/{config,drops}.ts`,
`apps/miniapp/src/config/**`, `apps/miniapp/src/lib/use-drop-id.ts` (+ test), `packages/ui/src/phase/**`,
`e2e/smoke-live.spec.ts`, `playwright.config.ts`'s project list is F20a's: the smoke gets its own config
(`playwright.smoke.config.ts`) and `pnpm smoke` in root `package.json` (plan §3 gives root scripts to F20a: listed
here for the PM), a README section. `docs/tasks/F25{,a,b}/**`.

**Outside `owns`, found in Phase 2:** `packages/api/src/mocks/fixtures.test.ts` (the Galaxy drop's phases are now
the golden four plus LAST, no hard stop), `packages/api/src/mocks/contract.test.ts` and `packages/api/src/queries.test.ts`
(tests for the new fields, keys and scenarios), `e2e/live-build.spec.ts` (D9), `packages/api/src/mocks/areas/auth/operations.ts` (0.13.5: sign-up's 409 FLAG_OFF), the sync's own files
(`contracts/**`, `schema.d.ts`, `ws-types.ts`, `implemented.gen.ts`: `contracts: sync 0.13.5`, the PM's order),
`packages/ui/src/clock-capsule/ClockCapsule.test.tsx` (index 4 is a phase now: the refused index is 5, and index 4
rings as Final), `e2e/session.spec.ts` (its exact boot log now has ConfigGate's public `GET /config`: checked apart, unauthenticated),
`e2e/drop-code.spec.ts` (new: the
`?code=` e2e), `e2e/live-backend.smoke.ts` and `playwright.smoke.config.ts` (new, D10), root `package.json` (`smoke`,
F20a's scripts), `README.md` (the smoke's section).

## Acceptance criteria → tests (F25's part)
| AC | Test | Proves |
|---|---|---|
| 1 | `contract.test.ts` | the new fixture fields and each `/config` scenario pass Ajv |
| 2 | `use-config.test.tsx` | fallback while loading and on 5xx; 60 s stale; reload once for a higher `minAppBuild`, never twice; no zustand |
| 5 (by-code) | `contract.test.ts` › by-code finds the drop (4 spellings) / is 404; `queries/drops.test.ts` › normalizeDropCode, dropByCodeQuery; `use-drop-id.test.ts`; `e2e/drop-code.spec.ts` | four spellings and a 404; a `?code=` opens today's Detail |
| 6 | `contract.test.ts` › a new phone account: the ETB 1,000 TEST_CREDIT row validates and the balance agrees | TEST_CREDIT and the balance agree |
| 8 | `pnpm verify` | under the lock |
| smoke | `pnpm smoke` (`e2e/live-backend.smoke.ts`) | run once, output in report.md |
AC 3, 4 → F25a; AC 5's paging/bid log and AC 7 → F25b.

## Risks
Security: `/config` is public and drives what the app shows; a reload loop (guarded by the tab store). Money: the
ledger's credit row must agree with the balance. Live: five phases in fixtures vs today's four-phase components (D4).

## Out of scope
F25a's and F25b's items; V2 screens; OTP and sign-up screens (F33).

## Sub-tasks
F25a, F25b (D3), specs written here.
