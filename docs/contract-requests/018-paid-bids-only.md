---
status: synced # proposed → accepted → in-contract → synced · 0.13.0: token fields deprecated, flag locked off (B18); 0.13.2: paid bids only (B18a, drop-backend afb6d7c), F23 syncs it; synced: on main since F23's 0.13.2 sync, now 0.13.14 (F37)
requested_by: F13
contract_version: 0.12.0
---

# Paid bids only: stop granting free bid tokens, and deprecate the token fields

## Why the frontend needs it
The product owner removed free bidding on 24 Nov 2026 ([ADR-F09](../decisions/ADR-F09-paid-bids-only.md)): every
bid is paid from the DROP balance, and a user with too little balance tops up from telebirr to bid. There are no free
bid tokens any more, in any phase of the launch (PRD §1.1, §6, §7.3 and §11.2 updated the same day).

Contract 0.12.0 still describes tokens everywhere: `BidRequest.useFreeToken` (required), `BidAccepted.paidWith:
FREE_TOKEN`, `freeTokens` on `Me`, `Wallet` and the WS `you`, tokens given back on `cancelled`, the token rows of the
admin drop report and the monthly compliance CSV, and the `FREE_TOKENS_ENABLED` flag. Screens affected: the Home
balance row (A2, the free-bids chip), the bid button and C1's first-bid sheet (the free-bid labels), F06d's "Use free
bids first?" sheet, F1's "+ 2 free bids", and the admin reports (F11).

The frontend can stop using tokens without a contract change (F13: send `useFreeToken: false` on every bid, never
read `freeTokens`). But while the server can still grant tokens, a user could hold some that no screen shows, and
the result's refund wording, the wallet ledger and the admin reports would keep a money path nobody uses.

## Proposed change
**Not breaking**: deprecate now, remove in a later major version once every client has synced.

1. **Rule:** the server never grants a free bid token. `FREE_TOKENS_ENABLED` is removed, or kept OFF with no way to
   turn it on (PRD §10.1 updated). Tokens already granted in test or staging data are voided.
2. **`BidRequest.useFreeToken`:** optional, `deprecated: true`, ignored by the server (every bid is paid from the
   balance). Clients send `false` or omit it.

   ```yaml
   BidRequest:
     type: object
     required: [expectedBidNumber]
     additionalProperties: false
     properties:
       expectedBidNumber: { type: integer, minimum: 1, maximum: 10, description: Must equal the bid number the UI showed; else FEE_CHANGED }
       useFreeToken:
         type: boolean
         deprecated: true
         description: Ignored since 0.13.0 (paid bids only, ADR-F09). Every bid is paid from the balance.
   ```
3. **`BidAccepted.paidWith`:** always `BALANCE` (keep the enum for now, `FREE_TOKEN` documented as never sent).
4. **`Me.freeTokens`, `Wallet.freeTokens`, WS `you.freeTokens`:** `deprecated: true`, always `0`.
5. **`cancelled`** (WS) and the cancel path: drop "used free tokens are given back" from the descriptions.
6. **Admin reports:** `tokenBids` and `tokenFaceValueSantim` always `0` and deprecated; the compliance CSV's
   `free_tokens` row removed or always zero (say which).
7. Changelog note under **Frontend (mini-app)** and **Frontend (admin)**: "free tokens are never granted; send
   `useFreeToken: false` or omit it; ignore `freeTokens` and the token report fields".

## Golden cases
None. The fee ladder, the clock and the limits are unchanged (a paid bid always counted toward the limits).

## Clients affected
Mini-app (bid, Home, live room, wallet, result wording) and admin (reports, flags view).

## Until it lands
F13 removes every free-bid screen and string, sends `useFreeToken: false` on every bid and never reads `freeTokens`.
The mocks give the user `freeTokens: 0` everywhere (a value the contract allows). Nothing is faked: a user is never
told they hold free bids.

## Notes
- PRD §10.2 listed the free bid route as a mitigation for the lottery-classification risk. Removing it was the product
  owner's decision; the PRD now says counsel should review that risk without it.
