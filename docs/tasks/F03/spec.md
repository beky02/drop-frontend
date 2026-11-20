---
id: F03
title: "UI kit from the design system"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01]
frames: ["DesignSystem", "DesignSystem2"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: false # true → security-reviewer
---
# F03 — UI kit from the design system

**Design frames:** DesignSystem, DesignSystem2  
**Depends on:** F01  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `packages/ui/tokens.css` from design-spec §2 + Tailwind v4 `@theme` mapping; font stacks.
- Components from design-spec §3 with **every listed state**, each with a Storybook story and a Vitest/Testing Library test for behaviour (e.g. `BidButton` disabled reasons, `aria-busy` while sending; `ClockCapsule` final pulse disabled under reduced motion).
- `ClockCapsule` takes `deadlineAt` + `serverOffsetMs` and renders `m:ss` (uses `core-ts`), not its own timer logic per instance — one shared `useNow(250ms)` ticker.
- Haptics helper (`navigator.vibrate` when available).

## Acceptance criteria
1. Storybook shows every component state; screenshots match the design-system boards.
2. axe: zero violations on all stories.
3. All buttons ≥ 48 px; Amharic text styles ≥ 13 px.
