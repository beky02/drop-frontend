# F28 build spec from the boards: V2LiveJoined, V2Live (outbid), V2LiveLeading, V2LiveLoading, V2LiveFinal, V2LiveLowBal (F1)

Sources read in full: `docs/design/frames/V2Live.dc.html` (178 lines): **one board with a state prop**, `view` joined |
outbid | leading | loading | final | lowbal (default **outbid**), `locale` am | en (default am), 360×800. The other
eleven files are wrappers, one `<dc-import name="V2Live">` each inside a 360×800 `overflow: hidden` frame, with an empty
`renderVals()`:

| board | props passed | | board | props passed |
|---|---|---|---|---|
| V2Live (itself) | none → outbid, am | | V2LiveEN | `locale="en"` (outbid) |
| V2LiveJoined | `view="joined" locale="am"` | | V2LiveJoinedEN | `view="joined" locale="en"` |
| V2LiveLeading | `view="leading" locale="am"` | | V2LiveLeadingEN | `view="leading" locale="en"` |
| V2LiveLoading | `view="loading" locale="am"` | | V2LiveLoadingEN | `view="loading" locale="en"` |
| V2LiveFinal | `view="final" locale="am"` | | V2LiveFinalEN | `view="final" locale="en"` |
| V2LiveLowBal | `view="lowbal" locale="am"` | | V2LiveLowBalEN | `view="lowbal" locale="en"` |

`support.js` isn't in the repo: `sc-if` = render when truthy, `sc-for` = repeat, `{{x}}` = a `renderVals()` value (as
F26a, F30). Every string below was taken by evaluating the board's `renderVals()` for each view × locale (not retyped).
The board's `t.*` keys are the handoff's `liveRoom.*` 1:1 (`docs/handoff/i18n/{en,am}.json`, identical text), except
`t.back` (= `common.back`). Cross-checked with `docs/handoff/04-screens.md` F1, `03-flows.md` §4, §6a–c,
`05-design-system.md` §4, `docs/design/design-spec.md §2`, `docs/v2/money-copy.md` §3, §10, `docs/tasks/F28/spec.md`,
`packages/ui/src/kit/*`, `packages/ui/src/bid-button`, `tokens.css`, `styles.css`, contract `ws-events.schema.json`.

## 0. Conventions used below

Same as `docs/tasks/F26a/boards.md §0` (colour → token table, shadows, radii, "a/b/w" = size/line-height/weight px,
Amharic ≥ 13 px at ≥ 1.5 through the kit's `[lang=am]` tokens, touch targets ≥ 48 px, weight 800 only for clock digits
and prize amounts). Every "12px" below is 12 in English and 13 in Amharic. Colours these boards add:

| value | token | where |
|---|---|---|
| #2C2B57 | --c-indigo-2 | info tone line text |
| #10112A | --c-avatar-1-fg (V2); V1 `--c-toast` | toast background |
| #7FE9CF | **V1 only** (`--c-mint-busy`); no V2 token | "Placing bid…" button |
| #1FB66B | **V1 only** (`--c-phase-1`); no V2 token | leading button border, toast check circle |
| #F5D9A6 | **no token** | low-balance WalletChip ring (1 px) |
| #4C6FFF / #8C5CF5 | handoff avatar-2 / avatar-4; ours are **#3D5EF0 / #7A48EC** (darkened, F24a) | avatars |
| rgba(27,26,58,.08) | **no token** | leader-block divider |

`tokens.test.ts` keeps V1 and V2 names out of one file, so a V2 component can't write `bg-mint-busy` or `border-phase-1`.
Shadows with **no token**: bid bar `0 -8px 24px rgba(27,26,58,.08)` (V1's `--e-v1-sheet` is `0 -8px 28px …,.12`), toast
`0 8px 20px rgba(27,26,58,.25)` (kit toasts use --e-sheet). Radii: 24 top = --r-sheet, 20 --r-lg, 18 --r-btn (leader
block), 16 --r-card (bid button), 14 --r-box, 12 --r-md; 13/14/18/40/11 on a box twice that height = --r-pill.

Board link targets → routes (`docs/v2/routes.md`): V2MyDrops → `/me/drops` (spec: `/me/drops`) · V2Wallet →
`/me/wallet` · A3cLive → `/drop?code=` (Detail) · A8BidLog → `/drop/bids?code=` (F31). In en the board links the `…EN`
boards.

---

## 1. The frame (every state)

- Root: 360×800, `position: relative; overflow: hidden`, bg #F5F6FA (--c-paper), font
  `Inter, 'Noto Sans Ethiopic', system-ui`, text #1B1A3A. **No bottom nav, no AppHeader.** Nothing on the board scrolls.
- Top to bottom: app bar (56, white) → content column (`padding: 10px 16px 0`, flex column, **gap 10**): PrizeCard,
  LeaderBlock, Latest bids → the toast (joined only, absolute) → the **bid bar, pinned**
  (`position: absolute; bottom: 0`), white with a rounded top.
- En heights from the CSS: app bar 0–56 · PrizeCard 66–170 · LeaderBlock 180–297 · feed 307–469 · bid bar 546–800
  (254 tall; **492–800, 308 tall, in lowbal** with the presets row). Free space above the bar: 77 px (23 in lowbal).

### 1.1 What changes per state (sample data; the rest is identical)

| view | wallet | clock | phase | leader · tone | feed | spend (left/spent) | button | extras |
|---|---|---|---|---|---|---|---|---|
| joined | ETB 75 | 0:52 | Hot (1:00) | Abel_77 · info | "first" | 10 / ETB 10 | Bid · ETB 2 | toast |
| outbid | ETB 57 | 0:47 | Hot (1:00) | Meron_19 · amber | "outbid" | 6 / ETB 28 | Bid back · ETB 10 | – |
| leading | ETB 47 | 0:38 | Hot (1:00) | You · Selam_42 · green | "leading" | 5 / ETB 38 | You're leading (locked) | – |
| loading | ETB 57 | 0:41 | Hot (1:00) | Meron_19 · amber | "outbid" | 6 / ETB 28 | Placing bid… (locked, busy) | – |
| final | ETB 57 | 0:07 | **Final (0:30), red** | Meron_19 · amber | "outbid" | 6 / ETB 28 | Bid back · ETB 10 | – |
| lowbal | **ETB 4, amber** | 0:33 | Hot (1:00) | Meron_19 · amber (low line) | "outbid" | 6 / ETB 28 | Top up ETB 100 with telebirr | presets |

The board's ladder is a literal `[2, 3, 5, 8, 10, 15, 20, 25, 30, 40]`; button fee = `FEES[used]`, hint's "then" =
`FEES[used + 1]`; "10" bids = ladder length; 168 = entry 10 + Σ ladder 158; spent includes the entry (joined: 10).
Loading and final keep every outbid value (the server hasn't answered: still outbid, rule 2).

---

## 2. App bar (role: banner; no title)

- Row: height 56, bg #FFF, `padding: 0 12px 0 4px`, flex, centre, **gap 6**. No border, no shadow. Not sticky (frame
  doesn't scroll).
- **Back** (link → V2MyDrops): 44×44 flex-centred (→ 48 hit area, §2.2), #1B1A3A, **arrow-left** icon 22, stroke 2
  (`M19 12H5M11 6l-6 6 6 6`). aria-label "Back" / "ተመለስ" (`t.back`).
- **LIVE pill** (`<span>`): height 26, padding 0 9, radius 13, bg #D62F33 (--c-red), #FFF, 12px/700, inline-flex
  centre, gap 5; white dot 6×6 radius 3 before the word. "LIVE" / "ቀጥታ" (`liveRoom.live`).
- **Count**: flex 1, min-width 0, 13px (no line-height) #55557A (--c-text-3), nowrap + ellipsis. "1,284 in this drop" /
  "1,284 ተሳታፊ" (`liveRoom.inDrop`; the count is a literal in the handoff key; spec: `registeredCount`).
- **WalletChip** (link → V2Wallet, flex none): height 36, `padding: 0 4px 0 10px`, radius 18, #1B1A3A, 13px/700,
  tabular-nums, flex centre gap 6, no wallet icon; amount "ETB 75" / "ETB 57" / "ETB 47" / "ETB 4" (`'ETB ' + bal`,
  same in am); then a plus circle 28×28 radius 14, bg **#1B1A3A**, white plus icon 14 (`M12 5v14M5 12h14`). Normal: bg
  #FFF + --ring-1. **Low** (board rule `bal < 10`, i.e. under the next fee; lowbal only): bg #FFF3DC (--c-amber-tint),
  `inset 0 0 0 1px #F5D9A6`. aria-label "Balance, top up" / "ቀሪ ሂሳብ፣ ይሙሉ" (`liveRoom.wallet`).

## 3. PrizeCard (one link → A3cLive, Detail)

- Box: radius 20 (--r-lg), bg #FFF, padding 10, flex centre gap 12, #1B1A3A, no underline, **no ring, no shadow**.
- Thumb: 84×84, radius 14 (--r-box), bg #EEF1F6 (--c-stage), overflow hidden; a phone illustration SVG 92×73 at left
  −4 top 4 (the board's art set: phone | tv | blender | fryer; only phone is drawn).
- Text column (flex 1, min-width 0), no gaps:
  1. Name `<b>` 15/20 (700), one line, ellipsis: "Samsung Galaxy A17, 128 GB" (same in am; product data).
  2. "Prize worth" / "የሽልማቱ ዋጋ" (`liveRoom.worth`), 12px #55557A.
  3. "ETB 35,000" 20/24/**800**, tabular-nums (same in am).
  4. margin-top 2, 12px/700 **#067A5C (--c-link) for the whole line**: "DR-7K2Q9 · Details ›" / "DR-7K2Q9 · ዝርዝር ›"
     (`code · liveRoom.details ›`, "›" is a text character).

## 4. LeaderBlock (one card: who leads + what it means for you)

- Box: radius **18** (--r-btn), padding 12 14, bg and shadow by tone (below).
- **Top row** (flex, centre, gap 12):
  - Avatar `<span>` 40×40, radius 20, 15px/700, the handle's first letter, centred; colour fixed per handle on the
    board: Meron_19 #F27A1A / #10112A (avatar-1) · Abel_77 #4C6FFF / #FFF (avatar-2) · Selam_42 #22DDB0 / #1B1A3A
    (avatar-3) · Dawit_5 #8C5CF5 / #FFF (avatar-4).
  - Text column (flex 1, min-width 0), no gaps: "Leading now" / "አሁን እየመራ ያለው" (`liveRoom.leadingNow`) 12/16
    #55557A · name 16/21/700 · phone 12/16 #55557A tabular-nums.
  - Right column (text-align right): count 16/21/700 tabular "312" (leading: "313") · "bids" / "ቢዶች"
    (`liveRoom.bids`) 12px #55557A. The count equals the newest feed row's `#seq` (the drop's bid count).
- **Tone line**: margin-top 10, padding-top 10, border-top 1px rgba(27,26,58,.08), flex centre gap 8, 14/19/700, colour
  by tone; icon 16 (stroke 2) + text.

| tone (views) | bg | shadow | line colour | icon |
|---|---|---|---|---|
| info (joined) | #FFFFFF | --ring-1 | #2C2B57 (--c-indigo-2) | coins (circle 9,9 r5 + `M15.5 9.5a5 5 0 1 1-6 6`) |
| amber (outbid, loading, final, lowbal) | #FFF3DC (--c-amber-tint) | none | #8A5A00 (--c-amber-text) | arrow-up (`M12 19V5M6 11l6-6 6 6`) |
| green (leading) | #E3F7EC (--c-green-tint) | none | #11793F (--c-green-text) | check (`M5 12l5 5 9-10`) |

| view | name (en / am) | phone | initial | line en | line am |
|---|---|---|---|---|---|
| joined | Abel_77 | +251 9•• ••• •18 | A | You're in. Your first bid is ETB 2. | ገብተዋል። የመጀመሪያ ቢድዎ ETB 2 ነው። |
| outbid, loading, final | Meron_19 | +251 9•• ••• •07 | M | You were outbid. Bid back to lead. | ተበልጠዋል። ለመምራት መልሰው ይጫረቱ። |
| leading | You · Selam_42 / እርስዎ · Selam_42 | +251 9•• ••• •42 | S | If nobody bids before 0:00, you win. | ከ0:00 በፊት ማንም ካልተጫረተ ያሸንፋሉ። |
| lowbal | Meron_19 | +251 9•• ••• •07 | M | Top up to bid back. Your next bid is ETB 10. | መልሰው ለመጫረት ይሙሉ። ቀጣዩ ቢድዎ ETB 10 ነው። |

Keys: `liveRoom.lJoined` (`{fee}`), `lOut`, `lLead`, `lLow` (hidden in phase 1, money-copy §3), `meName` (handoff
literal "You · Selam_42"). A leader with no mask shows "Verified · number hidden" / "የተረጋገጠ · ቁጥር ተደብቋል"
(`liveRoom.verified` = `common.verifiedHidden`); no board draws it in the block.

## 5. Latest bids

- Wrapper: a plain `<div>` (no card). **Header**: flex, space-between, centre, padding 0 4 4.
  - h2 14/20/700: "Latest bids" / "የቅርብ ቢዶች" (`liveRoom.feed`).
  - Link → A8BidLog, 13px/700 #067A5C, no underline: "Full bid log ›" / "ሙሉ መዝገብ ›" (`liveRoom.log` + " ›").
- **Rows** (3, newest first, no gap between): min-height 46, padding 4 8, border-box, radius 12 (--r-md), flex centre
  gap 10; bg **#E9E8FF (--c-indigo-tint) on the user's own rows**, else transparent.
  - Avatar 30×30, radius 15, **12px**/700 (colours as §4).
  - Text (flex 1, min-width 0): handle 14/19/700 (+ " (you)" / " (እርስዎ)" on own rows, `liveRoom.you`, same weight);
    phone 12/16 #55557A tabular (the mask, or "Verified · number hidden" / "የተረጋገጠ · ቁጥር ተደብቋል").
  - Right (text-align right, 12/16 #55557A tabular): `<b>` block #3D3D5C (--c-text-2) "#312"; under it the age: "now"
    / "አሁን" (`liveRoom.now`) at 0 s, else "N s ago" / "ከN ሰከንድ በፊት" (`liveRoom.ago`, `{seconds}`).

| feed (views) | row 1 | row 2 | row 3 |
|---|---|---|---|
| first (joined) | Abel_77 · +251 9•• ••• •18 · #312 · now / አሁን | Meron_19 · +251 9•• ••• •07 · #311 · 9 s ago / ከ9 ሰከንድ በፊት | Dawit_5 · Verified · number hidden / የተረጋገጠ · ቁጥር ተደብቋል · #310 · 17 s ago / ከ17 ሰከንድ በፊት |
| outbid (outbid, loading, final, lowbal) | Meron_19 · +251 9•• ••• •07 · #312 · now / አሁን | **Selam_42 (you) / Selam_42 (እርስዎ)** · +251 9•• ••• •42 · #311 · 6 s ago / ከ6 ሰከንድ በፊት | Abel_77 · +251 9•• ••• •18 · #310 · 14 s ago / ከ14 ሰከንድ በፊት |
| leading | **Selam_42 (you)** · +251 9•• ••• •42 · #313 · now / አሁን | Meron_19 · +251 9•• ••• •07 · #312 · 12 s ago / ከ12 ሰከንድ በፊት | **Selam_42 (you)** · +251 9•• ••• •42 · #311 · 18 s ago / ከ18 ሰከንድ በፊት |

Bold = highlighted own row. Initials A, M, D, S; Dawit_5 is the only bidder without a mask.

## 6. Toast (joined only)

- `role="status"`, `position: absolute; left 12; right 12; bottom 282` (28 px above the 254 px bar), padding 12 14,
  radius 14 (--r-box), bg **#10112A**, #FFF, 14/20, flex centre gap 10, shadow `0 8px 20px rgba(27,26,58,.25)`.
- Icon: circle 22×22 radius 11 bg #1FB66B, white check 13 (stroke 2).
- Text: one run, the title in `<b>`, a space, the body (`liveRoom.toastT` · `toastB` `{entry}`, money-copy §3
  existing). No close ×. F1: auto-hides after 4 s. Overlaps the feed's last row (floats over content, not the bar).

| | title (`<b>`) | body |
|---|---|---|
| en | You're in. | Entry ETB 10 paid. Tap Bid when you are ready. |
| am | ገብተዋል። | የETB 10 መግቢያ ተከፍሏል። ሲዘጋጁ ይጫረቱን ይንኩ። |

## 7. Bid bar (pinned to the bottom)

- Box: absolute left 0 right 0 bottom 0, bg #FFF, radius **24 24 0 0** (--r-sheet top), padding 14 16 16, flex column
  **gap 10**, shadow `0 -8px 24px rgba(27,26,58,.08)`. No safe-area padding on the board.
- Children in order: clock group → spend line → (lowbal) presets → button → hint.

### 7.1 Clock group (flex column, centre, gap 6)
- **Panel**: min-width 208, height 80, border-box, padding 0 28, radius 40 (pill), flex centre. Normal: bg #F5F6FA
  (--c-paper) + --ring-1. **Final**: bg #D62F33 (--c-red), no ring.
- **Digits** `<span role="timer" aria-live="off">`: 60/64/800, letter-spacing −1, tabular-nums (= --t-clock-live,
  --lh-clock-live, --fw-clock); #1B1A3A normal, #FFF final. "0:52" · "0:47" · "0:38" · "0:41" · "0:07" · "0:33".
- **Phase line**: centre, 13/18/600; #55557A normal, **#B4262A (--c-red-text) final**. Text = phase word + " · " +
  reset clause (`liveRoom.phases[i]` + `liveRoom.resets` `{time}`):

| | en | am |
|---|---|---|
| Hot (every view but final) | Hot · each bid puts the clock back to 1:00 | ሞቃት · እያንዳንዱ ቢድ ሰዓቱን ወደ 1:00 ይመልሳል |
| Final | Final · each bid puts the clock back to 0:30 | መጨረሻ · እያንዳንዱ ቢድ ሰዓቱን ወደ 0:30 ይመልሳል |
| Warm-up (word only, not drawn) | Warm-up | ማሟሟቂያ |
| Heating (word only, not drawn) | Heating | እየሞቀ |
| Last call (no board; approved 27 Nov) | Last call · each bid puts the clock back to {time} | የመጨረሻ ጥሪ · እያንዳንዱ ቢድ ሰዓቱን ወደ {time} ይመልሳል |

The board's reset is `red ? '0:30' : '1:00'` (not read from the phase). LAST is red like Final (§2.5); not drawn.

### 7.2 Spend line
Centre, 13/18 #3D3D5C (--c-text-2), tabular-nums. `liveRoom.spend` (`{left}`, `{maxBids}`, `{spent}`, `{maxSpend}`):

| views | en | am |
|---|---|---|
| joined | 10 of 10 bids left · spent ETB 10 of 168 | ከ10 ቢዶች 10 ቀርተዋል · ወጪ ETB 10 ከ168 |
| outbid, loading, final, lowbal | 6 of 10 bids left · spent ETB 28 of 168 | ከ10 ቢዶች 6 ቀርተዋል · ወጪ ETB 28 ከ168 |
| leading | 5 of 10 bids left · spent ETB 38 of 168 | ከ10 ቢዶች 5 ቀርተዋል · ወጪ ETB 38 ከ168 |

### 7.3 Top-up presets (lowbal only; phase 2)
Grid 3 equal columns, gap 8. Each `<button>` height 44 (→ 48), radius 12, no border, 15px/700 #1B1A3A: "ETB 50", "ETB
100", "ETB 200" (same in am). Unselected: bg #FFF + --ring-1. Selected ("ETB 100", `aria-pressed="true"`): bg #E9E8FF
(--c-indigo-tint) + `inset 0 0 0 2px #1B1A3A` (= --ring-focus). Not in F1's or §6b's text; hidden in phase 1 (§2.9).

### 7.4 Bid button
Base: width 100%, height 56 (--btn-h), radius **16** (--r-card), 700, flex centre **gap 10**; label in a `<span>`; icon
before it. Looks per state:

| state (views) | look | icon | label en | label am | attrs |
|---|---|---|---|---|---|
| bid (joined) | bg #22DDB0 (--c-mint), #1B1A3A, no border, **17px** | – | Bid · ETB 2 | ይጫረቱ · ETB 2 | – |
| back (outbid, final) | same, 17px | – | Bid back · ETB 10 | መልሰው ይጫረቱ · ETB 10 | – |
| leading | bg #E3F7EC, #11793F, border **1.5px solid #1FB66B**, 16px | check 18 | You're leading | እየመሩ ነው | `disabled` |
| loading | bg **#7FE9CF**, #1B1A3A, no border, 16px | spinner 16 (arc `M12 3a9 9 0 1 1-9 9`, stroke 3) | Placing bid… | ቢድ በማስገባት ላይ… | `disabled`, `aria-busy="true"` |
| topup (lowbal) | bg #22DDB0, #1B1A3A, no border, 16px | plus 18 | Top up ETB 100 with telebirr | ETB 100 በtelebirr ሙላ | – |

Keys: `liveRoom.bid` / `back2` (`{fee}` = `nextFeeSantim`), `leading`, `loading`, `topup` (`{amount}`, hidden in phase
1). The leading label carries no price (nothing is charged). The board uses the HTML `disabled` attribute.

### 7.5 Hint (under the button)
Centre, 12/16 #55557A, tabular-nums.

| views | en | am | key |
|---|---|---|---|
| joined | Then ETB 3 · 10 bids at most | ከዚያ ETB 3 · ቢበዛ 10 ቢድ | `liveRoom.hBid` (`{nextFee}`, `{maxBids}`) |
| outbid, final | Then ETB 15 | ከዚያ ETB 15 | `hBack` (`{nextFee}`) |
| leading | We'll buzz you if someone bids | ሌላ ሰው ሲጫረት እናሳውቅዎታለን | `hLead` |
| loading | Locked until we confirm, so you can't pay twice | እስክናረጋግጥ ይቆለፋል፤ ሁለት ጊዜ አይከፈልም | `hLoad` |
| lowbal | You come straight back here | ከከፈሉ በኋላ ወደዚሁ ይመለሳሉ | `hTop` (hidden in phase 1) |

### 7.6 States the spec needs and no board draws (copy from money-copy §3/§10, look not drawn)
| piece | key | en | am |
|---|---|---|---|
| still checking: button | `liveRoom.checking` | Still checking your bid… | ቢድዎን አሁንም እያረጋገጥን ነው… |
| still checking: hint | `liveRoom.hCheck` | Slow network. We're still checking, and this bid can't be charged twice. | ኔትወርኩ ቀርፋፋ ነው። አሁንም እያረጋገጥን ነው፤ ይህ ቢድ ሁለት ጊዜ አይከፈልም። |
| phase-1 low: button (disabled) | `liveRoom.demoLowBtn` | Not enough demo balance | በቂ የሙከራ ቀሪ ሂሳብ የለም |
| phase-1 low: tone line | `money.demoLow` | Your demo balance is used up. Ask the DROP team for more. | የሙከራ ቀሪ ሂሳብዎ አልቋል። ተጨማሪ ለማግኘት የDROP ቡድንን ይጠይቁ። |

Also undrawn: Last call, the `phase.soon` banner, bid placed, too late, all bids used, max reached, reconnecting,
paused, ended (04-screens F1 edge table, `liveRoomEdgeCases`, money-copy §3).

---

## 8. Kit mapping (`packages/ui/src/kit`, plus V1 `@drop/ui`) and what the feature builds

F28's `owns` has no `packages/ui` path: what the kit can't draw is built in `features/live/components/*`.

| piece | kit | as-is? |
|---|---|---|
| app bar | **BackBar** (`title` required → h1 text-h2, `backTo`, `right`, `Link`) | **No**: the board has no title; BackBar renders an h1 with text, chevron-left (board arrow-left 22, no icon in the kit), gap 4 (board 6), sticky. Build the room bar (back 48 hit, pill, count, chip); give the page a visually hidden h1. |
| LIVE pill | **StatusPill** `kind="live"` | Yes: 28 tall, 13 px (caption), px 10, gap 6, dot 8 (board 26 / 12 / 9 / 5 / 6); the kit's 13 px is §2.2's. |
| "N in this drop" | none | Build (caption, text-3, truncate, `registeredCount` with ICU). |
| wallet | **WalletChip** (`balanceSantim`, `low`, `topup`, `hidden`, `href`, `Link`) | Yes, with deltas: 40 tall in a 48 hit (board 36), padding 12/4, a wallet icon (board none), 14 px (board 13); the `+` is **mint** and only with `topup` (board indigo, §2.17, rule 12); `low` = amber tint + 2 px amber-text ring (board 1 px #F5D9A6); named "Wallet, top up"/"Wallet" (`common.walletLink`, board "Balance, top up"). The room passes `low` = balance < `nextFeeSantim`. |
| prize | **PrizeCard** (`name`, `imageUrl`, `prizeSantim`, `code`, `detailsHref`, `Link`) | Mostly: r20, p10, gap 12, 15/20 bold name, worth, amount 800 tabular match. Deltas: thumb **72** (`size-18`) vs 84; only "Details ›" is a link (48 hit) and the code is text-2 (board: whole card a link, whole line link-green); caption 13 vs 12; amount text-h3 20/26 vs 20/24; a photo (`safePhoto`) vs the illustration; chevron icon vs "›" glyph. |
| leader block | none (05 §4 lists LeaderBlock; not in the kit) | Build `components/leader-block.tsx`: **Avatar** `size="lg"` (40, 15/700 ✓), **MaskedPhone** (`phoneMask`), tone strip with --c-indigo-2 / amber / green tokens; the divider has no token. |
| avatars | **Avatar** (`nickname`, `size` sm 28 / md 32 / lg 40) | Leader yes; feed **No 30 px** (sm 28 at 13 px). Colour is hashed from the handle (board fixed per handle) from the darkened palette. |
| masks | **MaskedPhone** (`phoneMask`, `className`) | Yes: the mask as given (`lang=en dir=ltr`, nowrap, tabular) or `common.verifiedHidden`, the board's exact text. |
| bid feed | none in the kit; V1 **FeedRow** (`@drop/ui`: handle, seq, at, serverOffsetMs, phoneMask, you) | V1 looks and V1 copy ("Verified telebirr user · number hidden"): not as-is. Build `components/bid-feed.tsx`; its age logic (core-ts `agoParts` on the server offset, `useNow(1000)`, "now / 6 s / 4 min ago") is the pattern to copy. |
| toast | **Toast** / **ToastHost** (`title`, `body`, `tone` info/success/warn/error, `onDismiss`; host fixed **top**) | **No** for the board's look: kit = tinted card (success = green-tint / green-text, r14, px14 py12, body-s 14/20, --e-sheet), top-anchored (05 §4 says top). Board = dark #10112A, white, bottom above the bar, green check circle. Decide (§9 item 3). |
| banners (not drawn) | **Banner** (`tone` info/warn/error/offline, `text`, `action`) | Yes for `phase.soon` and reconnecting (offline); full-width, 48 min, caption semibold. |
| clock | **ClockPanel** `size="live"` (`remainingMs`, `phaseKind`, `resetS`, `stale`) | Panel **yes, exactly**: h-20 (80), min-w-52 (208), px-7 (28), pill, paper + ring / red, digits text-clock-live 60/64/800 −1 tabular, indigo / white, gap 6 to the line, `role=timer` named "Time left". Red keyed on FINAL and LAST. |
| phase line | **PhaseLabel** `look="line"` (rendered by ClockPanel when `resetS` is given) | Look yes (caption 13, semibold, text-3 / red-text). **Copy no**: it says "Hot · resets to 1:00" (`common.resetsTo`), the board "Hot · each bid puts the clock back to 1:00" (`liveRoom.resets`). Pass `phaseKind` without `resetS` (red stays) and render the line in the feature, or ask the kit for the long form. |
| clock pulse | none (V1 ClockCapsule has `animate-clock-pulse`) | Not on the boards; the spec keeps F20c's reduced-motion check: build it in the feature. |
| spend line | none (V1 SpendBar is a bar) | Build (caption, text-2, tabular, centred). |
| bid button | V1 **BidButton** (`@drop/ui`, `live` namespace; states ready, back, sending, leading, topup, allused, daily, monthly, off, syncing, paused, ended, practice); kit **Button** `primary` | **No**. V1: V1 tokens (leading = white + 2 px border, topup = indigo, text-body 15/24), V1 copy keys, no "still checking". Kit Button primary: mint, 56, **r18** (board 16), 16 px (board 17), `loading` keeps the label with a spinner + sr-only `busyLabel` and no busy tint (board swaps the label to "Placing bid…" on #7FE9CF), no leading look. Build `components/bid-button.tsx`. Both use `useTapLatch`, which neither index exports: wrap kit Button, or ask for the export. Keep `aria-disabled` (V1 and kit), not the board's `disabled` (it drops focus). |
| bid bar | **StickyActionBar** (`left`, `button`, `note`; fixed, white, --e-sheet, safe-area bottom) | **No**: board has the 24 top radius, 14/16/16 padding, gap 10, its own shadow, the clock above. Build `components/bid-bar.tsx`; copy its `env(safe-area-inset-bottom)` padding. |
| top-up presets | none (V1 AmountChips) | Phase 2 (F04g): not built here. |
| icons | V1 `@drop/ui`: ArrowUpIcon, CheckIcon, PlusIcon, Spinner, ChevronRightIcon, InfoIcon | **Missing**: arrow-left (back), coins (info tone). |

---

## 9. Ambiguities, and where the boards disagree with the handoff, design-spec §2, money-copy §3 or the F28 spec

1. **Info tone.** 04-screens F1 says joined is "info (**indigo tint**)"; the board draws **white + 1 px ring** with
   #2C2B57 text and a coins icon. The kit's info tones (Toast, Banner) are indigo-tint / indigo. Which?
2. **Bid count.** 03-flows §6c says "the **leader's** bid count"; the board's "312 bids" equals the newest `#seq`
   (313 after Selam's bid), i.e. the drop's total, which is what the contract has (snapshot/`bid` `bidCount`; no
   per-leader count). "bids" is plural only: no "1 bid" form; the handoff key has no ICU.
3. **Toast.** Board: dark #10112A, bottom-anchored 28 px above the bar, green check, no close. 05 §4 and the kit:
   **top-anchored**, tinted by tone (`ToastHost` is fixed top). The spec's toasts (live join, bid placed, too late)
   come from the toasts store, i.e. the kit host. Which look and place?
4. **Phase line copy.** Board/handoff: "Hot · each bid puts the clock back to 1:00"; the kit's PhaseLabel line: "Hot
   · resets to 1:00". The spec asks for the long form. The approved LAST line exists; are the other kinds' long lines
   fine as handoff copy (money-copy's approvals called "the phase line" pending, then approved only LAST's)?
5. **WalletChip.** Board `+` is **indigo** (#1B1A3A); §2.17 says mint; phase 1 has no `+` at all (rule 12, kit
   default). Name: board "Balance, top up" (`liveRoom.wallet`) vs kit "Wallet, top up"/"Wallet". Low ring: board 1 px
   #F5D9A6 (no token) vs kit 2 px amber-text. F1 says the chip goes "→ top-up then back"; the board links V2Wallet.
6. **Phase-1 low balance** (§2.9, spec, money-copy §10): button `liveRoom.demoLowBtn` disabled and the tone line
   `money.demoLow` replace the drawn top-up; **no hint is named** for this state (`hTop` is hidden; candidates:
   none, or `liveRoomEdgeCases.topupStatus` "Balance ETB {balance} · next bid ETB {fee}", "both phases"). Look of the
   disabled button not drawn (--c-disabled-bg / --c-disabled-text?). Icon (plus makes no sense)?
7. **Presets.** The lowbal board adds ETB 50/100/200 chips inside the bid bar; F1 and §6b mention only "Top up ETB 100
   with telebirr". Phase 2 only, but nothing says where the amounts come from (rule: no hard-coded money).
8. **"Placing bid…" colour** #7FE9CF and the leading border #1FB66B exist only as V1 names; a V2 file can't use them
   (tokens.test.ts). Add V2 tokens, or use mint with the spinner (kit Button's loading) and a green-text border?
   Leading border is 1.5 px (not on the 4-pt scale). Bid/back labels are 17 px (no token; body-l is 16).
9. **Own mask.** The board shows the user's own rows and leader line as "+251 9•• ••• •42" (last 2, as others see
   them); §2.12 / rule 9 say "your own screens show the last 3 (`Me.phoneMaskedOwn`)". The live room is shared: show
   the API's `phoneMask` for own rows (null → "Verified · number hidden") or the own mask? `bidRow` has no "is you"
   flag: "(you)" must compare `handle` with `Me.handle`. The snapshot has no leader `phoneMask` field: the block takes
   it from the newest `recentBids` row (the spec says "the snapshot's `phoneMask`").
10. **Rule 7 and amounts.** The board hard-codes 10 bids, 168 and the ladder (`liveRoom.spend`, `hBid`, `lJoined`,
    `lLow` in the handoff are literals); money-copy §3 has the ICU forms (`{maxBids}`, `{maxSpend}`, `{fee}`,
    `{nextFee}`). `liveRoom.inDrop` "1,284 in this drop" / "1,284 ተሳታፊ" has no placeholder and no money-copy row (not
    money; new ICU copy needed; am says "participants", not "in this drop").
11. **"Then" fee at the end of the ladder.** `hBack`/`hBid` need `FEES[used+1]`; for the last bid there is none
    (`liveRoomEdgeCases.nextLast` "… · your last one" exists, not drawn). All bids used and max reached aren't drawn.
12. **Reset value.** The board's reset is `final ? 0:30 : 1:00` regardless of phase; F1/§2.5 key it on `Phase.kind`
    + `resetS`. Warm-up/Heating values aren't drawn (the story's resets, §2.17).
13. **Not drawn at all**: zero bids (no leader, empty or short feed), the leader block with a hidden number, Last
    call, the `phase.soon` banner (F1: "Final phase in 1:00. The clock drops to 30 sec."; which Banner tone?), still
    checking, reconnecting, paused, ended, bid placed, too late. Feed age past 59 s ("4 min ago") isn't drawn.
14. **Height budget.** At 360×800 en the content ends 77 px above the bar (23 in lowbal). With a 48 px banner, the
    Amharic line-heights (13/20, 16/24…) or the 48 px hit areas, it can reach the bar; nothing says what yields
    (feed scrolls inside the area above the bar? fewer rows?). The board has no safe-area padding under the hint.
15. **Leading hint** "We'll buzz you if someone bids" promises a buzz; the spec vibrates only while `sound` is on.
16. **Route.** 04-screens F1 says `/drops/:code/live`; routes.md and §2.1: `/drop/live?code=` (the spec's).
17. **Kit vs board looks** to decide once (as F26a §7, F30 §6.19): StatusPill 28/13 vs 26/12; WalletChip 40 vs 36;
    PrizeCard thumb 72 vs 84 and link area; Avatar 28 vs 30; bid button r16 vs kit Button r18; BackBar chevron vs
    arrow-left.
