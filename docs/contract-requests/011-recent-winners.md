---
status: accepted # proposed → accepted → in-contract → synced · 0.13.0: GET /winners + photo consent (B23)
requested_by: F04
contract_version: 0.4.0
---

# Recent winners with consented delivery photos

## Why the frontend needs it
PRD S1 (Home) wants a "Recent winners" strip with real pseudonymous winners **and delivery photos (consented)**, and
PRD §7.1.5 a winners page (F10 Fairness) with pseudonym, product, date and delivery photo. The contract has no
winners endpoint and no delivery photo. F04a derives the strip from `GET /drops?status=results` (AWARDED or
FULFILLED items with a `winnerHandle`: handle, product name, product photo — plan gate Q2), which can show no
delivery photo and only winners among the newest 20 results.

## Proposed change
Additive:

```yaml
  /winners:
    get:
      summary: Recent winners (public; newest first; pages of 20)
      security: [{}, { bearer: [] }]
      parameters:
        - { name: cursor, in: query, schema: { type: string, maxLength: 200 } }
      responses:
        "200":
          content:
            application/json:
              schema:
                type: object
                required: [items, nextCursor]
                properties:
                  items:
                    type: array
                    items:
                      type: object
                      required: [dropId, winnerHandle, productName, productImage, closedAt, deliveryPhoto]
                      properties:
                        dropId: { type: string, format: uuid }
                        winnerHandle: { type: string }
                        productName: { type: string }
                        productImage: { type: string, format: uri }
                        closedAt: { type: string, format: date-time }
                        deliveryPhoto: { type: [string, "null"], format: uri, description: "Only with the winner's consent" }
                  nextCursor: { type: [string, "null"] }
```

Or, smaller: `deliveryPhoto` (nullable, consented) on `DropSummary` for FULFILLED drops.

## Golden cases
None.

## Clients affected
Mini-app Home (F04a, the strip), Fairness winners list (F10).

## Until it lands
The strip from the Results tab, product photos only.
