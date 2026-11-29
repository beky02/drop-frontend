---
id: F40
title: "Back goes where you came from"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F36]
lane: B # before F39 (the owner's bug report, 29 Nov 2026)
backend: []
owns:
  - packages/ui/src/kit/back-bar/** # BackBar takes the back behaviour, not only a fixed path
  - apps/miniapp/src/lib/back.ts # (or .tsx) the in-app history record and `useBack(fallback)`; its test
  - apps/miniapp/app/layout.tsx # mounting the history record only
  - every screen's back control only (list them in plan.md): BackBar callers, `features/live/components/room-bar.tsx`,
    `features/drop/drop-detail.tsx` (BackLink), `features/wait/wait-screen.tsx`, `features/limits/limits-screen.tsx`,
    `features/practice/{tour-screen,practice-room}.tsx`, `features/story/story-screen.tsx` (close),
    `features/claim/claim-route.tsx`, `features/auth/components/auth-top-bar.tsx` (keeps its fixed backs)
  - the pushes that leave a `?sheet=` URL behind (the join → You're in, the live join → the room): replace the sheet
    away before pushing on
  - e2e/back.spec.ts
  - docs/tasks/F40/**
frames: []
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: true # no open redirect: Back never goes to a URL from data or outside the app
---
# F40 — Back goes where you came from

**Found by:** the owner (29 Nov 2026), checked by the PM in the browser pane on main 690fb70 (mock mode).  
**Read first:** docs/v2/routes.md (sheets in the URL so Android Back closes them); docs/handoff/03-flows.md §1b
("Code → Phone; Phone → Welcome"); docs/tasks/F35/report.md Q9 (the story's `history.length` close).

## The bug
Every in-app Back is a fixed path (`BackBar backTo="/me/"`, `RoomBar backHref="/me/drops/"`, Detail's `href="/"`), so
Back goes to that page whatever screen the user came from. Seen in the browser:

| From | Opened | Back went to | Should go to |
|---|---|---|---|
| Drops | Detail | Home | Drops |
| Home | Notifications (the bell) | Me | Home |
| Home | Live room | My drops | Home |
| Detail | Live room | My drops | Detail |
| Detail | Help ("Problem with this drop?") | Me | Detail |
| Winners | Result | My drops | Winners |
| Winners | Bid log | Result | Winners |
| Winners | Fairness | Me | Winners |
| Me | Transactions | Wallet | Me |
| Me | Claim | My drops (Finished) | Me |
| Me | Practice | Home | Me |

Right today: My drops → room → My drops; Home → story → Close → Home; Me → How it works → Me; Me → My drops → Me.

## Scope
- **One back behaviour:** a page reached from another page of this app in this visit goes back to it (the router's
  back); a page opened first (a deep or shared link, a reload, a notification from outside) goes to its fallback, today's
  fixed path, which stays the sensible parent. Record in-app navigations in the app itself (not `history.length`, which
  counts the telebirr host's pages and other sites): never leave the app on Back.
- Every in-app Back control uses it (BackBar, RoomBar, Detail, the waiting room, limits, the practice tour and room,
  the story's Close, the claim pages). The login flow keeps its fixed backs (Code → Phone, Phone → Welcome, 03-flows
  §1b).
- **No sheet comes back:** a push from a URL that carries `?sheet=` replaces the sheet away first, so Back after a join
  lands on Detail without the join sheet (and the room's Back after a live join lands on Detail).
- Android's hardware Back keeps working as the browser's back.

Out: new screens or copy; the `?id=` fallback's removal.

## Acceptance criteria
1. `e2e/back.spec.ts`: every row of the table above, walked by clicks in the app, lands on "Should go to" (en); the
   four right rows still pass; each fallback when the page is opened first (Detail → Home, the room → My drops, Help →
   Me, Result → My drops, Transactions → Wallet); after a join, Back from You're in shows Detail with no sheet.
2. `lib/back` unit tests: a recorded in-app navigation → back; none → the fallback; a fallback is always an in-app path.
3. `pnpm verify` green. After the merge, the PM walks the table again in the browser pane.
