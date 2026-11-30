---
status: synced # proposed → accepted → in-contract → synced · receipts built in 0.13.31 (drop-backend B23b daffd9f), synced by F51 (30 Nov 2026) · 0.13.0: MyDropState.bids (B23) and DropResult.endedAt (B19) · endedAt built in 0.13.9 (B19b), synced in F23b; the receipts are B23's
requested_by: F10b
contract_version: 0.12.0
---

# The caller's bid receipts, and when a drop ended

## Why the frontend needs it
Two gaps, both found in F10b's plan (D2, D6):

1. **Report a problem (F6, PRD §5.3 S9; F10d).** `POST /support/cases` takes `bidIds`: "receipt ids
   (`BidAccepted.bidId`) of the caller's own bids". PRD S9 says the report "prefills the drop id and your bid
   receipts". But only a bid's `201` carries `bidId`. `GET /drops/{dropId}/me` (`MyDropState`) has counts only,
   `PublicBid` has no `bidId`, and the WebSocket `you` payload has none. A user who reports a problem after a reload,
   on another phone or from the result screen can't attach their receipts. Today F10d sends the drop alone.
2. **A cancelled drop's day hash (F4 Fairness, PRD §7.1.4; F10b).** The daily root covers "drops cancelled after
   their start by the time of the cancel". The fairness page finds a drop's day from `DropResult.closedAt`, which is
   null for CANCELLED. No mini-app read gives the cancel time (`AdminDropReport.endedAt` is admin-only). So a
   cancelled drop's page can show its final hash and log, but not the day's hash it belongs to. Today it says the
   day's hash can't be shown.

## Proposed change
Additive. `openapi.yaml`:

```yaml
    MyDropState:
      # …existing required fields unchanged…
      properties:
        # …existing properties…
        bids:
          type: array
          maxItems: 10
          description: >-
            The caller's accepted bids in this drop, oldest first: their receipts (quote `bidId` in
            `POST /support/cases`). Empty without a registration or before the first bid.
          items:
            type: object
            required: [bidId, seq, bidNumber, feeSantim, paidWith, acceptedAt]
            additionalProperties: false
            properties:
              bidId: { type: string, format: uuid }
              seq: { type: integer, minimum: 1 }
              bidNumber: { type: integer, minimum: 1, maximum: 10 }
              feeSantim: { type: integer, description: The ladder fee of this bid number (also for a token bid) }
              paidWith: { type: string, enum: [BALANCE, FREE_TOKEN] }
              acceptedAt: { type: string, format: date-time }
          example:
            - { bidId: "c0000000-0000-4000-8000-000000000001", seq: 287, bidNumber: 4, feeSantim: 800,
                paidWith: BALANCE, acceptedAt: "2026-11-21T17:52:06.120Z" }

    DropResult:
      required: [dropId, status, winnerHandle, closedAt, endedAt, totalBids, finalHash, cancelReason, refundedSantim, mine]
      properties:
        # …existing properties…
        endedAt:
          type: [string, "null"]
          format: date-time
          description: >-
            When the drop ended: `closedAt` for a drop that closed, the time of the cancel for a drop cancelled after
            its start. The Africa/Addis_Ababa day of this time is the day whose root (`GET /public/hash/daily/{date}`)
            holds `finalHash`. Null for POSTPONED and for a drop cancelled before its start (no chain).
```

`DropResult` is exact with every field present, so `endedAt` follows that style (required, nullable). Optional is
fine too if drop-backend prefers. A separate `GET /drops/{dropId}/me/bids` would also do for the receipts; the field
is asked for because `MyDropState` is already read after every snapshot and holds at most 10 rows.

## Golden cases
None (no clock, fee or limit maths).

## Clients affected
Mini-app (F10d Report a problem; F10b Fairness). Admin: none.

## Until it lands
- F10d sends `dropId` without `bidIds`, and the form says the drop is attached. No receipt is made up, kept from a
  guess, or matched by handle from the public log.
- F10b shows a cancelled drop's final hash, bid log and CSV link, and says its day's hash can't be shown yet.
