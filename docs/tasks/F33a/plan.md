# F33a — plan (the phase-1 session, the gate, A1, the consent view, logout)

**Auto-approved** (chain mode, lane A, 29 Nov 2026). Split from F33 at its plan gate on the lead's scope (F33a ~4 h,
then F33b, F33c). Owner copy questions sent to the PM (29 Nov), built on the defaults below (each a one-line change).

## Understanding
Phase 1 has no telebirr sign-in: the app starts anonymous unless a session is stored, and the phone login (F33b/F33c)
calls `signIn(session)`. Anyone can log out (`POST /auth/logout`), and a refused refresh now signs out instead of asking
telebirr. Protected routes send an anonymous user to A1 with `next`; A1 is the phase-1 welcome (the phone button, the
telebirr button only behind its flag); a user who must consent sees the consent view at `/welcome`. F04f's SEC1–SEC3 and
`retry()` close here.

## Doc conflicts and decisions
- **D1 Copy defaults (asked, 29 Nov; all four approved by the owner the same day, money-copy.md, board ee8d184):** A1's phone button = A2's title "Log in or sign up" / "ይግቡ ወይም ይመዝገቡ"
  (handoff `auth.phTitle`); A1's facts = the handoff's facts 2 and 3 (the "from ETB" one is pending in money-copy);
  Me's row "Log out" / "ውጣ" (handoff `me.logout`), and since the owner's F34c answers (29 Nov) its "Lost your phone?"
  note (`me.logoutSub`) under it; `flags.otpLogin` false → no phone button.
  All by script from `docs/handoff/i18n/{en,am}.json`.
- **D2 A refused refresh signs out** (the lead's fix 4; the PM confirmed, 29 Nov): clear, anonymous, new identity; a protected route then goes to
  `/welcome?next=`. The automatic telebirr sign-in and its limit (AUTO_SIGN_IN) go; `SignInError` stays for A1's
  telebirr button (flag on) only.
- **D3 The mock world** (changed while building, 29 Nov): `createSession`'s `insideTelebirr`, set only by the mock
  build (`lib/api.ts`'s mock branch) and the test harnesses (`test/app.ts`, `test/live-room.tsx`, the tests that call
  `createAppApi` themselves): the user is inside the mock telebirr, which signs them in at start and again in a
  hand-over (V1's way, AUTO_SIGN_IN kept as its loop guard). Seeding a stored session instead would have turned every
  hand-over test (52 of them) into "signed out, then signed in": two identities where they assert one. A live build
  leaves it off: it starts anonymous, a refused refresh signs out (D2), and the phone signs in. Phase 1's rules have
  their own tests on a stored session reloaded with it off. "Outside telebirr" stays the way a test is signed out.
- **D4 SEC1's seam:** `answerBy` keeps its open deadlines; `abortOverdue()` aborts every controller whose deadline has
  passed on the monotonic clock; the session calls it right before the 401 resend, and the request's following signal
  then reads aborted (the existing check refuses to send late). SEC2: the resend is `new Request(again, { signal:
  request.signal })`. SEC3: `forgetPreviousUser` sets the identity after its reset batch.
- **D5 Consent's busy answer (0.13.22, the PM):** a same-key repeat while the first runs answers 503 `INTERNAL` +
  `Retry-After`: the consent view keeps the key and resends after the wait (status + code, never `detail`).
- **D6 `next`:** honoured only when its path is a routes.ts path (no scheme, no `//`); otherwise `/`.

## Design
- `lib/session.ts`: `start()` (restore, else anonymous), `signIn(session)`, `signOut()`, `signInWithTelebirr()` (A1's
  button), `retry()` joins any work in flight; `refresh()`'s 401 → sign out; SEC1/SEC2 in `fetch`. A refresh that
  answers after a logout or a phone sign-in is dropped (never signs back in or out), and a new refresh token it got is
  revoked with `POST /auth/logout`.
- `lib/answer-by.ts`: the open-deadline registry, `abortOverdue()`.
- `lib/query-client.ts`: SEC3.
- `lib/session-gate.tsx`: the protected list, `/welcome?next=`, consent routing, signed-in on `/welcome` → next or `/`.
- `features/auth/welcome-screen.tsx` (A1, V2Auth board), `features/auth/consent-view.tsx` (the kit; today's logic via
  `features/welcome/{consent-version,use-accept-consent}.ts`), `features/auth/welcome-route.tsx` (which of the two),
  `features/auth/components/{language-toggle,check-card,welcome-art}.tsx` (F33b/c reuse the toggle and the card);
  `app/welcome/page.tsx`. routes.ts gives `/welcome` A1's heading (`auth.title`): the exported HTML is A1, and the
  route loops open it signed out (`e2e/routes.ts` `userFor` → `SIGNED_OUT`, which sets the mock-only sessionStorage
  switch `drop.mocks.telebirr` that `lib/mocks.ts` reads: `outside` or `refusing`). The consent view's title is
  checked by `e2e/welcome.spec.ts`.
- After Log out the gate sends the user from `/me` to `/welcome?next=%2Fme%2F` (the protected-route rule as specified):
  whoever logs in next comes back to their own Me.
- `features/me`: the Log out row → `signOut()` → `/welcome`.
- Mocks: `POST /auth/logout` 204; the seeded session.
- Copy: `auth` (A1's lines) and `me.logout` from the handoff by script; `welcome`'s V1 keys go with the V1 screen.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Auth | `/welcome` | anonymous, `telebirrLogin` off | outside the mock telebirr | auth-welcome |
| V2Auth | `/welcome` | `telebirrLogin` on | the mock config's flag, set while `/config` is held | auth-welcome-telebirr |
| V2Auth | `/welcome` | the telebirr sign-in failed | flag on, the mock bridge refuses | auth-welcome-error |
| — | `/welcome` | the consent view: unchecked, checked, sending | a first-time user (`consentVersion: null`) | consent-unchecked, -checked, -sending |
| — | `/welcome` | the consent view: refused | `/me/consent` held, then 500 | consent-error |
| G3 | `/welcome` | the consent view: offline | `consent:NETWORK` | consent-offline |

## Files
`lib/{session.ts,session.test.ts,session-gate.tsx,session-gate.test.tsx,query-client.ts,answer-by.ts,api.ts,mocks.ts}`,
`test/{app.ts,live-room.tsx,screen.tsx}`, `lib/query-client.test.ts` (SEC3, new), and outside `owns` for D3's one-line
`insideTelebirr: true` only: `lib/token-wait.test.tsx`, `app/providers.test.tsx`, `app/providers-slots.test.tsx`; and
for the gate's protected routes, one signed-out test each (now "to A1 with next", not the screen's own way out):
`features/live/room.test.tsx`, `features/join/joined-screen.test.tsx`, `features/wait/wait-room.test.tsx`, and after
the merge of main `features/limits/limits.test.tsx` (F34b's `/me/limits`); `features/auth/**`, `features/welcome/**` (the V1 screen goes),
`features/me/**` (the row; `safe-https.ts` shared with A1), `app/welcome/page.tsx`, `lib/page-messages.ts`, `routes.ts` (the /welcome row),
`i18n/messages/{auth,welcome,me}/*`, `mocks/areas/auth/**`, `e2e/{auth.spec.ts,auth.ts,welcome.spec.ts,welcome.ts,
session.spec.ts,routes.ts,check-screen.ts}`; any e2e or test that leaned on the automatic sign-in (listed in the report).

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `session.test.ts` | restore/anonymous; signIn/signOut identities and caches; logout failures; refused refresh; SEC1 (overdue aborted before the resend), SEC2 (a clone without the signal), retry() during a refresh, SEC3 — each red first |
| 2 | `session-gate.test.tsx` | protected → `/welcome?next=`; a bad `next` → `/`; consent view |
| 3 | `consent-view.test.tsx` | one key per tap; 503 + Retry-After → the same key after the wait; fake timers |
| 4 | `e2e/auth.spec.ts` | the five states en + am |
| 5 | `me` test | Log out → `POST /auth/logout`, `/welcome`, anonymous |
| 6 | gate | plan §4 |

## Risks
Security: tokens only in the one sessionStorage key; logout clears it whatever the answer; `next` limited to routes.ts
paths; SEC1–SEC3. The mock seeding must not reach a live build (`lib/mocks.ts` is mock-only; api-mode's check).

## Out of scope
A2/A3 (F33b), A4 (F33c); telebirr login and linking; "log out of every device".
