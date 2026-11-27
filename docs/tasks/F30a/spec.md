---
id: F30a
title: "Me (H0) and the language sheet; /settings goes"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F26]
lane: A
backend: [B22, B16]
owns:
  - apps/miniapp/app/me/page.tsx
  - apps/miniapp/app/settings/page.tsx # deleted
  - apps/miniapp/src/features/me/**
  - apps/miniapp/src/features/settings/** # deleted (use-save-preference moves into features/me)
  - apps/miniapp/src/features/locale/**
  - packages/i18n/src/messages/{me,meSmartButton}/*
  - e2e/me.spec.ts
  - e2e/settings.ts # SETTINGS_STATES go; LIMITS_STATES stay
  - e2e/settings.spec.ts # the Settings screens go; the limits screens stay
  - apps/miniapp/src/routes.ts # the /me row; the /settings row goes
  - apps/miniapp/src/lib/page-messages.ts # the /me row; the /settings row goes
  - apps/miniapp/src/shell/app-shell.test.tsx # its /settings references only
  - packages/ui/src/v1-files.txt # the deleted V1 files' lines only
  - apps/miniapp/src/features/how/how-screen.tsx # the back link only (/settings → /me)
  - apps/miniapp/src/features/limits/limits-screen.tsx # the back link only
  - apps/miniapp/src/features/fairness/fairness-screen.tsx # the back links only
  - apps/miniapp/src/features/{how,limits,fairness}/*.test.tsx # the back-link assertions only
  - apps/miniapp/src/lib/acting-as.test.tsx # the language rows only (the switch is immediate now; F27b edits the join row)
  - apps/miniapp/src/test/screen.tsx # openScreen hands the route its locale store (additive)
  - docs/tasks/F30a/**
frames: ["V2Me", "V2MeStates", "V2MeLanguage"]
touches_money: true # the balance, the demo-money lines, the smart button's low state
touches_live: true # the smart button's live clock (the followed drop)
touches_ui: true
touches_api: true # GET /me, GET /wallet, GET /me/drops (the smart button), PATCH /me/preferences
touches_security: true # own mask, phone opt-in, external links
---
# F30a — Me (H0) and the language sheet

**Split from F30** (27 Nov 2026, at F30's plan gate: ~6 h, past the ~4 h rule). F30's spec is the source; this one
narrows it. F30b takes the handle sheet and My drops (G2).

**Design frames:** V2Me, V2MeStates, V2MeLanguage (H0); board notes `docs/tasks/F30/boards.md` §1–§3, §5.1, §6.

## Scope
F30's H0 scope, all of it, except:
- the handle change (`?sheet=handle`, the ✎ button) → F30b;
- **Log out** → F33 (the session has no sign-out yet; `lib/session.ts` is F33's). The note line stays out with it.

## Acceptance criteria
1. `smart-button.test.ts`: claim > live-outbid > demo low > find a drop (the owner, 27 Nov: money-copy §7 phase-1
   priorities 3 and 4); a leading or zero-bid live row never shows; top-up never shows while `flags.topup` is off.
2. `me.spec.ts` `checkScreen()` en + am at 360×800: profile with each smart-button state (claim, live outbid, demo
   low, find), verification SMS and TELEBIRR_KYC (with `flags.telebirrLogin` on), language sheet, loading, error with
   retry, offline.
3. The profile shows only the own mask (`+251 9•• ••• 142`), never a full number; "Show my phone" is off for a new
   account (the mock default).
4. `me.test.tsx`: a preference switch is locked until the server answers and shows the server's value; a failed PATCH
   reverts and toasts; the language switches before the PATCH answers and a failed save keeps it.
5. "Play safe" is absent with `flags.saferPlay` off, and Practice while the `/practice` row has no `headingKey`.
6. `/settings` returns the not-found page; `grep -r "features/settings" apps` is empty.
7. Gate output (plan §4).
