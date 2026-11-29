---
id: F33a
title: "Login part 1: the phase-1 session, the gate, A1 welcome, the consent view, logout"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F30, F31]
lane: A # split from F33 at its plan gate (29 Nov 2026, the lead's scope); lane A takes F33 (the PM)
backend: [B16, B16a, B18]
owns:
  - apps/miniapp/app/welcome/page.tsx
  - apps/miniapp/src/features/welcome/** # consent-version.ts and use-accept-consent.ts kept; the V1 screen goes
  - apps/miniapp/src/features/auth/** # A1 and the consent view (F33b/F33c add the rest)
  - apps/miniapp/src/lib/{session.ts,session.test.ts,session-gate.tsx,session-gate.test.tsx,query-client.ts,api.ts,answer-by.ts,mocks.ts}
  - apps/miniapp/src/test/{app.ts,live-room.tsx,screen.tsx} # the mock world's "inside telebirr" = a stored session
  - apps/miniapp/src/features/me/** # Me's Log out row only (F30a left it to F33)
  - apps/miniapp/src/lib/page-messages.ts # the welcome entry only
  - packages/i18n/src/messages/{auth,welcome,me}/* # auth's A1 lines; welcome's V1 keys go; me's Log out row
  - packages/api/src/mocks/areas/auth/** # logout, and the seeded session's tokens
  - apps/miniapp/src/routes.ts # the /welcome row only
  - e2e/{auth.spec.ts,auth.ts,welcome.spec.ts,welcome.ts,session.spec.ts,routes.ts,check-screen.ts}
  - docs/tasks/F33a/**
frames: ["V2Auth"]
touches_money: false # A1's "from ETB {minEntry}" fact is pending in money-copy: not shipped
touches_live: false
touches_ui: true
touches_api: true # logout; consent's 503 + Retry-After (0.13.22, the PM)
touches_security: true # tokens, the stored session, logout, SEC1–SEC3, next=
---
# F33a — the phase-1 session, the gate, A1, the consent view, logout

**Split from F33** (29 Nov 2026, the lead's scope: F33 ~9–11 h → F33a ~4 h, F33b ~3.5–4 h, F33c ~2.5 h, in that order).
F33's spec is the source: its **Session**, **SessionGate** and **A1** bullets, the consent view, and the logout row.

## Scope
- **Session** (`lib/session.ts`), smallest change: `start()` restores the stored session, else `anonymous` (the
  telebirr bridge signs in only from A1's button while `flags.telebirrLogin` is on); `signIn(session)` (verify's
  SIGNED_IN, signup's 201: F33b/c call it) stores it and starts a new identity; `signOut()` → `POST /auth/logout
  {refreshToken}` (bounded; a failure or no answer still signs out), clears the stored session and the previous user's
  cache, new identity, → `/welcome`. A refused refresh in phase 1 signs out (no telebirr to ask) — the lead's fix 4.
  The F04f rows: SEC1 (the 401 resend checks the request's own deadline on the monotonic clock), SEC2 (the resend as
  `new Request(again, { signal })`), SEC3 (`forgetPreviousUser` sets the identity after its reset batch), `retry()`
  during a refresh joins it.
- **The mock world** (tests and the mock build): "inside telebirr" (the mock bridge) means a stored session — the
  harnesses and `lib/mocks.ts` seed the mock's session before the app starts, so every signed-in test stays signed in;
  "outside telebirr" stays the way a test is signed out.
- **SessionGate:** every route public except `/me*`, `/claim*`, `/drop/wait`, `/drop/joining`, `/drop/joined`,
  `/drop/live`; anonymous there → `/welcome?next=<path and query>`, `next` honoured only for a routes.ts path; signed in
  on `/welcome` → `next` or `/`; `consentRequired` → `/welcome`, which shows the consent view.
- **A1 `/welcome`** (phase-1 variant, F33's bullet): the language toggle, logo, hero, title, the facts that aren't
  pending (the lead's fix 6), the phone button (→ `/login`, F33b's page; a placeholder until then), the telebirr button
  and note only with `flags.telebirrLogin`, the legal line with `config.consent`'s urls (`https:` only).
- **The consent view** on the kit (today's `features/welcome` logic): `POST /me/consent` with one key; a same-key
  repeat answered 503 `INTERNAL` + `Retry-After` resends with the key after the wait (0.13.22, the PM; matched on the
  status and code, never the `detail`).
- **Me's Log out row** → `signOut()`.
- The V1 welcome screen and its tests go; the consent view's tests run on fake timers (F02c Q2).

Out: A2, A3 (F33b); A4 (F33c); telebirr login and linking (phase 2).

## Acceptance criteria
F33's 6, 7, 8 and 10, plus F33's 9 for A1 (flag off, flag on, telebirr error), the consent view and offline:
1. `session.test.ts`: `start()` restores else `anonymous` (no bridge call); `signIn`/`signOut` change the identity and
   clear the previous user's cache; logout signs out after a failed or lost `/auth/logout`; a refused refresh signs
   out; SEC1, SEC2, `retry()` during a refresh, SEC3's order — each shown red, then green (SEC2: a stub Request whose
   `clone()` drops the signal, or why it can't go red).
2. `session-gate.test.tsx`: the protected list; `next` outside routes.ts ignored; consentRequired shows the consent view.
3. The consent view's tests: one key per tap, the 503 + Retry-After resend with the same key; no real-time waits.
4. `auth.spec.ts` `checkScreen()` en + am: A1 (flag off, flag on, telebirr error), the consent view, offline.
5. Me's Log out: `POST /auth/logout`, then `/welcome`, signed out.
6. Gate output (plan §4).
