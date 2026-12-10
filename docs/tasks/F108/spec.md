---
id: F108
title: "The notifications panel under the desktop bell (the owner, 10 Dec 2026): Desktop row 3"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # or whichever lane frees first after F106/F107
depends_on: [F106] # after either F106 or F107 merges; it touches the shared top bar
frames: ["Desktop · Notifications panel (bell)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false # GET /me/notifications and POST /me/notifications/read, as the page uses them
touches_security: false
owns:
  - docs/tasks/F108/**
  - apps/miniapp/src/features/notifications/**
  - "apps/miniapp/src/shell/desktop/top-bar.tsx (+ its test and CSS): the bell opens the panel at 1024 px and wider"
  - "packages/i18n/src/messages/notifications/**: new strings from the board"
  - e2e/notifications*.spec.ts
  - e2e/desktop-notifications*.spec.ts
---
# F108 — The notifications panel under the desktop bell

**Read first:** `docs/tasks/F108/design/DkHome.dc.html` (`panel="notifications"`), `DeskNotificationsEN.png` and the
Amharic `DeskNotifications.png`; today's `features/notifications/` (the page, its rows, `use-mark-read`); F97's top bar;
the memory "API calls only when needed" (the bell's count from `Me.unreadNotifications`, no interval).

## Goal
At 1024 px and wider, the top bar's bell opens a panel under it instead of going to `/me/notifications`.

## Scope
- **The panel** (~420 px, anchored under the bell, over the page): "Notifications" and **Mark all as read**; the rows as
  today's page draws them (icon per kind, title, one line, the age, the red unread dot); **Notification settings ›**
  (where today's page links). Empty, loading and error states as the page's, in the panel.
- **Behaviour:** opens on the bell, closes on Escape, outside click or a row's link; focus moves into it and back to the
  bell. The list is read when the panel opens (the page's query and lifetime), not before.
- **Mark all as read:** today's call, then the dot and the count follow the server's answer.
- `/me/notifications` stays as the phone page and the desktop's fallback (phone layout centred at 480).
- Below 1024 px the bell keeps going to the page.

## Acceptance criteria
1. The board matched at 1440 and 1024 px, in en and am. `checkScreen()` passes.
2. Keyboard: Tab reaches the bell, Enter opens, Escape closes and returns focus (e2e).
3. No read until the panel opens; one read per opening at most within the page's lifetime (the api-calls e2e).
4. Every route stays under the 300 kB gate (the panel is a lazy chunk). Past it: stop and tell the PM.
5. **The task gate is green:** `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the notifications,
   shell, api-calls and desktop e2e specs, and `pnpm size`.

## Decided (the PM, 10 Dec 2026)
- **No contract change.** Phase 1 has no top-up rows to show; the board's top-up row is the designer's example.
- **Copy:** new strings from the board in en and am, the am copied literally.

## Notes
- **Size:** M.
- **Reviewers:** spec-verifier, quality-reviewer and design-match.
- Starts in the first lane to free up after F106 or F107 (both lanes touch `desktop-pages.ts`; this one touches the top
  bar). Merge yourself into local main when green (never push).
