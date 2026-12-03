# Mini-app lib

App-wide plumbing, added by the task that needs it (KICKOFF §3): session (telebirr auth → JWT, F02b), the query client, analytics, and the error code → screen map (design-spec §6).

- `api.ts` (F01d, F02b) — the one API client (`api`), its `session`, `loadTelebirr` and `API_MODE`. `NEXT_PUBLIC_API_MODE`
  is resolved by `next.config.ts` (`scripts/api-mode.mjs`): unset is `mock` under `next dev` and `live` under `next build`.
  In mock mode every request waits for the MSW worker (`apiReady()`, warmed up in `app/providers.tsx`), goes to
  `MOCK_BASE_URL`, and the telebirr bridge is the mock; in live mode requests go to `NEXT_PUBLIC_API_BASE_URL` (default
  `http://localhost:8000/v1`) and the bridge is telebirr's real one. The choice is made at build time, never at runtime.
- `session.ts` (F02b) — sign-in through telebirr (`getAuthCode()` → `POST /auth/telebirr`), tokens in memory and
  `sessionStorage["drop.session"]` (never a cookie, the URL or a log). Outside telebirr the refresh token is kept between
  launches in `localStorage["drop.refresh"]` with its login marker, and nothing else ever goes there (F63, "Stay signed
  in"): a launch with no session in its tab refreshes once, silently; every refresh, in any tab, runs under one lock and
  sends only the kept token. `getToken()` for the client, and its
  `fetch`: a 401 triggers one shared `POST /auth/refresh` and the request is sent once more as it was (same
  Idempotency-Key). A refused refresh signs in again through telebirr; outside telebirr there is no session (`anonymous`).
  **A wait for a token always ends (F05d):** `POST /auth/refresh` and `POST /auth/telebirr` get 20 s each (then
  NETWORK), `getAuthCode()` 60 s (then the sign-in error), so a wait can be 80 s, or 100 s after a refused refresh.
  `pending()` is that work and `onWork()` says when it begins: the live client's ticket timeout stops for it (F05f).
  **A refresh token is never sent twice if it may have been used** (the contract's Sessions rule): it leaves
  `sessionStorage` when sent and comes back only with a valid session with a new refresh token, or after a
  problem+json 429 `RATE_LIMITED` or 503 `INTERNAL` with `Retry-After`. A 2xx without a session is never adopted or
  stored. After any other failure the request fails as it is and the next 401 signs in with a new code: a hand-over
  as the sign-in begins, which money relies on (F04d; F05e's review).
  **Automatic sign-ins are limited (F05e G2):** 3 in any 15 minutes, after a spent token or a refused refresh; then
  the sign-in error. The first sign-in and "Try again" don't count.
  Its snapshot's `identity` (F02d) changes once when a hand-over to another identity begins: a refused refresh or a
  spent refresh token's 401, the sign-in limit, a fall to `anonymous`, or a sign-in after `anonymous` or an error. It doesn't change on the first sign-in, a refresh or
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
- `mocks.ts` (F01d, F02b) — the module that imports the mocks (the MSW worker and the mock telebirr bridge, exposed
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
- `live-demo/` + `live-demo-slot.tsx` (F06e) — the live room's demo panel for `pnpm dev`: on `/drop/live` in mock mode,
  a "Demo" pill opens a panel that puts the room into any state, pushes live events and sets the next bid's answer
  (`once` mock scenarios), on the fake live server (its `/control`, CORS for this machine's pages) and the browser mock
  together: every message sent to the room is applied to the mock too (`align.ts`), so a bid is answered as the
  room's server would. The room states and events are `@drop/live/testing`'s `demoRoom`/`demoEvent`, shared with
  `pnpm exec jiti e2e/live-demo.ts <state>`. Besides `mocks.ts`, the only module that may import the mocks and
  `@drop/live/testing`; only `api.ts` loads it (`loadLiveDemo`, `import()` behind the mode), so a live build has none of
  it (`pnpm build` checks its marker `__dropLiveDemo__`). English only: dev tooling, not user copy.
