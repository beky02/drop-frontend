---
id: F04d
title: "Fix: one top-up that telebirr may pay — kept order, lock, honest button"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04c]
frames: ["A4b", "G4"]
touches_money: true # true → money-reviewer (top-up, join after it)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n (A4b's label and amount)
touches_api: true # true → contract-keeper (top-up statuses, 404)
touches_security: true # true → security-reviewer (a kept order across identities)
---
# F04d — One top-up that telebirr may pay

**Design frames:** A4b, G4  
**Depends on:** F04c (split from it)  
**Read first:** CLAUDE.md rules 2, 5 and 7, contracts/openapi.yaml (top-ups), docs/tasks/F04c/report.md (round 1's
findings R1–R23 and the probes they name), `apps/miniapp/src/features/{drop,topup}/`

## Goal
Main can let telebirr take one top-up twice: the order is remembered only when the polling ends on a mounted screen,
so Back, a hand-over or a reload forgets it. After this task an order that may still be paid is never forgotten for
its owner, and the button always says what its tap will do and what it will cost. **Main isn't safe for real top-ups
until this is done.**

## Scope
- An order is kept from before telebirr's sheet opens, for its owner (`Me.userId`), through Back, a hand-over, a
  reload and failing storage.
- One top-up at a time, with a bounded wait: a poll that never answers can't lock the app.
- A4b's label and amount come from the kept or running order, never from a snapshot of it.
- A first version (K2, K3) is in this repo's history at `cf097ca` with its tests. **It is not safe as written** (R1,
  R2, R3, R8, R13): take the tests, not the design.

Out (do not build here):
- B2–B4 and the app-restart case (F07). A contract sync.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. At most one order that telebirr may pay, per owner and tab, through Back, a hand-over (A, B, A too), a reload and
   failing storage.
2. A button without an amount never creates an order, opens telebirr's sheet or charges; the amount on a button is
   the amount ordered.
3. No busy state outlives the polling's time limit while the server doesn't answer.
4. Another identity never sees or reuses a kept order's amount.
5. `pnpm verify` passes; the money and security reviewers' probes from F04c pass.

## Notes
**Decided by the user at the plan gate, 22 Nov 2026** (plan.md Q1–Q7):
- The four items below: as proposed. FAILED and EXPIRED keep 0.5.0's meaning until contract request 014 is answered.
- Storage that can't save the order: no create and no sheet (AC 1 over working without storage).
- AC 3 covers the top-up's waits. The join's own request stays locked until the server answers (rule 2).
- AC 5: F04c's probes are re-run with 22 adapted to these decisions and a second user. N2b, X4, N5, N6 and the two
  join fuzzers are recorded exceptions.

The four items, as they were put:
- **A 404 on "Check again":** today the same unpriced tap creates a new order and a test expects it. Proposed: it
  switches to the priced button (R1; changes that test).
- **PAID on "Check again":** today it joins at once from a button with no amount. Proposed: show A4 (R7; changes a
  test).
- **Back during the create:** today telebirr's sheet still opens. Proposed: it doesn't (R6).
- **FAILED and EXPIRED:** drop-backend's unmerged 0.7.0 says both can still become PAID, so "You weren't charged" and
  the retry may be wrong. Needs a contract request: when can an order no longer be paid? (R9)

Also from F04c's review: a failed create with an unknown outcome gets a new key (R19); a 404 only means "not this
user's order" (R14, contract request 007); join keys are per drop, not per owner, so the next identity's own success
clears the previous one's key, and refused storage loses a key on a remount (R5's rest, R13; the contract's 200
ALREADY_JOINED still prevents a second charge).

From F04c's round 2:
- **The join's open sends need the owner too** (security SEC6, money M14): after one person's unknown send, the next
  person's own first 403 reads "couldn't confirm" and their refusal keeps the key.
- A mark that can't be removed (storage refuses `removeItem`), or a 401 whose refresh got no answer, hides a later
  refusal as "couldn't confirm" (money M16).
- After a hand-over the polling stops, so a payment that lands then leaves "Top up" on a covered balance until the
  next wallet read; the tap reads it and creates nothing (money M17).
- Two sends at once: a 404 or FLAG_OFF answering the newer shows a refusal while the older may still charge (money
  N7; contract request 004's open question).
- **A previous identity's 201 can delete the next one's key** when that one's send closed (409, 403, 429) or couldn't
  be marked (storage full): security SEC7. Only an owner fixes it; "never clear after a hand-over" keeps a joined key.
- **A failed wallet read keeps the previous identity's amount** on the priced button after its order was released
  (security SEC8, AC 4).
- **Two sends open** (money M19): the older's 201 clears both, then the newer's 403 reads as a refusal after a charge.
  Remember that a send was stored as open; if it is gone when its 403 arrives, read unknown.
- **A 422 keeps the key for the tab** while a send is open (money N5, the safe side), and storage that refuses
  `setItem` with two sends open hides a later refusal like `removeItem` does (money M16).
- **An auto-covered A4 flips back to a busy A4b while its Pay is sending** (money M22): `join.isPending` mustn't undo
  `covered`.
- F04c already stops a "Check again" whose order another screen's check released (T18, T19): keep that.
