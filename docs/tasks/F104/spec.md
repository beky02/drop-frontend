---
id: F104
title: "My drops and Me / Your account (the owner, 10 Dec 2026): phone row 11 (flat bar, one scroll, no tabs) and desktop row 5"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F100b] # main f68adea9 (pushed)
frames: ["Final · My drops", "Final · My drops · empty (one screen)", "Final · Me", "Desktop · My drops", "Desktop · Your account · limits"]
touches_money: true # spent, max spend, the next bid's fee on Bid back, refunds, the balance tile
touches_live: true # the Live now card's clock (deadlineAt, server offset) and leading/outbid state
touches_ui: true
touches_api: false # reads only what 0.13.47 serves: /me/drops (both tabs), /me, /wallet, /config
touches_security: true # own masked phone (rule 9), log out
owns:
  - docs/tasks/F104/**
  - apps/miniapp/src/features/my-drops/**
  - apps/miniapp/src/features/me/**
  - "packages/i18n/src/messages/myDrops/**, me/**, meSmartButton/** and settings/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/me/drops` and `/me` only (lane B appends its two; a merge conflict there is one line each)"
  - "apps/miniapp/src/shell/**: only the signed-in top bar's active state for My drops and the avatar pill, if it isn't there"
  - "e2e/my-drops*.spec.ts and e2e/my-drops.ts"
  - e2e/me*.spec.ts
  - e2e/desktop-my-drops*.spec.ts
  - e2e/desktop-me*.spec.ts
---
# F104 — My drops and Me / Your account, phone and desktop

**Read first:**
- **The boards:** `docs/tasks/F104/design/V3MyDrops.dc.html` and `V3Me.dc.html` (phone), and `DkMyDrops.dc.html` and
  `DkMe.dc.html` (desktop).
- **Rendered images:**
  - phone: `FinMyDropsEN.png`, `FinMyDropsEmptyEN.png` and `FinMeEN.png`, plus the Amharic `FinMyDrops.png`,
    `FinMyDropsEmpty.png` and `FinMe.png`;
  - desktop: `DeskMyDropsEN.png` and `DeskMeEN.png`, plus the Amharic `DeskMyDrops.png` and `DeskMe.png`.
- **The owner's handover:** `docs/tasks/F104/design/handover.md`, sections 1 and 4. "Decided" below wins over it.
- **What it builds on:**
  - today's `features/my-drops/` (both tabs of `GET /me/drops`, the overdue rule) and `features/me/` (the smart button,
    its phase-1 order, preferences, log out);
  - F88's flat bottom nav; F97's signed-in desktop top bar;
  - F98's CSS-decided first paint and F102's lazy desktop chunks;
  - `lib/result-href.ts` (F103) for See the result.
- CLAUDE.md rules 2, 3, 7, 8, 9, 11 and 12; the memories on small tests per task and on API calls only when needed.

## Goal
Restyle My drops and Me on the phone to row 11 of the final design, and give both pages their desktop layout from row 5,
at 1024 px and wider.

## Scope
1. **My drops, phone** (`/me/drops`): one scroll with no tabs. Back arrow, title, and the flat bottom bar with Me active.
   - **Live now:** one card per LIVE or PAUSED drop, from the `active` tab:
     - the LIVE chip with a blinking dot, and the clock chip (`deadlineAt` through `packages/core-ts` and the server
       offset, rule 4);
     - the leading or outbid line, from `mine.isLeader` and `leaderHandle`;
     - "N of M bids used" (`mine.bidsUsed`, `mine.maxBids`) and "Spent ETB X of Y" (`mine.spentSantim`,
       `mine.maxSpendSantim`);
     - the full-width mint **Bid back · ETB N** (`mine.nextFeeSantim`, rule 7), which opens the live room. When the user
       leads, the button reads as today's "back to the live drop" line, without a price.
   - **Upcoming · entry paid:** SCHEDULED rows, with the start line and the ✓ Entry paid chip. A tap opens the drop
     page in its "you're in" state.
   - **Finished** (the `finished` tab):
     - Won: "You won!", the date, and "Won with N bids · spent ETB X". **Claim your prize** is dark ink (not mint) and
       opens the claim flow. A claimed prize shows its claim state instead of the button.
     - Lost: "Ended", "<leaderHandle> won · you made N bids · spent ETB X", and the soft **See the result ›**
       (`resultHref`).
     - Cancelled: "Cancelled · refunded", "Entry and N bids came back: ETB X" (`outcome.refundedSantim`), and the soft
       **See it in transactions ›**, which opens `/me/transactions?q=<drop code>`. The ledger's `q` takes a whole drop
       code (B24).
   - **Empty:** "No drops yet", one line, the mint **Find a drop** and the soft **Try a free practice first**.
   - With nothing live, the Live now section is hidden.
   - "Show more" pages each section's tab (`nextCursor`), as today.
2. **My drops, desktop** (≥1024 px; append `/me/drops` to `DESKTOP_PAGES`):
   - the signed-in top bar with My drops active;
   - H1 and subtitle;
   - the main column's three sections as wide rows, with actions on the right;
   - the sticky side column: the Telegram help card (`support.chatUrl` from `/config`; hidden when null) and the Daily
     limit card (only while `flags.saferPlay` is on: see Decided).
3. **Me, phone** (`/me`):
   - **Header:** the large title, the bell with its red dot (`Me.unreadNotifications`), which opens Notifications, and
     the balance chip, which opens Wallet.
   - **Profile card:** the avatar, the handle and edit pen, `Me.phoneMaskedOwn` (rule 9) and the verified line from
     `Me.verification`, then 3 tiles: Balance · Drops joined · Wins (`Me.stats`).
   - **The smart button**, mint, under the tiles: today's logic and order (see Decided).
   - **Groups:**
     - Play: My drops · My wins · Notifications.
     - Money: Wallet · Transactions.
     - Play safe: only with `flags.saferPlay`.
     - Account: Language · Drop alerts (`newDropAlerts`) · Show my phone to others (`showMaskedPhone`) · Sound effects ·
       Prize delivery (only while `Me.pendingClaim` exists).
     - Help: How it works · Practice drop · Fairness · Help & support.
   - **Log out:** outlined red, with the lost-phone line (existing `me.logoutSub`), the version, Terms and Privacy.
4. **Me, desktop** ("Your account"; append `/me`): the avatar pill active, H1, the profile strip in one row with the
   smart button on the right, and the groups as cards in 3 columns, as the board draws them.
5. **States:** loading skeletons (desktop-shaped from the first paint, as F98), error and offline as the app's, signed out
   as today (sign-in).

## Acceptance criteria
1. **Boards matched:**
   - My drops (with live, upcoming and finished, and empty) and Me are matched at 360 px.
   - Desktop My drops and Your account are matched at 1440, 1280 and 1024 px.
   - Both in en and am. `checkScreen()` passes.
2. **Live first:** a LIVE drop sits first. With none, the section is hidden. The clock comes from core-ts with the server
   offset (unit test).
3. **Money:**
   - Bid back shows `nextFeeSantim`.
   - Spent, max spend and refunds come from the API through `formatEtb()`.
   - Nothing is computed from floats or added up locally (unit test).
4. **One strong button per screen:** Claim is dark on My drops and the smart button mint on Me (e2e checks the classes or
   roles).
5. **Phase 1:**
   - With `flags.saferPlay` off, there's no Daily limit card, no Play safe group and no My limits link.
   - There's no Reminder on chip, no "This month" numbers, and no telebirr wording (unit test on the flags).
6. Every link goes where Decided says (e2e from both pages).
7. Every route stays under the 300 kB gate.
8. **The task gate is green:** small tests only. That's `pnpm check-changed`, the touched Vitest files,
   `pnpm build:mock`, the my-drops, me and desktop e2e specs, and `pnpm size`.

## Decided (the PM, 10 Dec 2026; the owner's standing calls)
- **No contract change:**
  - `GET /me/drops` serves what the cards need: `mine` (bidsUsed, maxBids, spentSantim, maxSpendSantim, isLeader,
    nextFeeSantim), `leaderHandle` and `outcome` (won, refundedSantim, claimStatus).
  - The page reads both tabs' first pages: two reads, as today.
  - The handover's backend section is answered by what's served. There's no `dailyLimit` block (phase 1 hides limits)
    and no `nextAction` (the smart button is worked out on the client, as today).
- **Phase 1 (rule 12):**
  - **Limits:** the Daily limit card, My limits, Reality check and Take a break show only with `flags.saferPlay`.
  - **Top-ups:** no top-up step in the smart button.
  - **Verified line:** "Verified with telebirr" reads as today's verified line from `Me.verification` ("Verified by SMS"
    for SMS accounts).
- **The smart button keeps the owner's phase-1 order** (27 Nov 2026, money-copy §7): claim → back to the live drop → demo
  balance used up → find a drop. The handover's "top up under ETB 10" step belongs to phase 2 with top-ups.
- **No Reminder on chip:** there's no per-drop reminder in the contract (the owner's bell call, 7 Dec). Only ✓ Entry paid
  shows.
- **My wins** opens My drops at its Finished section, with the count from `Me.stats.wins`. There's no separate wins page.
- **Prize delivery** shows only while `Me.pendingClaim` exists, and opens the claim flow, as Claim does.
- **Routes stay as built:** `/me/drops` and `/me` (static export; the handover's paths are the designer's).
- **Copy:**
  - New strings come from the boards in en and am, the am copied literally.
  - "Lost your phone? Help can log you out of every device." is already shipped (support revokes sessions,
    `/admin/users/{id}/sessions/revoke`).
  - Money copy that isn't on a board or already approved: stop and ask the PM.

## Notes
- **Size:** L (two pages, phone and desktop). The owner expects it quickly: no contract work, no new routes.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer and security-reviewer.
- **The Mac is short on memory:** run Playwright with `--workers=2` and turbo with `--concurrency=2`. Lane B runs at the
  same time.
- **Smoke:** none per task. The PM runs the full verify and the full smoke on main after both lanes merge (the owner, 10
  Dec).
- Lane A, alongside F105 (lane B). Merge yourself into local main when the task gate is green (never push).
