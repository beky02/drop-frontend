---
id: F106
title: "The live room on desktop (the owner, 10 Dec 2026): Desktop row 4, outbid, leading and the final phase, from 1024 px"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F105] # main f424f33c (pushed)
frames: ["Desktop · Live room · outbid", "Desktop · Live room · you're leading", "Desktop · Live room · final phase"]
touches_money: true # the bid button's price, spent, max spend, the ladder of your bids
touches_live: true # the clock, the phase, leading/outbid, the bid lock, the live bid log
touches_ui: true
touches_api: false # reads only what 0.13.47 serves: the snapshot + events (packages/live), /me, /wallet
touches_security: false
owns:
  - docs/tasks/F106/**
  - apps/miniapp/src/features/live/** # a desktop/ folder beside the phone room; shared rules move into hooks both layouts use
  - "packages/i18n/src/messages/live/**, liveRoom/** and liveRoomEdgeCases/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/drop/live` only (lane B appends `/drop/wait` and `/drop/result`; a merge conflict there is one line each)"
  - e2e/live*.spec.ts
  - e2e/desktop-live*.spec.ts
---
# F106 — The live room on desktop

**Read first:**
- **The boards:** `docs/tasks/F106/design/DkLive.dc.html` (one component, `state` = outbid | leading | final) and the
  wrappers `DeskLive*.dc.html`.
- **Rendered images:** `DeskLiveEN.png` (outbid), `DeskLiveLeadingEN.png`, `DeskLiveFinalEN.png`, plus the Amharic
  `DeskLive.png`, `DeskLiveLeading.png` and `DeskLiveFinal.png`.
- **What it builds on:**
  - today's phone room in `features/live/` (the snapshot and events from `packages/live`, the bid lock, the outbid and
    final-phase states, the clock through `packages/core-ts` with the server offset, the stale and paused states, the
    room's top-up sheet hidden in phase 1);
  - F97's signed-in desktop top bar (Drops active here);
  - F98's CSS-decided first paint and F102's lazy desktop chunks.
- CLAUDE.md rules 2, 3, 4, 5, 7, 11 and 12; `docs/design/design-spec.md` §2.5 (the red clock only in FINAL/LAST, the
  memory "Red clock FINAL/LAST only, over boards").

## Goal
At 1024 px and wider, `/drop/live` draws the owner's desktop room: the stage card (photo, LIVE chip, the big clock, the
phase line, who leads) with the product line and counts, the bid log card under it, and the action column on the right
(the state banner, the bid button, Spent and Bids left, the progress bar, Your bids, the charge note, Leave the live
room). Below 1024 px nothing changes.

## Scope
1. **The stage card:**
   - LIVE chip; "Live clock" and the clock (`packages/core-ts`, server offset; red only in the final phase, as the board's
     final state and §2.5);
   - the phase line ("Hot · each bid puts the clock back to 1:00"; "Final phase · each bid puts the clock back to 0:10")
     from the snapshot's phase and reset, through today's phase names;
   - the leader pill: "<handle> is leading" or "You're leading" (the board's ring in the final state);
   - the product name, "Prize worth ETB X", "N bidding · N bids so far" (the snapshot's counts, as the phone shows them).
2. **The bid log card:** "Bid log", "Every bid, live. Public after the drop.", the latest bids in two columns (avatar,
   handle, "(you)" in mint on your own rows, the fee, the age), from the room's own events. No new read. The handles and
   masks are the snapshot's (rule 9). Six rows as the board, or today's count if the phone shows fewer.
3. **The action column:**
   - **The banner:** outbid ("You were outbid by <handle>" / "Bid back before the clock runs out."), final + leading
     ("Final phase · you're leading" / "N seconds left. Any new bid puts the clock back to 0:10."), final + outbid as
     the phone's; none when nothing calls for one.
   - **The bid button:** "Bid · ETB N" with "Your Nth bid of M" (rule 7, `nextFeeSantim`), mint; while leading, the
     board's "You're leading / Next bid: ETB N, only if someone bids" in the green outline, not tappable. The lock and
     spinner until `201`/`409` (rule 2), one idempotency key per tap (rule 5): today's `use-bid`, unchanged.
   - **Spent** "ETB X of ETB Y" (`spentSantim`, `maxSpendSantim`) and **Bids left** "N / M", the progress bar.
   - **Your bids:** the ladder as a grid: paid fees with ✓ (green), the next one outlined, the rest grey. Every figure
     from the snapshot's ladder and `you` (no local sums).
   - "Each bid is charged right away and can't be undone." (the phone's approved line) and **Leave the live room**.
4. **States:** stale (reconnecting), paused, ended (to the result, as today), the low-balance and limit states as the phone
   (no sheet in the live room, rule 7: the phone's inline handling, laid out in the action column), loading (desktop-shaped
   from the first paint), error and offline as the app's.

## Acceptance criteria
1. **Boards matched** at 1440, 1280 and 1024 px, in en and am, for outbid, leading and the final phase. `checkScreen()`
   passes.
2. **The server is right:** no optimistic leading, no local balance change; the button locks until the answer (existing
   unit tests stay green; an e2e on desktop proves the lock).
3. **Clock:** from core-ts with the server offset; red only in the final phase (unit test, as the phone's).
4. **Money:** the button's price is `nextFeeSantim` through `formatEtb()`; Spent, max spend and the ladder are the API's
   (unit test).
5. **Phase 1:** no top-up button, sheet or telebirr wording in the room.
6. Below 1024 px the phone room is unchanged (its e2e specs stay green).
7. Every route stays under the 300 kB gate. If any route would pass it, stop and tell the PM (past 300 is the owner's
   call).
8. **The task gate is green:** small tests only: `pnpm check-changed`, the touched Vitest files, `pnpm build:mock`, the
   live, live-demo, connection-room and desktop e2e specs, and `pnpm size`. A smoke step only if the live room's smoke
   selectors change (the PM runs the full smoke on main).

## Decided (the PM, 10 Dec 2026; the owner's standing calls)
- **No contract change:** everything drawn is in the snapshot, `you` and the events today.
- **No sheet in the live room** (rule 7), desktop included.
- **The red clock** only in FINAL/LAST (§2.5), as the board's final state already does.
- **Copy:** new strings from the board in en and am, the am copied literally from the board. Reuse the phone's approved
  lines where they say the same thing. Money copy not on the board or approved: stop and ask the PM.

## Notes
- **Size:** L. The live room's rules stay in one place: move what both layouts need into hooks, don't fork them.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and live-clock-reviewer.
- **The Mac is short on memory:** Playwright `--workers=2`, turbo `--concurrency=2`. Lane B runs F107 at the same time.
- Lane A. Merge yourself into local main when the task gate is green (never push).
