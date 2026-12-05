# DROP V3 · Frontend handover

What to build for the new **home** (guest and signed in, with its drop cards) and **sign in / sign up**. Every other page stays as in V2. It doesn't pick a framework. Data comes from `API.md`. Copy comes from `strings/en.json` and `strings/am.json`. Unchanged screens follow the V2 handoff.

Design boards: canvas pages **"Final · Amharic (home & sign in)"** and **"Final · English (home & sign in)"**. Sizes below are for the 360 px wide design frame. Scale the layout with the screen width; never scale the type down.

---

## 1. Foundations (what's new since V2)

| Token / rule | Value |
|---|---|
| Main action (one per screen) | Mint `#22DDB0`, text `#1B1A3A`, 52 px tall, radius 16 |
| **Soft guest button** (new) | `background #E8FBF5; color #067A5C; inset 0 0 0 1.5px #A7EAD8`. Used for Join buttons when the person isn't signed in, so Sign up free stays the only strong button |
| Card style (only one now) | White, radius 24–28, `inset 0 0 0 1px #E3E5EE` + soft shadow `0 10px 30px rgba(27,26,58,0.07)`, with a **mint glow** behind pictures: `radial-gradient(circle, rgba(34,221,176,0.26–0.30) 0%, transparent 68%)` |
| Headline highlight | Mint marker under the key words (see `HL` on the canvas): a mint band behind the lower half of the text |
| Text / small pills | Indigo `#1B1A3A`. Indigo is **not** used as a big background any more |
| Red | Only LIVE pills, live dots, the 0:03 chip and the final phase |
| Yellow | Only winners (trophy, winner strip `#FFFBEA`) |
| Kit green | Tag/strip `#E8FBF5` with border `#BDEFE0`; "max spend" chip `#E3F7EC` text `#11793F` |
| Fonts | Inter (Latin) + Noto Sans Ethiopic (Amharic). Tabular numbers for clocks, counters and money |
| Amharic copy | Gender-neutral (polite plural or passive forms). Never shorten Amharic to fit; let the layout wrap |

Tokens from the V2 handoff (`tokens/tokens.css`) still apply.

---

## 2. Guest home (`/`, no session)

Order top to bottom:

1. **Top bar** (60 px): DROP logo · language chip (`langShort`) · **Sign in** (indigo pill). Signing in and signing up are one flow, so there's only one button.
2. **Hero slides** (§3). Fixed height; nothing below it moves.
3. **Sign up free** (main mint button, 52 px, user-plus icon) → sign-in sheet (§6), `reason=general`.
4. Links row, centred: **▶ How it works · 1 min** (→ `/stories/how`) · **Free practice** (→ `/practice`).
5. Ticks row: ✓ Free to sign up · ✓ Max ETB 168 · ✓ Every bid public.
6. **Live & coming up** + "See all": first drop as a **short card** (the live version if a drop is live), the next two as **row cards**, then the **See all N drops** outline button (→ `/drops`, the V2 page).
7. **Start a business** + sub-line + "See all": kit **big cards**, 300 px wide, scrolling sideways (gap 12, page padding 16, last card can peek). Line under: "Coming next: coffee stand, juice bar and tailoring kits."
8. **They tapped last** (recent winners): 3 winner cards (product picture, delivery status, nickname, masked phone, ETB spent, "Prize worth"). At launch with no winners: one placeholder card "Our first winners will show here" → `/fairness`.
9. **You pick the next prize** (vote): options as rows with %, **Sign in to vote** for guests, foot line with total votes and end day.
10. **Final call card** (white with mint glow): tag FREE TO SIGN UP, "Ready for / your last tap?", sub-line, three features (One tap · No password · Nothing hidden), live pill "1 drop live now · 1,284 bidding", Sign up free.
11. **Footer**: How it works · Fairness · Help · Terms · Privacy, then "18+ only. DROP never asks for your telebirr PIN."

**Guest behaviour on cards:** Join → sign-in sheet `reason=join&next=/drops/:code/join`. Bell → sign-in sheet `reason=remind&next=/drops/:code?remind=1` (a remind heading isn't drawn; use the general heading until it is). Tapping the card itself opens the drop detail (public). Winner cards open the public result.

---

## 3. Hero slides (the moving hero)

### 3.1 Slides (default order)

| # | Type (`API.md` → `hero.slides[].type`) | Headline | Content | Tap goes to |
|---|---|---|---|---|
| 1 | `mix` | "Tonight, / **someone wins.**" + "ETB 10 to join. Every tap puts the clock back." | Live drop card (picture, LIVE pill, bidding count, big clock `0:47`, name, worth) · yellow winner strip (avatar with trophy, "Hana_08 took a Tecno Spark home", "Yesterday · ETB 38 in total · see how") · mint kit strip (kit picture, "Win a whole game zone kit", "Sun 8 PM · 2 TVs + 2 PS5 · max ETB 168") | Live card → drop detail · winner strip → result · kit strip → the kit's drop detail |
| 2 | `winner` | "A new phone / **for ETB 38.**" | Winner card: avatar, nickname, "Won on Hidar 15 · 980 players", Winner tag, product picture, product name + worth, receipt row "ETB 10 entry + 5 bids … **ETB 38**". Honest line under: "A real result. Most players don't win, and nobody ever spends more than ETB 168 on a drop." | Result |
| 3 | `poster` | "Last tap / **wins.**" (48 px EN / 36 px AM) | Tilted phone with red **0:03** chip, pill "Galaxy A17 · final seconds", sub-line | Nothing (or How it works) |
| 4 | `kit` | Tag "Business kit", "Start a business. / **Win the whole kit.**" | Mint kit card: kit picture, name + worth, item chips, players (bold) + day/time, receipt row "Max spend per player … **ETB 168**" | The kit's drop detail |
| 5 | `live` | Red eyebrow "Live now · 1,284 people bidding", "This phone goes home with someone tonight." | Big live card: phone picture, clock `0:47` (52 px), "LEFT ON THE CLOCK", name · worth. Sub-line under | Drop detail |

The server decides which slides are sent and in what order (BACKEND §4). **Render only what you get.** Unknown types: skip. With 1 slide: no autoplay and no dots. With 0: hide the hero; the button row stays.

### 3.2 Layout

- Each slide is the full screen width with 16 px side padding.
- **All slides share one height** = the tallest slide at the current width and language (404 px in the 360 px design). Shorter slides are **vertically centred**. Measure after fonts load and again on resize or language change. This keeps the button below from jumping.
- Dots sit 10 px under the slides, centred, gap 6.

### 3.3 Motion

| What | Value |
|---|---|
| Time per slide | **6 s** (hold 5.04 s, move 0.96 s) |
| Move | `translateX(-100% × index)`, easing `cubic-bezier(.7, 0, .3, 1)` |
| Loop | Always forward. After the last slide, slide on to a **copy of slide 1**, then jump back to the real slide 1 without animation (no rewind) |
| Dots | 6 × 6 px, radius 3, `#C9CBDA`. Active dot grows to **18 px wide**, `#1B1A3A`. Width and colour animate together with the slide move |
| Live dots | Opacity 1 → 0.25 → 1, 1.2 s, loop |
| 0:03 chip (slide 3) | Scale 1 → 1.08 → 1, 1 s, loop |
| Phone (slide 3) | Float up 6 px and tilt −8° → −6°, 3.2 s, ease-in-out, loop |
| Kit picture (slide 4) | Float up 6 px, 3.6 s, ease-in-out, loop |

Animate `transform` and `opacity` only.

### 3.4 Interaction

- **Swipe** left/right moves one slide (threshold 40 px or a quick flick). The slide follows the finger while dragging.
- **Tap a dot** to jump to that slide. Make each dot's tap area at least 24 × 24 px (the visible dot stays 6 px).
- **Touch or hover pauses** autoplay and the dot timing. Restart **3 s after the finger lifts** (or the pointer leaves), from the current slide.
- **Pause when not visible:** hero scrolled off screen (IntersectionObserver), tab or app in background, or the sign-in sheet open.
- **Keyboard focus inside the hero pauses it.** Left/right arrow keys move slides when focused.
- **Reduced motion** (`prefers-reduced-motion: reduce`): no autoplay and no micro-animations. Show slide 1 with dot 1 active. Swipe and dots still work, with an instant (or ≤150 ms) change.

### 3.5 Accessibility

- Wrapper: `role="region"`, `aria-roledescription="carousel"`, `aria-label` = `carL` ("Winners and highlights").
- Each slide: `role="group"`, `aria-roledescription="slide"`, `aria-label="2 of 5"`.
- The copy of slide 1 used for the loop: `aria-hidden="true"` and `inert` (not focusable).
- Off-screen slides: `aria-hidden="true"` while not shown, so screen readers read one slide at a time.
- Live clocks inside slides are **not** live regions (they would talk every second). Give the card an `aria-label` like `cAria`.

### 3.6 Data per slide

All numbers in the slides are real data (`API.md` → `HeroSlide`): live drop (name, worth, bidding count, clock), winner (nickname, product, worth, date, players, entry + bid count, total), kit (name, worth, items, players, start). The live clock in slides 1 and 5 follows the same server-synced clock as the live room (§8).

---

## 4. Signed-in home (`/`, session)

1. **Header**: logo · bell with unread badge (→ notifications) · wallet chip "ETB 85 (+)" (→ wallet).
2. **Greeting**: "Good evening, Selam_42" (morning / afternoon / evening by device time) + sub "1 drop is live · you're in 2 more". First visit: "Welcome to DROP. Here's a good first step."
3. **NEXT UP card** (one card, white with mint glow). The server picks the type (BACKEND §5); the frontend draws it:
   - `outbid` (designed): NEXT UP · LIVE pill · "1,284 bidding" · name · big clock · phase line · picture · yellow strip "↑ Outbid by Meron_19" · **Bid back · ETB 10** (mint, → live room) · "6 of 10 bids left · spent ETB 28 of 168".
   - `starter` (designed, first visit): YOUR FIRST DROP tag · Starter drop · "Today, 8:30 PM · new players only" · 3 stats (Entry ETB 5 · Each bid ETB 1 · Most you spend ETB 10) · prize line · **Join starter · ETB 5** · link "How the starter drop works".
   - `leading`, `claim`, `waiting`, `join` (not drawn yet): reuse the same card. Swap the strip and button: leading → green strip "You're leading" + "Back to the live drop"; claim → yellow strip + "Claim your prize"; waiting → countdown + "Go to waiting room"; join → short-card content + "Join · ETB 10".
4. **Get started** (first visit only): "1 of 3 done" · ✓ Signed in · 2 Free practice · 1 min (Go ›) · 3 Join the starter drop (Go ›). Hide once the person has joined a real drop.
5. **Your drops** (returning) + See all: small cards scrolling sideways (picture, "Tonight · 8:00 PM", name, "✓ You're in").
6. **Starting soon** + See all: short card, then row cards, then "See all N drops".
7. **Start a business**: kit big cards scrolling sideways (same as guest home).
8. **You pick the next prize**: tap an option to vote. After voting: your option has a 2 px indigo border, bars show %, foot "You voted for iPhone 17 · results update live".
9. **They tapped last**: winner cards.
10. **Bottom nav** (floating, 64 px): Home · Drops · Winners · Me.

Signed-in Join buttons are the **strong mint** style. Joined drops show "You're in · waiting room" (green tint `#E3F7EC` / `#11793F`).

---

## 5. Drop cards (one set, used everywhere)

All cards get the same `DropCard` object (`API.md`). Labels come from `strings/*.json → card`.

### 5.1 Short card (first drop in a list)

- **Picture stage** (rounded, light background, mint glow) with the product picture centred.
  - Top-left status pill: **UPCOMING** (indigo) or **● LIVE** (red).
  - Top-right **bell** (36 px visible, **44 × 44 px tap area**) only if not joined → reminder.
  - Top-right "✓ You're in" tag if joined.
  - Bottom centre, white floating bar: **"Starts in" right next to 3 counter boxes**. Live version: "Live clock" · `0:47` (26 px) · phase chip "Hot · back to 1:00".
- Under the picture: **name** (left) + **prize** (right, bold) on one line; then **players** (bold, people icon) · when.
- Button, full width, 48 px: Join · ETB 10 / You're in · waiting room / Join live · ETB 10.

### 5.2 Row card (other drops)

- Left: picture tile 96 px wide with a day tag (Tonight / Tomorrow / Sat).
- Right: name (1 line), **prize** (bold), **players** (bold, icon), when; bottom: **3 counter boxes** + **Join** pill (42 px tall, mint or soft) or a green ✓ circle if joined.
- Kit rows show the items line instead of players.

### 5.3 Big card (business kits on the home)

- Picture stage with status pill + bell (44 px target).
- **Business kit** tag (briefcase icon, mint tint), name, item chips (wrap).
- Prize box: "Prize worth **ETB 230,000**" | players (bold) + date.
- Chip **Max spend ETB 168** (shield icon).
- "Starts in" + **4 boxes** (days · hrs · min · sec), then the button.
- 300 px wide, scrolling sideways (gap 12).

### 5.4 Counter rules

- 4 boxes on big cards: days : hrs : min : sec.
- 3 boxes on short and row cards: **days · hrs · min** when ≥ 1 day is left, otherwise **hrs · min · sec**.
- Two digits per box. Tick every second. Count from the server time (§8), not the phone clock.
- At 0: the card switches to the live version (or "Drop ended · result coming" if it ended).

### 5.5 States per card

| State | Shows |
|---|---|
| Upcoming, not joined | UPCOMING pill, bell, counter, Join |
| Upcoming, joined | "✓ You're in" tag, no bell, "You're in · waiting room" (green) |
| Reminder set | Bell filled / "Reminder on" (aria-pressed=true) |
| Live, not joined | LIVE pill, live clock + phase, "Join live · ETB 10" |
| Live, joined | LIVE pill, live clock, "Back to the live drop" |
| Ended | "Drop ended · result coming", no button |
| Settled | Leaves the list; appears in winners |
| Cancelled | Leaves the list |
| Launch mode | Players line hidden (`showPlayers: false`) |
| Guest | Soft buttons; Join and bell open the sign-in sheet |

Drawn on the canvas: upcoming (joined / not joined), live not joined (short card), launch mode, guest. The others ("Reminder on", "Back to the live drop", "Drop ended") follow the V2 rules and copy; match the drawn cards' layout.

---

## 6. Sign-in sheet (replaces the V2 login pages)

Opens as a bottom sheet over the current page (the page stays dimmed behind; tapping outside closes it). URL: `?sheet=signin&step=<step>&reason=<reason>&next=<path>`.

| Step | Shows | Next |
|---|---|---|
| `start` (web) | Heading by reason (join: "Sign in to join" + the drop line; general: "Sign in or sign up · One quick step. No password, ever.") · progress 1 Number · 2 Code · 3 Ready · **Continue with Telegram** + help line · "or use your phone number" · phone field (+251 fixed) · **Send code** · trust line · chips · legal | Telegram → `telegram`; Send code → `code` |
| `start` inside telebirr | **Continue with telebirr** (one tap, no code) + help line · "Use another phone number" | telebirr consent → done (or `nickname` if new) |
| `telegram` | "Confirm in Telegram", body, "Waiting for Telegram…" spinner, **Open Telegram**, "Use my phone number instead", note | Confirmed → done or `nickname` |
| `code` | "Enter the code", "Sent by SMS to +251 9…" + Change, 6 boxes (auto-fill from SMS, `autocomplete="one-time-code"`), **Verify**, "New code in 0:42" → then "Send a new code" / "Call me with the code", PIN line | Right → done or `nickname`; wrong → `codeError` |
| `codeError` | Boxes in red, "That code isn't right. 2 tries left." | Retry; after 3 wrong tries wait 10 min |
| `nickname` | "Welcome! Pick a nickname", "verified with Telegram" / phone line, nickname field + suggestion chips, help line, **18+ and Terms** tick, **Create account** (disabled until valid + ticked) | Done |

**Done** = close the sheet and continue to `next` (e.g. the join sheet of that drop). New players with no `next` land on the home first visit. Rules for codes, phone format and nicknames: V2 handoff §12 (code 6 digits, 5 min, resend after 60 s, 3 tries then 10 min).

---

## 7. Launch mode

While DROP is new, small numbers hurt trust. The API sends `display.launchMode` and per-card `showPlayers`:

- `showPlayers: false` → hide the players line on every card and in the hero. Never show "0 players".
- No winners yet → winner slides aren't sent; the winners section shows the "Our first winners will show here" card (→ `/fairness`); the mix slide drops its winner strip.
- The vote section stays (it works with any number of votes).

---

## 8. Time, clocks and live data

- Every API response has `serverTime`. Keep `offset = serverTime − Date.now()` (smooth it; update on each response and WebSocket `hello`). All countdowns and live clocks use `Date.now() + offset`.
- Live clocks use `clockEndsAt` from the server and re-sync on every `clock` event (BACKEND §8). Never count down on your own past a missed event: if no event for 5 s, show "Reconnecting…" (V2 rule).
- Subscribe to live updates only for drops on screen (cards in view and the hero's live drop). Unsubscribe when they leave the screen.
- Player counts update at most once per 5 s per card (no flicker).

---

## 9. Loading, empty and errors

| Case | What to show |
|---|---|
| First load | Skeletons in the card shapes; hero shows a static first slide skeleton at the fixed height |
| No live and no upcoming drops | Hero without live slides; list replaced by "No drops right now · New drops every Monday" (V2 empty state) |
| No kits | Hide the Start a business section |
| Offline | V2 offline banner; keep showing the last data with "Updated 2 min ago" |
| Home API fails | Retry button in place of the lists; the hero and Sign up free still work |

---

## 10. Analytics events (new)

| Event | When | Properties |
|---|---|---|
| `hero_slide_view` | A slide is fully shown for ≥ 1 s | slide_type, position, auto (true/false) |
| `hero_slide_tap` | Any link in a slide | slide_type, target |
| `hero_interact` | Swipe or dot tap | method (swipe/dot), from, to |
| `signup_cta_tap` | Sign up free (hero or final card) | placement |
| `signin_open` | Sheet opens | reason, step, channel (telebirr/web) |
| `signin_method` | Telegram / phone / telebirr chosen | method |
| `signin_done` | Signed in | method, is_new, reason |
| `card_tap` | Any drop card | card_type (short/row/big), drop_kind (product/kit), section |
| `join_tap` | Join on a card | drop_code, guest (true/false) |
| `remind_tap` | Bell | drop_code, guest |
| `kits_scroll` | Kits row scrolled | max_index |
| `next_up_view` / `next_up_tap` | Next up card | type |
| `vote_cast` | Vote | poll_id, option_id |

---

## 11. Done checklist

- [ ] Hero shows the slides the API sends, in that order, with one shared height; the button below never moves.
- [ ] 6 s per slide, eased move, forward loop with no rewind; dots grow and shrink in step.
- [ ] Swipe, dot tap, pause on touch/hover/focus/off-screen/sheet; restarts 3 s after release.
- [ ] Reduced motion: no autoplay, no micro-animations, slide 1 shown.
- [ ] Screen reader reads "slide 2 of 5" and only the visible slide; the loop copy is hidden and inert.
- [ ] Guest Join buttons are soft; Sign up free is the only strong button on the guest home.
- [ ] Guest Join and bell open the sign-in sheet and come back to the same drop after sign-in.
- [ ] Short, row and big cards match the canvas in both languages; players bold; bell tap area 44 px.
- [ ] Counter shows 3 boxes (days/hrs/min or hrs/min/sec) and uses server time.
- [ ] Kits appear on both homes as big cards in a sideways row; tapping one opens the normal drop detail.
- [ ] Launch mode hides player counts and winner content correctly.
- [ ] Next up draws all six types; `outbid` and `starter` match the canvas exactly.
- [ ] All copy comes from `strings/*.json`; Amharic is the default; no clipped Amharic text at 360 px.
- [ ] Analytics events fire once each with the listed properties.
