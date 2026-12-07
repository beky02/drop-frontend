---
id: F92
title: "The All drops page, Version B (the owner, 7 Dec 2026): big cards for live and today, photo tiles for later, on 0.13.45's data"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [] # main d92a3d0e (pushed 4da26d2b); both lanes idle
frames: ["Final · Version B · signed in", "Final · Version B · guest", "Final · Version B · Kits filter", "Final · Version B · scrolled"]
touches_money: true # the Join buttons' prices, the trust line's ETB 10 / max ETB 168, Just ended's spent
touches_live: true # Live now's lobby clock and phase, Tonight's starts-in, cards moving between sections on socket events
touches_ui: true
touches_api: true # /drops live + upcoming (paged to day 6), /me/drops, /winners, /config on one page
touches_security: false
owns:
  - docs/tasks/F92/**
  - apps/miniapp/app/drops/page.tsx
  - apps/miniapp/src/features/drops/** # the page; drop-card-action's join/sign-in routing stays as it is
  - "packages/i18n/src/messages/drops/**: new keys for Version B; V2 keys it no longer uses are removed"
  - e2e/drops.spec.ts
  - e2e/live-build.spec.ts # only if the page's new reads need stubs (memory: new read needs a live-build stub)
  - e2e/api-calls.spec.ts # the Drops tab's call budgets
  - e2e/live-backend.smoke.ts # only the Drops tab's steps
---
# F92 — the All drops page, Version B

**Read first:**
- **The boards:** `docs/tasks/F92/design/V3DropsB.dc.html`. It is the owner's design canvas, Final page row 9, "Version B
  (picked, build this)". Row 8 is reference only.
- **Rendered images**, 360 px wide at 2×:
  - `FinDropsBEN.png` and `FinDropsB.png`: signed in, en and am;
  - `FinDropsBGuest.png`: guest;
  - `FinDropsBKits.png`: the Kits chip;
  - `FinDropsBScrolled.png`: a pinned heading.
- **The owner's handover**, below under "The owner's handover (7 Dec 2026)", with the corrections in "Decided".
- CLAUDE.md rules 2, 3, 7, 9, 11 and 12; the memories on API calls (only when needed, 10k players, server numbers).
- **Contracts:** `GET /drops` (`status`, `kind`, `cursor`), `GET /me/drops?tab=active`, `GET /winners` and `GET /config`
  `defaultDrop`. The live socket's `lobby`/`lobby.tick`, `started`, `closed`, `cancelled` and `postponed`.

## Goal
The Drops tab becomes the owner's Version B. Big cards appear only for what needs action now: live drops, and drops
starting later today. The rest of the week (tomorrow to day 6) shows as compact photo tiles, two per row. Just ended
lists the last winners. The page has one strong button, and each fact is said once. It replaces F26b's V2 Drops tab on
the same route (`/drops`).

## Scope
1. **Header (64 px, scrolls away):**
   - "Drops" and the red ● N LIVE pill. It counts live drops of every type, is hidden at 0, and tapping it scrolls to
     Live now.
   - Signed in: the bell with its unread dot, and the wallet pill, as on Home.
   - Guest: the dark Sign in pill.
   - Guest strip: "Looking is free…" and the mint Sign up free button, the guest's only strong button.
2. **Type chips** (scroll sideways):
   - All · Kits · categories by count · Joined (signed in only), each with its count. Chips with 0 drops are left out.
   - One is active at a time and the URL follows it (`/drops?type=kit`, read with `useSearchParams` in `<Suspense>`).
   - Chips use `aria-pressed`.
   - Counts and category chips come from the week's loaded items (`kind`, `product.category`). Labels are app copy in
     both languages.
3. **Trust line:** a green shield and "Every drop: ETB 10 to join, max ETB 168 in total." The figures are `/config`
   `defaultDrop.entryFeeSantim` / `maxSpendSantim`, formatted with `formatEtb()`.
   - **Shown only when every drop in view has exactly those figures; otherwise hidden** (the owner, 7 Dec). Each card
     still shows its own price.
4. **Live now** (sticky heading with the blinking dot; the dot stops under reduced motion):
   - One short card per live drop, most bidders (`registeredCount`) first.
   - The photo has the LIVE tag and, **for signed-in people only**, the floating bar: the live clock, the phase, and
     the time it goes back to (from the lobby feed).
   - Under it: name and prize, then "N bidding · Live now · started 7:30 PM" (`startAt`).
   - "Join live · ETB 10" (the card's own fee). It is strong on the first live card only; the other cards' buttons are
     soft.
   - Hidden when nothing live matches the chip.
5. **Tonight / Today** (sticky heading, with the date and the Ethiopian date on the right; Amharic shows only the
   Ethiopian date, via `core-ts` `ethiopian-date`):
   - Drops starting later today, in start order, on the short card with no UPCOMING tag.
   - The heading says "Tonight" if every drop starts at 5 PM or later (Addis Ababa), otherwise "Today".
   - Top right: "✓ You're in" when joined. **No bell** (the owner, 7 Dec).
   - The starts-in bar shows hrs · min · sec on server time; at 0 it shows "Starting…" until the live status arrives.
   - The meta line has only the time.
   - The soft button says "Join · ETB 10", or "You're in · waiting room" when joined.
   - A business kit starting today uses the same card, with its tag and items line.
6. **Later this week** (sticky heading, with "N drops" on the right): tomorrow to day 6, in start order, as photo tiles,
   two per row.
   - The photo has a dark day-and-time chip ("Sat · 8:00 PM"), with a green ✓ top right when joined. **No bell.**
   - Under the photo:
     - the Business kit tag (kits);
     - the name, always 2 lines tall;
     - the prize;
     - then the player count (products) or the contents line (kits, from `product.items`).
   - Tapping a tile opens the drop page. Tiles have no Join button and no countdown.
   - With more than 8 later drops, the section splits into one section per day, each with its own sticky heading.
7. **Just ended** (the All chip only): the first 3 rows of `/winners`, under the existing launch-mode and winner rules.
   - Each row shows the avatar, the prize, "Won by <handle> · N players" and the spent amount in green
     (`winnerSpentSantim`, entry included).
   - Each row opens the result page. "All winners ›" opens the Winners tab.
8. **End card:** "New drops every Monday · Turn on drop alerts in Me to hear first." It opens alert settings in Me; guests
   get sign-in. The owner confirmed it is a real schedule (7 Dec).
9. **Bottom bar and states:**
   - The flat bottom bar with Drops active, and 96 px above it.
   - Loading: 1 big card and 4 tile skeletons.
   - Error: "Couldn't load drops · Try again".
   - Empty chip: "No kits this week · See all drops".
   - Nothing scheduled: "No drops scheduled yet".
   - Offline: today's banner.
10. **Sticky headings:** pinned while their cards scroll under them, with a hairline and shadow once pinned. The header
    and chips scroll away.
11. **Guests:**
    - Every Join is soft and opens sign-in, returning to the same drop (today's routing).
    - There is no Joined chip, no ✓ and no live clock.
12. **Filters:** the Kits chip shows only kits in every section; Joined shows only the person's drops. Just ended is
    hidden for both.
13. **Launch mode:** player counts are hidden when `showPlayers` is false; Just ended follows today's winner rules.
14. **Accessibility:**
    - Each tile's label reads the name, prize, day and time.
    - The live clock is not announced every second; only phase changes are.
15. **Performance:** photos load lazily near the screen; tiles render lazily once the list is long. The `/drops` route
    stays under the 300 KB gate.

Out (do not build here):
- the reminder bell on drops not joined (the owner: "Build without it");
- the guest live clock (the owner: "No clock for guests");
- the handover's analytics events: the app has no analytics pipeline, so a follow-up only if the owner asks;
- the handover's `GET /v1/drops?type=…` aggregate, `drops_changed` topic and reminder endpoint (see Decided).

## Data (all served by 0.13.45; no contract request)
- **Live:** `GET /drops?status=live`. `liveCount` is the unfiltered live list's length.
- **Today and later:** `GET /drops?status=upcoming`, paged with `cursor` until `startAt` passes the end of day 6 in
  Africa/Addis_Ababa (normally one page). Split today/later on the client.
- **Kits:** filter the loaded items by `kind` on the client. One shared read for every chip.
- **Joined, ✓ and "You're in":** `GET /me/drops?tab=active` with a session. Never called for guests.
- **Just ended:** `GET /winners`, the first 3 rows.
- **Trust line:** `GET /config` `defaultDrop`.
- **Server time:** `X-Server-Time` or the socket's pong, as Home does. Never `/config`.
- **Live updates:**
  - The socket's lobby feed for live and today drops (signed in; at most 10 subs per connection), as Home.
  - `started`, `closed`, `cancelled` and `postponed` move a card between sections from the event itself, with no
    refetch at a drop's start (memory: 10k players).
  - New drops appear when the person comes back to the page and the answer is older than about 60 s. No interval
    reads (the PM's call, 7 Dec, under the owner's API stance).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. All four boards are matched at 360×800 in en and am, every state in scope 9 included, with `checkScreen()` green.
2. The trust line shows only when every drop in view has `defaultDrop`'s figures. A unit test covers the mixed case,
   where it is hidden.
3. The sections are right: live by bidders; today/later by start time; "Tonight"/"Today" by the 5 PM rule; later split
   per day past 8. Day 6 ends at Addis Ababa midnight. Unit tests on the pure functions cover each, with server time
   injected.
4. Chips: counts from the loaded week, zero chips left out, the URL follows the chip, and Joined appears only with a
   session. Kits and Joined hide Just ended.
5. Guests see no live clock, no ✓, no Joined chip and no bell; their Join opens sign-in. Nobody sees a bell. e2e covers
   both views.
6. A `started` event moves a Tonight card to Live now without a reload or a `/drops` refetch, proven by an e2e on the
   fake live server.
7. Call budgets: one live read and one upcoming read per visit, `/me/drops` only with a session, `/winners` only on All,
   and no interval reads (`e2e/api-calls.spec.ts`).
8. `/drops` stays under the 300 KB gate (size-limit).
9. The Drops tab's smoke steps pass against local drop-backend (API, live and money are touched). If drop-backend is
   down, say so; never start it yourself.
10. `pnpm verify` is green.

## Decided (7 Dec 2026)
- **The owner** (in this session, answering the PM): "Build without it" (no bell on drops not joined; keep the ✓ / "You're
  in" chip); "No clock for guests"; "Hide it then" (the trust line only when true); "Yes, keep it" (the end card's every
  Monday). The owner gave drop-backend's PM the same answer on the first two ("Keep both").
- **drop-backend's PM:** the page is built on 0.13.45 with no new endpoint. Its recommendation against the `/drops?type=`
  aggregate:
  - it would break `/drops` (`status` is required);
  - it goes against the 5 Dec call to compose on the client from shared reads.
  - A public `drops_changed` topic would be its own small backend task, held until polling on return proves too slow.
- **Money is santim.** The handover's `entryFeeEtb`/`maxSpendEtb` become `defaultDrop`'s santim fields.

## Notes
- **Size:** L (a whole tab). One task, not split: the speed-up rule allows screen tasks up to ~4 h.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer and contract-keeper.
- Merge yourself into local main when green (never push).

## The owner's handover (7 Dec 2026)
The text the owner pasted with the design, kept for the implementer. Where it disagrees with "Decided" above, "Decided"
wins.

> Version B (row 9) is now marked as the one to build. The Drops tab and every "See all" link on the Final page open
> it, and row 8 stays as reference only.
>
> Idea: big cards only for what needs action now (live and today), then compact photo tiles for the rest of the week.
> There is one strong button on the page, and each fact is said once.
>
> Layout, top to bottom: header (64 px, scrolls away) with "Drops" and a red ● 1 LIVE pill (counts live drops of every
> type, hidden at 0, tapping it scrolls to Live now); signed in: bell (red dot when there are unread notifications) and
> wallet pill `ETB 85 (+)`; guest: dark Sign in pill · guest strip "Looking is free. Sign up when you want to join a
> drop." plus a mint Sign up free button · type chips All · Kits · Phones · TVs · … · Joined (signed in only), each
> with a count; chips with 0 drops left out; one active at a time; the URL follows it (`/drops?type=kit`) · trust line
> "Every drop: ETB 10 to join, max ETB 168 in total." · Live now (sticky heading with a blinking red dot): one short
> card per live drop; the photo has the LIVE tag and a floating bar "Live clock 0:47 · Hot · back to 1:00"; under it
> name and prize, then "1,284 bidding · Live now · started 7:30 PM"; Join live · ETB 10 is the page's only strong mint
> button (if several are live, only the first card's) · Tonight (sticky heading, with the date and the Ethiopian date
> on the right; Amharic shows only the Ethiopian date): "Tonight" if all start at 5 PM or later, otherwise "Today"; a
> short card with no UPCOMING tag; top right a bell, or "✓ You're in" if joined; a "Starts in" bar with hrs · min · sec;
> the meta line has only the time ("2,140 players · 8:00 PM"); soft button "Join · ETB 10", or "You're in · waiting
> room"; a business kit today uses the same card with its tag and items line · Later this week (sticky heading, "4
> drops" on the right): tomorrow to day 6, in start order, as photo tiles 2 per row; the photo has a dark chip with day
> and time ("Sat · 8:00 PM"); top right a bell or a green ✓; under the photo the Business kit tag (kits), name (always
> 2 lines), prize, then player count (products) or a short contents line (kits); a tile opens the drop page; no Join
> button; more than 8 later drops → one section per day · Just ended (All chip only): the last 2–3 winners, each with
> avatar, prize, "Won by Hana_08 · 980 players" and what they spent in green, entry included; the row opens the result
> page; "All winners ›" opens the Winners tab · end card "New drops every Monday · Turn on drop alerts in Me to hear
> first." (opens alert settings in Me; guests get sign-in) · flat bottom bar with Drops active, 96 px above it.
>
> Behaviour: sticky headings pin with a hairline and shadow; header and chips scroll away · guests: every Join is soft
> and opens sign-in, then returns to the same drop; the bell opens sign-in; no Joined chip and no ✓ · Kits chip: only
> kits; Joined chip: only the person's drops; Just ended hidden for both · live updates: refetch on `drops_changed`;
> clocks and player counts from `drop:<code>` · countdown at 0: "Starting…" until the live status arrives · every
> clock on server time; tiles show only day and time · launch mode: hide player counts when `showPlayers` is false ·
> states: loading (1 big card and 4 tile skeletons), error "Couldn't load drops · Try again", empty chip "No kits this
> week · See all drops", nothing scheduled "No drops scheduled yet" · performance: lazy photos, lazy tiles · a11y: chips
> `aria-pressed`, tile labels read name, prize, day and time, the bell reads "Remind me about …", no per-second clock
> announcements, reduced motion stops the blinking dot · analytics: `drops_view`, `drops_filter`, `drops_card_tap`,
> `drops_join_tap`, `drops_remind_toggle`, `drops_signup_tap`.
