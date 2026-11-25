---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F04e
contract_version: 0.12.1
---

# What a repeat of an Idempotency-Key gets while its first request is still running

## Why the frontend needs it
Since F04d the mini-app stops waiting for a top-up's create (`POST /wallet/topups`) after 60 s and keeps the order's
key (A4b, G4: "Check again"). The user can then try again, and the client resends once after a lost answer, both with
the **same** Idempotency-Key (CLAUDE.md rule 5). So a repeat can now reach the server while the first request with
that key is still running there, for example while the server's call to telebirr hangs. The join has the same shape:
it resends once after a lost answer, and "Try again" reuses its key.

The contract says what a repeat gets **after** the first request finished (the stored response, or a re-evaluation
of a failure). It doesn't say what it gets **while** the first is still running:

- **The join:** our copy (0.12.1) says only that a join with a *different* key answers 503 while one is in progress.
  drop-backend main's 0.12.2 (not synced here yet) already answers this for the join: "another one, with the same key
  or another, answers 503 `INTERNAL` with `Retry-After` at once (nothing charged or stored); retry it with its key."
  Thank you. Nothing more is needed for the join, except the global rule below.
- **`POST /wallet/topups`:** nothing. Does the repeat wait for the first, answer 503, 409, 422, or continue the order
  (and then can it carry a `telebirrPayload` while the first may also return one)? Each needs different handling:
  a payload handed out twice could open two payment sheets for one order; a wait that outlasts our 60 s is read as
  "no answer"; a 422 would read as a refusal.

Without it, a user who taps Try again on G4 while the first create is still running gets whatever the server happens
to do, and the app guesses.

## Proposed change
Wording only, in the contract's style. No new field, status or code.

1. **The Idempotency-Key rule** (the `info.description` bullet), after "a request that failed is simply
   re-evaluated", add:

   ```yaml
   A request whose key is still in progress (its first request hasn't been answered yet) answers 503 `INTERNAL`
   with `Retry-After` at once, without waiting for it: nothing was changed or stored by this request, and the first
   one goes on. Retry after `Retry-After` with the same key: you then get the first one's stored response, or a
   re-evaluation if it failed. (Routes that differ say so.)
   ```

2. **`POST /wallet/topups`**, its `503` description:

   ```yaml
   "503":
     description: >-
       INTERNAL (briefly busy, or the database couldn't be reached for a moment, or a request with this
       Idempotency-Key is still in progress). This answer moved no money and holds no payload. An order may already
       be recorded for the key, and then holds its room as Cap says. Retry after `Retry-After` with the same
       Idempotency-Key: that order is continued.
   ```

   If the backend instead lets a repeat continue the order while the first is running, please say that only one of
   the two answers can carry a non-null `telebirrPayload`, and which.

3. **`POST /drops/{dropId}/join`:** keep 0.12.2's sentence as it is.

4. Changelog under **Frontend (mini-app)**.

## Golden cases
None (no clock, fee or limit maths).

## Clients affected
Mini-app (top-up A4b/G4, join A4). Admin: none (its writes are single requests with no client resend).

## Until it lands
Nothing is built on it. The mini-app already treats a 503 with `Retry-After` as "busy, nothing decided": it keeps the
key and the kept order and retries with the same key. A repeat that waits instead is cut by the 60 s deadline and the
order stays kept ("Check again"). A 422 would show a refusal while an order may exist: that is the case this request
closes.

## Questions for drop-backend
- Bids (`POST /drops/{dropId}/bids`) have their own namespace and "the first decision is final". Does a bid repeated
  while its first request is still in progress answer the same 503? The live room resends a bid once after a lost
  answer.
