---
id: F07
title: "Waiting room, top-up, telebirr hand-off"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04, F04d]
frames: ["B1–B4", "G4"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F07 — Waiting room, top-up, telebirr hand-off

> **Split on 23 Nov 2026** into [F07a](../F07a/spec.md) (the waiting room, B1, next) and [F07b](../F07b/spec.md)
> (the top-up sheet and the telebirr hand-off, B2–B4 and G4, deferred). This spec stays the source of both.

**Design frames:** B1–B4, G4  
**Depends on:** F04, F04d (the top-up it builds on)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/drop/wait?id=`: countdown to start, joined count (`registered` events), readiness card (balance vs remaining ladder), SMS toggle; auto-route to live on `started`.
- Top-up sheet: chips 50/100/200/500 + custom; `POST /wallet/topups` → `telebirr.pay(payload)` → poll `GET /wallet/topups/{id}` (1 s, max 60 s) → B4 success or G4 failure; `BALANCE_CAP` message.
- Return path: top-up launched from A4b/C9a returns to the originating screen and resumes the action.

## Acceptance criteria
1. Mock bridge success → balance updates only after the server says PAID.
2. Bridge cancel/failure → G4; "Change amount" returns to B2.
3. Readiness card numbers match `core-ts` (`maxSpend − spent`).

## Notes
From F03a's review (20 Nov 2026): lock `AmountChips` (`disabled`) while a top-up is in flight so the busy button's
amount can't change (money M3, built); four chips at 360 px fit at the default font size only — check the row at a
1.3× phone font scale and let it wrap to 2 × 2 if needed (design-match D5).

From F03c's review (21 Nov 2026): show G4 (`<States state="paymentFailed">`) only when the server reports the top-up
`FAILED` — never on a polling timeout or while it is `PENDING`, which may still be paid (money M1); G4's retry is a new
top-up with a new idempotency key, and an A4b join keeps its own key for the join after `PAID`.

From F04b (21 Nov 2026): A4b already tops up through a stub — `apps/miniapp/src/features/topup/use-topup.ts`
(`runTopup`: create with its own key → `bridge.pay(telebirrPayload)` → poll 1 s × 60, once after a cancel; G4 on `FAILED`
or `EXPIRED`, plan gate G3) and re-joins with the join's kept key (`features/join/join-key.ts`). Build B2–B4 on that hook
rather than beside it. Still F07's: custom amounts, the `BALANCE_CAP` message (A4b shows `join.topupError` for now), the
B4 success screen, and resuming a top-up after the WebView reloads (since F04d the order is kept too: A4b reads "Check
again"). *Since F04b's review (M1):* an order
left PENDING is kept wallet-wide (`features/topup/pending-topup.ts`, `sessionStorage["drop.topup.pending.<userId>"]`) and checked
(`checkTopup`) before any new order; A4b's button reads "Check again" meanwhile. B2–B4 must honour the same store
(per owner since F04d: see below).
*From F02d/F02e's reviews (22 Nov 2026, SEC-N2):* the pending top-up in `sessionStorage` is tied to its user (F04d; it was to nobody) and
survives a hand-over (a refused refresh that signs in again). Don't clear it on a hand-over, because the usual case is
the same person and M1's double-pay guard must hold. On `GET /wallet/topups/{orderId}` **only a 404** means "not this
user's order" and clears it (corrected by F04c: a 401 or 403 says nothing about the order, and clearing on it allows a
second payment). Contract 0.5.0 doesn't promise the 404 for another user's order; drop-backend's 0.7.0 draft does.

*From F04c (22 Nov 2026):* each request goes with the tap's `Acting`, and a handler whose screen is gone starts
nothing new. **F04d came first** (Back, a hand-over or a reload forgot the order before it). Still F07's:
- an app restart (sessionStorage gone) or a second WebView doesn't see a pending order;
- copy for a top-up or join cut short by a hand-over (today the page just shows "Join drop" again);
- "cancelled means no PIN was taken" is trusted (F04b G3): confirm it with telebirr;
- a sheet that never answers keeps that screen busy until Back, then "Check again" (F04d);
- pausing the polls while the page is hidden, and ending them once the order was released elsewhere (F04b, F04d P4);
- **"Leave drop" clears the join's key and open sends** (`joinKeys.clear`): otherwise a kept key can replay "You're
  in!" on the next join without registering (F04c money M20);
- returns: the key must live past a remount, and a resend must never go out for the next identity.

*From F04d (22 Nov 2026), B2–B4 build on this:*
- `pendingTopups.of(userId)` is one record, a create or an order. Call `begin()` before sending and don't send on
  null. `runTopup` writes the order down before the sheet, and opens none if it can't (the user's decision Q5).
- A button without an amount only checks. The amount and label come from the record or the running create, never
  from a copy in component state. The previous user's amount is never shown.
- FAILED, EXPIRED and a cancelled sheet release the order on 0.5.0's meaning. Contract request 014 asks whether they
  are final, so G4's "You weren't charged" and its retry wait for that answer.
- An order whose sheet answer was lost stays "Check again" until the server ends it (up to 24 h in the 0.7.0 draft).
