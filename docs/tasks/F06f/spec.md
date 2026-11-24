---
id: F06f
title: "Follow-up to F06: live-room polish before F08 reuses the room"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06b, F05g]
frames: ["C1", "C4–C11"] # LiveRoom.dc.html views
touches_money: true # true → money-reviewer (C1's price on the button)
touches_live: true # true → live-clock-reviewer (the bid hold, stopped screens)
touches_ui: true # true → design-match + a11y-i18n (Amharic layout)
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (a hand-over mid-bid)
---
# F06f — Live-room polish

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** C1, C4–C11  
**Depends on:** F06b (the bid and its `hold`), F05g (the stopped screens: 4409, not-found)  
**Read first:** CLAUDE.md rules 2 and 7, design-spec §5, `docs/tasks/F05g/report.md` (L2),
`docs/tasks/F06b/report.md` (SEC1, D4), `docs/tasks/F06d/report.md` (M2/L3), `docs/tasks/BACKLOG.md` §4 (Live room
polish)

## Goal
The live room is finished before F08 reuses it for practice: a bid's answer is never lost, the risky paths have tests,
and the room reads well in Amharic at 360 px.

## Scope
1. **L2 (`F05g L2`):** a 4409 or not-found while a bid is in flight replaces the room before its 201/409 toast.
   Honour F06b's `hold` before the stopped screens, so the user sees the bid's answer first. Test: fails before, passes
   after.
2. **SEC1 (`F06b SEC1`):** a test for a hand-over mid-bid: the answer goes to the tap's identity only, and a resend
   never goes out for the next one.
3. **C1's label (`F06d M2/L3`):** when the free bid C1 named stops being free under the user's finger, close C1 (or
   keep its label) so the button never shows a price the tap didn't agree to. Include the double tap from the bar's
   first bid onto C1's "Got it".
4. **Amharic layout (`F06b D4`, `F06d`):** the feed handle cut, the app bar subtitle wrapping, the ended room's header
   still "Live". Screenshots in am and en at 360 × 800.

Out (do not build here): the rest of the backlog's "Live room polish" rows. Take one only if it's a line or two in a
file this task already changes; otherwise it stays in the backlog. C9a and F7 are F06c's.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Scope 1–3: each has a test that fails on the code before this task and passes after it.
2. Scope 4: am and en screenshots of the feed, the app bar and the ended room, matching design-spec §5.
3. `pnpm verify` passes.

## Notes
Written on 23 Nov 2026 from the backlog, at the user's call to finish F06 before F07a and F08. The user's rules: one
review pass, no re-review of fixes, keep it short (about one to two hours), smallest safe diff.
