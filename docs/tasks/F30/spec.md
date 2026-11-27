---
id: F30
title: "Me, My drops, language"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F26]
lane: A
backend: [B22, B16]
owns:
  - apps/miniapp/app/me/page.tsx
  - apps/miniapp/app/me/drops/page.tsx
  - apps/miniapp/app/settings/page.tsx # deleted
  - apps/miniapp/src/features/me/**
  - apps/miniapp/src/features/my-drops/**
  - apps/miniapp/src/features/settings/** # deleted (use-save-preference moves into features/me)
  - apps/miniapp/src/features/locale/**
  - packages/i18n/src/messages/{me,meSmartButton,myDrops}/*
  - packages/api/src/queries/me.ts
  - packages/api/src/mocks/areas/me/** # F22's area folder
  - e2e/me.spec.ts
  - apps/miniapp/src/routes.ts # the /me and /me/drops rows only
frames: ["V2Me", "V2MeStates", "V2MeLanguage", "V2MyDrops", "V2MyDropsFinished", "V2MyDropsEmpty"]
touches_money: true # true → money-reviewer (prices on G2's buttons, spent and refunded amounts, top-up hidden)
touches_live: true # true → live-clock-reviewer (the smart button's and G2's live clock from deadlineAt)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (GET /me, /me/drops, PATCH /me/preferences, /me/handle, /handles/check)
touches_security: true # true → security-reviewer (own mask, phone opt-in, handle change)
---
# F30 — Me, My drops, language

**Design frames:** V2Me, V2MeStates, V2MeLanguage (H0); V2MyDrops, V2MyDropsFinished, V2MyDropsEmpty (G2)  
**Depends on:** F26 (Home, Drops, the `/me/drops` mock)  
**Read first:** CLAUDE.md rules 2, 3, 4, 8, 9; docs/design/design-spec.md §2.9, §2.10, §2.12, §2.13; docs/v2/routes.md
(H0, G2); docs/handoff/04-screens.md H0 and G2; 03-flows.md §9; 02-rules.md §13; joint plan Appendix A2
(`PATCH /me/handle`, `GET /handles/check`) and A8; ADR-F11.

## Goal
A signed-in player opens the Me tab and sees who they are (handle, their own masked number, how they were verified),
what needs them most (one smart button), and every account setting in one place; My drops shows each drop they
joined with its state and next step. `/settings` goes.

## Scope
- **H0 `/me`** on the kit (AppHeader, RowLink, Avatar, Sheet), in `features/me/`:
  - **ProfileCard** (`features/me/components/`): avatar initial, `Me.handle` + ✎, the number from `Me.phoneMaskedOwn`
    (fallback `Me.phoneMasked` while B22's field is `x-implemented: false`), "✓ Verified by SMS" for
    `verification: SMS` and "✓ Verified with telebirr" for `TELEBIRR_KYC` (no line while the field is absent);
    stats: balance from `GET /wallet` (→ `/me/wallet`), `stats.dropsJoined` (→ `/me/drops`), `stats.wins`
    (→ `/me/drops?tab=finished`).
  - **SmartButton** (`features/me/components/`), one at most, from a pure `smartButton(me, myDrops, config)`:
    1. `Me.pendingClaim` → yellow-accented "Claim your prize" + product name → `/claim?code=`;
    2. a `/me/drops?tab=active` row that is LIVE with `mine.bidsUsed > 0` and `!mine.isLeader` → "Back to the live
       drop" + product · "you were outbid" · time left from `deadlineAt` through `core-ts` and the server offset
       (rule 4) → `/drop/live?code=`;
    3. and 4. top-up: rendered only when `flags.topup` is on **and** its phase-1 line is approved in money-copy.md.
       In phase 1 no button shows when 1 and 2 are false.
  - **Groups:** Play (My drops; My wins with a badge when `pendingClaim`; Notifications with
    `Me.unreadNotifications` → `/me/notifications`) · Money (Wallet → `/me/wallet`; Transactions) · Account
    (Language → `?sheet=language`; Drop alerts = `newDropAlerts`; Show my phone to others = `showMaskedPhone`,
    default off; Sound effects = F24's device-prefs store) · Help (How it works → `/how-it-works`; Fairness;
    Help & support → `/help`). "Play safe" renders only when `flags.saferPlay` is on. The Practice row shows only
    once the `/practice` row of `routes.ts` has its `headingKey` (the real screen, F35). While `flags.topup` is off
    the Money row reads "Wallet" and its sub-line comes only from money-copy.md.
  - Switches PATCH `/me/preferences` with the button locked until the answer; the switch shows the server's value
    (rule 2), a failure toasts and reverts. Reuse `features/settings/use-save-preference.ts`, moved here.
  - **Language sheet** `?sheet=language` (Back closes it): English and አማርኛ selectable; Afaan Oromoo, ትግርኛ, Soomaali
    greyed with "Coming soon". A choice re-renders at once (`features/locale/use-change-locale.ts`) and PATCHes
    `preferences.locale`; a failed save keeps the local choice and toasts.
  - **Handle change** `?sheet=handle` from ✎: TextField, debounced `GET /handles/check` (session), `PATCH /me/handle`
    with one Idempotency-Key per tap (rule 5); errors: 409 HANDLE_TAKEN, 409 HANDLE_CHANGE_TOO_SOON (`nextChangeAt`,
    also shown up front from `Me.handleChangeableAt`), 409 HANDLE_LOCKED_LIVE, 422 HANDLE_INVALID by `reason`
    (TOO_SHORT, TOO_LONG, BAD_CHARACTERS, MIXED_SCRIPTS, NOT_ALLOWED). Length and pattern from `config.handle`.
  - **Log out** (red) + "Lost your phone? Help can log you out of every device." → the session's sign-out, then
    `/welcome`. F33 puts `POST /auth/logout` behind it.
  - Footer: version · Terms · Privacy from `config.consent.termsUrl`/`privacyUrl` for the locale (`https:` only).
- **G2 `/me/drops?tab=active|finished`** in `features/my-drops/`, BackBar (→ `/me`), Tabs (arrow keys, Home, End):
  - Active: live cards (LIVE pill + clock, "Outbid by `leaderHandle`", "N of M bids used", "Spent ETB X", **Bid back ·
    ETB `nextFeeSantim`** → `/drop/live?code=`; leading or no bid yet → "Enter live drop"); "Upcoming · entry paid"
    rows (→ `/drop/wait?code=`); postponed rows (`postponedFromStartAt`) with design-spec §2.13's line from
    money-copy.md.
  - Finished: won → "Claim your prize" (`/claim?code=`, or `/claim/status?code=` once claimed); lost and NO_WINNER →
    "See the result" (`/drop/result?code=`); cancelled → "Refunded ETB `refundedSantim` · See it in transactions"
    (`/me/transactions?group=REFUND`). Cursor paging.
  - Empty: "No drops yet" + **Find a drop** (`/drops`); a LIVE drop with `joinOpen` from F26's drops query adds the
    "Live now · you can still join" card (→ `/drop?code=&sheet=join`). The practice link follows the same `/practice` row.
- Mocks and queries: `getMe`, `getMyDrops(tab, cursor)`, `patchPreferences`, `patchHandle`, `checkHandle` with MSW
  scenarios for every state below.
- Delete `/settings` (page, `features/settings/` screen and tests). `/settings/*` subpages stay for F34; their back
  links point at `/me`.

Out (do not build here):
- `POST /auth/logout` and the welcome screen (F33); the inbox and the bell (F32); Wallet, Transactions, Help (F34).
- Limits and reality check rows' screens (hidden, P5); any top-up copy that money-copy.md has not approved.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `smart-button.test.ts`: priority claim > live-outbid > nothing in phase 1; a leading or zero-bid live row never
   shows; top-up never shows while `flags.topup` is off or its line is pending.
2. `me.spec.ts` `checkScreen()` en + am at 360×800: profile with each smart-button state (claim, live outbid, none),
   verification SMS and TELEBIRR_KYC, language sheet, handle sheet (each error), loading, error with retry, offline.
3. The profile shows only a mask (`+251 9•• ••• 142`), never a full number (`checkScreen()`'s phone check); "Show my
   phone" is off for a new account (test on the mock default).
4. `me.test.tsx`: a preference switch is locked until the server answers and shows the server's value; a failed
   PATCH reverts and toasts; the language switches before the PATCH answers.
5. `handle-sheet.test.tsx`: one key per tap, reused on a retry after no answer; HANDLE_CHANGE_TOO_SOON shows
   `nextChangeAt` formatted for the locale; HANDLE_LOCKED_LIVE and each HANDLE_INVALID reason have their own line.
6. "Play safe" is absent with `flags.saferPlay` off, and Practice while the `/practice` row has no `headingKey` (test).
7. `me.spec.ts` G2: active (live outbid, leading, upcoming, postponed), finished (won, claimed, lost, no winner,
   cancelled), empty with and without a live drop; Tabs move with ←/→, Home and End (F20c's real-browser Tabs
   check went with V1 Home; it returns here).
8. `/settings` returns the not-found page; `grep -r "features/settings" apps` is empty.
9. Gate output (plan §4).

## Notes
- "Spent ETB 28 **of 168**" on G2 uses the row's `mine.maxSpendSantim` (in 0.13.0 since drop-backend's B17 took our
  ask, 25 Nov 2026).
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
