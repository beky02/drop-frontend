---
id: F107
title: "The waiting room and the result on desktop (the owner, 10 Dec 2026): Desktop row 4, plus the kit's You're in pop-up"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F105] # main f424f33c (pushed)
frames: ["Desktop · Waiting room · 4 min to go", "Desktop · Result · you won", "Desktop · Result · didn't win", "Desktop · Join · you're in (kit)"]
touches_money: true # max spend and the fee ladder before the first bid, you spent, the balance after
touches_live: true # the waiting room's countdown and its move to the live room
touches_ui: true
touches_api: false # reads only what 0.13.47 serves: the lobby/snapshot, /drops/{id}/result, /drops, /me, /wallet, /config
touches_security: false
owns:
  - docs/tasks/F107/**
  - apps/miniapp/src/features/wait/**
  - apps/miniapp/src/features/result/**
  - "apps/miniapp/src/features/join/**: only the done step's kit variant in the desktop pop-up, if it differs from today's"
  - "packages/i18n/src/messages/wait/**, waitingRoom/**, result/**, resultStates/** and join/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/drop/wait` and `/drop/result` only (lane A appends `/drop/live`)"
  - e2e/wait*.spec.ts
  - e2e/result*.spec.ts
  - e2e/desktop-wait*.spec.ts
  - e2e/desktop-result*.spec.ts
---
# F107 — The waiting room and the result on desktop

**Read first:**
- **The boards:** `docs/tasks/F107/design/DkWaiting.dc.html`, `DkResult.dc.html` (`outcome` = won | lost) and
  `DkJoin.dc.html` (`step="done"`, `drop="kit"`), with their `Desk*.dc.html` wrappers.
- **Rendered images:** `DeskWaitingEN.png`, `DeskResultWonEN.png`, `DeskResultEN.png` (didn't win, 1440 × 1010),
  `DeskJoinDoneKitEN.png`, and the Amharic ones without `EN`.
- **What it builds on:**
  - today's phone `features/wait/` (the countdown on the server's clock, readiness, Sound, Practice while you wait,
    Leave, the move to the live room) and `features/result/` (won, lost, cancelled, no winner; the balance after;
    Share; the claim link; `lib/result-href.ts`);
  - F95's desktop join pop-up (the done step);
  - F97's signed-in desktop top bar (Drops active in the waiting room, My drops on the result), F93's footer;
  - F98's CSS-decided first paint and F102's lazy desktop chunks.
- CLAUDE.md rules 2, 3, 4, 7, 9, 11 and 12; the memories on API calls only when needed and on server numbers.

## Goal
At 1024 px and wider, `/drop/wait` and `/drop/result` draw the owner's desktop boards, and the join pop-up's done step
matches the kit board. Below 1024 px nothing changes.

## Scope
1. **The waiting room** (`/drop/wait`):
   - **Left, the stage card:** ✓ You're in, Sound on/off (today's toggle), the photo, "Starts in" and the big countdown
     (core-ts, server offset), the product name and price, "N players are in · N joined in the last hour" (only the
     counts the API serves; leave out a figure it doesn't), and "Keep this tab open. When it goes live, the bid button
     appears right here."
   - **Right column:**
     - **Before it starts:** ✓ Entry paid · ETB X; ✓ "Your ETB X covers N of your M bids" (today's readiness rule). No
       Reminder line (no per-drop reminder in the contract, the owner's bell call, 7 Dec). No Top up › while
       `flags.topup` is off.
     - **What your bids cost:** the first fee, "never more than ETB Y for this drop" (`maxSpendSantim`, rule 7: shown
       before the first bid) and the ladder's chips, all from the API.
     - **How the clock works:** the reset steps (1:00 · 0:45 · 0:30 · 0:20 · 0:10) from the drop's own phases, as the
       phone shows them. Never hard-coded.
     - **Practice while you wait** (soft mint) and **Leave the waiting room**.
   - When it goes live, the move to the live room as today.
2. **The result** (`/drop/result`):
   - **Won:** the dark card (YOU WON, "<product> is yours", "You made the last bid when the clock hit 0:00.", the tiles
     Prize worth · You spent · Players, the fee line "ETB 10 entry + 5 bids (2, 3, 5, 8, 10)" from the result's own
     rows). Right card: "What happens now" (3 steps), mint **Confirm delivery details** (the claim flow), **Share your
     win**, **See every bid of this drop ›** (`resultHref`).
   - **Didn't win:** DROP ENDED, "<handle> won <product>", "<handle> made the last bid at 0:00 and spent ETB X in total."
     (only what the result serves), the tiles You spent · Your bids, "Nothing else is charged. Your balance is ETB X."
     (the server's balance, as the phone). Right: **Find your next drop** (soft mint), **See every bid of this drop ›**.
     **Your next chance:** upcoming drop cards from the drops list the app already reads (no extra read where one is
     cached; otherwise one `GET /drops` read with its lifetime).
   - **Cancelled and no winner:** the phone's content in the same two-column frame.
   - The footer (F93's).
3. **The kit's You're in pop-up:** F95's done step with the kit's name and time and "Paid ETB X · balance ETB Y" (the
   join answer's numbers). Keep today's lines where the board adds a reminder promise.
4. **States:** loading (desktop-shaped from the first paint), error and offline as the app's, signed out as today.

## Acceptance criteria
1. **Boards matched** at 1440, 1280 and 1024 px, in en and am: the waiting room, won, didn't win, and the kit pop-up.
   `checkScreen()` passes.
2. **Clock:** the countdown from core-ts with the server offset (unit test); the reset steps from the API (unit test).
3. **Money:** max spend, the ladder, You spent and the balance after are the API's through `formatEtb()` (unit test);
   nothing summed locally.
4. **Phase 1:** no Top up ›, no Reminder line, no "Take it easy" card while `flags.saferPlay` is off, no telebirr
   wording (unit test on the flags).
5. Below 1024 px both phone pages are unchanged (their e2e specs stay green).
6. Every route stays under the 300 kB gate. If any route would pass it, stop and tell the PM.
7. **The task gate is green:** small tests only: `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the
   wait, result, join and desktop e2e specs, and `pnpm size`.

## Decided (the PM, 10 Dec 2026; the owner's standing calls)
- **No contract change.** Leave out what isn't served: the result's "You led for 41 seconds" (no field in 0.13.47)
  isn't drawn; "joined in the last hour" only if the lobby serves it.
- **Phase 1 (rule 12):** Top up ›, the Reminder line and the "Take it easy" card (safer play) aren't drawn.
- **The won card's delivery lines** ("We call you within 24 hours", "Outside Addis by courier, also free") are the
  owner's open F99 copy question. Use the phone's approved claim-step strings until the owner answers. Don't add a new
  delivery or time promise.
- **Copy:** new strings from the boards in en and am, the am copied literally. Money copy not on a board or approved:
  stop and ask the PM.

## Notes
- **Size:** L (two pages and a pop-up step).
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and live-clock-reviewer.
- **The Mac is short on memory:** Playwright `--workers=2`, turbo `--concurrency=2`. Lane A runs F106 at the same time.
- Lane B. Merge yourself into local main when the task gate is green (never push).
- **Split (10 Dec 2026, plan S1):** scope 3, the kit's You're in pop-up, is F107b (`docs/tasks/F107b/spec.md`, its boards
  moved there): F95 built no done step inside the pop-up, so it needs its own task with the join's money rules.
