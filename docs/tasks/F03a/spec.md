---
id: F03a
title: "Split from F03: tokens, Storybook harness and shared primitives"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01]
frames: ["DesignSystem"]
touches_money: true # true → money-reviewer (BalanceChip, AmountChips render santim)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: false # true → security-reviewer (the diff adds dev dependencies: reviewed anyway)
---
# F03a — tokens, Storybook harness and shared primitives

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** DesignSystem (not exported: design-spec §2–§3)  
**Depends on:** F01  
**Read first:** CLAUDE.md, docs/tasks/F03/spec.md, docs/tasks/F03/plan.md, docs/design/design-spec.md §1–§3,
docs/decisions/ADR-F06-tailwind-tokens.md, ADR-F07-system-ethiopic-font.md

## Goal
Every later screen styles itself from one token set and composes the same primitives, and every component state is
checked for accessibility, touch size and readable Amharic in both languages before a screen uses it.

## Scope
- `packages/ui/tokens.css` (design-spec §2) mapped by Tailwind v4 `@theme`; Tailwind's default palette removed;
  type, radii, elevation, motion; Amharic line-heights (CLAUDE.md rule 8).
- Icons; `useNow` (the one shared ticker); `useReducedMotion`.
- Storybook: am/en toolbar, every story checked by Playwright on the built Storybook (axe, 48 px targets, Amharic
  text) and screenshotted at 360 × 800; a Vitest coverage test of every state.
- `Button`, `BalanceChip`, `FreeBidsChip`, `TagChip`, `AmountChips`, `Switch`, `Sheet` + `SheetRows`, `Toast` +
  `ToastSlot`, `Banner` (phase, reconnecting, practice), each with stories for every state and behaviour tests.

Out (F03b, F03c): the live-room kit, navigation, cards, rows and edge states.

## Acceptance criteria
1. `tokens.css` holds every design-spec §2 token with its value, and the Tailwind theme has no colour but the tokens.
2. Storybook shows every state of the F03a components in am and en (coverage test), with a screenshot of each.
3. axe: zero violations on every story in am and en.
4. Every touch target ≥ 48 × 48 px; Amharic text ≥ 13 px with line-height ≥ 1.5 for text of 16 px and below.
5. Behaviour: a busy Button can't fire twice and keeps focus; a Sheet closes on Esc/scrim except while its primary is
   busy, and traps and returns focus; Switch shows the server's value while saving; AmountChips select one amount
   and show it as `ETB 100`; toasts sit in an always-mounted polite region; the phase banner times out after 3 s and
   doesn't slide under reduced motion; `useNow` runs one interval for all subscribers.

## Notes
Split from F03 on 20 Nov 2026 (`docs/tasks/F03/plan.md`, Sub-tasks). Built on branch `task/F03-ui-kit`.
