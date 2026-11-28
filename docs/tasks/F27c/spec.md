---
id: F27c
title: "You're in (C4) and the real-backend join flow"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F27b]
lane: B # split from F27b at its plan gate (27 Nov 2026): F27 → F27a → F27b → F27c
backend: [B20]
owns:
  - apps/miniapp/app/drop/joined/page.tsx
  - apps/miniapp/src/features/join/** # C4's screen and its tests
  - apps/miniapp/src/routes.ts # the `/drop/joined` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drop/joined` row only
  - packages/i18n/src/messages/join/*
  - e2e/detail.spec.ts # C4's states
  - e2e/live-backend.smoke.ts # the join flow against drop-backend
  - docs/tasks/F27c/**
frames: ["V2Joined"]
touches_money: true # entry paid, the balance after the join (the refetched wallet only)
touches_live: true # Starts-in on the server-offset clock
touches_ui: true
touches_api: false
touches_security: false
---
# F27c — You're in (C4) and the real-backend join flow

**Design frames:** V2Joined (C4).  
**Depends on:** F27b (Detail, the join sheet: pay mode lands here).  
**Read first:** the parent [F27](../F27/spec.md) (its C4 bullet, AC 1's C4 states), the owner's answers of 27 Nov (README's
owner's notes): "drop alerts are on" = `Preferences.smsReminders` only.

## Scope
- **C4 You're in** (`/drop/joined?code=`, else `?id=`): close × → Home; title and sub ("The drop starts {when}." when SMS
  reminders are off); product card with the date line; Starts-in CountdownBoxes (server-offset clock); entry paid
  (`entryPaidSantim`, `GET /drops/{id}/me`) and balance now (the wallet query, refetched after the join — never balance
  minus fee); the reminder line `join.doneSub` only when `Preferences.smsReminders` is on (one SMS 15 min before; no
  chips, O21); "Go to waiting room" → `/drop/wait` (`?id=` until F29), "See other drops" → `/drops`, "Invite a friend" →
  the kept native share (F31 builds the sheet). Not joined → back to Detail.
- **The real-backend join flow** in `e2e/live-backend.smoke.ts`: sign-up with demo money, the drop's Detail by id, the
  join (pay mode), You're in — the app's own screens where the session allows, else the API as F25's smoke does. The bid
  stays skipped until B20.

## Acceptance criteria
1. `e2e/detail.spec.ts` runs `checkScreen()` at 360×800 in en and am for C4: SMS on, SMS off.
2. A C4 unit test: the balance is the refetched wallet's (a stale balance never shows), entry paid is the server's, the
   reminder line only with `smsReminders` on, not joined → Detail.
3. `pnpm smoke` run once against drop-backend (or, if its API is still down at the final verify, the run listed under
   Gaps with the reason); the output in the report.
4. `pnpm verify` passes.

## Notes
- Split from F27b at its plan gate (27 Nov 2026, the lead: F27b ~4.5–5 h, past the owner's ~4 h line).
- Between F27b's merge and this task's, pay mode lands on today's `/drop/joined` placeholder (local main only).
