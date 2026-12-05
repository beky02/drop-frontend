# F79 plan: the V3 sign-in sheet

**Auto-approved** (chain and lane mode, lane B; the PM's message of 5 Dec 2026 is the gate's answers: our contract, query
params, Telegram and the voice code hidden, copy from `strings/*.json` pasted literally, security leads the review).

## Understanding
A guest signs in without leaving the page they are on. A bottom sheet, opened by the URL
(`?sheet=signin&step=…&reason=…&next=…`), says why (a drop's "Sign in to join" with its line, or the general heading),
takes the number and the 6-digit code, asks a new player for a nickname and the 18+ tick, then goes on to `next` (that
drop's join sheet, for example). It replaces A1–A4 (`/welcome`, `/login`, `/login/code`, `/signup`), which become client
redirects to the sheet on `/` with the same `next`, so old links, the session gate and lane A's interim links keep
working. The logic of A2–A4 (one key per code, the busy 503's resend, waits on the server's clock, the token in memory)
is kept as it is; the screens become V3 steps inside the sheet.

## Doc conflicts and decisions
None that needs the owner. The PM's rules in `docs/v3/plan.md` and the spec settle what the boards and the handoff leave
open:
- **D1 The code step's number is masked**, not the board's full `+251 911 234 142` (spec §4 and §8, the PM: the full number
  only while the player types it). The code and nickname steps show `maskOwnMsisdn` (`+251 9•• ••• 142`, the contract's
  `phoneMaskedOwn` form); the trust line under the field says what other players see, `maskMsisdn` of the typed number
  (`+251 9•• ••• •42`, the contract's `phoneMask` form), and dots only (`+251 ••• ••• •••`) until the number is whole:
  never the board's sample.
- **D2 Telegram, its divider and "Call me with the code" are left out**, whatever `config.otp.voice` says. The owner's
  calls (5 Dec 2026, main 35105900): Telegram comes with F82 once drop-backend has its login, so the start step keeps a
  place for the button and its "or use your phone number" divider above the number (`PhoneStep`'s `above`), drawn
  empty; the voice code is removed for good; one account per phone number.
- **D3 "Pay with telebirr" (the second chip) shows only while `flags.topup` is on** (CLAUDE.md rule 12: phase 1 pays with
  demo money, top-ups hidden). The other two chips always show.
- **D4 The nickname step's verified strip** shows the own mask with its tick, without "verified with Telegram" (the only
  copy the handoff has is Telegram's).
- **D5 The 18+ card keeps the Terms · Privacy links under it** (F70b, the owner: "Links only"), which the board doesn't
  draw. SMS reminders go on (A4's default); the language goes as the app's locale. No language toggle in the sheet: the
  page behind has it.
- **D6 Wrong code:** "That code isn't right. {n} tries left." only with the server's `triesLeft`; without one, "That code
  isn't right." alone (spec §4, AC 3). The two strings are the handoff's line with its sample count made a placeholder.
- **D7 Copy:** the handoff's `signIn` keys go into `auth.signIn` (both languages, by script from the JSON, never retyped).
  Sample values become placeholders: the trust line's mask (`{mask}`), "New code in {time}". The join line has no string
  of its own: it is the drop's own product, date line and fee joined by " · ", as the sample shows. A resend wait of a
  minute or more uses today's `auth.resendIn` (minutes; F48b's rule), under a minute the V3 line.
- **D8 History:** the sheet is its own history entry over the page under it (lib/back.tsx's sheet entries, F58),
  extended so a sheet owns more params than `sheet` (`signin`: `step`, `reason`, `next`). Opening from the app pushes it;
  a sheet that arrives in the URL (a redirect, a link) is stacked; a step change replaces it in place; ✕, the backdrop,
  Escape and phone Back close it as one Back. Back from any step closes the sheet (spec AC 2).
- **D9 The old routes and the gate:** `/login`, `/login/code` and `/signup` replace themselves with the sheet on `/`
  (`reason` and `next` carried; `reason=join` also when `next` opens a drop's join sheet, lane A's interim link). `/welcome`
  keeps the consent view for a signed-in user who owes consent, else the same redirect. The session gate sends a guest on
  a protected route straight to the sheet on `/` (one hop, not via `/welcome`); consent stays at `/welcome`.
- **D10 `next`:** `safeNext()` (lib/session-gate.tsx: same origin, a routes.ts path, not a sign-in page, no `//`, no `\`,
  no scheme), and never a URL that opens the sign-in sheet again. A bad `next` is dropped (the general heading, done goes
  where no `next` goes).
- **D11 Done:** signed in and consented → `next`; on the same page with a sheet in it (the detail's join), the entry is
  switched in place, never a second page under it. No `next`: a new player → `/` (Home's first visit is F80's), a
  returning one → the sheet closes. Owing consent → the gate's consent view, which comes back to the sheet's URL, which
  then goes on to `next`. A user already signed in who opens the sheet's URL goes on the same way.
- **D12 The sheet's own dialog** (features/auth/components): the kit's `Sheet` has no place for V3's DROP row above the
  heading, and packages/ui is lane A's in F77. Same behaviour as the kit's: native `<dialog>` with `showModal()`, focus on
  the heading, Tab kept inside, Escape / cancel / backdrop → close, focus given back.
- **D13 The detail's guest Sign in** opens the sheet over the detail (`reason=join`, `next` = that drop's join sheet), not
  `/welcome` (spec Goal: "without leaving the page"). The Home's own buttons are F77's.
- **D1b The trust line is the owner's own copy** ("Other players only see +251 9•• ••• •42"): kept, with the typed
  number's public mask in place of the sample. The contract makes the mask opt-in (off by default: others then see
  "Verified · number hidden"), so the line is an upper bound, still true. Flagged to the PM as an ask, not a blocker
  (the lead's brief).
- **D14 Inside telebirr** = `flags.telebirrLogin` on, as A1 had it: "Continue with telebirr" (the session's telebirr
  sign-in) and "Use another phone number" (the phone form in the same step). A failed telebirr sign-in shows the gate's
  sign-in error with its retry (flag off in phase 1: listed under Gaps).

## Design
- **Contract:** `POST /auth/otp/request`, `POST /auth/otp/verify` (Idempotency-Key per code), `POST /auth/signup`
  (Idempotency-Key per sign-up), `GET /handles/check` and `GET /handles/suggest` (Signup-Token), `GET /drops/by-code/{code}`
  (the join line, only when no copy is cached), `/config` (`phone`, `otp`, `handle`, `consent`, `flags`). No new call,
  no new field, no MSW change.
- **URL module** `features/auth/sign-in-url.ts`: `readSignIn(params)` → `{ step, reason, next, joinCode }`; `sheetNext()`;
  `signInHref(path, { reason, next })`; `openSignIn({ reason, next })` (a pushed sheet entry); `redirectToSheet(params)`
  for the old routes.
- **Host** `features/auth/sign-in-host.tsx` (first load: a few hundred bytes): `useSearchParams` inside its own
  `<Suspense>`; with `sheet=signin` it renders the lazy sheet (`React.lazy`, its own chunk with the `auth` copy via
  `WithMessages`). Mounted by one line in `app-shell.tsx`.
- **Sheet** `features/auth/sign-in-sheet.tsx`: the dialog, the DROP row and ✕, the heading by reason (join: the drop's
  picture, "Sign in to join", the line; general: "Sign in or sign up" and its sub; nickname: its own), the progress
  (Number · Code · Ready), the step, and done. The session is read with `useSettledSession`; signed in and consented →
  done.
- **Steps** `features/auth/steps/`: `phone-step.tsx` (A2's logic: `readPhone`, the refusals and waits), `code-step.tsx`
  (A3's: one key per code, busy-503 resend, lock to `lockedUntil`, expiry, resend after `resendAvailableAt`),
  `nickname-step.tsx` (A4's: Signup-Token check, the suggestions as chips read once on arrival, one key per sign-up,
  consent version), `telebirr-start.tsx`. State between steps: the number and times in the tab store (`login-state.ts`,
  unchanged), the sign-up token in memory. A step without its state (a reload on `code` with an empty tab, `nickname`
  without a token) goes back to `start`.
- **Join line** `features/auth/join-drop.ts`: the drop by the code in `next`, from the cache (its by-code read, a drop
  list's row) or one `GET /drops/by-code/{code}`.
- **Old routes** `features/auth/sign-in-redirect.tsx`; `welcome-route.tsx` keeps the consent view.
- **Errors:** as A2–A4 (PHONE_INVALID, RATE_LIMITED, OTP_LOCKED, the 503 with Retry-After, INVALID_CODE, CODE_EXPIRED,
  SIGNUP_TOKEN_INVALID, HANDLE_TAKEN, HANDLE_INVALID, VALIDATION with a consent version, NETWORK). No new mapping.
- **Idempotency:** unchanged from A3/A4 (the code step's key per code, the nickname step's key per sign-up, made at the
  step's first tap). The join's own key is the join sheet's, made at its Pay tap after the sheet has gone.
- **Money shown:** the join line's fee is the drop's `entryFeeSantim` through `formatEtb`. Nothing else.
- **i18n:** `auth.signIn.*` (en + am) from the handoff; the deleted screens' keys that nothing else reads go.

## Screens and states
| Frame | Sheet | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| V3 Sign in · start | `?sheet=signin&reason=join` | join heading, number typed | e2e: the detail's guest Sign in, number filled | `signin-start-join-{en,am}` |
| V3 Sign in · start | `?sheet=signin` | general heading | e2e: `/welcome/` signed out | `signin-start-{en,am}` |
| V3 Sign in · enter code | `step=code` | code filled | e2e: Send code, then the code typed | `signin-code-{en,am}` |
| V3 Sign in · wrong code | `step=code` | wrong code | e2e: a wrong code (mock) | `signin-code-wrong-{en,am}` |
| V3 New player · nickname & 18+ | `step=nickname` | name free, ticked | e2e: a new number's right code | `signin-nickname-{en,am}` |
| V3 Sign in · inside telebirr | `?sheet=signin` | flag on | e2e: mock `/config` with `telebirrLogin` | `signin-telebirr-{en,am}` |

## Files
- `docs/tasks/F79/{spec,plan,report}.md`.
- `packages/i18n/src/messages/auth/{en,am}.json`: `signIn` keys; unused A1–A4 keys removed.
- `apps/miniapp/src/features/auth/`: `sign-in-url.ts`(+test), `sign-in-host.tsx`(+test), `sign-in-sheet.tsx`(+test,
  with `TelebirrStart` inline), `sheet-entry.ts` (the step's in-place moves, in the sheet's chunk), `join-drop.ts`,
  `sign-in-redirect.tsx`, `welcome-route.tsx`, `components/{sign-in-dialog,drop-logo}.tsx`, `components/inline-link.ts`,
  `components/auth-icons.tsx`, `steps/{phone,code,nickname}-step.tsx` (+tests ported from A2–A4's); deleted:
  `welcome-screen`, `login-screen`, `code-screen`, `signup-screen` (and their tests),
  `components/{auth-top-bar,welcome-art,switch}.tsx`, `use-with-next.ts`.
- `apps/miniapp/app/{login,login/code,signup}/page.tsx`: the redirect (`/welcome` keeps its page: the consent view).
- `apps/miniapp/src/shell/app-shell.tsx`: one line (and its import) for the host.
- Outside `owns:`, needed by the change (no lane-A file among them):
  - `apps/miniapp/src/lib/back.tsx` (+test): a sheet's own params leave and come with it; the marker and the sheet's
    name exported (D8).
  - `apps/miniapp/src/lib/session-gate.tsx` (+test), `lib/sign-in-pages.ts`: a guest on a protected route goes to the
    sheet (D9); `withNext` (A1–A4's) removed.
  - `apps/miniapp/src/route-paths.ts` (new) and `routes.ts` (+test): the gate checks `next` against the paths alone, so
    the route table leaves every first load (the 290 kB gate); the old routes' frames and task.
  - `apps/miniapp/src/features/drop/{drop-detail,detail-bar}.tsx` (+test): the guest Sign in opens the sheet (D13).
  - Tests that expected the gate's old target or mocked navigation without `useSearchParams`: `app/providers.test.tsx`,
    `features/{join/joined-screen,live/room,wait/wait-room}.test.tsx`.
  - e2e: `e2e/auth.ts`, `e2e/auth.spec.ts`, `e2e/routes.ts` and the loops (`routes`, `messages`, `smoke`,
    `live-build`), `e2e/check-screen.ts` (the own number allowed on the sheet's start step, as on A2 before), and the
    specs that signed in through A1–A4 (`auth-stay`, `acceptance`, `connection-room`, `legal`, `back`),
    `e2e/live-backend.smoke.ts` (its in-app login).

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `e2e/auth.spec.ts` "F79 screens: …" (each state, en + am, `checkScreen()`) | each board's state at 360 × 800 |
| 2 | `e2e/auth.spec.ts` "guest Join → sheet → code → that drop's join sheet, key unchanged" | `next` kept; the join's one key |
| 2 | `e2e/auth.spec.ts` "a new player → nickname → done → Home" | nickname, 18+, Create, lands on `/` |
| 2 | `e2e/auth.spec.ts` "a wrong code, then the lock" | the server's tries; OTP_LOCKED's wait |
| 2 | `e2e/auth.spec.ts` "resend after the timer" | Send a new code only once the wait is over |
| 2 | `e2e/auth.spec.ts` "Back closes the sheet" | phone Back from start and from code |
| 2 | `e2e/auth.spec.ts` "each old route lands on the sheet" | `/welcome`, `/login`, `/login/code`, `/signup` with `next` |
| 3 | `sign-in-url.test.ts` "next refuses other origins, schemes and //" | D10 |
| 3 | `phone.test.ts` (kept) + `sign-in-url.test.ts` | `0911…`, `911…`, `+251911…` |
| 3 | `code-step.test.tsx` "never a tries count the server didn't send" | D6 |
| 4 | the final `pnpm verify`, size-limit (`/` and `/drop` grow by the host only), the smoke | gate |

## Risks
- **Security (lead reviewer):** open redirect through `next` (D10, unit-tested); the full number only in the field while
  typed (D1; the URL never carries the number, as today); the Signup-Token in memory only; the session adopted under the
  lock as today. The sheet's URL carries no secret.
- **History:** a wrong push/replace leaves a dead Back or leaves the app. Covered by lib/back.tsx tests and the e2e Back
  test.
- **Bundle:** the sheet is lazy; the host is tiny. `/`, `/drop`, `/drop/live` sit 0.2–1.2 kB under the 290 kB gate: the
  host must fit (size-limit before review).
- **Accessibility:** the dialog keeps the kit sheet's behaviour; Amharic ≥ 13 px through the same type tokens.
- **Money:** display only (the join line's fee).

## The lead's brief (scope F79)
READY TO PLAN yes; L (~4–5 h); panel: spec-verifier, quality-reviewer, design-match, security-reviewer (lead),
contract-keeper. Taken: AC 2's first journey runs from today's guest Join (the detail's Sign in, D13) until F77's card
links here; the new player lands on `/` (Home's first visit is F80); "key unchanged" is asserted as one key per join tap
after sign-in; the size gate is checked on `/`, `/drop` and `/drop/live` (0.18 kB left) before review, trimming first if
the host doesn't fit; the wrong-code line without a count (D6). Backlog rows taken: "Call me with the code" goes (D2);
the rest are left (owner copy, the gate's own states, "prefetch /welcome" for the PM's close-out).

## Out of scope
Telegram, the voice code, analytics, the Home's own Sign up free / Join buttons (F77), Home's first-visit content (F80),
a "remind" heading (not drawn).

## Sub-tasks
None: one area (sign-in). The diff is large mostly because A1–A4 and their tests move into the steps.
