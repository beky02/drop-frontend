---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F01b
contract_version: 0.1.0
---

# Document idempotent replay for bids, top-ups and returns

## Why the frontend needs it
CLAUDE.md rule 5 (one key per action, reused on retry) only protects money if the server replays a repeated
key. The contract says so only for join (`200: "Already joined (idempotent replay or ALREADY_JOINED)"`). For
`POST /drops/{dropId}/bids`, `POST /wallet/topups` and `POST /wallet/returns` it says nothing, nor what a
concurrent duplicate (same key, first request still running) gets. Example: a return of ETB 50 from ETB 130
commits, the gateway answers 504, "Try again" re-sends the same key — without a documented replay the user could
get ETB 100 back. The frontend therefore only auto-retries join today (`shouldRetryMutation`).

## Proposed change
`openapi.yaml`, on the shared parameter and the three operations:

```yaml
  parameters:
    IdempotencyKey:
      name: Idempotency-Key
      in: header
      required: true
      description: >
        UUID v4 per user action. A repeated key returns the stored outcome of the first request with the
        same status and body (24 h). While the first request is still running, a repeat gets
        409 IN_PROGRESS (retry after a short wait). A repeated key with a different body gets 422 VALIDATION.
      schema: { type: string, format: uuid }
```

Plus `IN_PROGRESS` in `ErrorCode` if you choose that answer for concurrent duplicates (or document another).
Please state whether a stored 409 (e.g. `INSUFFICIENT_FUNDS` on join) is replayed or re-evaluated: the A4b flow
re-sends the same join key after a top-up and needs it re-evaluated (TDD §5.5 suggests committed results only).

## Golden cases
None.

## Clients affected
Mini-app (F04 join, F06 bid, F07 top-up, F10 return).

## Until it lands
Only join opts into the automatic retry. Bids, top-ups and returns never retry automatically; after an unknown
outcome, "Try again" re-sends the same key (`isOutcomeUnknown`), which is safe if the server replays and no worse
than a new tap if it doesn't.
