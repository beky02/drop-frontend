---
id: F08
title: "Results + Practice drop"
status: done # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F06a, F06b]
frames: ["D1–D4", "A5a–c"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: false # true → security-reviewer
---
# F08 — Results + Practice drop

> **Split on 23 Nov 2026** at its plan into [F08a](../F08a/spec.md) (the result screen, D1–D4, first) and
> [F08b](../F08b/spec.md) (the practice drop, A5a–c). This spec stays the source of both; it is done when both are.

**Design frames:** D1–D4, A5a–c  
**Depends on:** F06a, F06b (narrowed from F06 on 23 Nov 2026: F06c waits for the deferred top-up)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/drop/result?id=` with `GET /drops/{id}/result`: D1 won (restrained confetti, reduced-motion safe) → `/claim`; D2 lost (winner, mine, total bids, bid log link, next drop); D3 cancelled (reason + refunded incl. entry); D4 no winner.
- `packages/practice`: local engine using `core-ts` (`newDeadline`, phases shortened to 60 s reset), 3–6 labelled bots with randomised but bounded timing, user bids free; reuses the LiveRoom UI in `practice` mode with the purple banner and "Practice bot" labels; A5a intro sheet; A5c result.

## Acceptance criteria
1. Practice works with the network disabled.
2. Lint proves `packages/practice` imports neither `api` nor `live`.
3. D1–D4 match frames (am/en).
