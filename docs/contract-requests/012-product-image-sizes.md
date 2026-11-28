---
status: synced # proposed → accepted → in-contract → synced · 0.13.0: imageSmall + imageMedium (B19) · built in 0.13.7 (B19a), synced in F23b (0.13.9)
requested_by: F04b
contract_version: 0.4.0
---

# Product images in the sizes the mini-app shows

## Why the frontend needs it
`DropSummary.product.image` and `Product.image`/`images` are one full-size URL each. The mini-app shows them at three
sizes — a 48 px thumbnail (Home's recent winners), a 328 × 160 card (Home) and a 328 × 246 well (A3 Detail, its largest
paint) — on low-end Android over 3G with a 300 KB first-load budget (frontend CLAUDE.md rule 10; TDD §9 "product images
as WebP"). Without a smaller variant every thumbnail downloads the full photo (F04a review P3).

## Proposed change
Additive. Either (a) state the image's size in the contract (e.g. "≤ 800 px wide, WebP, ≤ 80 KB") so the client can rely
on it, or (b) add variants:

```yaml
    Product:
      properties:
        imageSmall: { type: string, format: uri, description: "The main image, 160 px wide (WebP): thumbnails" }
        imageMedium: { type: string, format: uri, description: "The main image, 720 px wide (WebP): cards and detail" }
```

(and the same two on `DropSummary.product`). (a) is enough if the backend already resizes on upload.

## Golden cases
None.

## Clients affected
Mini-app: Home's cards and recent winners (F04a), A3 Detail (F04b), the live room's product row (F06), results (F08).

## Until it lands
The full image everywhere, `loading="lazy"` below the fold and `fetchpriority="high"` for Detail's photo and Home's
first card.
