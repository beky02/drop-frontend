---
status: synced # proposed → accepted → in-contract → synced
requested_by: F08a
contract_version: 0.10.0
---

# Document the result's errors, `mine` and the refunded amount

## Why the frontend needs it
D1–D4, the result screen (`/drop/result?id=`, F08a), is drawn from `GET /drops/{dropId}/result` alone: who won,
what the user spent, what came back to their balance. Doc only: nothing new is asked for, but four things the
screen relies on aren't written down, and two of them are money shown to the user.

1. **The operation declares only a `200`.** The mock answers `404 NOT_FOUND` for an unknown drop, and the other drop
   reads (`GET /drops/{dropId}`, `…/share`) declare `401`, `403`, `404` and `422 VALIDATION` (not a UUID). F08a shows
   "This drop isn't available" for `NOT_FOUND` and `VALIDATION`, G3 offline for no answer, the generic error
   otherwise.
2. **`DropResult.mine` has no `required` and `mine.spentSantim` no description.** D2 and D4 show it as "You spent
   ETB 22". `DropMe.spentSantim` is "entry fee + bid fees paid from the balance (token bids cost nothing)"; F08a assumes
   the same here (the mock agrees: Selam_42's D2 is ETB 20 entry + ETB 2 bid).
3. **`refundedSantim` is "for the caller, when cancelled/postponed".** D3 and its postponed variant show it as
   "ETB 15 is back in your balance." (F08a first drafted "…: your entry fee and bids", and dropped the breakdown at
   review because the contract doesn't say what the amount is made of). Unclear: does it include the entry fee (the
   `cancelled` event says every entry and bid fee comes back), is it balance money only (used free tokens are given
   back, not refunded), and is it `null` until the refund lands (PRD §4.6: within 1 hour) or already the amount being
   refunded? Does `spentSantim` net out a fee later refunded through a dispute (`DISPUTE_REFUND`; the backend keeps
   `spent_santim` from going down)? F08a shows no refund line while it is `null` or `0`, so a refund still on its way
   is not mentioned, and the line names no breakdown ("ETB 15 is back in your balance.", PRD S5) until this is
   answered.
4. **Without a token**, F08a expects `mine: null` and `refundedSantim: null` (the result is `security: []`, and both
   are the caller's). And **before the drop is final** (SCHEDULED, LIVE, PAUSED), F08a expects the status as it is,
   `winnerHandle: null`, and asks again every 3 s while LIVE/PAUSED (the live room hands over to the result on the
   socket's `closed`, which may reach the phone before this read says AWARDED).

5. **`cancelReason` has no language.** It is the admin's one free-text string, shown as-is on the Amharic and the
   English page (and read with the page's voice). A reason per locale, or a reason code the app translates, would let
   D3 say it in the user's language. F08a shows the text as sent.

## Proposed change
Additive for clients, but not wording only: it makes the bearer token optional on this read (today `security: []`,
so a backend could ignore it and `mine` would always be null), makes `mine`'s three fields required when `mine` is
there, declares the errors the other drop reads declare, and describes `refundedSantim`. No field or status is
added or removed. Item 5 is a question; no YAML is proposed for it.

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
        "401":
          description: UNAUTHENTICATED (a bearer token was sent but is invalid, expired or revoked; omit it or refresh)
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
        "403":
          description: FORBIDDEN (a token was sent for a suspended or closed account)
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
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

## Contract 0.12.0 (synced 24 Nov 2026)
Answered, but differently from what was asked for drops that aren't over:
1. The errors are declared: 401 for a token that doesn't verify, 403 for a suspended or closed account, 404, 422.
2. `mine` has `won`, `bidsUsed` and `spentSantim`, all required. `spentSantim` is the entry fee plus bid fees paid
   from the balance, before any refund, as `MyDropState`.
3. `refundedSantim` is what came back to the caller's DROP balance on CANCELLED or POSTPONED (entry fee and bid fees;
   token bids got their tokens back). It is 0 with a session but no registration, and null otherwise.
4. The token is optional, and without one `mine` and `refundedSantim` are null. **Before the drop is over the answer
   is 409 `INVALID_STATE`, not the status as it is** (the status enum lists the over statuses only). The sync makes
   `resultQuery` return `null` for that 409, and the result screen takes "running or not" from `GET /drops/{dropId}`.
5. `cancelReason` is still one free-text string with no language (unchanged).

New in 0.12.0 and not asked for: **`mine.won` is also true on a FORFEITED drop**, and the changelog says to check
`status` before showing "You won". F08a's D1 shows "You won" with the prize's status link for FORFEITED. It's
logged in the backlog as a product decision.
