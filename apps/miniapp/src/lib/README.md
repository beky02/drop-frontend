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
  **A wait for a token always ends (F05d):** `POST /auth/refresh` and `POST /auth/telebirr` get 20 s each (then
  NETWORK), `getAuthCode()` 60 s (then the sign-in error), so a wait can be 80 s, or 100 s after a refused refresh.
  `pending()` is that work, which the live client's ticket timeout waits for.
  **A refresh token is never sent twice if it may have been used** (the contract's Sessions rule): it leaves
  `sessionStorage` when sent and comes back only with a valid session, or after a problem+json 429 `RATE_LIMITED` or
  503 `INTERNAL` with `Retry-After`, and then it isn't sent again before that delay (F05e). A 2xx without a session is
  never adopted or stored.
  **After a spent token (F05e G1):** the request fails as it is, and a later request's 401 asks telebirr for a new
  code (a 401 already on its way when the refresh failed doesn't). The screen, socket and identity stay while telebirr
  works; its answer is the hand-over. No answer from the exchange fails that request NETWORK and keeps the screen.
  **Automatic sign-ins are limited (F05e G2):** 3 in any 15 minutes, after a spent token or a refused refresh; then
  the sign-in error. The first sign-in and "Try again" don't count.
  Its snapshot's `identity` (F02d) changes once per hand-over to another identity: as it begins for a refused refresh,
  the sign-in limit, or a sign-in after `anonymous` or an error; when telebirr has answered for a spent refresh token
  (a fall to `anonymous` included). It doesn't change on the first sign-in, a refresh or
  consent. It is not a user id (the contract's `Session` has none). A request that got a 401 is sent again only for
  the identity it was sent for: after a hand-over its 401 comes back. That covers one request, not the action: a
  mutation's resend or a continuation is a new request, which `acting-as.ts` checks.
- `acting-as.ts` (F04c) — `useActingAs(session)`: the identity the render shows, as `current()` and a per-request
  `middleware`. Every write puts it in its variables at the tap and passes the middleware: a request whose identity
  has handed over isn't sent and fails `UNKNOWN` (never retried, never shown as a refusal). After an `await`, check
  `current()` before starting anything, and in a callback before changing what the next identity sees (K6: consent,
  language; `createAppQueryClient` skips a late write's `CONSENT_REQUIRED` the same way).
- `owner.ts` (F04d) — whose a money record is: `Me.userId`, only for an action that still holds the session
  (`knownOwner` from the cache, `ownerOf` by a deadline). Anything money keeps across a hand-over or a reload is
  stored per owner, never per drop or tab alone.
- `tab-store.ts` (F04d) — sessionStorage that says whether a write was saved (written and read back). A refused write
  lasts until a reload, and "can't say" (`undefined`) is never read as "nothing" (`null`).
- `answer-by.ts` (F04d) — an answer by a deadline, else NETWORK (the outcome is unknown: release nothing). Pass its
  signal to the request, so a late one isn't sent.
- `session-gate.tsx` (F02b) — `useSession()`, and `SessionGate` (in `providers.tsx`): starts the session, sends a user who
  hasn't consented to `/welcome`, shows a failed sign-in (G3's copy offline, the generic error otherwise) with "Try again".
  Its route is keyed on the session's `identity` (F02e): a hand-over remounts it, so no screen keeps the previous
  identity's state.
- `query-client.ts` (F02c, F02d) — `createAppQueryClient` (a `CONSENT_REQUIRED` answer anywhere asks for consent
  again) and `forgetPreviousUser`: when the session's `identity` changes it removes every query answered for the
  previous token (`isUserScopedKey`: everything but the spectator's `drops`/`drop` reads). `providers.tsx` subscribes
  it in an effect.
- `mocks.ts` (F01d, F02b) — the only module that imports the mocks (the MSW worker and the mock telebirr bridge, exposed
  as `window.__dropTelebirr`); `api.ts` loads it with `import()` in mock mode only, so a live build has none of it (lint
  enforces the first, `pnpm verify` checks the build output for the second).
- `live.tsx` (F05b) — the live socket for the whole app (`AppLiveProvider` in `providers.tsx`; screens read
  `useLiveDrop`). `createAppLive` builds the client on the app's `api`, refetches the user's state (invalidates
  `GET /drops/{id}/me` and `GET /wallet`) after a snapshot without a `you` — at most once per 2.5 s per drop, the last
  one trailing — and at once when a drop is cancelled or postponed, and builds a **new client whenever the session's
  `identity` changes** (F02d; a socket keeps its ticket's identity; every `useLiveDrop` resubscribes).
  A refused ticket is logged by code and status only. Development and mock builds load the contract validator with
  `import()` and accept loopback `ws:` (the local fake live server); a live build has neither (`pnpm build` checks). Mock
  builds also expose `window.__dropLive` (`follow`, `unfollow`, `view`) for Playwright, set in `mocks.ts` through
  `api.ts`'s `exposeLive`.
