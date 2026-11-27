# F30 build spec from the boards: V2Me, V2MeStates, V2MeLanguage (H0); V2MyDrops, V2MyDropsFinished, V2MyDropsEmpty (G2)

Sources read in full: `docs/design/frames/V2Me.dc.html` (220 lines; props `cta` claim | live | low | topup, default
claim; `sheet` none | language; `locale`), `V2MeStates.dc.html` (73 lines, an explainer board, not a screen),
`V2MyDrops.dc.html` (188 lines; prop `tab` active | finished | empty). The other boards are wrappers, one
`<dc-import>` each: `V2MeEN` = V2Me `locale="en"` (360×1660) · `V2MeLanguage` = V2Me `sheet="language"` (am, 360×800)
· `V2MeLanguageEN` = same, en · `V2MeStatesEN` = V2MeStates en (360×860) · `V2MyDropsEN` = V2MyDrops en ·
`V2MyDropsFinished`/`…EN` = `tab="finished"` · `V2MyDropsEmpty`/`…EN` = `tab="empty"` (all 360×800). No wrapper passes
`cta`, so **only the claim state is drawn inside the Me page**; the other three smart-button looks are on V2MeStates
(and reachable through V2Me's `cta` prop). `support.js` isn't in the repo: `sc-if` = render when truthy, `sc-for` =
repeat, `{{x}}` = a `renderVals()` value (as F26a). Cross-checked with `docs/handoff/04-screens.md` H0/G2, `03-flows.md
§9`, `05-design-system.md`, `docs/design/design-spec.md §2`, `docs/v2/money-copy.md` §5, §7, §10 (27 Nov), the handoff
i18n (`docs/handoff/i18n/{en,am}.json`), `docs/tasks/F30/spec.md`, `packages/ui/src/kit/*` and contract `MyDropRow`/`Me`.

## 0. Conventions used below

Same as `docs/tasks/F26a/boards.md §0` (colour → token table, shadows, radii, "a/b/w" = size/line-height/weight px,
Amharic ≥ 13 px at ≥ 1.5, touch targets ≥ 48 px, weight 800 only for clock digits). Colours these boards add:

| value | token | | value | token |
|---|---|---|---|---|
| #ECEEF5 | --c-disabled-bg (tab track, "Coming soon" tag, "Ended" chip) | | #D9DBE6 | --c-handle |
| rgba(16,17,42,.45) | --c-overlay | | #DDE0EA | **no token** (unselected tab count) |
| rgba(27,26,58,.12) | no token (icon circle on mint) | | rgba(255,255,255,.16) | no token (icon circle on indigo) |

Shadows with **no token**: `0 2px 12px rgba(27,26,58,.07)` (G2 live card), `0 2px 12px rgba(27,26,58,.06)` (G2 rows
and finished cards; closest --e-card), `0 1px 4px rgba(27,26,58,.12)` (selected tab). Radius 26/32/10/11/12 on a box
of twice that height = --r-pill.

Every root: 360 wide, `background #F5F6FA` (--c-paper), font `Inter, 'Noto Sans Ethiopic', system-ui, sans-serif`,
text #1B1A3A; content box `padding: 12px 16px 0`, column (V2MeStates: `20px 16px`). Icons are 24-grid line icons,
stroke 2, round caps/joins, `currentColor` unless a colour is given; size = drawn size.

i18n: the boards' `t.*` keys are the handoff's `me.*` (V2Me), `meSmartButton.*` (V2MeStates: only `title`, `sub`) and
`myDrops.*` (V2MyDrops) 1:1; `t.close`, `t.back`, `t.nav*`, `t.hBell`, `t.hWallet` are `common.*` (`close`, `back`,
`navMe`…, `bell`, `walletLink`). **No handoff key** for: the smart button's titles and sub-lines, G2's upcoming time
lines, the finished chips, dates and result lines (all hard-coded in the boards' data). The repo's
`packages/i18n/src/messages/{me,meSmartButton,myDrops}/*.json` are empty (`{}`).

Board link targets → routes (docs/v2/routes.md): V2Wallet → `/me/wallet` · V2MyDrops → `/me/drops?tab=active` ·
V2MyDropsFinished → `/me/drops?tab=finished` · V2Notifications → `/me/notifications` · V2Transactions →
`/me/transactions` · V2MeLanguage → `/me?sheet=language` · V2Me → `/me` · E1Confirm → `/claim?code=` · V2Live →
`/drop/live?code=` · V2Waiting → `/drop/wait?code=` · V2JoinLive → `/drop?code=&sheet=join` · V2Result →
`/drop/result?code=` · V2Drops → `/drops` · V2Practice → `/practice` (F35) · V2Story → `/story?id=how` · F4Fairness →
`/fairness` · F6Help → `/help` · F5Limits → `/me/limits` (hidden) · F7RealityCheck → hidden · F2Settings → V1
`/settings` (deleted by F30) · V2Auth → `/welcome` (F33).

---

## 1. V2Me: H0 Me (360×1660; with the sheet 360×800)

### 1.1 Header row (role: app bar; the shell's AppHeader)
Identical to F26a §1.1, Drops variant: height 44, `space-between`; h1 "Me"/"እኔ" (`t.title`) 22/28/700; bell 40×40
(--ring-1, bell icon 18, red unread dot 8×8 at top 8 right 9, aria-label "Notifications, 2 new"/"ማሳወቂያዎች፣ 2 አዲስ")
→ V2Notifications; WalletChip "ETB 85" (`{{bal}}`; "ETB 6" when `cta=low`) with the **indigo** plus circle 32×32,
aria-label "Wallet, top up"/"ዋሌት፣ ይሙሉ" → V2Wallet. Board background is paper.

### 1.2 Profile card (role: section, no heading)
- Box: margin-top 14, radius **20** (--r-lg), bg #FFF, padding 16, **no ring, no shadow**.
- **Top row** (flex, centre, gap 12):
  - Avatar (`<span>`, not hidden from AT): 52×52, radius 26, bg #22DDB0 (= --c-avatar-3 / --c-mint), text #1B1A3A,
    20px/700, the initial "S".
  - Text column (flex 1, min-width 0), three lines, no gaps:
    1. Handle "Selam_42" 18/24/700 (--t-title). Not translated.
    2. Own mask "+251 9•• ••• 142" 13/18 #55557A (--c-text-3), tabular-nums (`Me.phoneMaskedOwn`, last 3 digits).
    3. Verification: 12/16/700 #11793F (--c-green-text), flex gap 4: check icon 12 (`M5 12l5 5 9-10`) + "Verified with
       telebirr"/"በtelebirr የተረጋገጠ" (`t.verified`). Phase 1 (approved, money-copy §10 `me.verification`): "Verified by
       SMS"/"በSMS የተረጋገጠ".
  - **Edit button** (`<button>`, no target on the board): 40×40, radius 20, bg #F5F6FA, no border, #1B1A3A, pencil
    icon 18 (`M4 20h4L19 9l-4-4L4 16z`); aria-label "Edit name"/"ስም ቀይር" (`t.editName`). It sits at the row's right
    end, not beside the handle.
- **Stats row**: margin-top 14, grid 3 equal columns, gap 8 (each ≈ 93 px; ≈ 69 px of text). Each tile is a link:
  radius 14 (--r-box), bg #F5F6FA, padding 10px 12px, #1B1A3A, no underline. Value 16/22/700 nowrap (balance also
  tabular-nums); label 12px (no line-height set) #55557A.

| tile | value (dynamic) | label en / am (key) | → |
|---|---|---|---|
| 1 | "ETB 85" (`{{bal}}`, `formatEtb`) | "Balance" / "ቀሪ ሂሳብ" (`t.sBal`) | V2Wallet |
| 2 | "6" (`stats.dropsJoined`) | "Drops joined" / "የገባሁባቸው" (`t.sDrops`) | V2MyDrops |
| 3 | "1" (`stats.wins`) | "Win" / "ድል" (`t.sWins`) | V2MyDropsFinished |

- **Smart button** (link → `cta.href`), §2 for every variant: margin-top 12, min-height 64, border-box, padding
  10px 12px, radius 16 (--r-card), flex, centre, gap 12, no underline.
  - Icon circle 40×40, radius 20, centred icon 20: on mint bg rgba(27,26,58,.12), on indigo rgba(255,255,255,.16).
  - Text (flex 1, min-width 0): title `<b>` block 16/21 (700); sub block 12/16, opacity .85 (no clamp; wraps).
  - Trailing chevron-right 20 (`M9 6l6 6-6 6`), currentColor, flex none.

### 1.3 Groups of rows (×5)
- **Group title** h2: margin 20px 4px 8px, 13/18/700 #55557A.
- **Card**: radius **20**, bg #FFF, --ring-1, padding 0 14, overflow hidden; an inner div with margin-top −1 hides the
  first row's top border.
- **Row** (link): min-height 60, flex, centre, gap 12, border-top 1px #EEF0F5 (--c-line-soft), #1B1A3A.
  - Icon tile 36×36, radius 12 (--r-md), bg #EEF0F5, icon 18 #1B1A3A.
  - Text (flex 1, min-width 0): title `<b>` block 15/20 (700); sub 13/18 #55557A (inline span, wraps).
  - Optional badge (flex none): height 22, padding 0 8, radius 11, 12px/700, inline-flex centre.
  - Chevron-right 18, stroke #8C8BA8 (--c-muted). **No row draws a switch.**

| group en / am | row icon (path) | title en / am | sub en / am | badge | → |
|---|---|---|---|---|---|
| Play / ጨዋታ | ticket (`M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z` + `M14 7v10` dasharray 2 2.5) | My drops / የኔ ጨረታዎች | Live and upcoming drops you joined / የተቀላቀሉባቸው ቀጥታና የሚመጡ ጨረታዎች | – | V2MyDrops |
| | trophy (`M8 4h8v5a4 4 0 0 1-8 0z`, `M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4`, `M12 13v4M8 21h8M9 17h6`) | My wins / ያሸነፍኳቸው | 1 prize to claim / የሚቀበሉት 1 ሽልማት | "1" bg #FFF6CC, #8A6A00 (yellow) | V2MyDropsFinished |
| | bell (`M6 16V11a6 6 0 0 1 12 0v5l2 2H4z`, `M10 20a2 2 0 0 0 4 0`) | Notifications / ማሳወቂያዎች | Outbid, reminders, results / ሲበለጡ፣ ማስታወሻዎች፣ ውጤቶች | "2" bg #D62F33, #FFF (red) | V2Notifications |
| Money / ገንዘብ | wallet (`M3 7a2 2 0 0 1 2-2h13v4`, `M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z`, circle 16,14.5 r1.2) | Wallet & top up / ዋሌት እና መሙያ | Balance ETB 85 · telebirr / ቀሪ ሂሳብ ETB 85 · telebirr | – | V2Wallet |
| | receipt (`M6 3h12v18l-3-2-3 2-3-2-3 2z`, `M9 8h6M9 12h6`) | Transactions / ግብይቶች | Every top-up, entry fee, bid and refund / ሁሉም መሙያ፣ መግቢያ፣ ቢድ እና ተመላሽ | – | V2Transactions |
| Play safe / በጥንቃቄ ይጫወቱ | shield-check (`M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z`, `M8.5 12l2.5 2.5 4.5-5`) | My limits / ገደቦቼ | Daily ETB 300 · breaks / በቀን ETB 300 · እረፍቶች | – | F5Limits |
| | clock (circle r9, `M12 7v5l3 2`) | Reality check / የጊዜ ማስታወሻ | A reminder every 30 minutes / በየ30 ደቂቃው ማስታወሻ | – | F7RealityCheck |
| Account / መለያ | globe (circle r9, `M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18`) | Language / ቋንቋ | the current language: English / አማርኛ (`t.langNow`) | – | V2MeLanguage |
| | bell (as above) | Drop alerts / የጨረታ ማሳወቂያ | On · in the app and by SMS / በርቷል · በመተግበሪያው እና በSMS | – | F2Settings |
| | people (circle 9,8 r3.5, `M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6`) | Show my phone to others / ስልኬን ለሌሎች አሳይ | Masked, e.g. +251 9•• ••• •42 / የተደበቀ፣ ለምሳሌ +251 9•• ••• •42 | – | F2Settings |
| | speaker (`M4 9h4l5-4v14l-5-4H4z`, `M17 9a4 4 0 0 1 0 6`) | Sound effects / የድምፅ ውጤቶች | On / በርቷል | – | F2Settings |
| Help / እገዛ | play (`M8 5.5v13l11-6.5z`) | How it works / እንዴት ይሰራል | 3 short stories / 3 አጫጭር ታሪኮች | – | V2Story |
| | drop (`M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z`) | Practice drop / የልምምድ ጨረታ | Free · 1 minute / ነፃ · 1 ደቂቃ | – | V2Practice |
| | shield-check (as My limits) | Fairness / ፍትሃዊነት | No house bidding · every bid on record / ቤቱ አይጫረትም · ሁሉም ቢድ ይመዘገባል | – | F4Fairness |
| | chat bubble (`M4 5h16v11H9l-5 4z`) | Help & support / እገዛ እና ድጋፍ | Chat with our team / ቡድናችንን ያነጋግሩ | – | F6Help |

Dynamic on the board: the badges' counts (1 pending claim, 2 unread), "1" in the My wins sub, the balance in the Wallet
sub (stays "ETB 85" even when `cta=low` makes the header "ETB 6"), the current language name. Phase-1 changes (spec,
money-copy): "Play safe" hidden (§2.10); Wallet row title "Wallet", sub "Balance ETB {balance} · demo money" / "ቀሪ ሂሳብ
ETB {balance} · የሙከራ ገንዘብ" (`me.walletSub`, approved 27 Nov); Practice row hidden until F35.

### 1.4 Log out, its note, footer
- **Log out** (link → V2Auth): margin-top 14, height 52, radius 16, bg #FFF, --ring-1, #B4262A (--c-red-text),
  15px/700, flex centred, gap 8; log-out icon 18 (`M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10`) +
  "Log out" / "ውጣ" (`t.logout`).
- **Note**: margin-top 6, centred, 12/17 #55557A: "Lost your phone? Help can log you out of every device." / "ስልክዎ
  ጠፍቷል? እገዛ ከሁሉም መሳሪያዎች ሊያስወጣዎት ይችላል።" (`t.logoutSub`). Plain text (no link to Help).
- **Footer**: margin-top 16, centred, 12/18 #55557A: "DROP v0.2 · Terms · Privacy" / "DROP v0.2 · ደንቦች · ግላዊነት"
  ("DROP v0.2" literal; `t.terms`, `t.privacy`). **Plain text on the board, not links.**
- **Bottom nav**: F26a §1.2, **Me active** (indigo tile, white, 700, `aria-current="page"`).

Measured flow (claim state): header ends 56 · card 70–301 · Play 321–527 · Money –693 · Play safe –859 · Account
–1145 · Help –1431 · Log out –1497 · note –1520 · footer –1554 · nav top 1584. Without Play safe: 166 px shorter.

## 2. V2MeStates: the smart-button states (360×860; explainer board)

Layout: padding 20px 16px, column, gap 14. h1 "Me · smart button" / "እኔ · ብልህ ቁልፍ" (`meSmartButton.title`) 22/28/700;
p margin-top 4, 14/20 #55557A "One button in the profile card. It shows the most urgent thing first." / "በመገለጫ ካርዱ
ውስጥ አንድ ቁልፍ። በጣም አስቸኳዩን ነገር መጀመሪያ ያሳያል።" (`meSmartButton.sub`). Then 4 white cards (radius 20, padding 12px
14px, no ring): condition label 13/18/700 #55557A · the button (a `<div>` here; margin-top 8; the exact style of §1.2)
· rule line margin-top 8, 12/17 #55557A. Only the button is product UI; the labels and rules document the logic.

| # | condition (label) en / am | look | icon | title en / am | sub en / am (dynamic: product, clock, balance) | rule en / am | → (V2Me) |
|---|---|---|---|---|---|---|---|
| 1 | "1 · You won and have not claimed yet" / "1 · አሸንፈው ገና ካልተቀበሉ" | **mint** bg #22DDB0, text #1B1A3A | trophy | Claim your prize / ሽልማትዎን ይቀበሉ | Air fryer, 3.5 L · confirm and we call you / Air fryer, 3.5 L · ያረጋግጡ፣ እንደውልልዎታለን | Stays until the prize is claimed. / ሽልማቱ እስኪቀበሉ ድረስ ይቆያል። | E1Confirm |
| 2 | "2 · You're in a live drop and were outbid" / "2 · በቀጥታ ጨረታ ውስጥ ሆነው ከተበለጡ" | **mint** | arrow-up (`M12 19V5M6 11l6-6 6 6`) | Back to the live drop / ወደ ቀጥታ ጨረታው ይመለሱ | Samsung Galaxy A17 · you were outbid · 0:47 / Samsung Galaxy A17 · ተበልጠዋል · 0:47 | Only while the drop is live. / ጨረታው ቀጥታ እስካለ ብቻ። | V2Live |
| 3 | "3 · Your balance is under ETB 10" / "3 · ቀሪ ሂሳብዎ ከETB 10 በታች ሲሆን" | **indigo** bg #1B1A3A, text #FFF | plus (`M12 5v14M5 12h14`) | Top up / ይሙሉ | Balance ETB 6 · not enough to join a drop / ቀሪ ሂሳብ ETB 6 · ጨረታ ለመቀላቀል አይበቃም | Shown when an entry is not affordable. / መግቢያ መክፈል ሲያቅት ይታያል። | V2Wallet |
| 4 | "4 · Everything else" / "4 · በሌሎች ጊዜያት" | **indigo** | plus | Top up / ይሙሉ | Balance ETB 85 · pay with telebirr / ቀሪ ሂሳብ ETB 85 · በtelebirr ይክፈሉ | Default. / ነባሪ። | V2Wallet |

Product names stay English in both locales (`product.name`); the live sub uses the short "Samsung Galaxy A17" (G2
prints "Samsung Galaxy A17, 128 GB"). "0:47" is the live remaining time. Status (money-copy §7): 3 and 4 are
**pending/hidden** (phase 2, `flags.topup`). Phase-1 lines approved 27 Nov but **drawn nowhere**: priority 3
`meSmartButton.demoLow` "Demo balance used up" · "Ask the DROP team for more" / "የሙከራ ቀሪ ሂሳብ አልቋል" · "ተጨማሪ ለማግኘት
የDROP ቡድንን ይጠይቁ" (→ Help & support); priority 4 `meSmartButton.find` "Find a drop" · "Balance ETB {balance} · demo
money" / "ጨረታ ይፈልጉ" · "ቀሪ ሂሳብ ETB {balance} · የሙከራ ገንዘብ" (→ Drops tab). See §6 item 2.

## 3. V2MeLanguage: the language sheet (360×800, over the Me page)

- **Overlay**: absolute inset 0, rgba(16,17,42,.45) (--c-overlay), over the whole page.
- **Panel** (`role="dialog" aria-modal="true" aria-labelledby="lang-title"`): absolute left/right/bottom 0, bg #FFF,
  radius 24 24 0 0 (--r-sheet), padding 10px 20px 20px (--page-x-auth sides), column. ≈ 406 px tall.
- **Grab handle**: centred, 40×4, radius 2, #D9DBE6 (--c-handle), aria-hidden.
- **Head row** (margin-top 14, flex, centre, gap 12):
  - Icon tile 40×40, radius 12, bg #E9E8FF (--c-indigo-tint), globe icon 20 (#1B1A3A).
  - Text (flex 1): h2 `#lang-title` "Choose your language" / "ቋንቋ ይምረጡ" (`t.langTitle`) **19/24/700**; sub 13px (no
    line-height) #55557A "You can change it any time." / "በማንኛውም ጊዜ መቀየር ይችላሉ።" (`t.langSub`).
  - Close: a **link** → V2Me, 40×40, #1B1A3A, × icon 20 (`M6 6l12 12M18 6L6 18`), aria-label "Close"/"ዝጋ".
- **Options** (`role="radiogroup" aria-labelledby="lang-title"`): margin-top 14, radius 16, --ring-1, overflow hidden.
  Each option is a `<div role="radio" aria-checked aria-disabled>`: min-height 60, padding 0 16, flex, centre, gap 12;
  border-top 1px #EEF0F5 from the 2nd; **selected: bg #E9E8FF** + a check icon 20 stroke #11793F (`M5 12l5 5 9-10`)
  at the right. Text (flex 1): name `<b>` block 16/22/700, #1B1A3A (enabled) or **#8C8BA8** (coming soon); sub block
  12/16 #55557A. Coming soon: tag height 22, padding 0 8, radius 11, bg #ECEEF5, #55557A, 12px/700 "Coming soon" /
  "በቅርቡ" (`t.soon`); those rows are `aria-disabled="true"`.

| # | name | sub (same in both locales) | state |
|---|---|---|---|
| 1 | አማርኛ | Amharic | enabled; selected on the am board |
| 2 | English | English | enabled; selected on the en board |
| 3 | Afaan Oromoo | Afaan Oromo | Coming soon |
| 4 | ትግርኛ | Tigrinya | Coming soon |
| 5 | Soomaali | Somali | Coming soon |

The Me page behind is drawn at 800 px (claim state). **Board artefact**: the bottom nav comes after the sheet in the
DOM with no z-index, so on the board it paints over the sheet's last rows; the built sheet covers the nav.

---

## 4. V2MyDrops: G2 (360×800; `tab` active | finished | empty)

### 4.1 Shared top: BackBar and Tabs
- **BackBar row**: height 44, margin-left −12, flex, centre, gap 4, paper background (no white bar). Back link 44×44
  → V2Me, arrow-left icon 22 (`M19 12H5M11 6l-6 6 6 6`), aria-label "Back"/"ተመለስ". h1 "My drops" / "የኔ ጨረታዎች"
  (`t.title`) 22/28/700.
- **Tabs** (`role="tablist"`, no aria-label on the board): margin-top 14, padding 4, radius 16, bg #ECEEF5, flex, gap 4.
  Each tab is an `<a role="tab" aria-selected>` (→ V2MyDrops / V2MyDropsFinished): flex 1, **height 40**, radius 12,
  14px, inline-flex centred, gap 6, label + count pill.
  - Selected (the active indicator: a raised white segment, no underline): bg #FFF, #1B1A3A, 700, shadow `0 1px 4px
    rgba(27,26,58,.12)`. Unselected: transparent, #55557A, 600.
  - Count pill: height 20, min-width 20, padding 0 6, radius 10, 12px/700, centred; selected bg #1B1A3A / #FFF,
    unselected bg #DDE0EA / #3D3D5C.
  - "Active" / "ንቁ" (`t.tabActive`) count 3 · "Finished" / "ያለቁ" (`t.tabDone`) count 3. Empty board: 0 and 0, Active
    selected.
- **Bottom nav** (all three): F26a §1.2, **Me active**.

### 4.2 Active (V2MyDrops)
1. **"Live now" label** (a `<div>`, not a heading): margin 18px 4px 8px, 13/18/700 #55557A: "Live now" / "አሁን ቀጥታ"
   (`t.liveH`).
2. **Live card** (`<article>`): radius 20, bg #FFF, shadow `0 2px 12px rgba(27,26,58,.07)`, padding 12, column, gap 10.
   ≈ 170 px tall.
   - **Top link** (→ V2Live): flex, gap 12, #1B1A3A.
     - Thumb 64×64, radius 14 (--r-box), bg #EEF1F6 (--c-stage), overflow hidden (phone art 72×57 at left −4 top 4;
       the product photo in the build).
     - Column (flex 1, min-width 0; 72 px tall):
       - Row (`space-between`, centre, gap 6): **LIVE pill** height 24, padding 0 8, radius 12, bg #D62F33, #FFF,
         12px/700, gap 5, white dot 6×6 radius 3, "LIVE" / "ቀጥታ" (`t.live`) · **clock chip** height 28, padding 0 10,
         radius 14, bg #F5F6FA, --ring-1, **15px/800** tabular, "0:47" (time left, dynamic). No phase shown.
       - Name: margin-top 4, 15/20/700, one line, ellipsis: "Samsung Galaxy A17, 128 GB".
       - **Outbid line**: margin-top 2, 13/18/700 #8A5A00 (--c-amber-text), flex, gap 5, arrow-up icon 14 + "Outbid by
         Meron_19" / "በMeron_19 ተበልጠዋል" (`t.outbid`; the handle is `leaderHandle`).
   - **Stats row**: flex `space-between`, 13/18 #55557A, tabular: "4 of 10 bids used" / "ከ10 ቢዶች 4 ተጠቅመዋል" (`t.used`;
     `mine.bidsUsed` of `mine.maxBids`) · "Spent ETB 28 of 168" / "ወጪ ETB 28 ከ168" (`t.spent` = `myDrops.spent`
     "existing"; `mine.spentSantim` of `mine.maxSpendSantim`).
   - **CTA** (link → V2Live): height 48, radius 14, bg #22DDB0, #1B1A3A, 15px/700, centred: "Bid back · ETB 10" /
     "መልሰው ይጫረቱ · ETB 10" (`t.bidBack`; = `liveRoom.back2` "existing"; ETB 10 = `mine.nextFeeSantim`). It navigates
     to the room; it does not place a bid.
3. **"Upcoming · entry paid" label** (same style as 1): "Upcoming · entry paid" / "የሚመጡ · መግቢያ ተከፍሏል" (`t.soonH`).
4. **Upcoming rows** (column, gap 10). Row = link → V2Waiting: radius 18, bg #FFF, shadow `0 2px 12px
   rgba(27,26,58,.06)`, padding 10px 12px 10px 10px, flex, centre, gap 12, #1B1A3A; ≈ 84 px tall.
   - Thumb 56×56, radius 14, stage (TV art 60×42 at left −2 top 10; phone 64×51 at left −4 top 4).
   - Column: name 15/20/700 one line ellipsis · time line 13/18 #3D3D5C (--c-text-2) tabular · badges row margin-top
     4, flex, gap 6; each badge height 22, padding 0 8, radius 11, 12px/700, gap 4, icon 12:
     "Entry paid" / "መግቢያ ተከፍሏል" (`t.paid`) bg #E3F7EC, #11793F, check icon · "Reminder on" / "ማስታወሻ በርቷል"
     (`t.remind`) bg #F5F6FA, #3D3D5C, bell icon.
   - Chevron-right 18, stroke #8C8BA8.

| row | name | time line en / am (no handoff key) |
|---|---|---|
| 1 | `LG 55" Smart TV, 4K UHD` | "Starts in 05:14:30 · tonight 8:00 PM" / "በ05:14:30 ይጀምራል · ዛሬ 8:00 PM" |
| 2 | "Tecno Spark 40, 128 GB" | "Starts Saturday, 8:00 PM" / "ቅዳሜ 8:00 PM ይጀምራል" |

Not drawn: a leading or zero-bid live card ("Enter live drop" in the spec), a postponed upcoming row (§2.13's
`dropCard.moved` line), loading, error, offline.

### 4.3 Finished (V2MyDropsFinished)
List: margin-top 16 (no section label), column, gap 10. Card = `<article>` (not a link): radius 20, bg #FFF, shadow
`0 2px 12px rgba(27,26,58,.06)`, padding 12, column, gap 10.
- Row (flex, gap 12): thumb 64×64 radius 14 stage · column (flex 1, min-width 0): top row (`space-between`, centre,
  gap 6) = **result chip** (height 24, padding 0 9, radius 12, 12px/700) + date 12px #55557A nowrap; name margin-top 4,
  15/20/700 ellipsis; result line margin-top 2, 13/18 #55557A.
- Button under it, by result:
  - **won**: link → E1Confirm, height 48, radius 14, bg #22DDB0, #1B1A3A, 15px/700, centred, gap 6, trophy icon 16 +
    "Claim your prize" / "ሽልማትዎን ይቀበሉ" (`t.claim`).
  - **lost**: link → V2Result, height 40, radius 12, bg #F5F6FA, #1B1A3A, 14px/700: "See the result ›" / "ውጤቱን
    ይመልከቱ ›" (`t.seeResult` + literal " ›").
  - **refund**: link → V2Transactions, same box: "See it in transactions ›" / "በግብይቶች ውስጥ ይመልከቱ ›" (`t.seeTx` +
    " ›").

| result | name (art) | chip en / am · colours | date en / am | line en / am (no handoff key) |
|---|---|---|---|---|
| won | Air fryer, 3.5 L (fryer) | "You won!" / "አሸንፈዋል!" · #FFF6CC / #8A6A00 | 12 Nov / ኅዳር 3 | Won with 4 bids · spent ETB 28 / በ4 ቢድ አሸንፈዋል · ወጪ ETB 28 |
| lost | Tecno Spark 30, 256 GB (phone) | "Ended" / "አልቋል" · #ECEEF5 / #3D3D5C | Yesterday / ትላንት | Hana_08 won · you made 3 bids · spent ETB 20 / አሸናፊ፦ Hana_08 · 3 ቢድ አድርገዋል · ወጪ ETB 20 |
| cancelled | `Samsung 32" Smart TV` (tv) | "Cancelled · refunded" / "ተሰርዟል · ተመልሷል" · #E3F7EC / #11793F | Mon / ሰኞ | Entry and 2 bids came back: ETB 15 / መግቢያና 2 ቢዶች ተመልሰዋል፦ ETB 15 |

Card heights ≈ 150 (won), 142 (lost, cancelled). Not drawn: **claimed** (spec → `/claim/status?code=`), **no winner**
(spec → "See the result"), paging ("load more").

### 4.4 Empty (V2MyDropsEmpty; Tabs as §4.1 with 0 / 0)
1. **Empty card**: margin-top 16, radius 20, bg #FFF, no shadow, padding 24px 20px, column, centred, text centred.
   - Icon circle 64×64, radius 32, bg #E9E8FF, ticket icon 28 (as the My drops row) #1B1A3A.
   - h2 margin-top 14, 18/24/700: "No drops yet" / "እስካሁን ጨረታ የለም" (`t.emptyTitle`).
   - p margin-top 6, 14/20 #55557A: "Drops you join show up here, with your status and your next bid." / "የሚቀላቀሏቸው
     ጨረታዎች ከሁኔታዎና ከቀጣዩ ቢድዎ ጋር እዚህ ይታያሉ።" (`t.emptyBody`).
   - **Find a drop** (link → V2Drops): margin-top 16, full width, height 52, radius 16, bg #22DDB0, #1B1A3A, 16px/700:
     "Find a drop" / "ጨረታ ይፈልጉ" (`t.findDrop`).
   - **Practice link** (→ V2Practice): margin-top 8, height 36, inline-flex, 14px/700, #067A5C (--c-link): "Try a free
     practice first ›" / "መጀመሪያ ነፃ ልምምድ ይሞክሩ ›" (`t.tryPractice` + " ›").
2. **Label** (style of §4.2 item 1): "Live now · you can still join" / "አሁን ቀጥታ · አሁንም መቀላቀል ይችላሉ" (`t.liveNowJoin`).
3. **Live join row** (link → V2JoinLive): the upcoming row's box (§4.2 item 4). Thumb 56 (phone). Column: name
   "Samsung Galaxy A17, 128 GB" 15/20/700 ellipsis; meta 13/18/**700 #B4262A** (--c-red-text) tabular: "LIVE · 0:47 ·
   1,284 in this drop" / "ቀጥታ · 0:47 · 1,284 ተሳታፊ" (`t.liveMeta`; clock and count dynamic). Then (flex none) the pill
   height 36, padding 0 14, radius 18, bg #22DDB0, #1B1A3A (inherited), 14px/700: "Join live" / "ይቀላቀሉ"
   (`t.joinPill`), **no price**. No chevron.

---

## 5. Kit mapping (`packages/ui/src/kit`) and what the feature builds

F30's `owns` has no `packages/ui` path: what the kit can't draw is built in `features/me` / `features/my-drops`.

### 5.1 H0 Me
| piece | kit | as-is? |
|---|---|---|
| header row | **AppHeader** (`title`, `bellHref`, `unread`, `balanceSantim`, `balanceHidden`, `topup`; the shell) | Yes. Kit: white 56 px bar, 48 px hit areas, a red count badge (board: dot), plus circle **mint** and only with `topup` (§2.17, rule 12). |
| avatar | **Avatar** (`nickname`, `size` sm 28 / md 32 / lg 40) | **No**: no 52 px size, initial 20 px; colour is hashed from the handle (board: mint). |
| own number | **MaskedPhone** | **No**: `shownMask` allows 3 national digits, so `+251 9•• ••• 142` (9,1,4,2) comes out as "Verified · number hidden". Render `Me.phoneMaskedOwn` as text (`lang="en" dir="ltr"`, nowrap, tabular). |
| edit ✎, stats tiles, profile card, verification line | none | Build. No pencil icon in the kit. |
| smart button | none (Button `primary`/`strong` are 56 px centred labels) | Build (two-line row, icon circle, chevron; mint / indigo / yellow?). |
| group + rows | **RowGroup** (`title`) + **RowLink** (`icon`, `title`, `sub`, `badge`, `href`, `Link`) | Yes for every chevron row: 60 px, 36 px tile r12 line-soft, 15/20 bold title, 13/18 text-3 sub, 18 px muted chevron, h2 13/18 bold text-3 with 4/8 margins. Gaps: card radius **16** (`rounded-v2-card`) vs board 20; the 20 px gap between groups is the screen's; `badge` is a slot (build the yellow and red count pills). |
| switch rows (alerts, phone, sound) | none in the kit; V1 `Switch` (`@drop/ui`, `label`, `description`, `checked`, `onChange`, `busy`) | V1 look (text-body, v1-secondary, 48 px, own row layout, no icon tile); RowLink can't hold a switch. Build a V2 switch row, or use V1 Switch inside the group. |
| Log out | Button `danger-text` (red text, 48 hit, no box) or `quiet` (white, ring, 48, indigo text) | **No**: board = 52 px white box, ring, red 15/700, icon. `className` is layout only. Build. |
| note, footer | none | Build (text; Terms/Privacy as external `https:` links per spec). |
| bottom nav | **BottomNav** `active="me"` | Yes (shell). |
| language sheet | **Sheet** (`open`, `onClose`, `title`, `thumbnail`, `children`, `footer`) | Mostly: overlay --c-overlay, r24 top, handle 40×4, padding 10/20/20, header margin 14 gap 12, 48 px close ×, focus trap, Escape/back. Gaps: title **H2 22/28** (board 19/24); **no sub-line slot** (as first child it sits 14 px under the header row); `thumbnail` is 52 px r14 on stage (board 40 px r12 indigo-tint globe). |
| language options | none (V1 `ToggleGroup` is a pill toggle) | Build the radiogroup (roving focus, arrows, `aria-checked`, disabled rows, check icon, Coming soon tag). |
| handle sheet (not drawn) | **Sheet** + **TextField** (`label`, `value`, `help`, `error`, `trailing`) + **Button** (`loading`, `busyLabel`) | Yes as parts. |
| loading / error / offline / failed save | **Skeleton** (`row`, `card`, `line`), **Banner** (`offline`, `error` + action), **ToastHost**/**Toast** | Yes (not on the boards). |

Icons the kit has (`kit/icons.tsx`, V1 `icons.tsx`): Trophy, Bell (path differs slightly), Wallet (other shape),
Clock, Drop, Plus, ArrowUp (= outbid), Check (path differs), Close, ChevronLeft/Right, User, Help (a "?" circle, not
the chat bubble). **Missing**: ticket, receipt, shield-check, globe, people, speaker, play, chat bubble, log-out,
pencil, arrow-left.

### 5.2 G2 My drops
| piece | kit | as-is? |
|---|---|---|
| back bar | **BackBar** (`title`, `backTo="/me/"`) | Yes; kit is a white sticky 56 px bar with chevron-left in a 48 px hit area (board: paper, 44, arrow-left 22). |
| tabs | none in the kit; V1 **Tabs** (`@drop/ui`: `label`, `items {id, label: ReactNode}`, `value`, `onChange`, `children`) | Behaviour yes (←/→ wrap, Home, End, roving tabindex, one tabpanel: AC7); look no: V1 track bg-surface #EEF1F6, V1 radius, 48 px, 15 px bold, selected white without shadow; the count pill can go in `label`. Buttons + `onChange` (→ `router.replace(?tab=)`), not links. |
| live card | **StatusPill** `kind="live"` (28 px, 13 px) | Pill yes (13 px per §2.2, vs board 24/12). Card, clock chip, outbid line, stats row: build. CTA: Button `primary` + `href` is 56/r18/16 px (board 48/r14/15). |
| upcoming rows, live join row | none (MiniDropCard is the fixed 216 px strip card; RowLink has no thumb/badges) | Build one row component for both. Thumbs: `safePhoto` for the URL. |
| finished cards | none | Build. Won: Button `primary` + `href` + `icon` (TrophyIcon). Lost/refund: Button `quiet` is white + ring 48 px (board paper fill, 40 px): build or accept. |
| empty | **EmptyState** (`icon`, `title`, `body`, `cta`, `secondary`) + Button `primary`/`link` with `href` | Partly: kit = 72 px circle line-soft, icon 32 text-3, title H3 20, body 15/22 text-2, actions mt 24, no white card; board = 64 px indigo-tint circle, icon 28 indigo, 18/24, 14/20 text-3, mt 16, inside a white r20 card. Practice link = Button `link` (48 hit vs board 36). |
| bottom nav | **BottomNav** `active="me"` | Yes. |

---

## 6. Ambiguities, and where the boards disagree with the handoff, design-spec §2 or the F30 spec

1. **Claim colour.** V2Me and V2MeStates draw the Claim smart button **mint** (same as Live); design-spec §2.17,
   handoff H0 and the F30 spec say **yellow-accented** (winners colour). The yellow treatment isn't drawn: bg #FFF6CC
   with #8A6A00 text? mint with a yellow icon circle? Same on G2: the won card's "Claim your prize" is mint with a
   trophy; handoff G2 says "yellow 'Claim your prize'".
2. **Phase-1 smart button.** The F30 spec says no button when priorities 1 and 2 are false; money-copy §7 (owner, 27
   Nov) approves `meSmartButton.demoLow` (→ Help & support) and `meSmartButton.find` (→ Drops) as phase-1 priorities 3
   and 4. Which wins? Neither is drawn: colour (indigo as Top up?), icon (plus doesn't fit "Find a drop"). Threshold:
   V2MeStates hard-codes "under ETB 10"; §2.13 forbids hard-coding 10; money-copy says "can't cover the next charge":
   of which drop (the cheapest open entry fee)?
3. **Account toggles.** Drop alerts, Show my phone and Sound effects are drawn as **chevron rows to the V1 Settings
   board** with status sub-lines ("On · in the app and by SMS", "Masked, e.g. +251 9•• ••• •42", "On"); the spec wants
   switches that PATCH `/me/preferences`. No V2 switch is drawn (placement, size, whether the sub-line stays). No copy
   for the off states ("Off"?). "by SMS": `newDropAlerts` is one boolean, `smsReminders` another; does phase 1 send
   SMS alerts? The phone example "•42": the user's own last 2 digits or a fixed sample?
4. **How it works** row → V2Story (sub "3 short stories") on the board; the spec says `/how-it-works`.
5. **Rows the spec hides that the board draws**: Play safe group (§2.10), Practice row and the empty state's practice
   link (until F35's `headingKey`), the Wallet title "Wallet & top up" and sub "· telebirr" (phase 1: "Wallet" has
   no `me.*` key; `common.nav.wallet` "Wallet"/"ዋሌት" exists). Transactions' sub still says "top-up" in phase 1.
6. **Stats.** "Win"/"ድል" is singular with value 1: no copy for 0 or 2+ wins. At ≈ 69 px of text, a balance like "ETB
   1,250" at 16/700 doesn't fit one line (nowrap). The "hide balance" preference: hide the tile's amount too?
7. **My wins row**: "1 prize to claim" + yellow "1" come from `pendingClaim` (one object, the oldest): no count for
   several, and no sub-line copy for none. **Notifications** sub is static; badge = `unreadNotifications`.
8. **Edit ✎** is named "Edit name"/"ስም ቀይር" though it edits the handle; it sits at the row's end, not "+ edit ✎"
   beside the handle (handoff). **No board draws the handle sheet** or its errors (HANDLE_TAKEN, TOO_SOON…).
9. **Avatar** 52 px in mint vs the kit's 40 px max and hashed palette; **own mask** needs the feature's own render
   (MaskedPhone rejects it, §5.1).
10. **Footer**: "DROP v0.2" is a literal (source of the version?); Terms and Privacy aren't links on the board.
11. **Log out** goes to V2Auth on the board; the spec: sign out, then `/welcome` (F33 adds `POST /auth/logout`).
12. **Language sheet**: sub-lines ("Amharic", "Afaan Oromo"…) are English in the Amharic board too; am is listed
    first in both locales; the close is a link to V2Me (spec: Back closes `?sheet=language`). Coming-soon names are
    #8C8BA8 (--c-muted, "not for body text"; ≈ 3.3:1 on white at 16/700, under 4.5:1): --c-disabled-text instead?
    The kit Sheet's 22 px title and missing sub slot vs the board's 19 px title + sub.
13. **Tab counts** (3 / 3, 0 / 0): `GET /me/drops` is cursor-paged (`items`, `nextCursor`) with no total, and
    `stats.dropsJoined` is all-time. Source of the counts, or drop them? Tabs are 40 px tall (target ≥ 48) and are
    links on the board.
14. **Live card states**: leading or zero-bid isn't drawn (spec: "Enter live drop"; no line copy for leading, none for
    "no bid yet"). All bids used (`bidsUsed = maxBids`, `nextFeeSantim` null): no copy, no CTA drawn. FINAL/LAST look
    of the clock chip isn't drawn. `MyDropRow` (with `mine.maxBids`, `leaderHandle`) is `x-implemented: false` (B22).
15. **Upcoming time line**: two formats ("Starts in 05:14:30 · tonight 8:00 PM", ticking under 24 h? and "Starts
    Saturday, 8:00 PM"); "tonight" lowercase in en, "ዛሬ" (today) in am; no keys; when does it switch? **"Reminder
    on"**: `MyDropRow` has no reminder field (Remind me is out, O21): show it from `preferences.smsReminders`, or drop
    it? Postponed rows aren't drawn.
16. **Finished copy**: chips "You won!", "Ended", "Cancelled · refunded" and the three result lines have no handoff
    key, and the lines carry amounts ("spent ETB 28", "came back: ETB 15") that aren't in money-copy.md (only
    `myDrops.spent`, `myDrops.seeTx`): they need the owner's approval (§2.18). The spec's cancelled line "Refunded ETB
    {refundedSantim} · See it in transactions" differs from the board's chip + line + "See it in transactions ›".
    **Claimed** and **no winner** cards aren't drawn (chip, line and button copy missing). "Ended" vs
    `common.statusEnded` "ENDED". The lost line names the winner ("Hana_08 won"): `leaderHandle` after the end?
17. **Dates**: "12 Nov" en vs "ኅዳር 3" am (the Ethiopian calendar), "Yesterday"/"ትላንት", "Mon"/"ሰኞ": which rule
    (today / yesterday / weekday within a week / date), and Ethiopian dates in Amharic everywhere?
18. **Empty state**: the "Join live" pill has **no price** (rule 7; `dropCard.joinLive` "Join live · ETB 10" exists);
    it opens the join sheet. With several live drops, which one (the board shows one)? An empty Finished tab (active
    drops but no finished) isn't drawn. en "in this drop" vs am "ተሳታፊ" (players) in the meta line.
19. **Kit vs board looks** to decide once (as F26a §7): RowGroup radius 16 vs 20; BackBar white vs paper; Button
    heights 56/48 vs the board's 48/52/40; EmptyState's own layout vs the board's card; StatusPill 28/13 vs 24/12.
