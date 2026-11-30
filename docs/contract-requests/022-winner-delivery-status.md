---
status: synced # proposed → accepted → in-contract → synced (0.13.30, drop-backend B23c fce2cd9; the owner: "B: DELIVERED only"; synced and built by F50)
requested_by: F26a
contract_version: 0.13.5
---

# A delivery status on `Winner` (`GET /winners`)

## Why the frontend needs it
The V2Home board's winner card (B1 "Recent winners") and the Winners tab (F31, G3) show a pill per winner:
"Delivered" or "Delivery booked". `components.schemas.Winner` has no delivery field (only `deliveryPhotoUrl`, which is
present only while the winner consents to the photo, and `closedAt`). F26a leaves the pill out (plan D3); nothing is
faked.

## What we ask
A public, non-personal delivery state on each `Winner`, for example `deliveryStatus: BOOKED | DELIVERED` (the claim's
state as far as the public may see it: never an address, a date or a phone), or a statement that the board's pill is
not shown publicly.

## Impact
Additive. Found by F26a's contract review (C7).
