---
id: F30c
title: "The handle change (split from F30b)"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30a, F37] # F37: contract 0.13.14 (PATCH /me/handle served since 0.13.8)
lane: free # split from F30b at its plan gate (28 Nov 2026, the lead: F30b ~5.5–6 h, past ~4 h)
backend: [B16d] # PATCH /me/handle, GET /handles/check served; Me.handleChangeableAt is still B22's
owns:
  - apps/miniapp/src/features/me/components/handle-sheet* # the sheet, its tests
  - apps/miniapp/src/features/me/components/profile-card.tsx # the ✎ on the profile card
  - apps/miniapp/src/features/me/me-screen.tsx # the `?sheet=handle` switch only
  - packages/i18n/src/messages/me/* # the sheet's lines
  - packages/api/src/queries/me.ts # patchHandle
  - packages/api/src/queries/auth.ts # checkHandle with a session (F33's file: the check only)
  - packages/api/src/mocks/areas/me/** # PATCH /me/handle's rules and errors (O13)
  - packages/api/src/mocks/areas/auth/handlers.ts # GET /handles/check's reasons with a session (F33's file: the check only)
  - e2e/me.spec.ts # the handle sheet's states
  - e2e/live-backend.smoke.ts # a rename step (a fresh account may rename at once)
  - docs/tasks/F30c/**
frames: ["V2Me"] # the ✎; the sheet itself isn't drawn (boards.md §5.1: Sheet + TextField + Button)
touches_money: false
touches_live: false # HANDLE_LOCKED_LIVE is the server's answer; no clock here
touches_ui: true
touches_api: true # PATCH /me/handle, GET /handles/check
touches_security: true # the handle change
---
# F30c — The handle change

**Split from F30b** at its plan gate (28 Nov 2026): F30b keeps My drops (G2). This is F30's handle change, as F30b's
spec had it. Read F30's spec (its "Handle change" bullet, AC 2's handle states, AC 5) and `docs/tasks/F30/boards.md` §5.1.

## Scope
- **Handle change** (`?sheet=handle` from the profile card's ✎): debounced `GET /handles/check` with the session,
  `PATCH /me/handle` with one Idempotency-Key per tap (rule 5), reused on a retry after no answer or a 503.
- Every error by code and `reason`:
  - 409 HANDLE_TAKEN;
  - 409 HANDLE_CHANGE_TOO_SOON with `nextChangeAt`, also up front from `Me.handleChangeableAt` where the server
    sends it (still B22's mark: until then only from the 409);
  - 409 HANDLE_LOCKED_LIVE around a joined LIVE or PAUSED drop and in the minute before a joined SCHEDULED drop
    starts (the copy must not say "live" only);
  - 422 HANDLE_INVALID by `reason` (TOO_SHORT, TOO_LONG, BAD_CHARACTERS, MIXED_SCRIPTS, NOT_ALLOWED);
  - 429 and 503 (`Retry-After`).
- O13: once per 30 days, and a case-only rename counts. Length and pattern from `config.handle`.
- The mock follows the contract's order: the rule, LOCKED_LIVE, your own handle, TOO_SOON, another account's.
- A rename step in the real-backend smoke (a fresh account may rename at once).

Out: sign-up's nickname step (F33); `Me.handleChangeableAt` before B22 serves it.

## Acceptance criteria
1. `handle-sheet.test.tsx`: one key per tap, reused on a retry after no answer and after a 503; a new tap after an
   answer gets a new key; HANDLE_CHANGE_TOO_SOON shows `nextChangeAt` formatted for the locale; HANDLE_LOCKED_LIVE and
   each HANDLE_INVALID reason have their own line; nothing says the handle changed before the 200, and `/me` is
   invalidated after it (never patched).
2. `me.spec.ts` `checkScreen()` en + am at 360×800: the sheet idle, checking, available, each error, saved.
3. The smoke renames a fresh account on drop-backend.
4. Gate output (plan §4). The sheet's copy: English and Amharic in `me`; the Amharic to the native review.
