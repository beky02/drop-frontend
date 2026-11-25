---
id: F14
title: "Join a drop while it is live"
status: superseded # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F13, F04b, F06a, F07a]
frames: ["A2", "A3", "A4", "A4b", "G5"] # plus the live room's spectator state (design-spec §5, §8.8)
touches_money: true # true → money-reviewer (the entry fee is charged mid-drop; one idempotency key per join)
touches_live: true # true → live-clock-reviewer (a join racing the close; resubscribe for `you`)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (request 019: join while LIVE, joinOpen)
touches_security: false # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** superseded by F27 (join live) and F28 (into the room); docs/v2/plan.md §1.

# F14 — Join while live

**Design frames:** A2, A3, A4, A4b, G5, and the live room's spectator state (design-spec §5 table, §8.8)  
**Depends on:** F13 (paid bids only), F04b (Detail and the join), F06a (the spectator room), F07a (`LiveClient.resync`)  
**Blocked on:** [contract request 019](../../contract-requests/019-join-while-live.md) — contract 0.12.0 answers
`JOIN_CLOSED` once a drop starts. Unblock after drop-backend accepts it and `contracts: sync` lands.  
**Read first:** CLAUDE.md, [ADR-F10](../../decisions/ADR-F10-join-while-live.md), design-spec §5 and §8.8,
`docs/tasks/F04b/{spec,report}.md`, `docs/tasks/F07a/report.md` (resync after joining while watching), contracts/
operations: `POST /drops/{dropId}/join`, `GET /drops`, `GET /drops/{id}`, WS `snapshot.isRegistered`, `you`,
`registered`

## Goal
The product owner decided on 24 Nov 2026 that a user can join a drop while it is live. When this is done, a user who
opens a live drop they haven't joined — from Home, a reminder, a shared link, or while watching the room — pays the
entry fee and is bidding in the same drop within a few taps, with the server's answer deciding every step.

## Scope
- **Home (A2):** a live drop the user hasn't joined shows "Join · ETB 10" (the entry fee from the API; "Join · Free"
  when it is 0) and opens A3 or the join sheet; a joined one keeps "Enter live". Driven by the contract's `joinOpen`
  (request 019), never guessed from `status` alone.
- **Detail (A3):** the sticky join bar stays while the drop is live and joining is open; the line under it says
  joining is open until the drop ends (product copy, am and en, at the plan gate) instead of "Joining closes at…".
- **The live room's spectator state:** while `joinOpen`, a join bar in place of the bid bar ("Join · ETB 10") opens
  A4 (A4b when the balance is short, which leads into the top-up when F07b exists). After the server's 201 or 200
  `ALREADY_JOINED`, the room resubscribes (`LiveClient.resync`, F07a) and shows the bid bar from the user's `you`. The
  first bid then opens C1 as usual (rule 7).
- **The join itself:** one idempotency key per tap (rule 5), the button locked until the server answers (rule 2), the
  same error mapping as before the start; a join that loses the race with the close answers `JOIN_CLOSED` → G5 with
  the drop's result coming, and nothing was charged.
- **G5:** only for a drop that is over, paused, postponed or cancelled (and while `joinOpen` is false).
- **Mocks:** the MSW join handler and fixtures follow the synced contract (join accepted while LIVE, `joinOpen`);
  the demo panel gains a "spectator, joining open" room. The connected demo drop (F06h) can then be joined after its
  start.

Out (do not build here):
- Any of it before request 019 is in the synced contract (no MSW handler accepts a live join first).
- The top-up sheet (F07b): A4b's top-up button follows whatever F07b has built.
- A cut-off before the end (for example the final phase): only if drop-backend's answer to request 019 adds one.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A watcher of a live drop with joining open sees the join bar with the entry fee; one tap → A4 → the server's 201 →
   the bid bar with their `you`, without leaving the room (live-room test; screenshots en and am at 360×800).
2. Home and A3 offer "Join" for a live drop the user hasn't joined, from `joinOpen` (tests per state).
3. A join refused with `JOIN_CLOSED` (the close won the race) shows G5 and the user is not shown as joined; a short
   balance shows A4b with `shortfallSantim` (tests).
4. One key per tap, reused on a retry after no answer; the join button locked until the answer (tests, money-reviewer).
5. `pnpm verify` passes; size-limit within budget.

## Notes
Written on 24 Nov 2026 from the product owner's decision ("we should allow the user to join while the drop is live").
Open questions ride on request 019: a cut-off before the end, and joining while PAUSED (proposed closed).
