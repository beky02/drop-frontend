---
name: contract-request
description: Write up a change the mini-app or admin needs from the API contract (a missing field, endpoint, WS event field, enum value, error code or example) for drop-backend, which owns the contract. Use when a task needs something contracts/openapi.yaml or contracts/ws-events.schema.json does not have. Never edit contracts/ here.
argument-hint: <what the frontend needs>
---

# Contract request

Needed: $ARGUMENTS

The contract is owned by drop-backend (`../drop-backend/contracts`, or `CONTRACTS_SRC`). This repo only
holds a synced copy (`contracts/SYNC.md`), so the change is made there as a backend task, then synced here
with `pnpm contract:sync`.

1. **Confirm it's really missing.** Search `contracts/openapi.yaml` and `contracts/ws-events.schema.json`
   (the `snapshot` and `you` payloads carry a lot) for the data under another name. If it can honestly be
   derived from what exists (e.g. max spend = entry fee + ladder total, both in the snapshot), do that and
   say so in the task's plan instead of requesting.
2. **Keep it additive**: new optional fields, new endpoints, new enum values, new error codes. If only a
   breaking change would do, stop and explain the alternatives to the user.
3. Write `docs/contract-requests/<NNN>-<slug>.md` (next number; create the folder if needed):

   ```md
   ---
   status: proposed # proposed → accepted → in-contract → synced
   requested_by: F<id>
   contract_version: <contracts/VERSION when written>
   ---

   # <title>

   ## Why the frontend needs it
   The screen and frame (e.g. C11, F7), and what a user sees without it today.

   ## Proposed change
   Exact YAML for `openapi.yaml` (schema, path, error code, example) or JSON Schema for
   `ws-events.schema.json`, in the contract's style; examples consistent with the design sample data
   (Galaxy A17, ETB 85 balance, Selam_42…).

   ## Golden cases
   Rows to add to a `contracts/golden/*.csv`, if the change affects clock, fee or limit maths. Otherwise
   "none".

   ## Clients affected
   Mini-app, admin.

   ## Until it lands
   What the UI does meanwhile: hide the element, show the documented fallback, keep it behind a flag.
   Never a made-up value.
   ```

4. Add a line linking the file under "Contract requests" in the task's `docs/tasks/<ID>/report.md`
   (CLAUDE.md requires it there).
5. Tell the user: the request file, and that it needs a drop-backend task (`/task` there) to change the
   contract. After that lands: `pnpm contract:sync` here (its own PR, `contracts: sync <version>`), set the
   request to `synced`, and finish the UI.
6. Never work around a missing contract field: no undocumented endpoint, no MSW handler or fixture that
   returns a field the contract doesn't define, no hard-coded data that should come from the API.
