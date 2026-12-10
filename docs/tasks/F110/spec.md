---
id: F110
title: "The practice drop, phone and desktop (the owner's final design, 10 Dec 2026): phone row 13 and Desktop row 7"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F106 and F108
depends_on: [F108]
frames: ["Final · Practice · 1 watch a round", "Final · Practice · 2 who wins?", "Final · Practice · 3 free round", "Final · Practice · done", "Desktop · Practice ×4"]
touches_money: false # nothing is charged; the done page's real-drop facts are copy, not figures
touches_live: true # the practice clock and its phases (client-only engine)
touches_ui: true
touches_api: false # packages/practice is client-only (rule 6)
touches_security: false
owns:
  - docs/tasks/F110/**
  - apps/miniapp/src/features/practice/**
  - packages/practice/**
  - "packages/i18n/src/messages/practice/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/practice`, `/practice/quiz`, `/practice/live` and `/practice/done` only"
  - e2e/practice*.spec.ts
  - e2e/desktop-practice*.spec.ts
---
# F110 — The practice drop, phone and desktop

**Read first:** `docs/tasks/F110/design/` — `V3Practice.dc.html` (phone, `step` = watch | quiz | live | done) and
`DkPractice.dc.html` (desktop), the `FinPractice*` and `DeskPractice*` wrappers and PNGs (EN and Amharic); the canvas
note "Row 13 · Practice drop, Terms, Privacy"; today's `features/practice/` and `packages/practice`; CLAUDE.md rules 4 and
6 (`packages/practice` never imports `packages/api` or `packages/live`); design-spec §2.5 (the red clock).

## Goal
Restyle the four practice steps on the phone to row 13 and give them the desktop layout from Desktop row 7 at 1024 px
and wider, clearly labelled as practice.

## Scope
1. **Watch a round**, **Who wins?** and **Free round** as the boards: the PRACTICE chip and "Practice drop · no money,
   no prize" band; the clock (red only in the final phase), the phase line, Leading now, the free bid button ("Bid ·
   practice (free)", "N of M practice bids left · nothing charged"), Last bids with bots labelled "practice bot", the
   step bar, Leave.
2. **The clock rules** as today's engine and the note: 1:00 → 0:45 → 0:30 → 0:20 → 0:10, the end of a round back to
   0:10. If the engine differs, the note's rules win only where they match core-ts's golden cases.
3. **Done:** "You've got it!", the round's chips (bids, ETB 0, time), the "In a real drop" facts, **Practice again**.
4. **The starter drop stays parked** (the owner's call): the board's "Ready for a real drop? … starter drop ETB 5 … Join
   a starter drop · ETB 5" card isn't drawn. In its place, today's next step after practice (find a drop).
5. The own row in Last bids shows `Me.phoneMaskedOwn` only when signed in (rule 9); guests see the handle only.

## Acceptance criteria
1. Boards matched at 360 px and 1440/1280/1024 px, in en and am. `checkScreen()` passes.
2. `packages/practice` still imports only `core-ts`, `ui` and `i18n` (the boundaries lint).
3. Practice never touches a real drop or money (existing tests stay green).
4. Every route under the 300 kB gate; past it, stop and tell the PM.
5. **Gate:** `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the practice and desktop e2e, `pnpm size`.

## Decided (the PM, 10 Dec 2026)
- The starter drop stays parked; its card and price aren't drawn.
- New strings from the boards in en and am, the am copied literally. The "In a real drop" facts are approved copy only if
  they match today's How it works; otherwise ask the PM.

## Notes
- **Size:** L. **Reviewers:** spec-verifier, quality-reviewer, design-match, live-clock-reviewer.
- Playwright `--workers=2`, turbo `--concurrency=2`. Merge yourself into local main when green (never push).
