---
status: synced # proposed → accepted → in-contract → synced · done in 0.3.0 per drop-backend's audit, 25 Nov 2026
requested_by: F01b
contract_version: 0.1.0
---

# DropDetail.product: document that it carries `image` as well as `images`

## Why the frontend needs it
`DropDetail` is `allOf: [DropSummary, { product: Product }]`. `DropSummary.product` requires `{ name, image }`;
`Product` requires `{ id, name, images, condition }` and has no `image`. So a valid detail's `product` must carry
both `image` and `images` — probably unintended. F01c's fixtures must follow it (they are validated against the
schema), and A3 (detail) would read `image` from a field `Product` doesn't define.

## Proposed change
Additive: give `Product` the card image explicitly, so the combination is documented rather than accidental.

```yaml
    Product:
      properties:
        image: { type: string, format: uri, description: "Card image (same as DropSummary.product.image); first of images" }
```

If instead the backend does not send `image` on the detail, the fix is to drop `product` from what `DropDetail`
inherits (e.g. a `DropSummaryBase` without `product`) — tell us and we'll adapt; that one is breaking for the
schema, not for clients reading `images`.

## Golden cases
None.

## Clients affected
Mini-app (A2 cards, A3 detail); admin (drop create returns `DropDetail`).

## Until it lands
Fixtures carry both `image` and `images` with the same first URL; A3 reads `images`, cards read `image`.

## Contract 0.3.0 (synced 21 Nov 2026)
Answered: `Product.image` is required (= `images[0]`) and `images` has at least one item, so the detail's product
carries both. The fixtures already did; nothing else changes. Status stays `proposed` until drop-backend marks it.
