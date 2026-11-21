---
id: F03b
title: "Split from F03: live-room kit"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F03a]
frames: ["DesignSystem", "DesignSystem2"]
touches_money: true # true → money-reviewer (BidButton fee, SpendBar spent / max, today vs limit)
touches_live: true # true → live-clock-reviewer (ClockCapsule, useNow, bid lock)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (FeedRow shows phoneMask or "number hidden")
---
# F03b — live-room kit

**Design frames:** DesignSystem, DesignSystem2 (export them first if possible)  
**Depends on:** F03a (tokens, harness, `useNow`, `Button`)  
**Read first:** CLAUDE.md, docs/tasks/F03/plan.md, docs/design/design-spec.md §2–§3 and §5, docs/tdd.md §6.3/§9,
packages/core-ts/README.md (`remainingMs`, `formatCountdown`, `serverNowMs`)

## Goal
The pieces of the live room's pinned bottom bar and feed, in every state of design-spec §3/§5, so F06 only wires
`useLiveDrop` into them: a clock that can't drift from the server, a bid button that can't fire twice and always
shows its price, and status lines that say where the user stands.

## Scope
- `ClockCapsule` takes `deadlineAt` + `serverOffsetMs` (+ a paused server time) and renders `m:ss` with core-ts
  `remainingMs` + `formatCountdown`, driven by the shared `useNow(250)`; live (indigo, phase ring), final ≤ 10 s (red,
  pink ring, pulse 1 → 1.06 each second, none under reduced motion), offline / ended (grey); `role="timer"`,
  `aria-live="off"`.
- `PhaseBar` (4 segments, current wider, past 40 %, offline grey), `PhaseBadge` ("Hot · 1:00").
- `BidButton`: ready, back, sending (`aria-busy`, locked), leading, topup, allused, daily, off, ended, practice —
  the fee on the button from props in santim; a second tap before the state changes does nothing.
- `StatusLine` (outbid, leading, neutral, offline), `SpendBar` (bids left, spent / max from props, amber at max,
  today vs limit at ≥ 80 % amber / 100 % red, integer comparisons), `FeedRow` (initial, handle, "(you)",
  `phoneMask` or "Verified telebirr user · number hidden", `#seq`, "6 s ago"), `LeaderRow` (green when it's you).
- Haptics helper: one short pulse (bid placed), two (outbid), only where `navigator.vibrate` exists.

Out: wiring to `useLiveDrop` and the live room (F06); the practice engine (F08).

## Acceptance criteria
1. Storybook shows every state above in am and en (coverage test), with a screenshot of each.
2. axe: zero violations on every story in am and en.
3. Every touch target ≥ 48 × 48 px; Amharic text ≥ 13 px, body line-height ≥ 1.5.
4. ClockCapsule shows the server's remaining time (offset applied, `0:00` only at the deadline) from one shared
   ticker; the final pulse is off under reduced motion.
5. BidButton shows `ETB x` on every chargeable state, `aria-busy` while sending, and can't call `onBid` twice.
6. SpendBar and StatusLine show amounts from santim props only; FeedRow never shows a number the API didn't mask.

## Notes
Split from F03 on 20 Nov 2026 (`docs/tasks/F03/plan.md`, Sub-tasks). Open for its plan gate: the final ring's pink
and the grey of the disabled states (design-spec gives no value; the DesignSystem boards do); "All 10 bids used"
has a literal 10 while the ladder length comes from the API (core-ts `LADDER_RULES.maxBids` is 10).

From F03a's review (20 Nov 2026), to settle at this task's plan gate:
- `useNow`'s server snapshot is `0` (a clock in static HTML would read `489900:00:00`): return `null` and have
  `ClockCapsule` render a placeholder, or keep `0` with the "client data only" rule (live-clock L2).
- One subscription per feed row at 250 ms re-renders 4×/s for a "6 s ago" that changes once a second: read
  `useNow(1000)` or a seconds-derived snapshot, or pass one `now` down from the feed (perf P2).
- `text-clock` sets size, weight and tracking only: `ClockCapsule` adds `tabular-nums` (design-match D8).
- The "send or show 0:00" decision on tap recomputes `remainingMs` from a fresh `Date.now()`, not the last tick.
- `--c-offline` is for the clock, icons and bars only (3.3:1 on white): offline *text* in `StatusLine` is `text-2`.
