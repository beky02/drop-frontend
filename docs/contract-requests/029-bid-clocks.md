---
status: synced # synced in drop-frontend by F100b (contracts 0.13.47, commit 21db8d1d, 10 Dec 2026); proposed → accepted → in-contract → synced; shape from drop-backend's PM (9 Dec 2026); the owner's go for B38 9 Dec 2026 ("Go"); B38 merged in drop-backend local main 408b894 as 0.13.47 (10 Dec)
requested_by: F103
contract_version: 0.13.45
---

# Each bid's clock in the public bid log (B38)

## Why the frontend needs it
On 9 Dec 2026 the owner brought the Winner detail page, the public result of a finished drop, on phone and desktop (images
in `docs/tasks/F103/design/`). Its bid log shows each bid's clock, "0:03 → 0:10": the time left when the bid was
accepted, and the time it reset the clock to. The clock turns red at 0:01 or less. `PublicBid` has `seq`, `handle`,
`bidNumber` and `acceptedAt` but no clock. The app can't work it out reliably, because pauses and a late engine start
move the phases (the bid log's end-note caveat).

Without it, F103 shows the log without the Clock column.

## Proposed change
Drop-backend's PM's shape (9 Dec 2026). It's additive, and the hash chain and `log.csv` don't change (the new fields
aren't hashed).

```yaml
PublicBid:
  properties:
    resetS:
      type: integer
      minimum: 1
      example: 10
      description: >-
        The reset this bid gave the clock, in seconds: the bid's deadline_after − acceptedAt, as the engine decided it
        in the bid's transaction. Named like Phase.resetS.
    clockLeftMs:
      type: integer
      minimum: 0
      example: 3412
      description: >-
        The time left on the deadline in force when the bid was accepted: the previous bid's deadline (or the drop's
        first deadline for bid 1) − acceptedAt, with pauses accounted for.
```

On both `GET /drops/{dropId}/bids` and its public read.

**Example row:**
`{ "seq": 1146, "handle": "Hana_08", "bidNumber": 5, "acceptedAt": "2026-12-08T17:31:37.412Z", "resetS": 10, "clockLeftMs": 3412, … }`

## Golden cases
None. The engine decides the clock; the app only shows it, with no clock maths in `core-ts`.

## Clients affected
Mini-app: the Winner detail page (F103) and the existing bid log page.

## Until it lands
F103 shows the log without the Clock column. "Nobody bid in the N seconds after X" needs nothing new: it's
`closedAt − winningBid.acceptedAt`, from `GET /drops/{id}/result`.

## Also settled with drop-backend's PM (9 Dec 2026), no fields
- **Delivery steps stay private** (request 022, the owner's call). Public `deliveryStatus` is DELIVERED or null. The
  page shows Won ✓ (`closedAt`) · Delivered ✓ / "On its way" with no date, and no "We called" step.
- **"Bid log locked at":** `closedAt`, or `endedAt` for a cancelled drop.
- **Players:** `registeredCount` (launch-mode rule).
- **Recent finished drops:** `GET /drops?status=results` includes CANCELLED.

## From drop-backend's changelog (0.13.47)
- **`resetS` and `clockLeftMs` are required and nullable.** Show "—" for a null.
  - `clockLeftMs` is null for every bid of a drop paused before 29 Nov, for bid 1 of the seed/dev drops the engine
    didn't start, and for a broken record.
  - No staging drop has a null today.
- **`resetS`** is the clock right after the bid, in whole seconds rounded up. It's the phase's reset, except when the
  bid didn't move the deadline (soon after a step down to a shorter reset, or soon after a resume): then it's the clock
  as it stood. The clock after a bid = max(`clockLeftMs`, `resetS` × 1000).
- `log.csv` and the hash chain are unchanged.
- **Sync note:** a strict 0.13.46 validator refuses 0.13.47 bid-log answers. The mocks' bid rows need both members, and
  staging must be redeployed before the app relies on them.
