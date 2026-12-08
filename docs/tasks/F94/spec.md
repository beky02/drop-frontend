---
id: F94
title: "All drops on desktop (the owner, 8 Dec 2026): sidebar + main column at 1024 px and wider, and the signed-in desktop top bar"
status: planned # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F93] # merged 335942df
frames: ["Desktop · All drops · guest", "Desktop · All drops"]
touches_money: true # Join prices, the trust card's figures, Just ended's spent, the wallet pill
touches_live: true # Live now's clock (signed in), Tonight's starts-in, cards moving between sections on socket events
touches_ui: true
touches_api: false # F92's reads: /drops live + upcoming, /me/drops?tab=active, /winners, /config; nothing new
touches_security: false
owns:
  - docs/tasks/F94/**
  - apps/miniapp/src/features/drops/** # the desktop layout over F92's page; the phone layout stays as it is below 600 px
  - apps/miniapp/src/shell/** # the signed-in desktop top bar, and which pages get the desktop chrome
  - "packages/i18n/src/messages/drops/**: new keys for the desktop page (sidebar, Your drops rows, the desktop end card)"
  - "packages/i18n/src/messages/common/**: only the signed-in top bar's labels, if missing"
  - e2e/drops.spec.ts
  - e2e/desktop*.spec.ts
  # Added at the plan gate (the lead's spec fix 1, plan D2/D19/D21): F93's desktop files the shell's chrome takes over.
  - apps/miniapp/src/features/home/desktop/** # the bar and the footer move into the shell's chunk
  - apps/miniapp/src/features/home/use-desktop* # moved to shell/
  - apps/miniapp/src/features/home/home-screen.tsx # useDesktop's import
  - apps/miniapp/src/features/home/lazy-part.tsx # over the shared lazy boundary
  - apps/miniapp/src/components/lazy-boundary* # the one lazy boundary (backlog F93 Q2 + F90 Q8)
  - e2e/drops-week.ts # F92's week setup, shared by the phone and desktop specs
---
# F94 — All drops on desktop

**Read first:**
- **The boards:** `docs/tasks/F94/design/DkDrops.dc.html`, the owner's "Desktop · English (1440 px)" page, rows 1
  ("All drops · guest") and 3 ("All drops").
- **Rendered images**, 1440 px wide, in en and am: `DeskDropsGuestEN.png`, `DeskDropsEN.png`, `DeskDropsGuest.png` and
  `DeskDrops.png`.
- **The owner's handover:** `docs/tasks/F94/design/handover.md`, the All drops half. "Decided" below wins over it.
- **What it builds on:**
  - F92's spec and code: the Drops tab's data, sections, chips and live rules (the desktop reuses them);
  - F93's: the desktop breakpoints, the guest top bar, the footer and the sign-in modal.
- CLAUDE.md rules 2, 3, 7, 8, 9, 11 and 12. The memories on route-gate chunking, no inline styles (CSP) and the desktop
  version focus.

## Goal
On a laptop, the Drops tab gets the owner's desktop layout. A sticky sidebar holds the filters, the trust card, and
either "Looking is free" for guests or "Your drops" for signed-in people. The main column has Live now and Tonight side
by side, the week's tiles four across, Just ended two per row, and the end card. Signed-in people get the desktop top
bar on this page, which the next desktop pages reuse.

## Scope
1. **The signed-in desktop top bar** (76 px, sticky, as F93's guest bar):
   - DROP logo;
   - Home · Drops · Winners · My drops;
   - the bell, with its unread dot, opening Notifications;
   - the wallet pill, as the phone header's (the + follows `flags.topup` as there);
   - the avatar and nickname, opening Me.
2. **Which pages get the desktop chrome** at 1024 px and wider: the guest Home (F93), `/drops` (here) and `/drop` (F95,
   next). Desktop chrome means the top bar, no bottom nav, and the footer.
   - Every other page, and the signed-in Home (its desktop board isn't in scope yet), keeps the phone layout centred at
     480 px, as F93 left it.
   - Make the set one list in the shell, so F95 adds `/drop` with a single entry.
3. **Page head:** "Drops" at 40/48 px and the ● N LIVE pill. It counts every type, is hidden at 0, and scrolls to Live
   now when tapped.
4. **Sidebar** (280 px, sticky at 24 px, stopping before the footer; cards 16 px apart):
   - **Filter card:** "Show" and 44 px rows, with the active row ink and counts on the right. It uses F92's chips: the
     same filters, zero filters left out, Joined only when signed in, and the URL following the filter. Rows are
     reachable by keyboard and use `aria-pressed`.
   - **Trust card:** the shield, F92's trust line (shown only when true, the owner, 7 Dec) and "How it works ›". The
     whole card hides when the line does.
   - **Guest:** the mint "Looking is free" card with the strong Sign up free (56 px), the guest's only strong button.
   - **Signed in, "Your drops":** up to 3 rows from `GET /me/drops?tab=active`, live first. Each row has:
     - a dot (red live, mint joined);
     - the name;
     - its state, from `mine` and the drop: live and not leading with bids used → "Live now · you were outbid"; live and
       leading → "Live now · you're leading"; live with no bids → "Live now · you're in"; upcoming → "<day>, <time> ·
       you're in".
     - The row opens the live room (live) or the drop. "My drops ›" sits at the bottom. The card hides with no rows.
5. **Main column** (888 px at 1440; it shrinks from 1024 to 1199 px):
   - **Live now and Tonight side by side** (24 px gap), each with its 24 px heading. Tonight's heading has the date and
     the Ethiopian date, as F92.
     - If one section is empty, the other takes the left column. With more cards, each section becomes its own
       2-column row.
     - Both use the big short card with a 160 px photo.
   - **Live card:**
     - joined: strong "Back to the live room", meta "N bidding · you're in";
     - signed in, not joined: strong "Join live · ETB 10" (the card's own fee);
     - guest: soft, opening sign-in;
     - only the first live card's button is strong.
   - **Tonight card:**
     - "✓ You're in" when joined, and **no bell** (the owner, 7 Dec);
     - the starts-in boxes on server time;
     - the meta line has the time only;
     - soft "Join · ETB 10", or "You're in · waiting room".
   - **Later this week:** F92's tiles, 4 across (16 px gap), 3 across from 1024 to 1199 px.
     - The photo is 116 px tall. **No bell**; a ✓ when joined. No Join button.
     - With more than 8 later drops, one section per day.
   - **Just ended** (All only): 2 cards per row. Each has the avatar with the trophy badge, the prize, "Won by
     <handle> · N players" and the spent amount in green. Each card opens the result, and "All winners ›" sits on the
     right.
   - **End card** (dashed): the board's desktop line, "…in your account…", in both languages. It opens alert
     settings in Me; guests get sign-in.
6. **States:** loading (2 big cards and 4 tile skeletons), the empty filter, nothing scheduled, the error G-state and
   offline, as F92.
7. **Hover:** cards and tiles lift, links underline, and clickable elements get the pointer cursor.
8. **Guests:** every Join opens F93's sign-in modal and returns to the same place. There is no live clock, no ✓, no
   Joined filter and no Your drops.

Out:
- the signed-in desktop Home and every other desktop board on the page (later tasks);
- the notifications panel board (the bell opens today's Notifications page);
- the drop detail (F95).

## Acceptance criteria
1. Both boards are matched at 1440 px, and at 1280 and 1024 px, in en and am, signed in and guest. `checkScreen()`
   passes, and no Amharic clips at 1024 px.
2. At 768 px the phone Drops tab is centred at 480 px; at 360 px F92's screens are unchanged (`e2e/drops.spec.ts`
   screens untouched).
3. The sidebar stays in view while scrolling and stops before the footer.
4. The Your drops states come from `mine`: a unit test on the pure state function covers outbid, leading, in-with-no-bids
   and upcoming.
5. Live now and Tonight sit side by side, with the uneven-count rules; tiles are 4 across at 1440 px and 3 across at
   1100 px.
6. One strong button per view: guests' Joins are soft and Sign up free is strong. No bell anywhere, and no guest clock.
7. The signed-in top bar is on `/drops` at 1024 px and wider. Other pages keep the centred phone layout, proven by an e2e
   on one of them.
8. Every route stays under the 300 KB gate. If the desktop layout can't fit, stop and tell the PM; going past 300 is the
   owner's call.
9. `pnpm verify` is green.

## Decided (8 Dec 2026)
- **No `GET /v1/drops?type=` and no `yourDrops`** (drop-backend's PM, 8 Dec, keeping the 7 Dec call). F92's reads
  serve the page, and Your drops comes from `/me/drops?tab=active`, already read for the Joined filter.
- **The owner's standing answers:** no bell on drops not joined; no guest live clock; the trust line only when true;
  the end card kept.
- **Copy:** reuse F92's and the phone's keys. New strings (Show, Your drops, the row states, the desktop end card) are
  copied from the board in both languages: the am board for Amharic, copied literally (memory: copy Amharic literally).
  Anything about money that isn't on the board or already approved: stop and ask the PM.
- **The signed-in top bar lives in the shell,** for every desktop page after this one. That is why F95 waits for this
  task.

## Notes
- **Size:** L.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and live-clock-reviewer.
- **No smoke step needed:** nothing new is read.
- Merge yourself into local main when green (never push). F95, the desktop drop detail, starts after this merges.
