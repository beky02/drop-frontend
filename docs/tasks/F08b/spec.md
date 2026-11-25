---
id: F08b
title: "Split from F08: the practice drop (A5a–c)"
status: superseded # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F06a, F06b, F06f]
frames: ["A5a–c"]
touches_money: false # true → money-reviewer (nothing is charged; the room's money states must never show)
touches_live: true # true → live-clock-reviewer (the practice engine, its clock and phases, the room in practice mode)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper (practice calls no API)
touches_security: false # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** superseded by F35 (V2 practice); docs/v2/plan.md §1.

# F08b — The practice drop

**Design frames:** A5a–c (`LiveRoom.dc.html`'s `view` prop when exported; design-spec §4 and §5 until then)  
**Depends on:** F06a, F06b, F06f (the live room it reuses, after its polish)  
**Read first:** CLAUDE.md (rule 6), docs/design/design-spec.md §4/§5, docs/tdd.md §0 row 3 and §9 (Practice drop),
ADR-F04, `packages/core-ts/README.md`, `docs/tasks/F08/spec.md` (the parent)

## Goal
Anyone can try a drop with no money and no prize on `/practice`: the same rules, the same live room, bots bidding
against them, all on the phone and with no network.

## Scope
- `packages/practice`: a local engine on `core-ts` (`newDeadline`, `phaseIndex`, `nextPhaseAt`; phases shortened to
  a 1:00 reset), 3–6 labelled bots (`Bot_1`…, "Practice bot") with randomised but bounded timing, the user's bids free.
- The LiveRoom UI in practice mode: the purple banner, "Practice bot" labels, `BidButton` `practice`, no money states.
- A5a intro sheet (no entry fee · no real prize · same rules) → the room → A5c practice result.
- Entry points that already exist: G2's "Try a practice drop".

Out (do not build here):
- The result screen for real drops: [F08a](../F08a/spec.md).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Practice works with the network disabled (the parent's AC 1).
2. Lint proves `packages/practice` imports neither `api` nor `live` (the parent's AC 2).
3. A5a–c match design-spec in am and en at 360 × 800.

## Notes
Deferred to a later phase on 24 Nov 2026 at the user's request (after F09); not started.
Split from F08 on 23 Nov 2026 at F08's plan. The backlog's "settle the live-room polish first" is done (F06f).
