# Paid bids only: no free bid tokens

**Status:** accepted · 24 Nov 2026 · replaces PRD v2.0 §7.3 (free bid route), the free-to-play pilot (PRD §11.2
Phase 1) and the "Use free bids first?" ask (PRD §6, F06d)

## Decision
Every bid is paid from the user's DROP balance. A user who can't cover the next fee tops up from telebirr to bid
(A4b before joining, B1's readiness card, C9a in the live room). There are no free bid tokens: none are granted,
shown, counted or used, in any launch phase.

## Why
The product owner's request (24 Nov 2026): "lets remove any free bidding logic. the user has to top up to bid."

## Consequences
- **Mini-app (F13):** the free-bids chip on Home, the free-bid labels on the bid button and C1's sheet, F06d's "Use
  free bids first?" sheet and its per-drop memory, the free-bid demo room, and every free-bid string (am and en) go.
  Every bid sends `useFreeToken: false`; `freeTokens` is never read. The mocks give `freeTokens: 0`.
- **The money path is now on the critical path.** Nobody can bid without a balance, so the top-up (F07b), C9a (F06c),
  F04e (part B waits for contract request 014) and the wallet (F10c) move ahead of polish work. Real top-ups also wait
  for telebirr's bridge names (`docs/telebirr.md` Q1/Q2) and `TOPUP_ENABLED` / `PAID_BIDDING_ENABLED` (PRD §10.1).
- **Launch plan:** there is no free-to-play pilot. After internal QA on test balance (Phase 0), the first real users
  are in the capped paid pilot, which needs the written clearance PRD §10.1 lists.
- **Legal risk:** PRD §10.2 listed the free bid route as a mitigation for being classed as a lottery. It is gone; the
  PRD now asks counsel to review that risk without it.
- **Contract:** drop-backend still describes tokens (0.12.0). Request
  [018](../contract-requests/018-paid-bids-only.md) asks it to stop granting them and deprecate the fields. F13
  doesn't wait for it.
- **Practice drop (A5, F08b) is unchanged:** a client-only tutorial with no money and no prize (ADR-F04). It is not a
  way to bid for free in a real drop.

## Conflicts left for their owners
- drop-backend: its PRD, TDD (`free_tokens`, `paid_with`, `useFreeToken`) and contract until request 018 lands.
- Done tasks F06b and F06d built the free-bid path; their specs and reports stay as history, with a note pointing here.
