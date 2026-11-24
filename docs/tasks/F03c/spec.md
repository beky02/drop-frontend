---
id: F03c
title: "Split from F03: navigation, cards, rows and edge states"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F03a]
frames: ["DesignSystem", "DesignSystem2", "G1", "G2", "G3", "G4", "G5", "G6", "G7"]
touches_money: true # true → money-reviewer (DropCard fee, LedgerRow amounts, G4 amount)
touches_live: false # true → live-clock-reviewer (G6 counts down with useNow: reviewed if the diff touches it)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (G7 shows a phone number)
---
# F03c — navigation, cards, rows and edge states

> **Changed (24 Nov 2026):** joining stays open while a drop is live ([ADR-F10](../../decisions/ADR-F10-join-while-live.md)); [F14](../F14/spec.md) replaces the "joining closed → watch only" behaviour below once contract request 019 lands. Kept as history.

**Design frames:** DesignSystem, DesignSystem2, States (G1–G7) — export them first if possible  
**Depends on:** F03a (tokens, harness, `useNow`, `Button`, `Sheet`)  
**Read first:** CLAUDE.md, docs/tasks/F03/plan.md, docs/design/design-spec.md §2–§4, §6 and §8

## Goal
Home, Wallet, Claim and every edge state can be composed from tested parts: the tabs and bottom nav, the drop card
with its price on the button, ledger rows with signed amounts, the claim stepper, and one `States` component for
G1–G7.

## Scope
- `Tabs` (segmented; WAI-ARIA tabs with arrow keys), `BottomNav` (floating; Drops · Wallet · Settings; active
  indigo pill with label; `aria-current`; links injected so `packages/ui` doesn't import Next).
- `DropCard`: image well + time badge, name, "2,140 joined", button "Join · ETB 10" / "Join · Free" (entry 0,
  design-spec §8.5) / "Enter live" / "Joined".
- `LedgerRow` (label, `−ETB 8` / `+ETB 100`), `Stepper` (done / current / to do, `aria-current="step"`).
- `States`: G1 skeleton (no shimmer under reduced motion), G2 empty (+ "Turn on drop alerts", "Try a practice
  drop"), G3 offline, G4 payment failed (in a `Sheet`), G5 joining closed, G6 on a break (countdown to `breakUntil`
  with `useNow` + core-ts), G7 couldn't reach you — every button as a callback prop.

Out: the screens that use them (F04, F07, F09, F10).

## Acceptance criteria
1. Storybook shows every state above in am and en (coverage test), with a screenshot of each.
2. axe: zero violations on every story in am and en.
3. Every touch target ≥ 48 × 48 px; Amharic text ≥ 13 px, body line-height ≥ 1.5.
4. DropCard and LedgerRow show amounts from santim props only (`ETB 10`, `Join · Free` when the entry is 0,
   `−ETB 8`, `+ETB 100`); G6 counts down from `breakUntil` with the shared ticker.
5. G7 shows only the phone string it is given (the caller passes the user's own masked number, CLAUDE.md rule 9).

## Notes
Split from F03 on 20 Nov 2026 (`docs/tasks/F03/plan.md`, Sub-tasks). Open for its plan gate: G5 has no title
string yet; the DropCard "Joined" button has no key (`detail.joinedLabel` is the stat label); G6's "{duration}"
needs the break's length, which `/me` may not carry (only `breakUntil`).
