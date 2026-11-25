---
status: deferred # proposed → accepted → in-contract → synced · phase 2 with top-ups (Q1 answered in 0.7.0/0.9.1)
requested_by: F04d
contract_version: 0.5.0
---

# Say when a top-up order can no longer be paid

## Why the frontend needs it
A4b and G4 (and F07's B2–B4) must never leave two top-up orders that telebirr may both take. Since F04d the app keeps
an order from before telebirr's sheet opens and starts no other until that one is over. 0.5.0, the synced contract,
doesn't say what "over" is.

drop-backend's 0.7.0 is on its main since 22 Nov 2026 (`3345470`, partial, "don't sync to drop-frontend yet" until
B09e). It answers part of this:
- FAILED and EXPIRED can still become PAID (by notify, by query for 24 hours, later by the daily settlement), and G4
  mustn't promise that no money was taken.
- The sheet can be paid until `payableUntil` (15 minutes). No exception is made for a cancelled one.
- PENDING can last up to 24 hours unpaid, and until finance settles a payment that needs a look, with no limit.
- B09e's guidance (C2-2) will say to reopen a pending order's sheet rather than create another.

What it leaves open is what the app needs to start a new top-up safely: **when is an order certain never to be paid?**
Meanwhile a user can get:
- **A second payment:** after FAILED, EXPIRED or a cancel, the next tap makes a new order while the first may still
  be paid or confirmed.
- **A long wait for nothing:** an order whose sheet's answer was lost (a reload, a hand-over) reads "Check again"
  while it is PENDING, for a day or longer.

## Proposed change
Additive, one field on `TopupOrder`. For example, the ETB 50 order of A4b (balance ETB 6, entry ETB 10):

```yaml
    TopupOrder:
      properties:
        mayStillBePaid:
          type: boolean
          description: >-
            True while telebirr may still take a payment for this order, or confirm one it already took. False is
            final and never turns true again: a new top-up can't then be a second payment for it. PAID is always
            false, also when it wasn't credited (`notCreditedReason`). PENDING is true. FAILED and EXPIRED are true
            until the backend is certain. Only `GET /wallet/topups/{orderId}` is authoritative: a replayed create
            returns the value as stored. Absent means true.
          example: true
```

```json
{ "id": "f0000000-0000-4000-8000-000000000001", "amountSantim": 5000, "status": "FAILED", "mayStillBePaid": true }
```

Please send it on every `TopupOrder` once implemented: the client starts a new top-up only on false, so an absent
value would block for good.

Still to answer (some only with Ethio Telecom):
1. How long after FAILED or EXPIRED can a payment still be confirmed, at most?
2. Can a payment be on its way when the bridge reports "cancelled"? Can a cancelled sheet's payload be paid without
   being shown again?
3. Is there a safe way to end an unpaid order sooner, for example closing it at telebirr before a new one is created?
4. What may the user be told instead of "You weren't charged"? (The copy is the product owner's.)

## Golden cases
None.

## Clients affected
Mini-app: A4b and G4 (F04d), B2–B4 (F07), C9a (F06).

## Until it lands
The user's decisions of 22 Nov 2026 (F04d's plan gate, confirmed after 0.7.0 was merged): stay on 0.5.0. The app
releases an order, and lets a new one start, on:
- FAILED or EXPIRED;
- a cancelled sheet after its one poll, whatever that poll got: PENDING, an error or no answer (F04b G3);
- a 404 on the owner's "Check again" (request 007).

After any other sheet, PENDING, an error or no answer keeps it. **Real top-ups aren't cleared until this is
answered:** under 0.7.0 the first two can be second payments.
