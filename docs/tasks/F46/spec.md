---
id: F46
title: "Sync contracts 0.13.27 and 0.13.28 (drop-backend B22f, B26b part 1): the inbox's two rows and the phase names on real drops"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F43 (the PM, 30 Nov 2026); the only lane syncing
depends_on: [F43] # the lane's order only; drop-backend main b85a3b8 serves 0.13.28
backend: [B22f, B26b]
frames: ["V2Live", "V2Home", "V2Detail", "V2HowItWorks"]
touches_money: false
touches_live: true
touches_ui: true # the phase word on real drops (no new copy)
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/mocks/** # a `kind` on every phase; the marks
  - packages/live/src/testing/** # samples and fake-server scripts: a `kind` on every phase
  - apps/miniapp/src/features/{live,drops,drop,how,wait}/** # the phase word from `kind` only; null and missing alike
  - packages/ui/src/phase/** # index-based names stay V1-only, never fed a null
  - apps/admin/** # compile only: `AdminPhase` is the create request's type (the admin app stays on hold)
  - docs/tasks/F46/**
---
# F46 — Sync 0.13.27 and 0.13.28: the inbox's two rows and the phase names on real drops

**Read first:** drop-backend's CHANGELOG 0.13.27 (B22f) and 0.13.28 (B26b part 1); `features/live/components/
phase-line.tsx` (`phaseKindOf`), `features/drops/live-clock.tsx` (`cardPhase`), `packages/ui/src/phase/phases.ts`
(`PHASE_NAMES`, `assertPhase`: V1's PhaseBadge only); F45's spec (the inbox rows on the real server: lane B, no sync).

## Goal
Integration first (the owner, 30 Nov 2026). Two drop-backend contracts landed while the lanes worked, and
`pnpm contract:sync` takes drop-backend's main as it is, so one sync brings both:
- **0.13.27 (B22f):** the inbox's CLAIM_UPDATE and DEMO_CREDIT rows are served (the renderer already draws them; F45
  proves them on the real server). The marks table keeps only DROP_POSTPONED (B25).
- **0.13.28 (B26b part 1):** real drops carry their phase names. `kind` is required and nullable on `DropDetail.phases[]`
  (openapi `Phase`), the WS snapshot's `phases[]` and the lobby's `phase` (`lobby`, `lobby.tick`). Values WARMUP,
  HEATING, HOT, FINAL, LAST, in order, each at most once, the last FINAL or LAST. **null only for a 6–8-phase drop**
  (every phase of it, until B26c caps admin create at five). During a deploy a phase may come without `kind`: treat a
  missing `kind` like null. Today a real drop shows only the reset clause ("each bid puts the clock back to 1:00"):
  no "Hot", no red "Last call" (the owner added B26b for this).

## Scope
1. `pnpm contract:sync` (drop-backend main b85a3b8, 0.13.28); the generated `schema.d.ts` and `ws-types.ts`.
2. The phase word and the FINAL/LAST red come from `kind` only, never the index or the reset, in the room, Home's and
   Drops' live cards, the lobby on Detail, and the waiting room's `phase.soon` banner. A null or missing `kind`:
   **no phase word, the reset clause alone (today's behaviour; no new copy)**. If a phase number seems needed, draft the
   line for the owner through the PM; don't ship it.
3. Never feed a null `kind` or a sixth phase to `assertPhase` / `PHASE_NAMES` (V1's PhaseBadge, unrouted). V2 code
   doesn't import them; a test keeps it so.
4. Mocks, fixtures, the fake server's samples: a `kind` on every phase (the five `GET /config`'s `defaultDrop` gives);
   one sample with a 6-phase drop and `kind: null` everywhere, and one phase missing `kind`, each drawn with no phase
   word in en and am (`checkScreen()`).
5. `apps/admin` compiles with the create request's new type name (`AdminPhase`); nothing else there (on hold).

Out: the inbox rows' smoke (F45); the room over wss on the real server (F44: it shows the phase word there); B26c (admin
create with kinds, held with the admin console); speed work; copy changes.

## Acceptance criteria
1. `contracts/VERSION` 0.13.28; `pnpm contract:sync --check` clean; `pnpm check` green (admin included).
2. A test per place (room, card, Detail's lobby, the waiting room's banner) that the word comes from `kind` (a drop whose
   kinds don't follow the index shows the kind's word) and that null or missing shows none; each seen failing first.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, live-clock, quality, spec, design-match.

## Notes
- Size S–M (~1.5 h). F45 (lane B) runs beside it without syncing; F44 follows both.
