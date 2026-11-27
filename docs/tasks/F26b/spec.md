---
id: F26b
title: "The Drops tab (V2Drops)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F26a, F25]
lane: A
backend: [B19, B21]
owns:
  - apps/miniapp/app/drops/page.tsx
  - apps/miniapp/src/features/drops/**
  - apps/miniapp/src/routes.ts # the `/drops` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drops` row only
  - packages/i18n/src/messages/drops/*
  - e2e/drops.spec.ts
  - packages/ui/src/kit/filter-chips/** # the 48 px target is the button's own box (checkScreen measures it, not a pseudo-element)
  - packages/ui/src/kit/drop-card/** # the CTA's padding on the circle's side only: the Amharic label on one line (review D2)
  - docs/tasks/F26b/**
frames: ["V2Drops"]
touches_money: true # `drops.sub`'s fee, the CTAs
touches_live: true # the shared live cards
touches_ui: true
touches_api: false
touches_security: false
---
# F26b — the Drops tab

**Split from F26** (27 Nov 2026). Starts right after F26a merges, in the same lane-A session. Read F26's spec first:
its G1 Drops scope stands; this spec narrows it.

## Scope
- F26's G1 Drops scope, all of it, on F26a's shared card pieces in `features/drops/`.
- The FilterChips one-line check (no wrap, scrolls sideways) at 360 px in am and en, with one chip height in both
  languages (F04 D6, chip half).

## Acceptance criteria
F26's AC 7–8, and AC 9 for `/drops`.
