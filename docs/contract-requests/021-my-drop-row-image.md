---
status: synced # synced at 0.13.24 by F30d (e3e6627, 29 Nov 2026); in 0.13.24 (drop-backend 6f05447) · proposed → accepted → in-contract → synced · raised to drop-backend 28 Nov 2026 (the owner's OK), for B22 · accepted 28 Nov 2026, option (a): MyDropRow.product.image, lands with drop-backend's B22b
requested_by: F26a
contract_version: 0.13.5
---

# A photo for every row of `GET /me/drops` (`MyDropRow.product`)

## Why the frontend needs it
Home's "Your drops" strip (F26a, B1) and My drops (F30, G2) show each row's product photo. `MyDropRow.product` has
`imageSmall: string | null`, described "Null without one: use the product's image", but `MyDropRow.product` has no
`image` field (`additionalProperties: false`), so a row without a thumbnail can't fall back to the main photo the
contract points at. Today the mini-app shows the row without a photo (nothing faked).

## What we ask
Either:
- add `product.image` (the main photo URL, as on `DropSummary.product`) to `MyDropRow.product`, or
- state that a null `imageSmall` means the drop has no photo to show (and drop "use the product's image").

## Impact
No behaviour change for rows with a thumbnail. Found by F26a's contract review (C4).
