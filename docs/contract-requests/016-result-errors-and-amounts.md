---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F08a
contract_version: 0.10.0
---

# Document the result's errors, `mine` and the refunded amount

## Why the frontend needs it
D1–D4, the result screen (`/drop/result?id=`, F08a), is drawn from `GET /drops/{dropId}/result` alone: who won,
what the user spent, what came back to their balance. Doc only: nothing new is asked for, but four things the
screen relies on aren't written down, and two of them are money shown to the user.

1. **The operation declares only a `200`.** The mock answers `404 NOT_FOUND` for an unknown drop, and every other
   drop operation declares `404`, `422 VALIDATION` (not a UUID), `429` and `503`. F08a shows "This drop isn't
   available" for `NOT_FOUND` and `VALIDATION`, G3 offline for no answer, the generic error otherwise.
2. **`DropResult.mine` has no `required` and `mine.spentSantim` no description.** D2 and D4 show it as "You spent
   ETB 22". `DropMe.spentSantim` is "entry fee + bid fees paid from the balance (token bids cost nothing)"; F08a assumes
   the same here (the mock agrees: Selam_42's D2 is ETB 20 entry + ETB 2 bid).
3. **`refundedSantim` is "for the caller, when cancelled/postponed".** D3 says "ETB 15 is back in your balance: your
   entry fee and bids", and the postponed variant "…: your entry fee". Unclear: does it include the entry fee (the
   `cancelled` event says every entry and bid fee comes back), is it balance money only (used free tokens are given
   back, not refunded), and is it `null` until the refund lands (PRD §4.6: within 1 hour) or already the amount being
   refunded? F08a shows no line while it is `null` or `0`, so a refund still on its way is not mentioned.
4. **Without a token**, F08a expects `mine: null` and `refundedSantim: null` (the result is `security: []`, and both
   are the caller's). And **before the drop is final** (SCHEDULED, LIVE, PAUSED), F08a expects the status as it is,
   `winnerHandle: null`, and asks again every 3 s while LIVE/PAUSED (the live room hands over to the result on the
   socket's `closed`, which may reach the phone before this read says AWARDED).

## Proposed change
Additive, descriptions and declared errors only; no field or status changes.

```yaml
  /drops/{dropId}/result:
    parameters: [{ $ref: "#/components/parameters/DropId" }]
    get:
      tags: [drops]
      summary: Result (D1-D4)
      description: >-
        The bearer token is optional. With a valid one, `mine` and `refundedSantim` are the caller's; without one both
        are null. Before the drop is final (SCHEDULED, LIVE, PAUSED) the status is as it is, `winnerHandle`,
        `closedAt` and `finalHash` are null, and `mine` has the caller's bids so far with `won: false`.
      security: [{}, { bearer: [] }]
      responses:
        "200":
          description: Result
          content:
            application/json:
              schema: { $ref: "#/components/schemas/DropResult" }
              example:
                dropId: d0000000-0000-4000-8000-0000000000d2
                status: AWARDED
                winnerHandle: Abel_77
                closedAt: "2026-11-21T19:11:00Z"
                totalBids: 412
                finalHash: "…"
                cancelReason: null
                refundedSantim: null
                mine: { won: false, bidsUsed: 1, spentSantim: 2200 }
        "401": { $ref: "#/components/responses/Problem" }
        "404":
          description: NOT_FOUND (no such drop, or not published yet)
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
        "422":
          description: VALIDATION (dropId is not a UUID)
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
        "429": { $ref: "#/components/responses/RateLimited" }
        "503": { $ref: "#/components/responses/Busy" }

components:
  schemas:
    DropResult:
      properties:
        refundedSantim:
          type: [integer, "null"]
          description: >-
            For the caller, when cancelled or postponed: the entry fee and bid fees paid from the balance in this drop,
            once credited back (used free tokens are given back, not counted here). Null for anyone else, without a
            token, and until the refund is credited.
        mine:
          type: [object, "null"]
          description: The caller's part, when they joined the drop; null otherwise and without a token.
          required: [won, bidsUsed, spentSantim]
          properties:
            won: { type: boolean, description: The caller is the winner (the only source of D1) }
            bidsUsed: { type: integer, minimum: 0 }
            spentSantim:
              type: integer
              minimum: 0
              description: entry fee + bid fees paid from the balance (token bids cost nothing), as in DropMe
```

If any of these readings is wrong (for example, `refundedSantim` is set before the credit lands, or excludes the entry
fee), say so in the contract instead: F08a's copy follows whatever it says.

## Golden cases
None (no clock, fee or limit maths).

## Clients affected
Mini-app (D1–D4). Admin: none.

## Until it lands
F08a ships on the readings above: no refund line unless `refundedSantim > 0`, "You spent" from `mine.spentSantim`
as sent, no win without `mine.won`, the not-found and generic errors as for Detail. Nothing is computed or made up.
