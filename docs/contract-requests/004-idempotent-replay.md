---
status: synced # proposed → accepted → in-contract → synced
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
        A missing or malformed key gets 400 VALIDATION.
      schema: { type: string, format: uuid }
```

Plus `IN_PROGRESS` in `ErrorCode` if you choose that answer for concurrent duplicates (or document another).
Please state whether a stored 409 (e.g. `INSUFFICIENT_FUNDS` on join) is replayed or re-evaluated: the A4b flow
re-sends the same join key after a top-up and needs it re-evaluated (TDD §5.5 suggests committed results only).

## Golden cases
None.

## Clients affected
Mini-app: every user write — F02 consent and preferences, F04 join and leave, F06 bid, F07 top-up, F09 claim and
callback, F10 return, limits, break and support case.

## Until it lands
Only join opts into the automatic retry. Bids, top-ups and returns never retry automatically; after an unknown
outcome, "Try again" re-sends the same key (`isOutcomeUnknown`), which is safe if the server replays and no worse
than a new tap if it doesn't.

Added by F01c (20 Nov 2026, amended after its review): the contract requires the header on the 12 user writes
(consent, preferences, limits, break, join, leave, bid, top-up, return, claim, callback, support case) but declares
no answer for a request without it, nor for a key reused with a different body, nor for a duplicate that arrives
while the first is still running. Please declare them on those 12 operations, e.g.

```yaml
        "400": { $ref: "#/components/responses/Problem" }   # description: VALIDATION — Idempotency-Key missing or not a UUID v4
        "422": { $ref: "#/components/responses/Problem" }   # description: VALIDATION — key already used with a different body
```

and say which status the backend really uses for a missing header (FastAPI answers 422 for a missing required
header by default) and whether "malformed" means "not a UUID" or "not a UUID v4" (the contract says
`format: uuid`; the client only ever sends v4). Until then F01c's mocks: **400 `VALIDATION`** for a missing or
non-v4 key (also when a test override is active); **422 `VALIDATION`** for a key reused with a different body; a
duplicate in flight **waits for the first and gets its answer** (instead of `409 IN_PROGRESS`); a stored 2xx is
replayed for a repeated key on the same method and path; a refused (non-2xx) answer is never stored, so the A4b
re-join is re-evaluated. Please confirm or correct each.

## Contract 0.2.0 (synced 21 Nov 2026)
Answered globally: `info.description` documents that a retry with the same key and the same request returns
the stored response (same status and body) and changes nothing, a different request with the same key → 422
`VALIDATION`; only successes are stored, after the session and consent checks. That covers bids, top-ups and
returns. Not covered: a repeat while the first request is still running (the `IN_PROGRESS` case). Follow-up for
the frontend: `frontend-patterns` still says bids, top-ups and returns don't auto-retry until this is documented.
