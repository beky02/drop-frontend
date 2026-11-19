# F01b — report (contract sync and API client)

Branch `task/F01b-contract-api-msw`. F01b was split at its plan gate; the MSW mocks and API mode are F01c.

## Review brief

- **Contract pipeline** (`scripts/sync-contracts.mjs` + `.test.mjs`, root `package.json`): `pnpm contract:sync`
  copies `CONTRACTS_SRC` → `contracts/`, writes `VERSION` from `info.version` (refuses lower / non-semver),
  regenerates `packages/api/src/schema.d.ts` (openapi-typescript) and `packages/live/src/ws-types.ts`
  (json-schema-to-typescript); `--check` writes nothing; `--check-generated` now runs in `pnpm check` (CI).
- **API client** (`packages/api/src/{client,problem,idempotency,retry,index}.ts` + tests): bearer from
  `getToken()` per request, late-bound fetch, branded UUID v4 keys, `toProblem()`/`ApiError`/`unwrap()` with
  every contract code + `NETWORK`/`UNKNOWN`, retry policies (queries; opt-in one retry for chargeable mutations).
- **Live types** (`packages/live/src/{index,ws-types.test}.ts`): re-exported message types; one schema-checked
  sample per message. **Mini-app**: `providers.tsx` query retry default; `@drop/api` dependency + transpiled.
- **Where the risk is**: the retry of chargeable mutations (relies on the server replaying by key); token
  handling in the middleware; `--check-generated` being the only guard against a hand-edited generated file;
  `toProblem()` dropping fields the contract doesn't define for a code (e.g. `breakUntil` on `EXCLUDED`).
- **Your decisions** (plan gate, 19 Nov 2026): approve the plan with the split → F01c takes MSW + API mode.
- **Not done here**: MSW handlers/fixtures/scenarios and `NEXT_PUBLIC_API_MODE` (F01c); session/401/refresh
  (F02); `useLiveDrop` (F05); contract requests for the gaps in plan.md (deferred to F02/F10).
- `contracts/` has **no diff**: the real sync from drop-backend 0.1.0 was byte-identical.
