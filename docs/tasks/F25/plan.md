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
- **D2 — the smoke (the owner, 27 Nov 2026):** drop-backend's `make dev` (Docker), the mini-app's live build. On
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

## Design
- MSW `GET /config` (area `config`): the phase-1 default (F23's), five default phases; scenarios `config:<flag>`
  (each flag on/off), `config:demoOff`, `config:minAppBuild` (2).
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

## Acceptance criteria → tests (F25's part)
| AC | Test | Proves |
|---|---|---|
| 1 | `contract.test.ts` | the new fixture fields and each `/config` scenario pass Ajv |
| 2 | `use-config.test.tsx` | fallback while loading and on 5xx; 60 s stale; reload once for a higher `minAppBuild`, never twice; no zustand |
| 5 (by-code) | `areas/drops` tests; `use-drop-id.test.ts` | four spellings and a 404; a `?code=` resolves |
| 6 | a wallet store test | TEST_CREDIT and the balance agree |
| 8 | `pnpm verify` | under the lock |
| smoke | `pnpm smoke` | run once, output in report.md |
AC 3, 4 → F25a; AC 5's paging/bid log and AC 7 → F25b.

## Risks
Security: `/config` is public and drives what the app shows; a reload loop (guarded by the tab store). Money: the
ledger's credit row must agree with the balance. Live: five phases in fixtures vs today's four-phase components (D4).

## Out of scope
F25a's and F25b's items; V2 screens; OTP and sign-up screens (F33).

## Sub-tasks
F25a, F25b (D3), specs written here.
