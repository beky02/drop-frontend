---
id: F32a
title: "Notifications inbox and the bell (split from F32)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30]
lane: A # split from F32 at its plan gate (28 Nov 2026, the lead: F32 ~5–6 h, past ~4 h)
backend: [B22] # GET /me/notifications, POST /me/notifications/read, Me.unreadNotifications: not built (mocks only)
owns:
  - apps/miniapp/app/me/notifications/page.tsx
  - apps/miniapp/src/features/notifications/**
  - packages/i18n/src/messages/notifications/*
  - packages/api/src/queries/notifications.ts # and its test
  - packages/api/src/queries/me.ts # the Me query's refetch policy only (F30's file, same lane)
  - packages/api/src/mocks/areas/notifications/**
  - e2e/notifications.spec.ts
  - apps/miniapp/src/routes.ts # the /me/notifications row only
  - apps/miniapp/src/lib/page-messages.ts # the notifications entry only
frames: ["V2Notifications", "V2NotificationsEmpty"]
touches_money: true # money-reviewer: the amounts in OUTBID and DEMO_CREDIT rows
touches_live: false
touches_ui: true
touches_api: true # contract-keeper: GET /me/notifications, POST /me/notifications/read
touches_security: false
---
# F32a — Notifications inbox and the bell

**Design frames:** V2Notifications, V2NotificationsEmpty (H3)  
**Depends on:** F30 (Me, its query and the Notifications row)  
**Read first:** F32's spec (the parent: H3 and the bell), docs/handoff/04-screens.md H3, 03-flows.md §11, 02-rules.md
§14, joint plan Appendix A8, `docs/tasks/F32/copy.md`.

## Goal
A player sees every alert in one inbox, each opening the right screen, with an unread count on the bell.

## Scope
F32's scope for **H3 `/me/notifications`** and the **bell badge**, as written there (the rows, the deep links, Mark all
read, the tabs, the alerts line, paging, every state, the Me query's refetch policy), with:
- one Idempotency-Key per tap for `{ids}` too (the contract takes one on every read call);
- the copy in `docs/tasks/F32/copy.md` (lines that wait for the owner are built on the drafts; nothing pending ships).

Out: the claim (F32b); push, buzz or socket updates (phase 2); a highlighted refund row (no id links them).

## Acceptance criteria
1. F32's AC 1 (`notification-row.test.tsx`).
2. F32's AC 2 (`notifications.test.tsx`), with a key on the one-item read too.
3. F32's AC 3 (`me-refetch.test.tsx`).
4. F32's AC 4 (`notifications.spec.ts` `checkScreen()` en + am at 360×800: All with every type, Unread, empty, Unread
   empty, loading, error, offline). "Coming soon" (live mode before B22) is in `notifications.test.tsx` in en and am:
   a mock build doesn't run the client's B22 gate, and the live build has no session (spec review S1, 28 Nov 2026;
   F32's own AC 4 doesn't list it).
5. Gate output (plan §4).
