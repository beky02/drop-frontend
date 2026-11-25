---
id: F04g
title: "Split from F04e: part B — a top-up order that may still be paid (waits for contract request 014)"
status: blocked # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04d, F07b]
frames: ["A4b", "G4"]
touches_money: true # true → money-reviewer (release rules, a second order, refunds)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n (G4's copy, the refund copy)
touches_api: true # true → contract-keeper (request 014, the synced final-status rule)
touches_security: false # true → security-reviewer
---
# F04g — Part B: a top-up order that may still be paid

**Design frames:** A4b, G4 (design-spec §4, §6; no frames are exported yet)  
**Depends on:** F04d, F07b (the top-up code it changes). **Blocked** until drop-backend answers
[request 014](../../contract-requests/014-topup-final-status.md) (B09e) and the contract is synced.  
**Read first:** CLAUDE.md rules 2, 3, 5 and 7, docs/tasks/F04e/spec.md (the ids below are its ids),
docs/tasks/F04d/report.md and plan.md (Q4, W4, W10), docs/tasks/F07b/report.md (review C4–C6, M5),
`contracts/openapi.yaml` `POST /wallet/topups` and `GET /wallet/topups/{orderId}`.

## Goal
Split from F04e at its plan gate (25 Nov 2026), as F04e's AC 4 asked. **Until this task is done, real top-ups aren't
cleared:** under drop-backend's 0.7.0 a FAILED, EXPIRED or cancelled order can still be paid, and the app lets the user
order again. When done, no new order can start while an earlier one may still be paid, and no screen promises that no
money was taken.

## Scope
| # | From | What is wrong | Needs |
| --- | --- | --- | --- |
| B1 | F04d R9, Q4 | **double payment under 0.7.0:** FAILED and EXPIRED release the order and G4's retry orders again | a final-status rule (014) |
| B2 | F04d money-4, F04b G3 | **double payment under 0.7.0:** a cancelled sheet releases the order after one poll, also when that poll got no answer | 014's answer, confirmed with telebirr |
| B3 | 0.7.0 changelog | G4 says "You weren't charged" (false copy about money) | the product owner's copy, am and en |
| B4 | F04d W4, W10 | an order whose sheet's answer was lost reads "Check again" for up to a day, and a replayed create can open an expired sheet | `payableUntil`, and B09e's "reopen the pending order's sheet" |
| B5 | 0.7.0 | PAID with `notCreditedReason` goes on to the join and back to A4b | the synced field, and copy for the refund |
| A3 | F04d money-8 | `bridge.pay` rejecting "unavailable" keeps an order whose payload never reached telebirr, so "Check again" waits for nothing | treat only that rejection as "never opened", with B4's reopen under the kept key |

Out (do not build here):
- B2–B4 frames, the app restart, a second WebView, a deadline on telebirr's sheet, pausing while hidden, "Leave drop"
  clearing the join's key (F07's).
- The contract sync itself: its own PR, before this task starts.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. B1–B2: no new order can start while an earlier one may still be paid, by the synced contract's own definition; a
   test per status (FAILED, EXPIRED, a cancelled sheet with and without an answer) fails before and passes after.
2. B3–B5: the copy is the product owner's, in am and en, and no screen promises that no money was taken (screenshots
   of G4 and A4b at 360 × 800, am and en).
3. A3: a test shows an "unavailable" rejection reopens with the kept key and never makes a second order.
4. `pnpm verify` passes; F04d's suites, money's top-up matrix and F04c's differential probe are replayed on the final
   code (outside the repo: the F04d session's notes folder, `F04c-probes/`, `F04d-probes/`).

## Notes
- **Review limit (the owner, 22 Nov 2026):** one review pass; each fix is proven by its test failing first.
- BACKLOG rows for this task's gate: G4's Try again without the no-return note (F07b C5), a kept key past
  `payableUntil` costing one "couldn't start" (F07b C6), and `BALANCE_CAP`'s "paid, waiting" vs "refunded" (F07b C4,
  M5), which B5's copy needs.
