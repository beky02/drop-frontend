---
status: synced # synced in drop-frontend by F100b (contracts 0.13.47, commit 21db8d1d, 10 Dec 2026); proposed → accepted → in-contract → synced; B37 merged in drop-backend local main 0e9f8c8 as 0.13.46 (9 Dec 2026); shape from drop-backend's PM (8 Dec 2026); the owner's go for B37 8 Dec 2026
requested_by: F100
contract_version: 0.13.45
---

# Winners: stats and a category filter (B37)

## Why the frontend needs it
On 8 Dec 2026 the owner brought the desktop Winners page, the boards "Winners · guest" and "Winners" (images in
`docs/tasks/F100/design/`). Two of its parts have no data in 0.13.45, where `GET /winners` takes only `cursor` and `q`:
- **The stats row:** prizes won · total prize value · the average a winner spent. The owner (8 Dec): "From 10 winners",
  so it's hidden below 10.
- **Category chips:** All · Phones · TVs · Home · Kits, each with its count, leaving out empty ones, with the URL
  following the chip. The app pages 6 winners at a time, so it can't count over the whole history itself.

Without these, F100 ships with the stats row hidden and only the All chip.

## Proposed change
Drop-backend's PM's shape (8 Dec 2026). All of it is additive.

```yaml
/winners:
  get:
    parameters:
      - name: category
        in: query
        required: false
        schema: { $ref: "#/components/schemas/ProductCategory" }
        description: >-
          Only winners of drops whose product has this category. One filter at a time: not with `kind`. Combines with
          `q` and the cursor like `/drops`' `kind`; a cursor belongs to its filter.
      - name: kind
        in: query
        required: false
        schema: { type: string, enum: [kit] }
        description: The Kits chip. Not with `category`.

# the 200's inline object ({ items, nextCursor }, additionalProperties: false) gains two optional members, sent on the
# first page only (no cursor)
200 response object:
  properties:
    stats:
      type: [object, "null"]
      required: [prizesWon, totalPrizeValueSantim, averageSpentSantim]
      additionalProperties: false
      properties:
        prizesWon: { type: integer, minimum: 10, example: 126 }
        totalPrizeValueSantim: { type: integer, minimum: 0, example: 410000000 }
        averageSpentSantim: { type: integer, minimum: 0, example: 4100 }
      description: >-
        Over all shown winners, not the filter. Null below 10 winners (the server's own threshold) and on later pages.
        Counts AWARDED and FULFILLED drops only (a FORFEITED prize reached nobody); a null referencePriceSantim is
        left out of the total; the average is the mean winnerSpentSantim (entry included) over the same drops, rounded
        to the nearest santim.
    filters:
      type: [array, "null"]
      items:
        type: object
        required: [count]
        additionalProperties: false
        properties:
          category: { $ref: "#/components/schemas/ProductCategory" }
          kind: { type: string, enum: [kit] }
          count: { type: integer, minimum: 1 }
        description: Exactly one of `category` or `kind`.
      description: >-
        The chips. Most first, zeros left out, labels are app copy. On the first page only, on the shared cached
        answer.
```

**Example**, first page, All:

```json
{
  "stats": { "prizesWon": 126, "totalPrizeValueSantim": 410000000, "averageSpentSantim": 4100 },
  "filters": [{ "category": "PHONE", "count": 58 }, { "category": "TV", "count": 31 }, { "kind": "kit", "count": 12 }]
}
```

## Golden cases
None. No clock, fee or limit maths changes.

## Clients affected
Mini-app: the desktop Winners page (F100), and later the phone Winners page if the owner wants its chips.

## Until it lands
F100 hides the stats row and shows only the All chip. There are no client-side totals or made-up numbers.

## The owner's answers (8 Dec 2026)
- **Forfeited wins:** "Awarded + delivered only". "Prizes won" and "in prizes" count AWARDED and FULFILLED drops only.
  Forfeited wins stay in the list.
- **B37:** "Go". It's size S, with no migration and no money moving.
- **The stats row:** "From 10 winners". The server's null below 10 matches.
- **A card's link:** "Phone result page". Today's result page opens until a desktop result page is designed.
