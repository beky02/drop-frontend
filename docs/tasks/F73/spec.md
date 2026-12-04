---
id: F73
title: "A small trim of /drop/live's first load: move what the live room doesn't need at first paint behind a dynamic import, so F62 has room under the 290 kB gate"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, beside F71 on lane A; no file of F71's or F62's (the PM, 4 Dec 2026)
depends_on: [F72]
frames: []
touches_money: false
touches_live: true # only if the live room's imports move; nothing about when anything fires changes
touches_ui: false # no screen changes: what moves must look and behave the same once loaded
touches_api: false
touches_security: false
owns:
  - docs/tasks/F73/**
  - the imports the plan names under apps/miniapp/src/features/** and apps/miniapp/src/app/drop/live/**
  - packages/i18n/** # only if the plan picks the inactive locale on demand
  - "never: apps/miniapp/src/lib/live.tsx, packages/live/src/** (F71's and F62's files)"
---
# F73 — A small trim of /drop/live's first load

**Read first:** BACKLOG §4 "Watch the bundle" (the 290 kB gate and why a trim now); `.size-limit.js` and
`scripts/first-load.mjs` (how a route's first load is measured); BACKLOG §4's bundle ideas: the inactive locale on demand
(`F10a P1`, ~6–7 kB gz on every route) and the live client's lazy load (`F05b P3`).

## Goal
`/drop/live` is at **289.52 kB of 290** with F71 and F72 together (F72 merged; F71 waits on lane A). F62 adds its
opt-in switch to the live room, so the next change crosses the gate. Find what `/drop/live`'s first load carries that it
doesn't need at first paint and load it later, without changing what anyone sees. This is a trim to stay under the gate,
not the owner's speed work (that waits: integration before performance).

## Scope
1. Measure first: list `/drop/live`'s first-load chunks and their biggest modules (a build's chunk list, or source maps).
   Put the top items with their gzipped sizes in `plan.md`.
2. Pick the smallest safe change that frees **at least 3 kB** on `/drop/live` (target ≤ 286.5 kB with F71 merged; any other
   route must not grow). Candidates: a sheet or panel the room opens only after a tap; the result or ended view; the inactive
   locale on demand (only if switching language still works offline-first: no blank strings, and a failed load keeps the
   current language and says so with existing copy).
3. Each moved import keeps its behaviour: a test proves the moved part still renders and works once loaded, and the
   `checkScreen()` screens still pass.
4. No new dependency. No change to `.size-limit.js`'s limit.

Out:
- F71's and F62's files (`lib/live.tsx`, `packages/live/src/**`). If the best saving is there, say so in `plan.md` and
  stop for the PM.
- Speed work beyond the gate (the Slow 3G budget).

## Acceptance criteria
1. `pnpm size` shows `/drop/live` at least 3 kB under its value before the task, and no route grew.
2. Nothing a user sees or does changes: the screens and e2e pass, and the moved parts have their own test.
3. `pnpm verify` green; after F71 merges, re-measured with F71 in (the second merge merges main in, as always).

## Notes
- Size S–M (~1–2 h). Reviewers: spec-verifier, quality-reviewer; live-clock-reviewer only if a live-room import moves.
- No smoke needed unless the change touches the API, live, money or session paths (the owner, 3 Dec 2026).
