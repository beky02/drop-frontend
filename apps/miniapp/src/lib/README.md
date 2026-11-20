# Mini-app lib

App-wide plumbing, added by the task that needs it (KICKOFF §3): session (telebirr auth → JWT, F02), the query client, analytics, and the error code → screen map (design-spec §6).

- `api.ts` (F01d) — the one API client (`api`) and `API_MODE`. `NEXT_PUBLIC_API_MODE` is resolved by `next.config.ts`
  (`scripts/api-mode.mjs`): unset is `mock` under `next dev` and `live` under `next build`. In mock mode every request
  waits for the MSW worker (`apiReady()`, warmed up in `app/providers.tsx`) and goes to `MOCK_BASE_URL`; in live
  mode to `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000/v1`). `getToken` arrives with the session (F02).
- `mocks.ts` (F01d) — the only module that imports the mocks; `api.ts` loads it with `import()` in mock mode only,
  so a live build has none of it (lint enforces the first, `pnpm verify` checks the build output for the second).
