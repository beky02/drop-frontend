---
id: F79
title: "V3 sign-in: one bottom sheet over any page (phone and code, wrong code, new player with nickname and 18+), returning to what the player was doing; it replaces /welcome, /login, /login/code and /signup"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: []
frames: ["V3 Sign in · start", "V3 Sign in · enter code", "V3 Sign in · wrong code", "V3 New player · nickname & 18+", "V3 Sign in · inside telebirr"]
touches_money: false # the join heading shows the drop's fee, display only
touches_live: false
touches_ui: true
touches_api: true # the same auth calls, from a sheet
touches_security: true # the session, the phone number, next= (open redirect)
owns:
  - docs/tasks/F79/**
  - apps/miniapp/src/features/auth/**
  - apps/miniapp/app/welcome/** # now opens the sheet
  - apps/miniapp/app/login/**
  - apps/miniapp/app/signup/**
  - "apps/miniapp/src/shell/app-shell.tsx: one line mounting the sheet's host (F77 owns the rest of the header)"
  - packages/i18n/src/messages/auth/**
  - e2e/auth*.spec.ts
  - e2e/login*.spec.ts
---
# F79 — V3 sign-in: one sheet over any page

**Read first:**
- `docs/v3/plan.md`;
- the handoff's `FRONTEND.md` §6 and `README.md`;
- `strings/*.json` (`signin`);
- the six sign-in screens in `docs/drop-handoff-v3/screens/`;
- the contract's `/auth/otp/request`, `/auth/otp/verify`, `/auth/signup`, `/auth/telebirr`, `/handles/check` and
  `/handles/suggest`;
- `lib/session.ts`;
- the existing `features/auth/*` (login state, phone, code, signup, with-next).

## Goal
A guest who taps Join, Sign in or Sign up free signs in without leaving the page. A bottom sheet:
- says why they are signing in;
- takes the number and the 6-digit code;
- asks a new player for a nickname and the 18+ tick;
- then closes and continues what they were doing (that drop's join sheet, for example).

## Scope
1. **The sheet:** `?sheet=signin&step=start|code|nickname&reason=join|general&next=<path>` over any page. The page
   stays dimmed behind it. A tap outside, the ✕ or Back closes it, and the sheet is part of history.
   - `next` is checked as a same-app path: no scheme, no `//`, no other origin.
   - The sheet is lazy (it isn't in the first load of `/` or `/drop`).
2. **start (web):**
   - the heading by reason. For join: "Sign in to join" plus the drop's line (picture, product, when, fee from the
     drop already read; at most one read if it isn't cached). For general: the general heading.
   - progress Number · Code · Ready;
   - the phone field (+251 fixed; `0911…`, `911…` and `+251911…` accepted);
   - the privacy line with the player's own mask;
   - Send code, the chips and the legal line.
   - **Telegram:** the owner wants it (5 Dec 2026), but drop-backend has no Telegram login yet (Q8). F82 adds it. Leave
     it out here, with the layout ready for the button and the "or use your phone number" divider above the field.
3. **start inside telebirr:** "Continue with telebirr" while `flags.telebirrLogin` is on (off in phase 1; the code
   path stays), and "Use another phone number".
4. **code / codeError:**
   - "Sent by SMS to" the masked number, with Change;
   - 6 boxes with `autocomplete="one-time-code"`;
   - Verify;
   - the resend timer, then "Send a new code". There is no "Call me with the code" (the owner removed it, 5 Dec 2026).
   - The wrong code and the lock show the server's answers: `OTP_LOCKED`, `lockedUntil`, Retry-After, any tries left
     it gives. Never a count the server didn't send.
5. **nickname** (new player):
   - "Welcome! Pick a nickname";
   - the field with `/handles/suggest` chips and a `/handles/check` result;
   - the 18+ and Terms tick (`isAdult` and the current `consentVersion`);
   - SMS reminders on, as A4's default;
   - Create account, disabled until the nickname is valid and the box is ticked.
6. **Done:** close the sheet and go to `next`. A new player with no `next` lands on the Home's first visit. The join
   keeps its own idempotency key (CLAUDE.md rule 5).
7. **Old routes:** `/welcome`, `/login`, `/login/code` and `/signup` open the sheet on `/` with the same `next` (a
   client redirect: static export). Links from SMS, telebirr and old app builds keep working.
8. **Privacy:** the full number only while the player types their own (rule 9). Elsewhere it's masked.

Out:
- Telegram (F82, after drop-backend's Q8);
- the voice code (removed by the owner);
- the Home's own Sign up free and Join buttons (F77 links them here);
- analytics.

## Acceptance criteria
1. Screens of each step in en and am at 360×800 match the boards: start (join and general), code, wrong code,
   nickname, inside telebirr with the flag on in mock. `checkScreen()` is green.
2. e2e:
   - guest Join on a Home card → sheet → code → that drop's join sheet, with `next` kept and the key unchanged;
   - a new player → nickname → done → Home's first visit;
   - a wrong code, then the lock answer;
   - resend after the timer;
   - Back closes the sheet;
   - each old route lands on the sheet.
3. Unit tests (red first):
   - `next` refuses other origins, schemes and `//`;
   - phone normalisation;
   - the sheet never shows a tries count the server didn't send.
4. `pnpm verify` green (the first load of `/` doesn't grow by more than the sheet's trigger). The smoke passes (the
   session).

## Notes
- Size L (~4 h). Reviewers: spec-verifier, quality-reviewer, design-match, security-reviewer (lead), contract-keeper.
- F76 follows in lane B.
