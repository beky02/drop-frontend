---
status: accepted # proposed → accepted → in-contract → synced · the rest lands in 0.13.0 (B18): $defs/base.type
requested_by: F01b
contract_version: 0.1.0
---

# Tidy: non-negative problem amounts; `base.type` in the WS schema

## Why the frontend needs it
1. `Problem.shortfallSantim` (INSUFFICIENT_FUNDS) and `Problem.lateByMs` (TOO_LATE) are plain integers. A shortfall
   or a lateness is never negative, and `toProblem()` drops a negative value; the contract should say the same so
   both sides agree (A4b "You need ETB 4 more", C8 "0.4 s before your bid arrived").
2. `ws-events.schema.json` `$defs/base` lists `type` in `required` without declaring it (each message declares it).
   Valid JSON Schema, but ajv's strict mode rejects it; our schema test has to switch `strictRequired` off.

## Proposed change
```yaml
    Problem:
      properties:
        shortfallSantim: { type: integer, minimum: 1, description: Only for INSUFFICIENT_FUNDS }
        lateByMs: { type: integer, minimum: 0, description: Only for TOO_LATE }
```
```json
"base": { "type": "object", "required": ["type", "dropId", "seq", "serverTime"],
  "properties": { "type": { "type": "string" }, "dropId": …, "seq": …, "serverTime": … } }
```

## Golden cases
None.

## Clients affected
Mini-app (none visible; tests and mocks).

## Until it lands
`toProblem()` keeps dropping negative or non-integer amounts (the screen shows its line without the number); the
WS schema test keeps `strictRequired: false`.
