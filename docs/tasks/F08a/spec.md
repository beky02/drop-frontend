---
id: F08a
title: "Split from F08: the result screen (D1–D4)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06a, F06b]
frames: ["D1–D4"]
touches_money: true # true → money-reviewer (spent and refunded amounts, the claim entry)
touches_live: false # true → live-clock-reviewer (no socket, no clock: the result is read over REST)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /drops/{id}/result, a new query key)
touches_security: true # true → security-reviewer (a user-scoped query key and a spectator read; set at review)
---
# F08a — The result screen

**Design frames:** D1–D4 (not exported: design-spec §4 and PRD S5 are the reference)  
**Depends on:** F06a, F06b (the live room that hands over to the result)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §1/§4/§8, PRD §4.5–4.6 and §5.2 D / §5.3 S5, docs/tdd.md §0/§9,
contracts/ operations: `GET /drops/{dropId}/result`, `GET /drops/{dropId}`, `GET /drops?status=upcoming`;
`docs/tasks/F08/spec.md` (the parent)

## Goal
When a drop ends, the user sees on `/drop/result?id=` what happened, from the server's word only: they won (and can
claim the prize), someone else won (with what the user spent and the next drop), the drop was cancelled (with the
reason and what came back to their balance), or nobody bid. The live room, the waiting room, Detail and Home's
Results tab already link here.

## Scope
- `/drop/result?id=` with `GET /drops/{id}/result` (and `GET /drops/{id}` for the product):
  - **D1 won** (`mine.won`): restrained confetti, none under `prefers-reduced-motion`; "Claim my prize" → `/claim?id=`
    (F09 builds the claim).
  - **D2 lost**: the winner, the user's bids and spend (`mine`), total bids, the next drop card.
  - **D3 cancelled**: the reason and the refunded amount (`refundedSantim`, entry included); POSTPONED as its variant.
  - **D4 no winner.**
  - A result that isn't final yet, offline (G3), not found, loading (G1).
- A `resultQuery` in `packages/api/src/queries.ts` (spectator read without a token).

Out (do not build here):
- The practice drop: [F08b](../F08b/spec.md).
- The claim screens (E1–E3, G7): F09.
- The share card (PRD S5, optional) and F7's reality check (F06c).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Each final status shows its screen: won → D1 with "Claim my prize" to `/claim?id=`; lost → D2 with the winner, the
   user's bids and spend, total bids and the next upcoming drop; CANCELLED → D3 with the reason and the refund;
   POSTPONED → D3's variant; NO_WINNER → D4.
2. "You won" and the claim entry come only from the server's `mine.won`, never from comparing handles.
3. Every amount is the API's santim through `formatEtb()`; no amount line shows when the API sends none.
4. The celebration plays once and not at all under `prefers-reduced-motion`.
5. A result that isn't final yet says so and is fetched again until it is.
6. D1–D4 match design-spec in am and en at 360 × 800 (the parent's AC 3).

## Notes
Split from F08 on 23 Nov 2026 at its plan (F08 covers two unrelated areas: the result read and the offline practice
engine). Plan: [`plan.md`](plan.md).
