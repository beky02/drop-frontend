---
id: F63
title: "Stay signed in between launches (phase 1): the refresh token kept on the phone, one silent refresh per launch, safe across tabs"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # right after F60, before F62 (the PM, 3 Dec 2026): sign-in-first must not ship without it
depends_on: [F60]
frames: ["V2Auth"]
touches_money: false
touches_live: false
touches_ui: false # what a returning user sees: Home, not Welcome and an SMS code
touches_api: true # POST /auth/refresh at launch; POST /auth/logout ends it
touches_security: true # where the refresh token lives; rotation across tabs; logout
owns:
  - apps/miniapp/src/lib/session.ts # the storage of the session: refresh token kept, access token as today
  - apps/miniapp/src/lib/session.test.ts
  - apps/miniapp/src/lib/api.ts # the storage choice
  - apps/miniapp/src/lib/session-gate.tsx # "a stored session" now includes the kept refresh token
  - apps/miniapp/app/layout.tsx # F60's inline script reads the same storage (only if it must)
  - e2e/auth*.spec.ts
  - e2e/live-backend.smoke.ts # one step: a new page in the same browser is still signed in
  - docs/tasks/F63/**
---
# F63 — Stay signed in between launches

**Read first:** `lib/session.ts` (the session is `{ accessToken, refreshToken, consentRequired }` in
`sessionStorage`, "never localStorage"; the one shared refresh; `revoke`); `lib/api.ts`'s `storage`;
`POST /auth/refresh` and `POST /auth/logout` in the contract (refresh rotates the token; an unknown, expired or revoked
one is 401); drop-backend's B16 (O34): **each refresh token lives 30 days, sliding; a session ends 90 days after its
login at most**; F60's spec (sign in first; its inline script hides the page when there is no stored session).

## Goal
The owner, 3 Dec 2026, asked whether people should stay signed in between app launches in phase 1: **"Stay signed in"**.
- Today the session lives in `sessionStorage`, so it ends whenever the app or tab closes.
- With F60 (sign in first), every launch would cost a new SMS code. That's AfroMessage cost, drop-backend's daily code
  limit per number, and friction.
- drop-backend's refresh token is built for staying signed in (30 days sliding).

## Scope
1. **Keep the refresh token on the phone** (`localStorage`, one key). The access token can stay as today (memory,
   `sessionStorage` for reloads), so a stolen copy of storage gives only what one refresh gives. The plan may choose
   otherwise with the security reviewer, and says why.
2. **At launch:** no access token but a kept refresh token → one silent `POST /auth/refresh` before the gate decides.
   That's one call per launch instead of an SMS. Success → signed in, `next` honoured as F60 says. A 401 (expired,
   revoked, the 90-day cap) → the kept token is removed and Welcome shows. No error screen for that ordinary case.
3. **Rotation:** every refresh's new refresh token replaces the kept one at once. Never keep two.
4. **Several tabs or windows:** one refresh at a time across them (a lock through `storage` events or
   `BroadcastChannel`, or by re-reading storage before refreshing). The others take the new token, so a reused token
   never makes drop-backend revoke the session.
5. **Log out** (Me) revokes and removes the kept token on this phone. Help's "log out of every device" stays as today
   (the team ends the sessions).
6. **Inside telebirr (phase 2, `flags.telebirrLogin`)** the bridge signs in by itself as today. Keep the token there
   too only if it changes nothing for the bridge's flow; say so in the plan.
7. **F60's first-paint rule** ("no stored session" hides the page until the gate decides) counts the kept refresh token
   as a stored session, so a returning user sees no blank page wait beyond the one refresh.

Out:
- Changing drop-backend's lifetimes (30 days sliding, 90 days max: theirs).
- "Remember this device" choices or a PIN (not asked for).

## Acceptance criteria
1. e2e (mock build): sign in → close the page → a new page in the same browser lands on Home signed in after one
   `POST /auth/refresh`, with no SMS code. Log out → a new page lands on Welcome. A refresh answered 401 → Welcome, the
   kept token gone.
2. Unit tests, each seen failing first: rotation replaces the kept token; two tabs refreshing at once send one refresh;
   nothing else is ever written to `localStorage` (no access token there, no phone number); logout clears it.
3. The smoke: after sign-up, a new page in the same context is still signed in (one refresh), on drop-backend.
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: security (lead), quality, spec, contract-keeper.

## Notes
- Size S–M (~1.5–2 h).
- Ship F60 and F63 in the same push: sign-in-first alone would ask for a code at every launch.
- Security note for the reviewer: `localStorage` is readable by any script on the origin. The mini-app's CSP allows
  only `'self'` scripts and per-page hashed inline ones (F56), with no third-party script, so the exposure is the same
  as today's `sessionStorage` for as long as the token lives. A shared phone stays signed in until someone logs out.
