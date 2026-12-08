# The owner's handover: desktop All drops and drop detail (8 Dec 2026)

The owner pasted this with the "Desktop · English (1440 px)" page of their design canvas: "for now lets work on all
drops page and drop detail page". F94 builds All drops and F95 the drop detail. Where it disagrees with a spec's
"Decided" section, the spec wins.

> These are the desktop versions (the Desktop pages, 1440 px). The phone All drops is in FRONTEND §2d and the phone
> detail in §2c. While writing this I found that `API.md` had no fields for three things the detail page shows: key
> facts, "joined in the last hour", and coming up next. I've added them; the updated zip is attached.

## All drops, desktop (`/drops` at 1024 px and wider)
Boards: Desktop pages, "All drops · guest" (row 1) and "All drops" (row 3).

**Idea:** the same version B as the phone, laid out with a sidebar. Big cards only for live and today, compact tiles for
the rest of the week, and one strong button on the page.

**Layout:** top bar (Drops active), then the title "Drops" (40/48 px) with a red ● 1 LIVE pill. Below that, two columns
with a 32 px gap: the sidebar and the main column.

**Sidebar** (280 px, sticky at 24 px from the top, cards 16 px apart):
1. **Filter card:** a "Show" label, then 44 px rows: All 6 · Kits 2 · Phones 2 · TVs 1 · Joined 1.
   - The active row is ink with white text; counts sit on the right.
   - The API sends the list. Filters with 0 drops are left out. Joined appears only when signed in.
   - The URL follows the filter (`?type=kit`).
2. **Trust card:** green shield + "Every drop: ETB 10 to join, max ETB 168 in total." + "How it works ›".
3. **The third card depends on who's looking:**
   - Guest: a light mint "Looking is free" card with the strong Sign up free button (56 px), the guest's only strong
     button.
   - Signed in: "Your drops", up to 3 rows. Each has a dot (red = live, mint = joined), the name and its state ("Live
     now · you were outbid"). The row opens the live room or the drop. "My drops ›" sits at the bottom.

**Main column** (888 px at 1440):
1. **Live now and Tonight, side by side** (2 columns, 24 px gap). Each column has a 24 px heading; Tonight's heading
   has the date and the Ethiopian-calendar date on the right. Both use the big short card: a 160 px photo with a
   floating bar, name and prize, and a full-width button.
   - Live card:
     - signed in and joined: strong Back to the live room, meta line "1,284 bidding · you're in";
     - signed in, not joined: strong Join live · ETB 10;
     - guest: the soft version, which opens sign-in.
   - Tonight card: no UPCOMING tag; bell (or "✓ You're in"); "Starts in" with 3 boxes; the meta line shows only the
     time ("2,140 players · 8:00 PM"); soft Join · ETB 10.
   - Uneven counts: if one section is empty, the other takes the left column. If there are more cards, each section
     becomes its own 2-column row.
2. **Later this week:** a heading with the count on the right, then photo tiles, 4 across (16 px gap), the same tile
   as the phone:
   - a 116 px photo with a day/time chip, and a bell (or ✓) top right;
   - the Business kit tag on kits;
   - a 2-line name, the prize, then players (products) or a short contents line (kits);
   - a tap opens the drop; there's no Join button on tiles;
   - with more than 8 drops, one section per day.
3. **Just ended** (All filter only): 2 cards per row. Each has the winner's avatar with a trophy badge, the prize,
   "Won by Hana_08 · 980 players" and what they spent in green (entry included). The card opens that result on
   Winners. "All winners ›" sits on the right.
4. **End card** (dashed): "New drops every Monday · Turn on drop alerts in your account to hear first."

Then the footer.

**Behaviour:**
- The filter applies to the whole page: live, tonight and later all follow it. Just ended shows only with All.
- Narrower screens: between 1024 and 1199 px the sidebar stays 280 px, the main column shrinks, and tiles drop to 3
  across.
- Live updates: refetch on `drops_changed`. Clocks and player counts come from `drop:<code>`. A drop moves from Tonight
  to Live now to Just ended without a reload.
- Guests: every Join and bell opens the sign-in pop-up (a centred window over the page) and comes back afterwards.
- States: loading (skeletons for 2 big cards and 4 tiles); empty filter "No kits this week · See all drops"; nothing
  scheduled "No drops scheduled yet"; error "Couldn't load drops · Try again".
- Hover: cards and tiles lift. Filter rows and tiles are reachable by keyboard.

**Backend:** the same `GET /v1/drops?type=…` as the phone (`liveCount`, `entryFeeEtb`, `maxSpendEtb`, `filters`,
`live`, `today`, `later`, `justEnded`, `nextDropsAt`). One addition for the sidebar: when signed in, include
`yourDrops` (at most 3, live first, each with `status` and `viewer`), which saves a second call.

## Drop and business kit detail, desktop (`/drops/:code`)
Boards: "Drop detail · guest" (row 1), and "Drop detail · upcoming", "Business kit detail" and "Drop detail · live"
(row 3).

**Idea:** the content on the left for reading, a sticky decision panel on the right with the one strong button, and
coming up next under both.

**Layout:** top bar, then a breadcrumb ("Drops › LG 55″ Smart TV, 4K"). Below that, two columns with a 40 px gap: main
at 680 px and the decision panel taking the rest (480 px at 1440). Coming up next runs under both, then the footer.

**Main column**, panels 24 px apart:
1. **Gallery:**
   - main photo 440 px tall on the soft background;
   - status chip top left: ink UPCOMING or red LIVE;
   - timer chip bottom left (44 px): ink "⏱ 5h 14m" when upcoming, red "● 0:47" when live;
   - "1/4" bottom right;
   - thumbnails underneath (88 × 88, the active one with a 2 px ink ring);
   - clicking the photo opens a full-screen viewer (arrows, Esc to close).
2. **Kits only, "In the kit":** one row per item (picture, "2 × 43″ Smart TV", a note and the value on the right), then
   a green total row. A mint Start your business box with ticks.
3. **About the prize:**
   - description (16/26 px);
   - key facts: 4 tiles, value at 24 px bold, label at 13 px;
   - products: Highlights in 2 columns (mint dot, label — text) and the Specifications table;
   - then 3 tiles: Condition · Warranty · Delivery.
4. **How to win:** 3 numbered step tiles + "Try a free practice round ›". Fair play: 3 points that open Fairness.

**Decision panel** (sticky at 24 px from the top, padding 28):
1. Business kit tag (kits), then the name at 32/40 px, weight 800.
2. "Prize worth" + ETB 85,000 (36 px, green), with a code chip on the right ("Code DR-4P7ZK ⧉"). Clicking it copies the
   code and shows "Code copied".
3. **When box:**
   - upcoming: "Starts in" with players on the right; 4 boxes (days · hrs · min · sec, 64 px tall); the date with the
     Ethiopian-calendar date ("Tonight, 8:00 PM · Hidar 30, 2019 E.C."); 5 overlapping avatars and "318 joined in the
     last hour";
   - live: "Live clock" 0:47 (56 px, red), the phase chip and the bidding count; the date; then Last taps, 3 rows of
     avatar, nickname, "tapped · clock back to 1:00" and seconds ago.
4. **Cost tiles:** Entry ETB 10 · Each bid ETB 2–40 · Max spend ETB 168 (green tile).
5. **Cover line:**
   - signed in: "Your ETB 85 covers the entry + 7 bids" (green), worked out from the balance and the bid prices;
   - joined and live: "You're in · 6 of 10 bids left";
   - guest: "Sign up free, then top up with telebirr. You approve every payment with your own PIN."
6. "See every bid price ›".
7. **The strong button** (62 px, mint), with a small line under the label:
   - upcoming: Join · ETB 10 / "then bids from ETB 2". It opens the join pop-up, or top-up first if the balance is
     too low;
   - live and joined: Back to the live room / "1,284 bidding";
   - guest: the same label, but it opens sign-in and then carries on to join;
   - joined, upcoming: soft green "You're in · waiting room".
8. Two 46 px buttons: Remind me · Share (live: See all · Share). Remind me becomes "Reminder on" once set. On desktop,
   Share opens a small menu (Telegram, WhatsApp, Facebook, Copy link) instead of the phone's share sheet.
9. "The ETB 10 entry fee isn't refunded."
10. Under the panel: the Telegram help row, "Need help? We're on Telegram · Send us the code DR-4P7ZK".

**Coming up next:** 4 tiles + "See all ›".

**Behaviour:**
- The panel stops sticking before Coming up next, so it never covers it.
- Every text except the interface labels comes from the drop's content; hide any section whose content is empty.
- Clocks use server time. A drop that goes live switches the when box and the button without a reload.
- Ended drop: a banner with the winner and "See the result" (the button is hidden).
- Cancelled drop: a banner "Cancelled · everyone gets every birr back".
- Accessibility: gallery thumbnails are buttons; the code chip announces "Code copied"; don't read the live clock aloud
  every second, announce only phase changes.
- Photos: the main view is 680 × 440, so originals need to be at least 1,400 px wide to stay sharp on 2× screens.

**Backend:** `GET /v1/drops/{code}` → `DropDetail`, the same as the phone plus the 3 fields now in API.md:
- `keyFacts`: exactly 4 × `{ value, label }`, the value no longer than 8 characters;
- `joinedLastHour`: `{ count, avatars }`, or null in launch mode;
- `next`: up to 4 `DropCard`, soonest first, not this drop.

**Other rules:**
- Last taps come from the `drop:<code>` live feed (the last 3).
- The cover line is worked out by the app from `viewer` + `ladderEtb`; no new field.
- The admin publish check stays: at least 3 photos, a summary, at least 3 highlights (or at least 1 item for kits). Add
  4 key facts.

## Done checklist (both pages)
- [ ] The sidebar (All drops) and the decision panel (detail) stay in view while scrolling and stop before the footer
  or next section.
- [ ] One strong button per screen; guests get soft Join buttons and the sign-in pop-up, then come back.
- [ ] Live now and Tonight sit side by side; later drops are 4-across tiles with no Join; Just ended only with All.
- [ ] Detail: the timer chip on the photo, 4 key facts, the cover line, the right button for upcoming / live / joined
  / guest, and a working copy-code chip.
- [ ] Clocks use server time; drops change sections live.
- [ ] Both languages fit at 1024 px with no clipped Amharic.
