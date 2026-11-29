---
status: synced # proposed → accepted → in-contract → synced · accepted 28 Nov 2026, lands with B22 · in-contract 0.13.19 (B22a, drop-backend 6cd6c49) · synced 29 Nov 2026 with 0.13.21 (F31b's first commit)
requested_by: F32a
contract_version: 0.13.16 # drop-backend is at 0.13.18; `Notification` is the same in both
---

# The refunded amount on a DROP_CANCELLED notification

## Why the frontend needs it
On H3 Notifications (V2Notifications board), a cancelled drop's row reads, as the owner approved it (money-copy.md §9,
`notifications.refund`, 28 Nov 2026):

> Galaxy A17 drop was cancelled · ETB 12 is back in your balance

The app writes every row from `Notification.type` and `params` (the server sends no sentences). A DROP_CANCELLED item
carries no amount: `params.amountSantim` is described as "DEMO_CREDIT: how much", and nothing else on the item is
money.

Without the field, F32a shows the approved line's first half only: "Galaxy A17 drop was cancelled" (the owner, 28 Nov
2026). The player has to open Transactions to learn what came back.

The amount exists elsewhere, but not per row:
- `GET /drops/{dropId}/result`'s `refundedSantim`, with a session;
- `MyDropRow.outcome.refundedSantim`;
- the ledger's REFUND rows.

Reading the result for every cancelled row would cost the inbox one request per row, for a number the server already
knows when it writes the notice.

## Proposed change
Additive. Allow `amountSantim` on DROP_CANCELLED too, and say what it is there (`components.schemas.Notification.params`):

```yaml
        params:
          type: object
          additionalProperties: false
          description: The type's values (only those it uses)
          properties:
            handle: { type: string, description: "OUTBID: who bid; WINNER_ANNOUNCED: the winner" }
            amountSantim:
              type: integer
              minimum: 0
              description: >-
                DEMO_CREDIT: how much. DROP_CANCELLED: what came back to this player's balance (every entry fee and bid
                fee they paid in the drop; as `DropResult.refundedSantim` for them)
            startAt: { type: string, format: date-time }
            previousStartAt: { type: string, format: date-time }
            nextFeeSantim: { type: [integer, "null"], description: "OUTBID: your next bid's fee" }
            status: { type: string, description: "CLAIM_UPDATE: the claim's `Claim.status`" }
```

For example, a player who paid the ETB 10 entry and one ETB 2 bid in a cancelled Galaxy A17 drop gets this item (the
sample's own cancelled drop has no such player):

```json
{
  "type": "DROP_CANCELLED",
  "dropCode": "DR-4P7ZK",
  "productName": "Galaxy A17",
  "params": { "amountSantim": 1200 }
}
```

A separate `refundedSantim` field would do as well. Please choose whichever reads better in the contract.

## Golden cases
None.

## Clients affected
Mini-app (H3's cancelled row). Admin: none.

## Until it lands
The row shows "{product} drop was cancelled" and its time, and opens Transactions' Refunds group. No amount is shown
or guessed. Once synced, the approved second half "ETB {refund} is back in your balance" joins it
(`notifications.refundSub`).
