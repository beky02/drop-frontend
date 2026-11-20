# Mini-app lib

App-wide plumbing, added by the task that needs it (KICKOFF §3): session (telebirr auth → JWT, F02b), the query client, analytics, and the error code → screen map (design-spec §6).

- `api.ts` (F01d, F02b) — the one API client (`api`), its `session`, `loadTelebirr` and `API_MODE`. `NEXT_PUBLIC_API_MODE`
  is resolved by `next.config.ts` (`scripts/api-mode.mjs`): unset is `mock` under `next dev` and `live` under `next build`.
  In mock mode every request waits for the MSW worker (`apiReady()`, warmed up in `app/providers.tsx`), goes to
  `MOCK_BASE_URL`, and the telebirr bridge is the mock; in live mode requests go to `NEXT_PUBLIC_API_BASE_URL` (default
  `http://localhost:8000/v1`) and the bridge is telebirr's real one. The choice is made at build time, never at runtime.
- `session.ts` (F02b) — sign-in through telebirr (`getAuthCode()` → `POST /auth/telebirr`), tokens in memory and
  `sessionStorage["drop.session"]` (never `localStorage`, a cookie, the URL or a log), `getToken()` for the client, and its
  `fetch`: a 401 triggers one shared `POST /auth/refresh` and the request is sent once more as it was (same
  Idempotency-Key). A refused refresh signs in again through telebirr; outside telebirr there is no session (`anonymous`).
- `session-gate.tsx` (F02b) — `useSession()`, and `SessionGate` (in `providers.tsx`): starts the session, sends a user who
  hasn't consented to `/welcome`, shows a failed sign-in (G3's copy offline, the generic error otherwise) with "Try again".
- `mocks.ts` (F01d, F02b) — the only module that imports the mocks (the MSW worker and the mock telebirr bridge, exposed
  as `window.__dropTelebirr`); `api.ts` loads it with `import()` in mock mode only, so a live build has none of it (lint
  enforces the first, `pnpm verify` checks the build output for the second).
