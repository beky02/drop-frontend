---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F04d
contract_version: 0.5.0
---

# Say when a top-up order can no longer be paid

## Why the frontend needs it
A4b and G4 (and F07's B2–B4) must never leave two top-up orders that telebirr may both take. Since F04d the app keeps
an order from before telebirr's sheet opens and starts no other until that one is over. 0.5.0 doesn't say what "over"
is: `TopupOrder.status` is PENDING, PAID, FAILED or EXPIRED, with no word on which are final.

What a user can get today:
- **A second payment.** On FAILED or EXPIRED, G4 says "You weren't charged" and "Try again · ETB 50" makes a new
  order. drop-backend's unmerged 0.7.0 draft (task/B09) says both can still become PAID when telebirr confirms late.
  The user is then charged twice and was told they weren't charged.
- **The same after a cancel.** A cancelled sheet releases the order after one poll (F04b's decision G3, "a cancel
  took no PIN"). Nothing in the contract or from telebirr confirms that such an order can't be paid.
- **A long wait for nothing.** An order whose sheet's answer was lost (a reload, a hand-over) stays "Check again"
  while it is PENDING. The 0.7.0 draft allows up to 24 hours of that for an order nobody paid.

`payableUntil` in the 0.7.0 draft doesn't answer it: it says when the sheet stops taking a payment, not whether a
payment taken before then can still be confirmed.

## Proposed change
Additive, one optional field on `TopupOrder`. For example, the ETB 50 order of A4b (balance ETB 6, entry ETB 10):

```yaml
    TopupOrder:
      properties:
        mayStillBePaid:
          type: boolean
          description: >-
            True while telebirr may still take a payment for this order, or confirm one it already took. False is
            final: this order will not become PAID, or already is, so a new top-up can't be a second payment for it.
            A client starts a new top-up after this order only when this is false. FAILED and EXPIRED alone don't
            say that.
          example: true
```

```json
{ "id": "f0000000-0000-4000-8000-000000000001", "amountSantim": 5000, "status": "FAILED", "mayStillBePaid": true }
```

If the backend can always know this from the status, a sentence on `status` saying which values are final answers the
request as well, and no field is needed.

Questions for drop-backend to answer with it (some only with Ethio Telecom):
1. Can a FAILED or EXPIRED order become PAID, and until when?
2. After the user cancels telebirr's sheet, can that order's payload still be paid? Can a payment already be on its
   way when the bridge reports "cancelled"?
3. How soon can an order that was never paid stop being PENDING? If the app can't know the sheet's outcome, is there
   a safe way to end such an order sooner, for example closing it at telebirr before a new one is created?
4. After a late PAID, what may the user be told instead of "You weren't charged"? (The copy is the product owner's.)

## Golden cases
None.

## Clients affected
Mini-app: A4b and G4 (F04d), B2–B4 (F07), C9a (F06).

## Until it lands
The user's decision at F04d's plan gate (22 Nov 2026): follow 0.5.0. FAILED and EXPIRED release the order and G4's
retry stays, as does G3's release after a cancelled sheet. PENDING, or no answer, never releases. This is an open
risk: the app isn't safe against a second payment on those two paths until this request is answered.
