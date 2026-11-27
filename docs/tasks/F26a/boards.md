# F26 build spec from the boards: V2Home (returning), V2HomeFirst (first visit), V2Drops

Sources read in full: `docs/design/frames/V2Home.dc.html` (407 lines, `visitor` prop "returning" | "first"),
`V2HomeFirst.dc.html` (only `<dc-import name="V2Home" visitor="first">`, 360×3020), `V2HomeEN` / `V2HomeFirstEN` /
`V2DropsEN` (the same boards with `locale="en"`), `V2Drops.dc.html` (251 lines). `support.js` is not in the repo
(the boards only reference it), so `dc-import`, `sc-if`, `sc-for` were read from the markup:
`sc-if value` = render when truthy, `sc-for list as` = repeat, `{{x}}` = a `renderVals()` value.
Cross-checked with `docs/handoff/05-design-system.md`, `04-screens.md` B1/G1, `docs/design/design-spec.md §2`,
`docs/v2/money-copy.md`, `docs/tasks/F26/spec.md`, the kit in `packages/ui/src/kit/*` and contract 0.13.4.

Board frame: 360 wide. Home returning 2380 tall, first visit 3020, Drops 2880. Root: `background #F5F6FA`
(--c-paper), font `Inter, 'Noto Sans Ethiopic', system-ui` (we self-host Inter and use the phone's Ethiopic font,
design-spec §2.3), text #1B1A3A (--c-indigo / --c-text). Page content box: `padding: 12px 16px 0` (top 12, sides 16
= --page-x); the board adds no bottom padding (the shell's `BOTTOM_NAV_SPACE` does it).

## 0. Conventions used below

Colour → token (05 §1 and `tokens.css`):

| hex | token | | hex | token |
|---|---|---|---|---|
| #1B1A3A | --c-indigo (= --c-text) | | #D62F33 | --c-red |
| #22DDB0 | --c-mint | | #B4262A | --c-red-text |
| #067A5C | --c-link | | #FDECEC | --c-red-tint |
| #F5F6FA | --c-paper | | #E3F7EC / #11793F | --c-green-tint / --c-green-text |
| #FFFFFF | --c-white | | #FFF3DC / #8A5A00 | --c-amber-tint / --c-amber-text |
| #EEF1F6 | --c-stage | | #FFF6CC / #8A6A00 | --c-yellow-tint / --c-yellow-text |
| #E3E5EE | --c-line | | #E9E8FF | --c-indigo-tint |
| #EEF0F5 | --c-line-soft | | #FFE55C | --c-yellow-strong |
| #C9CBDA | --c-line-strong | | #3D3D5C | --c-text-2 |
| #8C8BA8 | --c-muted (icons only) | | #55557A | --c-text-3 |

Shadows: `0 2px 14px rgba(27,26,58,.08)` = --e-card · `0 6px 16px rgba(27,26,58,.12)` = --e-float ·
`0 2px 8px rgba(27,26,58,.12)` = --e-1 · `0 6px 24px rgba(27,26,58,.16)` = --e-sheet · `inset 0 0 0 1px #E3E5EE` =
--ring-1 · `0 2px 10px rgba(27,26,58,.07)` has **no token** (mini cards, winner cards; closest --e-card).
Radii: 24 --r-sheet · 20 --r-lg · 18 --r-btn · 16 --r-card · 14 --r-box · 12 --r-md · 8 --r-sm; any `r = h/2` is
--r-pill; 22 (nav) and 11 (logo tile) have no token.

Type: "a/b/w" = size px / line-height px / weight. Corrections that win over every number below (design-spec §2.2):
**Amharic text ≥ 13 px at line-height ≥ 1.5** (the kit's `[lang=am]` token block does it: micro and caption 13/20,
body-s 14/21, body 15/23, title 18/27, h3 20/30, h2 22/33); **touch targets ≥ 48 px** (the boards' 40 px bell, wallet
chip, 36 px chips, 32 px text buttons get a 48 px hit area); weight 800 only for clock digits and the prize amounts.
Every "12px" below is 12 in English and 13 in Amharic.

Icons are 24-grid line icons, stroke 2, round caps/joins; size given is the drawn size.

Board link targets → app routes (docs/v2/routes.md, F26 spec): V2Notifications → `/me/notifications/` ·
V2Wallet → `/me/wallet/` · V2MyDrops → `/me/drops` · V2Story → `/story?id=how|prices|claim` · V2Drops → `/drops` ·
V2Winners → `/winners` · V2Result → `/drop/result?code=` · V2Detail and V2DetailJoined → `/drop?code=` · V2Join and
V2JoinLive → `/drop?code=…&sheet=join` · V2Live → `/drop/live?code=` · V2Waiting → `/drop/wait?code=` · V2Me → `/me` ·
V2Practice → `/practice` (F35) · V2Starter / V2StarterJoin → removed (O2).

i18n: the board's `t.*` keys are the handoff's `home.*` (Home) and `drops.*` (Drops) keys 1:1; the board's `L.*`
keys are the handoff's `dropCard.*` under other names (`L.soon`→`upcoming`, `L.remind`→`remindMe`, `L.prize`→
`prizeWorth`, `L.joined`→`players`, `L.enter`→`enterLive`, `L.units`→`common.units`); `t.nav*`, `t.hBell`,
`t.hWallet` are `common.*`. Our repo already has `dropCard.*` with ICU placeholders (`join: "Join · {entry}"`,
`players: "{count, plural, …}"`, `phaseHot: "Hot · resets to {time}"`) and `common.*` (statusLive, unitDays…).
The board's `W.*` (winner card) keys have **no handoff key** (see §6).

---

## 1. Shared pieces (drawn identically on Home and Drops)

### 1.1 Header row (role: app bar; the shell's AppHeader, F24b)
- Row: height 44, flex, `space-between`, `align-items: center` (with the 12 px page top = 56 = --header-h).
  Board background is the page's paper (the kit header is white: see §5).
- **Home left: logo** (flex, gap 8): tile 34×34, radius 11, bg #1B1A3A, centred SVG 19×19: a drop shape filled
  #22DDB0 with a clock hand stroked #1B1A3A (stroke 2); then wordmark "DROP" 19px / weight 700 / letter-spacing 1px,
  #1B1A3A. Not translated.
- **Drops left: title** h1 "Drops" / "ጨረታዎች" (`t.title`), 22/28/700 (H2 token).
- **Right** (flex, gap 8):
  - **Bell** (link, → V2Notifications): 40×40, radius 20, bg #FFF, --ring-1, colour #1B1A3A, bell icon 18. Unread
    marker: a **dot** (no number) 8×8, radius 4, #D62F33, `box-shadow 0 0 0 2px #FFF`, absolute top 8 right 9.
    aria-label `t.hBell` "Notifications, 2 new" / "ማሳወቂያዎች፣ 2 አዲስ" (dynamic count 2).
  - **WalletChip** (link, → V2Wallet): height 40, `padding 0 4px 0 12px`, radius 20, bg #FFF, --ring-1, gap 8,
    14px/700 #1B1A3A tabular-nums; wallet icon 15; amount `{{bal}}` "ETB 85" (dynamic: balance, `formatEtb`); plus
    circle 32×32 radius 16 bg **#1B1A3A** with white plus icon 16. aria-label `t.hWallet` "Wallet, top up" /
    "ዋሌት፣ ይሙሉ". `balStyle` is empty on these boards (no low/amber state drawn).

### 1.2 Bottom nav (role: nav; the shell's BottomNav, F24b)
- `<nav aria-label="Main" / "ዋና">` (`t.navLabel`), absolute left 12 right 12 bottom 12, height 64, padding 6px 5px,
  radius 22, bg #FFF, --e-sheet, flex.
- 4 links, each flex 1, height 50, radius 16, column, centred, gap 3, 12/14, nowrap, icon 20:
  Home "Home"/"መነሻ" (house) → V2Home · Drops "Drops"/"ጨረታዎች" (drop) → V2Drops · Winners "Winners"/"አሸናፊዎች"
  (trophy) → V2Winners · Me "Me"/"እኔ" (person) → V2Me.
- Active (`aria-current="page"`; Home on V2Home, Drops on V2Drops): bg #1B1A3A, #FFF, weight 700. Others #55557A,
  weight 600. (`t.navMine` "My drops"/"የኔ ጨረታ" and `t.balLabel` "Balance"/"ቀሪ ሂሳብ" are defined, never drawn.)

### 1.3 Section header (role: heading row)
- Row: min-height 28, flex, `space-between`, centre, gap 8. Left: flex gap 8: h2 20/28/700 (H3 is 20/26; the board
  uses 28) + optional count badge. Right: optional link "See all ›" / "ሁሉም ›" (`t.seeAll` + a literal " ›"),
  14px/600 #067A5C, no underline.
- **Live count badge** (Home "Live now"): height 24, padding 0 9, radius 12, bg #FDECEC (--c-red-tint), #B4262A
  (--c-red-text), 13px/700, inline-flex gap 5: red dot 7×7 radius 4 #D62F33, then the count "1".
- **Upcoming count badge** (Home "Starting soon"): height 24, padding 0 9, radius 12, bg #E9E8FF, #1B1A3A, 13px/700,
  no dot: "4".
- Exception: Home's "Your drops" h2 is **18/24/700** (not 20/28) and its row has margin-top 16.

### 1.4 DropCard (role: card, `<article>`; the same markup on both boards)
- Article: position relative, radius **24**, bg #FFF, --e-card, padding 12, column, gap 12.
- One link (→ `d.detailHref`) wraps stage + name + stats (column, gap 12); the CTA and the bell sit outside it.
- **Stage**: height 248, radius 18, bg #EEF1F6 (--c-stage), overflow hidden, relative.
  - Floor shadow: ellipse at left 62 top 136, 180×14, `border-radius 50%`, rgba(27,26,58,.10).
  - Product art (SVG stand-ins for the product photo, 05 §5 says use real cut-out photos): phone 200×160 at left 52
    top 0 · TV 210×147 at left 47 top 2 · blender / air fryer 140×140 at left 82 top 2. So the image box is about
    the stage's top 160 px, centred.
  - **StatusPill**: absolute left 12 top 12; height 28, padding 0 10, radius 14, 12px/700, letter-spacing .3px,
    inline-flex gap 6, #FFF text. Live: bg #D62F33 + white dot 7×7 radius 4, "LIVE"/"ቀጥታ" (`L.live`). Upcoming: bg
    #1B1A3A, no dot, "UPCOMING"/"የሚመጣ" (`L.soon`).
  - **Floating panel**: absolute left 10 right 10 bottom 10, padding 10px 12px, radius 16, --e-float, bg #FFF
    (#D62F33 in the final phase; no card on these boards is final).
    - *Upcoming*: row (space-between, gap 8, 12/16/600): "Starts in"/"ለመጀመር" (`L.startsIn`, #55557A) · the start
      `d.when` (#1B1A3A, nowrap) e.g. "Tonight, 8:00 PM"/"ዛሬ 8:00 PM". Then margin-top 6, the boxes: each box 56×30,
      radius 8, bg #F5F6FA, --ring-1, 18px/800 tabular #1B1A3A; unit under it margin-top 2, 12/14/600 #55557A
      UPPERCASE nowrap: "days hrs min sec" / "ቀን ሰዓት ደቂቃ ሰከንድ" (`L.units`). Separator ":" between boxes: width 12,
      centred, 18px, line-height 30, 700, #8C8BA8. Slot width 68 (box + separator) for the first three, 56 for sec.
      All 4 boxes drawn, days included even at "00".
    - *Live*: flex space-between, centre, gap 10. Left: "Live clock"/"የቀጥታ ሰዓት" (`L.liveClock`) 12/16/600
      #55557A (#FFF final); the clock `d.clock` "0:47" 30/34/800 tabular #1B1A3A (#FFF final; "0:07" in the final
      sample). Right: phase chip height 30, padding 0 11, radius 15, 12px/700, nowrap: normal bg #F5F6FA, #3D3D5C,
      --ring-1, "Hot · resets to 1:00"/"ሞቃት · ወደ 1:00" (`L.phaseHot`); final bg #FFF, #B4262A,
      "Final · resets to 0:30"/"መጨረሻ · ወደ 0:30" (`L.phaseFinal`).
- **Name** h3: margin 0 2px, 18/24/700, e.g. "Samsung Galaxy A17, 128 GB" (dynamic `product.name`).
- **Stats box**: radius 16, bg #F5F6FA, padding 12px 14px, grid 2 equal columns, gap 12.
  - Left: "Prize worth"/"የሽልማቱ ዋጋ" (`L.prize`) 12/16 #55557A; margin-top 2, baseline row gap 4, nowrap: "ETB"
    13px/700 #3D3D5C + amount 24/30/**800** tabular, e.g. "35,000" (dynamic).
  - Right: border-left 1px #E3E5EE, padding-left 12, column centred, gap 6, 13/18 #3D3D5C nowrap; two lines each
    icon 14 + text, gap 6: people icon + "1,284 players"/"1,284 ተሳታፊ" (`d.joined` = count + `L.joined`); coins icon
    + live "312 bids"/"312 ቢድ" (count + `L.bids`) or upcoming "Bids ETB 2–40"/"ቢድ ETB 2–40" (`L.bidRange`).
- **Remind me** (upcoming only): button absolute right 24 top 24 (over the stage's top-right), 40×40, radius 20, bg
  #FFF, --e-1, bell icon 18, aria-label "Remind me"/"አስታውሱኝ" (`L.remind`). **Out of F26 (O21)**: do not draw.
- **CTA** (link → `d.ctaHref`): height 56, radius 18, bg #22DDB0, #1B1A3A, 16px/700, centred; trailing circle
  absolute right 8 top 8, 40×40, radius 20, bg rgba(27,26,58,.12), chevron-right 18.

CTA label and targets (the board's `card()`):

| drop | user | CTA en / am (key) | CTA → | card → |
|---|---|---|---|---|
| live | joined | "Enter live drop" / "ወደ ቀጥታ ጨረታው ይግቡ" (`L.enter`) | V2Live | V2Detail |
| live | not joined | "Join live · ETB 10" / "ቀጥታውን ይቀላቀሉ · ETB 10" (`L.joinLive`) | V2JoinLive | V2Detail |
| upcoming | joined | "You're in · waiting room" / "ገብተዋል · መጠባበቂያ ክፍል" (`L.inSoon`) | V2Waiting | V2DetailJoined |
| upcoming | not joined | "Join · ETB 10" / "ይቀላቀሉ · ETB 10" (`L.join`) | V2Join | V2Detail |

"ETB 10" is the drop's `entryFeeSantim` (dynamic). F26 spec adds a 5th state the board doesn't draw: `joinOpen`
false and not joined → no CTA, the card still opens Detail.

Sample drops (the board's `DROPS`; dynamic everywhere): galaxy live, "Samsung Galaxy A17, 128 GB", 35,000, 1,284
players, 312 bids, 0:47 Hot · lgtv upcoming, `LG 55" Smart TV, 4K UHD`, 85,000, 2,140, 00:05:14:30, "Tonight,
8:00 PM"/"ዛሬ 8:00 PM" · blender upcoming, "Philips blender, 2 L", 9,500, 640, 01:04:44:30, "Tomorrow, 7:30 PM"/
"ነገ 7:30 PM" · tecno upcoming, "Tecno Spark 40, 128 GB", 18,000, 1,120, 03:05:14:30, "Sat, 8:00 PM"/"ቅዳሜ 8:00 PM" ·
fryer upcoming, "Air fryer, 6 L", 12,000, 410, 04:04:14:30, "Sun, 7:00 PM"/"እሁድ 7:00 PM". Every upcoming card shows
"Bids ETB 2–40". Codes (not drawn): DR-7K2Q9, DR-3M8XA, DR-9QW4E, DR-5T2LC, DR-8HF3N.

---

## 2. V2Home, visitor = "returning" (default; 360×2380)

Top to bottom (margins are from the previous block):

1. **Header row** (§1.1, Home variant: logo + bell + WalletChip "ETB 85").
2. **"Your drops" header** (margin-top 16): h2 18/24/700 "Your drops"/"የኔ ጨረታዎች" (`t.yours`) · link "See all ›" /
   "ሁሉም ›" → V2MyDrops. No count badge.
3. **Your drops strip** (role: list, sideways): margin 10px −16px 0 (bleeds to the screen edges), padding 0 16, flex,
   gap 10, `overflow: hidden` on the board (3 cards, the third cut at the right edge; build it to scroll sideways).
   **Mini card** (link → `m.href`): flex none, width 216, box-sizing border-box, radius 18, bg #FFF, shadow
   `0 2px 10px rgba(27,26,58,.07)`, padding 10, flex row, gap 10, #1B1A3A.
   - Thumb: 48×48, radius 12, bg #EEF1F6, overflow hidden. Art: phone 56×45 at left −4 top 3; TV 52×36 at left −2
     top 8; blender / fryer 40×40 at left 4 top 4 (a product photo in the build).
   - Text column (flex 1, min-width 0):
     - Row (flex, centre, gap 6): pill height 22, padding 0 8, radius 11, 12px/700 · time 12px/**800** tabular
       #3D3D5C.
     - Name: margin-top 4, 14/19/700, one line, ellipsis.
     - State: margin-top 2, 12/16/700, one line, ellipsis; colour amber #8A5A00 (outbid) or green #11793F (in).
   - The three samples (`mine`):

| # | pill (bg / text) | pill copy | time | name | state en / am (key) | → |
|---|---|---|---|---|---|---|
| 1 | #D62F33 / #FFF | "LIVE" / "ቀጥታ" (`L.live`) | "0:47" | Samsung Galaxy A17 | "Outbid · bid back ETB 10" / "ተበልጠዋል · መልሰው ይጫረቱ ETB 10" (`t.mOut`), amber | V2Live |
| 2 | #E9E8FF / #1B1A3A | "Tonight" / "ዛሬ" (`t.mTonight`) | "8:00 PM" | LG 55" Smart TV | "You're in" / "ገብተዋል" (`t.mIn`), green | V2Waiting |
| 3 | #E9E8FF / #1B1A3A | "Sat" / "ቅዳሜ" (`t.mSat`) | "8:00 PM" | Tecno Spark 40 | "You're in" / "ገብተዋል", green | V2Waiting |

   Dynamic: the live clock (0:47), the start day word and time, the name (shorter than the card names), the fee in
   the outbid line (`mine.nextFeeSantim`). The F26 spec adds a "leading" state the board doesn't draw (no copy).
4. **Stories row** (role: list of links): margin 16px −16px 0, padding 0 16, flex, gap 12, overflow hidden (3 tiles,
   3×76 + 2×12 = 252 px, so nothing is cut at 360). **Tile** (link → V2Story): flex none, width 76, column, centred,
   gap 6, #1B1A3A.
   - Ring: 64×64, border-box, radius 32, **border 2.5px solid**, padding 2.5; inner circle fills the rest (59 px),
     radius 28, bg #E9E8FF (--c-indigo-tint), icon 24 centred, stroke currentColor (#1B1A3A).
   - Label under it: 12/15/600, centred (wraps to 2 lines at 76 px; Amharic 13 px).

| tile | ring colour | icon | label en / am (key) | → (spec) |
|---|---|---|---|---|
| 1 | #1B1A3A (indigo) | clock: circle r9 + hands `M12 7v5l3 2` (= kit ClockIcon) | "How it works" / "እንዴት ይሰራል" (`t.st1`) | `/story?id=how` |
| 2 | #1B1A3A (indigo) | coins: circle (9,9) r5 + arc `M15.5 9.5a5 5 0 1 1-6 6` | "Bid prices" / "የቢድ ዋጋ" (`t.st2`) | `/story?id=prices` |
| 3 | **#C9CBDA** (--c-line-strong) | trophy (= kit TrophyIcon) | "Claiming a prize" / "ሽልማት መቀበል" (`t.st3`) | `/story?id=claim` |

5. **"Live now" header** (margin-top **24**, §1.3): "Live now"/"አሁን ቀጥታ" (`t.liveNow`) + red count badge "1" ·
   "See all ›" → V2Drops.
6. **Live cards** (margin-top 12, column, gap 16): 1 DropCard, galaxy, joined → "Enter live drop" → V2Live; card →
   V2Detail.
7. **"Starting soon" header** (margin-top **28**): "Starting soon"/"በቅርቡ የሚጀምሩ" (`t.soon`) + indigo-tint count badge
   "4" · "See all ›" → V2Drops.
8. **Upcoming cards** (margin-top 12, gap 16): **2** DropCards (the badge says 4):
   - lgtv, joined → "You're in · waiting room" → V2Waiting; card → V2DetailJoined.
   - blender, not joined → "Join · ETB 10" → V2Join; card → V2Detail.
9. **"See all 5 drops" button** (link → V2Drops; role: secondary button): margin-top 16, height 52, radius 16, bg
   #FFF, `inset 0 0 0 1.5px #1B1A3A`, #1B1A3A, 15px/700, centred, gap 8; label then a trailing arrow-right icon 16
   (`M5 12h14M13 6l6 6-6 6`). Copy `t.allDrops` "See all 5 drops" / "ሁሉንም 5 ጨረታዎች ይመልከቱ" (5 = all live +
   upcoming, dynamic).
10. **"Recent winners" header** (margin-top 28): "Recent winners"/"የቅርብ አሸናፊዎች" (`t.winners`), no badge · "See
    all ›" → V2Winners.
11. **Winners strip** (role: list, sideways): margin 12px −16px 0, padding 0 16, flex, gap 12, overflow hidden (3
    cards; the second is cut, the third off-screen). **Winner card** (link → V2Result): flex none, width 256, radius
    20, overflow hidden, bg #FFF, shadow `0 2px 10px rgba(27,26,58,.07)`, #1B1A3A.
    - Image: height 132, bg #EEF1F6, relative. Floor ellipse left 68 top 108, 120×10, rgba(27,26,58,.10). Art: phone
      140×112 at left 58 top 8 · TV 150×105 at left 53 top 12 · blender / fryer 100×100 at left 78 top 10.
    - Status pill: absolute left 10 top 10, height 26, padding 0 10, radius 13, 12px/700: delivered = #E3F7EC /
      #11793F "Delivered"/"ደርሷል" (`W.delivered`); not yet = #FFF3DC / #8A5A00 "Delivery booked"/"ማድረስ ተይዟል"
      (`W.booked`).
    - Body: padding 12, column.
      - Product: 15/20/700, one line, ellipsis.
      - margin-top 2: `w.prizeLine` = "Prize worth"/"የሽልማቱ ዋጋ" (`W.prize`) + " ETB " + amount, 13/18 #55557A.
      - Foot row: margin-top 10, padding-top 10, border-top 1px #EEF0F5, flex, centre, gap 10:
        - Avatar 32×32, radius 16, initial (first letter of the handle) 12px/700 on the board's colour (`w.avatar`).
        - Name block (flex 1, min-width 0): handle `<b>` 14/18/700; phone 12/16 #55557A, one line, ellipsis: the
          mask "+251 9•• ••• •21" or "Verified · number hidden"/"የተረጋገጠ · ቁጥር ተደብቋል" (`W.verified`).
        - Spent pill: flex none, height 26, padding 0 10, radius 13, bg #FFF6CC, #8A6A00, 12px/700, gap 5: crown icon
          12 (`M3 8l4 4 5-7 5 7 4-4-2 11H5z`) + "ETB 38" (`w.spentAmt`). No word label on the pill.
    - The three samples (`WIN.slice(0,3)`): Hana_08 · "Tecno Spark 30, 256 GB" (phone) · Prize worth ETB 16,500 ·
      ETB 38 · Delivery booked · +251 9•• ••• •21 · avatar #FFE55C/#1B1A3A — Yonas_12 · "Philips air fryer, 4.1 L"
      (fryer) · 11,000 · ETB 73 · Delivered · •33 · #1FB66B/#10112A — Liya_31 · `Hisense 43" Smart TV` (tv) ·
      38,000 · ETB 20 · Delivered · •56 · #F2C230/#1B1A3A. (Dawit_5 has no mask → "Verified · number hidden"; not in
      the first three.) Unused per-winner data: code, bids (5/7/3), when "Yesterday, 9:14 PM"/"ትላንት 9:14 PM"…,
      `W.spent` "Spent"/"ወጪ", `W.log` "Every bid"/"ሁሉም ቢዶች", 40 px avatar.
12. **Bottom nav** (§1.2), Home active.

Not drawn on the returning board: the Get started card, the starter card (both `sc-if first`).

## 3. V2HomeFirst (visitor = "first"; 360×3020)

Order: header → **Get started** → *(starter card, removed)* → Stories → Live now → Starting soon → See all 5 drops →
Recent winners → nav. "Your drops" is not drawn (first visitors have none; spec: hidden when the list is empty).

### 3.1 Get started card (role: section, `aria-labelledby="gs-title"`)
- margin-top 16, radius **20** (--r-lg), bg #FFF, --ring-1, padding 16.
- **Head row** (flex, centre, gap 12):
  - Icon tile 44×44, radius 14, bg #E9E8FF, rocket icon 20 (stroke #1B1A3A).
  - Text (flex 1): h2 "Get started"/"እንጀምር" (`t.gsTitle`) 17/22/700; sub 13/18/700 #067A5C "1 of 3 done" /
    "ከ3 ደረጃዎች 1 ተጠናቋል" (`t.gsDone`; approved template `{done} of {total} done` / `ከ{total} ደረጃዎች {done}
    ተጠናቋል`, money-copy.md 27 Nov).
  - Fold button 40×40, transparent, #55557A, chevron-up 20 (`M6 15l6-6 6 6`), `aria-expanded="true"`, aria-label
    "Fold the steps"/"ደረጃዎቹን አጣጥፍ" (`t.gsFold`). Only the open state is drawn.
- **Progress bar** (aria-hidden): margin-top 12, grid of 3 equal columns, gap 6; each segment height 6, radius 3;
  done = #1B1A3A, to do = #E3E5EE. Sample: 1 indigo + 2 grey.
- **Steps** `<ol>` (no bullets), margin-top 8. Each row min-height 62, flex, centre, gap 12; marker 32×32 radius 16.
  1. Done: marker bg #E3F7EC, #11793F check icon 16. Title `<b>` 15/20 #8C8BA8 **line-through**: "Signed in with
     telebirr"/"በtelebirr ገብተዋል" (`t.gs1`); sub 13/18 #8C8BA8 "Your telebirr number is verified"/
     "የtelebirr ቁጥርዎ ተረጋግጧል" (`t.gs1s`). No link. **Phase-1 copy (approved, money-copy.md):** "Signed in with
     your phone number" / "በስልክ ቁጥርዎ ገብተዋል" and "Your number is verified by SMS" / "ቁጥርዎ በSMS ተረጋግጧል"
     (F26 spec: sub-line from `Me.verification`).
  2. Practice (**hidden until F35**): marker bg #E9E8FF with "2" 14px/700; title 15/20/700 "Try a free practice
     drop"/"ነፃ የልምምድ ጨረታ ይሞክሩ" (`t.gs2`); sub 13/18 #55557A "1 minute · nothing to pay"/"1 ደቂቃ · ምንም አይከፈልም"
     (`t.gs2s`); trailing link → V2Practice: height 36, padding 0 12 0 14, radius 18, bg #1B1A3A, #FFF, 14px/700,
     gap 4, "Go"/"ጀምር" (`t.go`) + chevron-right 16.
  3. Starter (**removed, O2**): the whole row a link → V2Starter; marker "3"; "Join the starter drop"/"ጀማሪውን ጨረታ
     ይቀላቀሉ" (`t.gs3`); "ETB 10 at most · win ETB 1,000 airtime"/"ቢበዛ ETB 10 · ETB 1,000 የአየር ሰዓት ያሸንፉ"
     (`t.gs3s`); trailing chevron 18 #8C8BA8.
- **Footer**: margin-top 4, padding-top 8, border-top 1px #EEF0F5, flex, justify-end. Text button height 32,
  transparent, 13px/600 #55557A, gap 6, eye-off icon 16 + "Don't show on Home"/"በመነሻ ላይ አታሳይ" (`t.gsHide`).
  Action (F26 spec): `PATCH /me/preferences {homeChecklistHidden: true}`, one Idempotency-Key, the card goes on the
  answer.

### 3.2 Starter card (**removed, O2**: do not build; listed so nobody rebuilds it)
Section margin-top 16, radius 24, --e-card, padding 12, gap 12: art link (160 tall, radius 18, bg #E9E8FF, phone art
124×124, tag "Starter · new players only" indigo pill 26 h uppercase, white bubble "ETB 1,000" 26/30/800 + "airtime",
time chip "Today, 8:30 PM") → V2Starter; h3 "Your first drop: ETB 10 at most"; 3 stat tiles (ETB 5 Entry · ETB 1 Each
bid · ETB 10 Most you spend, last one green); body (`t.stBody`); mint CTA "Join starter · ETB 5" → V2StarterJoin.
Keys `t.stTag stWhen stTitle stE stB stM stBody stCta airtime` are all "removed" in money-copy.md.

### 3.3 The rest of the first-visit board
- Stories row: margin-top 16, identical to §2.4.
- Live now: identical header (badge "1"); the galaxy card **not joined** → "Join live · ETB 10" → V2JoinLive; card →
  V2Detail.
- Starting soon: badge "4"; lgtv **not joined** → "Join · ETB 10" → V2Join, card → V2Detail; blender "Join · ETB 10"
  → V2Join.
- See all 5 drops, Recent winners (same three), nav: identical to §2.

---

## 4. V2Drops (360×2880; G1)

1. **Header row** (§1.1, Drops variant): h1 "Drops"/"ጨረታዎች" + bell + WalletChip "ETB 85".
2. **Sub line** (`<p>`, margin-top 6, 13/19 #55557A): `t.sub` "Pay ETB 10 to join a drop, before it starts or while
   it is live. The last bid before 0:00 wins." / "ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ ETB 10 ከፍለው ይቀላቀሉ።
   ከ0:00 በፊት የመጨረሻው ቢድ ያሸንፋል።" then a space and an inline link #067A5C weight 700 "How it works ›" / "እንዴት
   ይሰራል ›" (`t.howLink` + " ›") → **V2Story** on the board (spec: `/how-it-works`). Dynamic: ETB 10 =
   `defaultDrop.entryFeeSantim` (`drops.sub` "Pay ETB {entry}…" is "existing" in money-copy.md §12).
3. **Filter chips** (role: group, aria-label "Filter drops"/"ጨረታዎችን ያጣሩ" `t.filterLabel`): margin 14px −16px 0
   (edge to edge), padding 0 16, flex, gap 8, **one line**, overflow hidden on the board (the row is wider than the
   screen: the last chips are cut; build it to scroll sideways, F26 AC7). Chip = `<button aria-pressed>`: flex
   none, height 36, padding 0 14, radius 18, no border, 13px, nowrap.
   - Active (the first, "All"): weight 700, bg #1B1A3A, #FFF.
   - Others: weight 600, bg #FFF, #1B1A3A, --ring-1.
   - Labels (`FL`, count after " · "; dynamic counts):
     en `All · 5` · `Live now · 1` · `Joined · 3` · `Today · 2` · `Phones · 2` · `TVs · 1`;
     am `ሁሉም · 5` · `አሁን ቀጥታ · 1` · `የገባሁባቸው · 3` · `ዛሬ · 2` · `ስልኮች · 2` · `ቴሌቪዥን · 1`.
     The counts match the sample: 5 drops; 1 live; joined = galaxy + lgtv + tecno; today = galaxy + lgtv; phones =
     galaxy + tecno; TVs = lgtv. Blender and fryer (appliances) have no chip drawn.
4. **Count + sort row**: margin-top 14, height 24, flex, `space-between`, centre.
   - Left: 13px #55557A "5 drops this week" / "በዚህ ሳምንት 5 ጨረታዎች" (`t.count`; 5 dynamic).
   - Right: `<button>` height 32, padding 0 4, transparent, 13px/700 #1B1A3A, gap 6: sort icon 15 (up/down arrows
     `M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4`) + "Sort: Starting soon" / "በቅርቡ የሚጀምር" (`t.sort`; the am string
     has no "Sort:"). No onclick or menu on the board.
5. **"Live now"** heading (margin-top **18**, §1.3): h2 20/28/700 "Live now"/"አሁን ቀጥታ" (`t.liveNow`); **no count
   badge, no See all** (the right side of the row is empty).
6. **Live cards** (margin-top 12, gap 16): galaxy, joined (`card('galaxy')`, no opts = joined) → "Enter live drop"
   → V2Live; card → V2Detail.
7. **"Starting soon"** heading (margin-top 28): "Starting soon"/"በቅርቡ የሚጀምሩ" (`t.soon`); no badge, no See all.
8. **Upcoming cards** (margin-top 12, gap 16), **4**, in start order:
   - lgtv, joined → "You're in · waiting room" → V2Waiting; card → V2DetailJoined.
   - blender → "Join · ETB 10" → V2Join; card → V2Detail.
   - tecno, joined → "You're in · waiting room" → V2Waiting; card → V2DetailJoined.
   - fryer → "Join · ETB 10" → V2Join; card → V2Detail.
9. **End card** (link → V2Me; role: link row): margin-top 20, radius 18, **border 1.5px dashed #C9CBDA**
   (--c-line-strong), no fill (paper shows), padding 14, flex, centre, gap 12, #1B1A3A.
   - Icon circle 40×40, radius 20, bg #E9E8FF, bell icon 18.
   - Text (flex 1): `<b>` 14/20 "New drops every Monday"/"በየሰኞ አዳዲስ ጨረታዎች" (`t.endTitle`); 13/18 #55557A "Turn on
     drop alerts in Me to hear first."/"ቀድመው ለመስማት በ“እኔ” ገጽ ማሳወቂያዎችን ያብሩ።" (`t.endSub`).
   - Chevron-right 18, stroke #8C8BA8.
10. **Bottom nav** (§1.2), Drops active.

---

## 5. Kit mapping (packages/ui/src/kit) and what the kit can't draw as-is

### 5.1 Both boards
| board element | kit | props | gap vs board |
|---|---|---|---|
| header row | **AppHeader** (rendered by the shell, `app-shell.tsx`; F26 owns only its `balanceLow` line) | `title?`, `bellHref`, `unread`, `balanceSantim`, `balanceHidden`, `balanceLow`, `topup`, `walletHref` | Header is white (`bg-white`), board is paper. Home: kit draws the "DROP" wordmark only (`text-v2-title` 18/24 bold `tracking-wider`), **no 34 px logo tile**; board 19 px. Bell: kit shows a **red count badge** (`unread`), board an 8 px dot. Title on Drops: kit `text-h2` 22/28 = board. |
| wallet chip | **WalletChip** (inside AppHeader) | `balanceSantim`, `hidden`, `low`, `topup` | Plus circle drawn only with `topup` (off in phase 1, rule 12) and **mint** (design-spec §2.17), board indigo. `low`: amber tint + 2 px amber-text ring (board draws no low state). |
| bottom nav | **BottomNav** (shell) | `active` | Kit adds the mint indicator dot (design-spec §2.17); radius 20 (`rounded-lg`) vs 22; labels 13 px caption. Already built (F24b). |
| DropCard | **DropCard** | `variant` live/upcoming/joined, `clock` (slot), `name`, `imageUrl`, `prizeSantim` (number), `href`, `cta {label, href}` (**required**), `meta`, `startLine`, `corner`, `headingLevel`, `priority`, `Link` | Article radius **16** (`rounded-v2-card`) vs board **24**. Prize: kit one string `etb(prizeSantim)` at `text-h3` (20/26) extrabold; board "ETB" 13/700 text-2 + amount 24/30/800 (no prop for the split). "Prize worth" 13 vs 12. CTA circle `bg-mint-pressed` (#1CC79E) vs rgba(27,26,58,.12). No floor-shadow ellipse. Name `mx-s-1` (4) vs 2. `cta` can't be omitted: **no way to draw the `joinOpen`-false card with no CTA** (closest: none; needs an optional `cta`). `prizeSantim` is a number but `product.referencePriceSantim` is nullable. `meta` is a slot: the people and coins icons aren't in the kit icon sets (build them in the feature or add to icons). `startLine` is a slot: pass a `justify-between` row with "Starts in" (text-3) and the time (indigo) to match. Don't pass `corner` (no Remind me, O21). |
| live clock panel | **ClockPanel** `size="card"` | `remainingMs`, `phaseKind`, `resetS` | Matches (padding 12/10, r16, --e-float, red in FINAL/LAST). "Live clock" 13 vs 12. |
| phase chip | **PhaseLabel** (inside ClockPanel) | `phaseKind`, `resetS`, `look` | `min-h-pill-h` 28 vs board 30; padding 12 vs 11; 13 vs 12 px. Words from `common.phase*` + `resetsTo`. |
| countdown | **CountdownBoxes** | `remainingMs` | Box 56×30 r8, 18/800, separator 12 px muted: matches. **Hides the days box at 0 days** (05 §4 "hide days when 0"); the board shows "00" days on lgtv. Units 13 vs 12. |
| status pill | **StatusPill** (inside DropCard) | `kind` live/upcoming/ended | 13 px vs 12; dot 8 vs 7; no .3 px letter-spacing. |
| loading | **Skeleton** `variant="card"` | `count` | Not on the boards (spec state). |
| no drops / empty filter | **EmptyState** | `icon`, `title`, `body`, `cta`, `secondary` | Not on the boards; Home uses the end-card copy (spec). |
| offline / error | **Banner** `tone="offline"`; G-states | `tone`, `text`, `action` | Not on the boards. |

### 5.2 V2Home only
| board element | kit | gap vs board |
|---|---|---|
| section header row + count badges | none | Build in `features/home`. Badges (24 px, red-tint + dot, or indigo-tint) have no kit component; StatusPill is 28 px with fixed words. |
| Get started card | **ChecklistCard** (`title`, `sub`, `rows[{id,title,sub,state,href,linkLabel,stateLabel}]`, `footer`, `folded`, `onToggleFold`, `foldLabel`) | Radius 16 vs **20**. **No 44 px icon tile** (rocket). Title `text-body-l` 16/22 vs 17/22. **No progress-segment bar.** Done row title `text-text-3` (#55557A) line-through vs board #8C8BA8 (kit is right: muted isn't for text). To-do marker = empty circle with a 2 px line-strong border, vs board indigo-tint with the step number. `linkLabel` draws link-coloured text + chevron, vs board's 36 px indigo "Go" pill (irrelevant until F35). Row `min-h-tap-min` (48) + 8/8 padding vs board min 62. Fold chevron and footer border/spacing match. |
| "Don't show on Home" | **Button** `variant="link"` in `footer` (closest) | Kit link = 14/600 `text-link` green; board 13/600 text-3 grey with an eye-off icon before (icon slot fits; no eye-off icon in the kit). `className` is layout only, so the colour can't be overridden. |
| Your drops mini card | **MiniDropCard** (`name`, `imageUrl`, `badge` slot, `stateLine`, `tone` neutral/amber/green, `href`) | Width 216, r18, padding 10, gap 10, thumb 48 r12, name 14 bold, state bold: match. Shadow `shadow-card` vs the board's .07/10 px. State 13 vs 12. The `badge` slot must be built: StatusPill is 28 px / 13 px and has no "Tonight"/"Sat" indigo-tint kind; the board pill is 22 px, padding 8, r11. Time 12/800 text-2. |
| Your drops strip / winners strip | none | Sideways-scrolling row with the −16 px bleed: build in the feature. |
| Stories tiles | none (closest: none) | 64 px ring (2.5 px border, 2.5 px gap) + indigo-tint disc + 24 px icon + 12 px label: build in the feature. ClockIcon and TrophyIcon exist; the coins icon doesn't. |
| "See all 5 drops" | **Button** `variant="secondary"` with `href` | Kit 48 px (`btn-h-2`), radius 14 (`rounded-box`), 14 px bold, 2 px ring (`ring-focus`); board 52 px, radius 16, 15 px, 1.5 px ring. Kit `icon` goes **before** the label; board's arrow is after. No arrow-right icon in the kit. |
| Winner card | none: build with **Avatar** `size="md"` (32 px) + **MaskedPhone** (`phoneMask`) | Avatar colours come from the kit's hash palette (4 colours), not the board's per-handle colours (#FFE55C, #1FB66B, #F2C230 aren't avatar tokens). Delivered/booked pill: no kit (StatusPill has no such kind). Crown icon missing. |
| Starter card | — | Removed (O2). |

### 5.3 V2Drops only
| board element | kit | gap vs board |
|---|---|---|
| filter chips | **FilterChips** (`options[{value,label,count?}]`, `value`, `onChange`, `label`) | Matches: 36 px, padding 14, gap 8, 13 px, selected indigo/white 700, others white/text 600 + ring-1, `aria-pressed`, `overflow-x-auto`, one line, "Live now · 1" from `label` + `count` (`useFormatNumber`). The kit adds `py-s-2` (6 px) above and below for the 48 px hit area: take 6 px off the board's 14 px top margin to keep the spacing. The −16 px bleed is the screen's wrapper. |
| sub line + inline link | none | Plain `<p>` + link. |
| count + sort row | none | Plain. Sort icon not in the kit. |
| section headings | the same local section header as Home | No badge, no link. |
| end card | **RowLink** (closest: `icon`, `title`, `sub`, `href`) | RowLink: 36 px icon tile radius 12 on line-soft, title 15 bold, min-height 60, no border. Board: **dashed 1.5 px line-strong border**, radius 18, padding 14, a 40 px **round** indigo-tint icon, title 14/20. Build it in the feature (or as Home's no-drops body). |

---

## 6. What the boards draw that the handoff, the design-spec or the F26 spec remove or change

1. **Starter card** (Home first visit, §3.2): removed (O2, design-spec §2.11; money-copy.md "removed").
2. **Starter step 3** of Get started: removed (O2). "Get started" has 2 steps; **step 2 practice hidden until F35**.
   With practice hidden the card has **one done step** (F26 spec Notes).
3. **Step 1 copy** "Signed in with telebirr" / "Your telebirr number is verified": phase-1 rewording approved (phone
   number / SMS, §3.1).
4. **"Remind me" bell** on upcoming cards: not built (O21, F26 spec).
5. **WalletChip "+"**: hidden while `flags.topup` is off (phase 1); when on it is mint, not the board's indigo
   (design-spec §2.17).
6. **Bell dot**: the kit draws a count badge.
7. **12 px Amharic** everywhere → 13 px, line-height ≥ 1.5. **40 px bell / chip, 36 px chips, 32 px text buttons,
   40 px fold button** → 48 px hit areas.
8. **Days box "00"**: hidden at 0 days (05 §4).
9. **Hard-coded money**: "ETB 10" (CTAs, sub line), "ETB 2–40", "bid back ETB 10", "ETB 85", "ETB 38" all come from
   the API in santim (design-spec §2.13).
10. **Phases**: by `Phase.kind`; red panel in FINAL **and LAST** ("Last call"); the board only shows Hot and Final.
11. **Live cards for someone who hasn't joined** show only the lobby view (clock, phase, counts): the board's card
    already does (design-spec §2.7). The mini card's "Outbid" line is for a joined player only.
12. **Winner masks**: only `winnerPhoneMask` when set, else "Verified · number hidden" (design-spec §2.12).
13. **Handoff B1 Winners strip** says the card reads "Won for ETB 20"; the board has no "Won for" words, only the
    crown pill "ETB 38", plus a "Prize worth ETB …" line and a Delivered / Delivery booked pill the handoff doesn't
    list. The F26 spec lists: product, "Won for" `winnerSpentSantim`, Avatar, handle, MaskedPhone.
14. **Drops "How it works ›"**: the board links to V2Story; the handoff says the How it works page; F26 spec says
    `/how-it-works`.

---

## 7. Ambiguities and open questions

1. **Get started with one step**: "1 of 1 done"? (The approved template is `{done} of {total} done`.) And the
   progress bar: one segment, two (practice greyed), or none? The board draws 3. The kit draws no bar at all.
2. **Home list sizes**: the "Starting soon" badge says 4 but the board shows 2 cards, then "See all 5 drops". How
   many upcoming (and live) cards does Home show before the button: a cap of 2? Is the badge the full count? Is the
   "5" live + upcoming?
3. **"Bids ETB 2–40"** on upcoming cards: `DropSummary` (GET /drops) has no ladder; only `DropDetail.ladderSantim`
   or `/config` `defaultDrop` (whose terms a real drop overrides). Where do min and max come from? Is the line a
   money line needing money-copy.md approval? (`dropCard.bidRange` isn't in money-copy.md.)
4. **"Prize worth"** uses `product.referencePriceSantim`, which is nullable; the kit's `prizeSantim` is required.
   What does a card (and a winner card's "Prize worth" line) show when it is null?
5. **`home.mOut`** "Outbid · bid back ETB {fee}" isn't in money-copy.md (only `liveRoom.back2` "Bid back · ETB {fee}"
   is). Can it ship as is? The **leading** state line (F26 spec) has no copy on the board or in the handoff.
6. **Mini card time for a live drop** ("0:47"): a ticking room clock? Does it count toward the 10 lobby
   subscriptions? For upcoming rows: the day word ("Tonight"/"Sat") is a pill and the time a separate label.
7. **"Tonight" vs "Today"**: the board uses "Tonight" in en (both on mini cards and card start lines) and "ዛሬ" (today)
   in am; `common.dateToday` is "Today". When is it "Tonight"? What comes after "Tomorrow" (a weekday name; how far
   ahead before a date)?
8. **Winner card status pill** (Delivered / Delivery booked): the contract's `Winner` has **no delivery-status
   field** (only `deliveryPhotoUrl`, `closedAt`), and neither word has a handoff key ("Delivered" exists as
   `claimStatus.c4`; "Delivery booked" nowhere). Drop the pill or ask drop-backend?
9. **Winner card spent pill**: a crown + "ETB 38" with no words; the spec wants "Won for". Show "Won for ETB 38"
   (`result.wonFor` "Won for"/"ለማሸነፍ የወጣ" exists), or keep the pill with a visually hidden label?
10. **Avatar colours**: the board's per-handle colours aren't the 4-colour token palette; the kit hashes the handle.
    Assume the kit wins.
11. **Stories ring colours**: tiles 1–2 indigo, tile 3 grey (#C9CBDA). A "seen" state? Nothing in the spec stores
    which stories were opened. Draw all three indigo, or track "seen" (where)?
12. **Drops count line** "5 drops this week": "this week" when the list is every loaded drop (spec: "the N drops
    line")? Does the count follow the active filter?
13. **Sort**: drawn as a button with no menu; the spec has one order. Render it as a non-interactive label (no
    `<button>`)? The am string has no "Sort:" prefix: keep or add?
14. **Category chips**: the board shows Phones and TVs only, though the sample has two appliances. The contract
    enum is PHONE, TV, APPLIANCE, AIRTIME, OTHER: copy is needed for APPLIANCE, AIRTIME, OTHER in en and am (only
    "Phones"/"ስልኮች" and "TVs"/"ቴሌቪዥን" are on the board). Chip order after "Today"?
15. **Empty filter** state copy (Drops): not on the board or in the handoff.
16. **Home "See all ›"** next to "Live now" goes to `/drops`: preselect the "Live now" filter, or plain All?
17. **Drops section headings**: no count and no "See all" (as drawn). A filter with no live drops: hide the "Live
    now" heading?
18. **Header**: build the 34 px logo tile (the kit has only the wordmark) and the paper background, or keep the
    kit/shell as built in F24b (white bar, wordmark)? Out of F26's `owns` either way (the shell is F24b's, F26 may
    touch only the `low` line).
19. **"See all 5 drops"** button: the kit's `secondary` is 48 px / r14 / 2 px ring / 14 px with a leading icon; the
    board 52 / 16 / 1.5 px / 15 px with a trailing arrow. Kit wins (05 §4 says secondary is 48 px), or match?
20. **DropCard radius** 24 (board) vs the kit's 16. 05 §4 doesn't give the card radius; the kit's comment says the
    article is `rounded-v2-card`. Which?
21. **Get started fold**: only the open state is drawn (chevron-up, `aria-expanded="true"`); the folded look
    (header + footer, rows hidden, chevron-down) is the kit's.
