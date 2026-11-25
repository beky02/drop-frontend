---
id: F06c
title: "Split from F06: C9a's top-up (F7 moved to F06i)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06b, F07b]
frames: ["C9a"] # LiveRoom.dc.html views
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: false # true → security-reviewer
---
# F06c — C9a's top-up and F7's reality check

**Design frames:** C9a, F7  
**Depends on:** F06b, F07b (the top-up sheet)  
**Read first:** CLAUDE.md, design-spec §5, §8.6, PRD §7.2 (reality check), `docs/tasks/F06/plan.md`

## Goal
A user short of the next fee tops up from the room without leaving it and comes back to bid; after three lost drops
over ETB 100 the server's reality check is shown.

## Scope
- C9a quick top-up chips and the button open F07's top-up sheet; the room comes back after telebirr; hidden in phase
  4 (design-spec §8.6). Amount: the shortfall rounded up to a preset, at most what the wallet allows.
- F7 reality-check sheet when the server flags it: no field in contract 0.5.0 (nor drop-backend 0.9.1) — write the
  contract request first (`/contract-request`), build when it lands.

## Acceptance criteria
1. C9a's chips and button open the top-up sheet with the chosen amount; after a credited top-up the room shows the
   new balance from the server and the bid button is ready.
2. No chips in phase 4: "Top-ups are paused in the final phase".
3. ~~F7 shows when the server's flag says so (after the contract request lands), in am and en.~~ Moved to
   [F06i](../F06i/spec.md) at the plan gate (25 Nov 2026): contract request 015 hasn't landed.

## Notes
Split from F06 at its plan gate (23 Nov 2026). Later the same day it left F06 (now done) for the deferred money
path: it runs after F07b. Its F7 contract request is written ahead of it:
[015](../../contract-requests/015-reality-check-flag.md).

**Plan gate, 25 Nov 2026:** F7 and AC 3 moved to [F06i](../F06i/spec.md) (blocked on request 015). Also taken: the
live client's lost re-sub (F07b review L2) and the demo drop's balance after a top-up. No contract sync.
