# contracts/ (synced copy — do not edit)

Source of truth: `drop-backend/contracts/`. Update with:

```bash
CONTRACTS_SRC=../drop-backend/contracts pnpm contract:sync
```

This copies `openapi.yaml`, `ws-events.schema.json`, `golden/*.csv`, writes `VERSION` (from `info.version`), and regenerates `packages/api/src/schema.d.ts` and `packages/live/src/ws-types.ts`. Commit the result in one PR titled `contracts: sync <version>`.

Need an API change? Write it under "Contract requests" in your task's `report.md` and raise it in drop-backend — never patch these files here.
