# DROP V2: money copy for the owner's approval

**What this is.** The one sheet the owner reviews for every line about money, entry fees and refunds (decisions
O26–O30, O42; design-spec v2 §2 item 18). Every line is drafted in English and Amharic. Lines we keep from the
handoff (`docs/handoff/i18n/`) or from today's app (`packages/i18n/src/messages/`) are quoted exactly, with sample
amounts turned into placeholders.

**How to approve.** Change a row's status from `pending` to `approved` (edit the text first if you want it worded
differently), then add a dated line under "Approvals" below saying what you approved or changed. **Pending lines
don't ship:** a key whose line is still `pending` stays out of `packages/i18n`, and the screen that needs it waits.

**Statuses:** `existing` = used as is · `pending` = new or changed, needs the owner's yes · `removed` = must not
ship, with the reason · `hidden` = kept in the code but not shown in phase 1 (behind `flags.saferPlay`,
`flags.topup` or `flags.telebirrLogin`).

**Placeholders** are ICU (`{entry}`, `{fee}`, `{nextFee}`, `{maxSpend}`, `{balance}`, `{spent}`, `{refund}`,
`{when}`…). Amounts come from the API in santim and are formatted as `ETB 1,250`. In this sheet `ETB {entry}` shows
where the amount goes; in the code the key takes the whole `formatEtb()` output (`Pay {entry} & join`, as today's
`join.payBtn` does). The words around it are what you approve. `{when}` is a formatted time such as `Fri 8:00 PM`.

**Amharic:** neutral forms, no gendered verbs about other people (01-product §5.7); the handoff's terms (ቢድ, ጨረታ,
መግቢያ ክፍያ, ቀሪ ሂሳብ). `TODO(am-review)` marks a line a native copywriter should check. Never used: bet, chance,
luck, jackpot, win big.

## Approvals
- **27 Nov 2026, the owner:** the LAST phase's label "Last call" / "የመጨረሻ ጥሪ" as written, no other wording
  (`liveRoom.phases.4`, and the kit's `common.phaseLast` from F24a). The longer lines that add a reset clause
  (`dropCard.phaseLast`, the phase line) stay pending for their own review.
- **27 Nov 2026, the owner:** Home's Get started lines as written: `home.gsDone` "{done} of {total} done" /
  "ከ{total} ደረጃዎች {done} ተጠናቋል" (the file's Amharic, confirmed), and `home.gs1` · `home.gs1s` (the Amharic still goes to the
  native review).
- **27 Nov 2026, the owner (F26):** `home.mOut` "Outbid · bid back ETB {fee}" / "ተበልጠዋል · መልሰው ይጫረቱ ETB {fee}";
  `dropCard.phaseLast` "Last call · resets to {time}" / "የመጨረሻ ጥሪ · ወደ {time}"; `dropCard.moved` and `dropCard.movedOpen` (ADR-F12;
  `moved`'s Amharic still goes to the native review). Get started keeps "1 of 1 done" while practice is hidden (F35 makes it 1 of 2).
- **27 Nov 2026, the owner (F27):** `join.consent`, `join.doneSub`, `join.moved` (Amharic to the native review) and
  `money.demoLow` as written, the file's Amharic confirmed. The live join sheet adds the max-spend row (rule 7, O38).
- **27 Nov 2026, the owner (F30):** `meSmartButton.demoLow` (opens Help & support), `meSmartButton.find` (opens
  the Drops tab), `me.walletSub`, `money.demo` (Amharic to the native review), `money.demoNote` (shown) and
  `me.verification`, the file's Amharic checked by machine.
- **27 Nov 2026, the owner (F28):** `liveRoom.checking`, `liveRoom.refused`, the LAST phase line and
  `liveRoom.demoLowBtn`, checked by machine. `liveRoom.hCheck` was asked again with the file's text and approved (checked by
  machine).
- **28 Nov 2026, the owner (F29):** `waitingRoom.c.4`, `waitingRoom.moved`, `resultStates.noBody`, `resultStates.payForItem` (Amharic to the native
  review), checked by machine.
- **28 Nov 2026, the owner (F30b):** My drops' won, lost, cancelled (the board's line) and no-winner chip lines, the
  upcoming section's label and the forfeited-win line (Amharic drafted by the lane, to the native review; checked by
  machine against what the owner saw). The no-bids cancelled line and the no-winner line wait for their Amharic.
- **28 Nov 2026, the owner (F32):** the inbox's outbid, refund and moved rows and the DROP_POSTPONED SMS (Amharic to
  the native review), checked by machine.
- **28 Nov 2026, the owner (F32):** `notifications.demo` "{amount} added to your balance" with the sub "Demo money", in F32's
  copy table (`docs/tasks/F32/copy.md`, generated from the branch's files); its Amharic goes to the native review.
- **28 Nov 2026, the owner (F31):** the share sheet's `share.when` "{when} · entry {entry}" and `share.msg` "Join me in the
  {product} drop {when}. Entry is {entry}." (the handoff's, Amharic from the handoff to the native review); Winners rows
  reuse `result.wonFor` with `winnerSpentSantim`, no new money line.
- **29 Nov 2026, the owner (F34):** `transactions.rowBid`, `transactions.rowRefund`, `transactions.filters`, `transactions.rowDemo`, checked by machine.
- **29 Nov 2026, the owner (F34a):** `transactions.rowBids` "Bids {range} · {product}" and `transactions.refundSub`
  ("cancelled · entry + {n} bids", plural) from the V2Wallet board, in F34's copy table (`docs/tasks/F34/copy.md`), checked by
  machine; Amharic to the native review.
- **29 Nov 2026, the owner (F30e):** Me's prize button and "My wins" row follow `Me.pendingClaim.status` with approved lines
  (am checked by machine) and the product name as the sub: UNCLAIMED "Claim your prize"; UNREACHABLE "We couldn't reach you"
  (`states.urTitle`), both with the "1 prize to claim" badge; DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED "Our team will
  call you" (`claimStatus.c2`); DELIVERY_AGREED, OUT_FOR_DELIVERY "Delivery arranged" (`claimStatus.c3`), no badge.
- **30 Nov 2026, the owner (F47, drop-backend B22e):** "Yes, use it": the SMS switch at sign-up (and Settings' switch, if
  any) says what it now covers: `auth.smsLabel` "SMS notices", `auth.smsSub` "A reminder before a drop you joined starts,
  and its result or any change to its time. Wins and money always come by SMS." Amharic drafted by the lane, to the
  native review.
- **30 Nov 2026, the owner (F48b):** "Yes, use minutes": a sign-in wait of a minute or more reads in minutes, never a
  clock ("በ1:00:00" read as a time of day: Ethiopian 1:00 is 7 am). `auth.phRateLimited` "Too many codes for now. Try
  again in {minutes, plural, one {# minute} other {# minutes}}.", `auth.otpLocked` "Too many wrong codes. Try again in
  {minutes, …}.", `auth.resendIn` "You can ask for a new code in {minutes, …}" (minutes rounded up); under a minute the
  live countdown stays ("0:45"). Amharic drafted by the lane, to the native review.
- **29 Nov 2026, the owner (F12c, free entry):** a free entry shows "Free" (`ነፃ`) wherever its fee shows, built by script
  from approved lines (checked by machine): Detail "Join · Free" (`home.joinFree`) and "Join live · Free"
  (`dropCard.joinLive` with `{entry}` → Free), "Joining is free" (`detail.rulesFree`), the cost card "Entry Free · bids …"
  (`dropDetail.costLine`), the join sheet's "Entry fee · Free" and its button "Join · Free" (not "Join drop · Free"), the
  toast "Joining is free. Tap Bid when you are ready.", the waiting room's and You're in's "Entry · Free"; the balance row
  and "Paid from your DROP balance" hidden when nothing is charged.
  Later: the result screen's free entry too: `resultStates.lostSummary` and `result.cardFoot` without their entry part
  (en and am cut by script), the winner's "Entry fee · Free".
- **29 Nov 2026, the owner (F36):** "You were outbid while away" (06-acceptance §9's new copy; en approved, am to the
  native review); Detail's signed-out button reuses `auth.phTitle` "Log in or sign up". No money line.
- **29 Nov 2026, the owner (F35, practice):** the handoff's practice lines as written, en and am (checked by machine
  against the handoff): `liveRoomEdgeCases.practiceBanner`, `prodSubPractice`, `bidPractice`, `practiceStatus`,
  `hintPractice`, `spendPractice` (its "10" → `{maxBids}` from `config.defaultDrop`, by script), `introTitle`,
  `introBody`, `introGo`; `resultStates.pBody`, `pRealEntry`, `pRealBids`, `pRealMax` (values from `config.defaultDrop`),
  `pReal`, `pAgain`; `practice.dReal` with the approved `howItWorks.costEntry`/`costBids`/`costMax` rows. New, en
  approved, am to the native review: the quiz's wrong tap "Not quite. Meron bid after them, so Meron's bid was the last
  one before 0:00." Stories: only "how" ships; its sample `story.saraBid` drops "· ETB 3" (`practice.w2` "Sara bids").
  The consent view sends `config.consent.currentVersion` (request 009) and keeps only V2's lines.
  Later the same day: a bot-won practice result, title "A bot won this one", body "A bot's bid was the last one when the
  clock hit zero. Bid after the bots to win." (en approved, am to the native review); a signed-out player shows as
  "You" · "እርስዎ" (the handoff's `liveRoom.you` without its brackets, checked by machine).
- **29 Nov 2026, the owner (F34c, I5 Help):** the F6Help board's five questions word for word, with only `{entry}` and
  `{max}` from `/config`'s `defaultDrop` in the first ("The {entry} entry fee and bid fees are what let us give the
  product to the winner. The most one drop can cost you is {max}."); a 6th "Lost your phone?" · "Report a problem and
  choose “My account”. Our team will log you out of every device." with its link; a 7th in phase 1 only, "How do I get
  more demo money?" · "Report a problem and choose “My balance”, or call us. The DROP team can add more."; Me's
  `me.logoutSub` (the handoff's) returns under Log out (F33). The report form, its categories (PAYMENT "My balance or a
  payment" in phase 1), "Sent", the row's sub-lines and the error lines as F34c's plan writes them. en approved; new am
  to the native review, the board's am pasted by script.
- **29 Nov 2026, the owner (F33, A2–A4):** the handoff's `auth.resendIn` ({time}), `auth.expiry` ({ttl}, {tries},
  {lock} from `/config`'s otp), `auth.cdHelpBad` ({triesLeft}) with the digit swapped by script in en and am (checked
  by machine), and `auth.nickHelp` cut to its first sentence (rule 9). New, en approved, am to the native review: the
  one-try form "You have 1 try left."; RATE_LIMITED "Too many codes for now. Try again in {time}."; OTP_LOCKED "Too
  many wrong codes. Try again in {time}."; SIGNUP_TOKEN_INVALID "That took too long. Enter your number again for a new
  code."; A4's old consent "The terms were updated. Tick the box again to accept them."; A4's switch "SMS reminders"
  with "A text before a drop you joined starts" (not the board's "Drop alerts by SMS"). No money line.
- **29 Nov 2026, the owner (F33a):** A1's phone button in phase 1 reads the handoff's `auth.phTitle` "Log in or sign up"
  (not `auth.otherNum`); A1 shows `auth.facts.1` and `auth.facts.2` only while `auth.facts.0` is pending (the facts' am
  checked by machine against the handoff); Me's Log out row is `me.logout` without the lost-phone note until Help
  (F34c); with `flags.otpLogin` and `flags.telebirrLogin` both off, A1 shows no way in and no new copy. No money line.
- **29 Nov 2026, the owner (F34b):** `howItWorks.s2b` with `{maxBids}` from the API (Amharic by script from the handoff,
  checked by machine); I2 names the latest published day: `fairness.experts` "For experts: the daily verification code",
  `fairness.dayTitle` "The hash of {date}", `fairness.codeNote` "…that day's bid logs…" (en approved, am to the native review).
- **29 Nov 2026, the owner (F34b):** I2's third winner step "A bid that arrives late is never charged." as the board writes it
  (en and am from F4Fairness, checked by machine).
- **29 Nov 2026, the owner (F34a review):** every `TEST_CREDIT` row reads `money.demo` "Demo money" (not `rowDemo`);
  phase 1's empty history reads `transactions.emptyBodyDemo` "Entry fees, bids and refunds will show up here." (Amharic
  derived by script from the existing line, to the native review); H1 shows `money.demoLow` on the same condition as Me's
  `meSmartButton.demoLow` (no new rule).
- **30 Nov 2026, the owner (F42, via the PM):** the singular of `myDrops.wonLine`, `lostLine`, `cancelledLine` and
  `forfeitLine`: en "1 bid" / "2 bids" (an ICU plural, the rows' words otherwise unchanged); am keeps the noun singular
  after any count, so only `cancelledLine`'s noun changes (to `lostLine`'s, copied by script; checked by machine), and
  the count takes the plural placeholder (am to the native review). `states.closedBody` takes its row's existing line
  (the States board's), shown only when the caller vouches that nothing was charged.

## 1. Join sheet (C2) and You're in (C4)

| key | en | am | status | note |
|---|---|---|---|---|
| `join.entry` | Entry fee | የመግቢያ ክፍያ | existing | row label; value `ETB {entry}` |
| `join.from` | From your balance | ከቀሪ ሂሳብዎ | existing | value `ETB {balance} → ETB {after}` |
| `join.during` | Bids during the drop | በጨረታው ጊዜ ቢዶች | existing | value `ETB {minBid}–{maxBid} · max ETB {maxSpend}` |
| `join.firstBid` | Your first bid | የመጀመሪያ ቢድዎ | existing | live mode; value `ETB {fee}` |
| `join.consent` | Entry fees aren't refunded, even if you don't bid. | የመግቢያ ክፍያዎች ባይጫረቱም እንኳ አይመለሱም። | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O27: the account-wide tick, no amount. TODO(am-review) |
| `join.notCharged` | You weren't charged. | TODO(am) | pending | the owner, 27 Nov 2026: left out of F27b for now; would follow a join refusal (FLAG_OFF, EXCLUDED, ENTRY_FEE_ACK_REQUIRED, INSUFFICIENT_FUNDS, JOIN_CLOSED while PAUSED, full). Needs the owner's wording and the Amharic from the native copywriter |
| `join.consentOnce` | (Asked only on your first join.) | (የሚጠየቀው በመጀመሪያ ሲቀላቀሉ ብቻ ነው።) | existing | under the tick |
| `join.liveWarn` | It's already running and can end before you bid. The entry fee isn't refunded. | ጨረታው እየተካሄደ ነው፤ ከመጫረትዎ በፊት ሊያልቅ ይችላል። የመግቢያ ክፍያው አይመለስም። | existing | red-tinted live warning (O3) |
| `join.pay` | Pay ETB {entry} & join | ETB {entry} ከፍዬ ልቀላቀል | existing | upcoming drop |
| `join.payLive` | Pay ETB {entry} & enter | ETB {entry} ከፍዬ ልግባ | existing | live drop, straight into the room |
| `join.footPay` | Paid from your DROP balance | ከDROP ቀሪ ሂሳብዎ ይከፈላል | existing | foot of both pay modes |
| `join.yourBal` · `join.need` | Your balance · You need | ቀሪ ሂሳብዎ · የሚያስፈልግዎ | existing | low mode rows; values `ETB {balance}`, `ETB {short}` |
| `join.errorBody` | We couldn't confirm that you joined. Try again — you can't be charged twice. | መቀላቀልዎን ማረጋገጥ አልቻልንም። እንደገና ይሞክሩ — ሁለት ጊዜ አይከፈልም። | existing | today's app; same key on retry (rule 5) |
| `states.closedBody` (States board) | This drop ended before you joined, so nothing was charged. | ይህ ጨረታ ከመቀላቀልዎ በፊት አልቋል፤ ምንም አልተከፈለም። | existing | from the reused `States` board; O31 late join refused under the lock |
| `join.paidL` · `join.balNow` | Entry paid · Balance now | መግቢያ ተከፍሏል · አሁን ያለዎት | existing | C4 rows; values `ETB {entry}`, `ETB {balance}` |
| `join.doneSub` | We'll text you 15 minutes before it starts. | ከመጀመሩ 15 ደቂቃ በፊት በSMS እናሳውቅዎታለን። | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O21 (C4 reminder line); only when drop alerts are on. Replaces "We'll remind you before it starts." TODO(am-review) |
| `join.consent` (handoff) | I understand the ETB 10 entry fee isn't refunded, even if I don't bid. | የETB 10 መግቢያ ክፍያው ባልጫረትም እንኳ እንደማይመለስ ተረድቻለሁ። | removed | carries an amount; replaced by the O27 tick above |
| `join.remindL` · `join.r15` · `join.r1` · `join.rSms` | We'll remind you · 15 min before · 1 min before · By SMS too | እናስታውስዎታለን · ከ15 ደቂቃ በፊት · ከ1 ደቂቃ በፊት · በSMS ደግሞ | removed | per-drop reminder chips: O21, one SMS 15 min before; chips come with push in phase 2 |
| `join.sms` (today's app) | Also remind me by SMS | በSMS ደግሞ አስታውሱኝ | removed | per-drop toggle, same reason (O21) |
| `join.stTitle` · `join.stEach` · `join.stMax` · `join.stBal` · `join.payStarter` | Join the starter drop · Each bid · 5 bids max · Most you can spend · Your balance is ETB 0. ETB 10 covers the entry and all 5 bids. · Top up ETB 10 & join | (handoff am, unchanged) | removed | starter mode: no starter drop (O2) |
| `join.limitL` · `join.limitV` · `join.limitOk` | Today's spending limit · ETB {spent} of {limit} used · Plenty left for this drop (max ETB {maxSpend}) | የዛሬ የወጪ ገደብ · ከ{limit} ETB {spent} ተጠቅመዋል · ለዚህ ጨረታ በቂ ቀሪ አለ (ቢበዛ ETB {maxSpend}) | hidden | limit meter: hidden in phase 1 (O20) |
| `join.lowTitle` · `join.pick` · `join.math` · `join.payLow` · `join.footLow` · `join.w1`–`join.wNote` | Top up to join · Top up with telebirr · the maths line · Top up ETB {amount} & join · You approve it in telebirr with your own PIN · C3 "Almost there…" steps | (handoff am, unchanged) | hidden | top-up mode and C3: hidden in phase 1 (`flags.topup` off, O30); phase 1 shows `money.demoLow` (§10) |

## 2. Detail: sticky bar, cost card, Bid prices sheet

| key | en | am | status | note |
|---|---|---|---|---|
| `common.balLabel` | Balance | ቀሪ ሂሳብ | existing | sticky bar left; value `ETB {balance}` |
| `dropDetail.join` · `dropCard.join` | Join · ETB {entry} | ይቀላቀሉ · ETB {entry} | existing | enough balance |
| `dropCard.joinLive` | Join live · ETB {entry} | ቀጥታውን ይቀላቀሉ · ETB {entry} | existing | live, not joined; note under it = `join.liveWarn` |
| `dropDetail.noteOk` | The entry fee is non-refundable | የመግቢያ ክፍያ አይመለስም | removed (the owner's MIX board, 7 Dec 2026, F90: no note under Join; the join sheet's `join.note` still says it before Pay) | was the note under the Join button |
| `dropDetail.noteIn` | Entry paid · starts {when} · we'll remind you | መግቢያ ተከፍሏል · {when} ይጀምራል · እናስታውስዎታለን | existing | already joined; drop "· we'll remind you" when drop alerts are off (O21) |
| `dropDetail.costTitle` | What it can cost you | ሊያስወጣዎት የሚችለው | moved (F90: `dropMore.costTitle`, the board's words, §14) | cost card |
| `dropDetail.costLine` | Entry ETB {entry} · bids ETB {minBid}–{maxBid} · max ETB {maxSpend} | መግቢያ ETB {entry} · ቢድ ETB {minBid}–{maxBid} · ቢበዛ ETB {maxSpend} | removed (F90: the cost card's three tiles, `dropMore.entry · eachBid · maxSpend`, §14) | "max ETB 168" is `maxSpendSantim`, never hard-coded |
| `bidPricesSheet.closes` | Starts {when} · the entry fee is non-refundable | {when} ይጀምራል · የመግቢያ ክፍያ አይመለስም | existing | |
| `bidPricesSheet.sheetSub` | Your 1st bid costs ETB {firstBid} and each next bid costs a little more. You can bid {maxBids} times at most, so this drop never costs you more than ETB {maxSpend}, entry included. | የመጀመሪያ ቢድዎ ETB {firstBid} ነው፤ ቀጣዮቹ ትንሽ ይጨምራሉ። ቢበዛ {maxBids} ጊዜ መጫረት ይችላሉ፤ ስለዚህ ይህ ጨረታ ከመግቢያው ጋር ከETB {maxSpend} በላይ አያስወጣዎትም። | existing | Bid prices sheet intro |
| `bidPricesSheet.colTotal` | You’ve spent | ያወጡት | existing | column includes the entry |
| `bidPricesSheet.sheetNote` | Not refunded unless the drop is cancelled. | ጨረታው ካልተሰረዘ በቀር አይመለስም። | existing | |
| `dropDetail.topJoin` · `dropDetail.noteLow` | Top up & join · You need ETB {short} more · pay with telebirr, then you join | ሞልቼ ልቀላቀል · ተጨማሪ ETB {short} ያስፈልግዎታል · በtelebirr ከፍለው ይቀላቀላሉ | hidden | low balance: hidden in phase 1 (`flags.topup`); phase 1 shows `money.demoLow` |
| `detail.postponed` (today's app) | This drop has been postponed. | ይህ ጨረታ ተራዝሟል። | removed | replaced by the "Moved to…" lines (§8, O6) |

## 3. Live room

| key | en | am | status | note |
|---|---|---|---|---|
| `liveRoom.toastT` · `liveRoom.toastB` | You're in. · Entry ETB {entry} paid. Tap Bid when you are ready. | ገብተዋል። · የETB {entry} መግቢያ ተከፍሏል። ሲዘጋጁ ይጫረቱን ይንኩ። | existing | live-join toast |
| `liveRoom.lJoined` | You're in. Your first bid is ETB {fee}. | ገብተዋል። የመጀመሪያ ቢድዎ ETB {fee} ነው። | existing | leader-block line |
| `liveRoom.bid` | Bid · ETB {fee} | ይጫረቱ · ETB {fee} | existing | handoff's `{price}` renamed `{fee}` |
| `liveRoom.back2` | Bid back · ETB {fee} | መልሰው ይጫረቱ · ETB {fee} | existing | |
| `liveRoom.hBid` | Then ETB {nextFee} · {maxBids} bids at most | ከዚያ ETB {nextFee} · ቢበዛ {maxBids} ቢድ | existing | hint under the first bid |
| `liveRoom.hBack` | Then ETB {nextFee} | ከዚያ ETB {nextFee} | existing | |
| `liveRoom.spend` | {left} of {maxBids} bids left · spent ETB {spent} of {maxSpend} | ከ{maxBids} ቢዶች {left} ቀርተዋል · ወጪ ETB {spent} ከ{maxSpend} | existing | spend line; spent includes the entry |
| `myDrops.spent` | Spent ETB {spent} of {maxSpend} | ወጪ ETB {spent} ከ{maxSpend} | existing | My drops live card |
| `liveRoom.loading` · `liveRoom.hLoad` | Placing bid… · Locked until we confirm, so you can't pay twice | ቢድ በማስገባት ላይ… · እስክናረጋግጥ ይቆለፋል፤ ሁለት ጊዜ አይከፈልም | existing | until `bid.decisionCeilingMs` + 1 s (O26) |
| `liveRoom.checking` | Still checking your bid… | ቢድዎን አሁንም እያረጋገጥን ነው… | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O26: after the ceiling; retries with the same key. TODO(am-review) |
| `liveRoom.hCheck` | Slow network. We're still checking, and this bid can't be charged twice. | ኔትወርኩ ቀርፋፋ ነው። አሁንም እያረጋገጥን ነው፤ ይህ ቢድ ሁለት ጊዜ አይከፈልም። | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O26: hint under "Still checking". TODO(am-review) |
| `liveRoom.refused` | Bid not placed. You weren't charged. | ቢዱ አልገባም። አልተከፈለዎትም። | approved (the owner, 27 Nov 2026) | O26: only after a definite refusal, never after a timeout; the reason line comes from the error code. Replaces today's `live.failedTitle` + `live.notCharged` pair |
| `live.unknownTitle` · `live.unknownBody` (today's app) | We couldn't confirm your bid. · If it went through, it shows in the latest bids. Tapping again can't charge you twice for it. | ቢድዎን ማረጋገጥ አልቻልንም። · ከገባ በቅርብ ቢዶች ውስጥ ይታያል። እንደገና መንካት ለእሱ ሁለት ጊዜ አያስከፍልዎትም። | existing | last fallback when "Still checking" runs out; it never says "not charged" (O26) |
| `liveRoomEdgeCases.placedTitle` · `placedBody` | Bid #{n} placed. · ETB {fee} · you're leading | ቢድ #{n} ገብቷል። · ETB {fee} · እየመሩ ነው | existing | only after `201` (rule 2) |
| `liveRoomEdgeCases.toastTitle` · `toastBody` | Too late. · The clock hit zero {seconds} s before your bid arrived. You weren't charged. | ዘግይቷል። · ሰዓቱ ቢድዎ ከመድረሱ {seconds} ሰከንድ በፊት ዜሮ ደርሷል። አልተከፈለዎትም። | existing | the "Too late" toast |
| `liveRoomEdgeCases.next` · `nextLast` | Next bid ETB {fee} · then ETB {nextFee} · Next bid ETB {fee} · your last one | ቀጣዩ ቢድ ETB {fee} · ከዚያ ETB {nextFee} · ቀጣዩ ቢድ ETB {fee} · የመጨረሻዎ | existing | |
| `liveRoomEdgeCases.allUsedStatus` | You've used all {maxBids} bids. Wait for the result. | {maxBids}ሩንም ቢዶች ተጠቅመዋል። ውጤቱን ይጠብቁ። | existing | am number suffix: use today's ICU form `live.allUsedStatus`. TODO(am-review) |
| `liveRoomEdgeCases.hintAll` | You've reached the ETB {maxSpend} max for this drop | የዚህ ጨረታ ከፍተኛው ETB {maxSpend} ደርሷል | existing | |
| `liveRoomEdgeCases.topupStatus` | Balance ETB {balance} · next bid ETB {fee} | ቀሪ ሂሳብ ETB {balance} · ቀጣዩ ቢድ ETB {fee} | existing | low balance, both phases |
| `liveRoomEdgeCases.offBanner` | Reconnecting… your bids are safe | እንደገና በመገናኘት ላይ… ቢዶችዎ ደህና ናቸው | existing | |
| `liveRoom.phases.4` | Last call | የመጨረሻ ጥሪ | approved (the owner, 27 Nov 2026) | O18: the LAST phase (0:10), red like Final. TODO(am-review): keep it clearly apart from Final "መጨረሻ" |
| phase line (`phases.4` + `liveRoom.resets`) | Last call · each bid puts the clock back to {time} | የመጨረሻ ጥሪ · እያንዳንዱ ቢድ ሰዓቱን ወደ {time} ይመልሳል | approved (the owner, 27 Nov 2026) | O18; `{time}` = 0:10 from the phase's `resetS`. The `phase.soon` banner reuses `live.phaseBanner` |
| `dropCard.phaseLast` | Last call · resets to {time} | የመጨረሻ ጥሪ · ወደ {time} | approved (the owner, 27 Nov 2026) | O18; card and lobby phase chip |
| `liveRoom.topup` · `liveRoom.hTop` · `liveRoom.lLow` · `liveRoomEdgeCases.topupBtn` · `quickTopup` · `hintTopup` | Top up ETB {amount} with telebirr · You come straight back here · Top up to bid back. Your next bid is ETB {fee}. · … | (handoff am, unchanged) | hidden | top-up in the room: hidden in phase 1 (`flags.topup`); phase 1 shows `liveRoom.demoLowBtn` (§10) |
| `liveRoomEdgeCases.dailyStatus` · `dailyBtn` · `dailyLink` · `today` | You've reached your daily limit (ETB {limit}) · Daily limit reached · See my limits · Today ETB {spent} of your ETB {limit} limit | (handoff am, unchanged) | hidden | near-limit and daily-limit states: hidden in phase 1 (O20). The handoff's `today` wrongly uses `{seconds}` for the amount |
| `liveRoomEdgeCases.sheetTitle` … `sheetNo` · today's `live.sheet*` | Before your first bid · Entry fee (paid) · 10 bids, at most · Most this drop can cost · … · Got it, bid ETB 2 | (handoff am, unchanged) | removed | no sheet in the live room (O38); costs are shown in the join sheet and the waiting room |
| (06-acceptance, slow network) | Bid not sent. Nothing was charged. | — | removed | a timeout doesn't prove the bid wasn't charged; "not charged" only after a definite refusal (O26) |
| `live.spectator` · `states.closedBody` (today's app) | Joining closed — watching live · Joining is closed. This drop has already started, so you can watch but can't join or bid. | (today's am, unchanged) | removed | no watching without paying, and joining stays open until the end (O3); `states.closedBody` takes the States board's line (§1) |

## 4. Waiting room (C5)

| key | en | am | status | note |
|---|---|---|---|---|
| `waitingRoom.c.0` | Entry paid · ETB {entry} | መግቢያ ተከፍሏል · ETB {entry} | existing | checklist item 1 |
| `waitingRoom.c.1` | Your ETB {balance} covers {covered} of your {maxBids} bids | ETB {balance}ዎ ከ{maxBids} ቢዶች {covered}ቱን ይሸፍናል | existing | amber when it covers fewer than all. TODO(am-review): suffixes after a placeholder (`ዎ`, `ቱን`) |
| `waitingRoom.c.2` | Your first bid is ETB {firstBid}, then a little more each time (up to ETB {maxBid}) | የመጀመሪያ ቢድዎ ETB {firstBid} ነው፤ ቀጣዮቹ ትንሽ ይጨምራሉ (እስከ ETB {maxBid}) | existing | |
| `waitingRoom.c.4` | Alerts on. We'll text you 15 minutes before it starts. | ማሳወቂያ በርቷል። ከመጀመሩ 15 ደቂቃ በፊት በSMS እናሳውቅዎታለን። | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | O21: replaces "We'll buzz you when it starts" (no push in phase 1). TODO(am-review) |
| `waitingRoom.topup` | Top up | ይሙሉ | hidden | the checklist's "Top up ›": hidden in phase 1; the amber item shows `money.demoLow` instead |

## 5. Result (G4) and My drops

| key | en | am | status | note |
|---|---|---|---|---|
| `resultStates.entryLabel` · `yourBids` · `youSpent` | Entry fee · Your bids · You spent | የመግቢያ ክፍያ · የእርስዎ ቢዶች · ያወጡት | existing | won rows; values `ETB {…}` |
| `resultStates.payForItem` | Extra to pay for the prize | ለሽልማቱ ተጨማሪ ክፍያ | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | value `ETB 0`. The handoff says "for the phone" (sample product); a generic word is needed. TODO(am-review) |
| `result.yoursSub` | {bids} bids · spent ETB {spent} · last bid {time} | {bids} ቢድ · ወጪ ETB {spent} · የመጨረሻ ቢድ {time} | existing | Your result card |
| `result.wonFor` · `result.cardFoot` | Won for · {bids} bids + ETB {entry} entry · {totalBids} bids from {people} people | ለማሸነፍ የወጣ · {bids} ቢድ + ETB {entry} መግቢያ · ከ{people} ሰዎች {totalBids} ቢዶች | existing | share card; value `ETB {spent}` |
| `resultStates.lostSummary` | ETB {entry} entry + {bids} bids (ETB {bidSpend}). {totalBids} bids in total. Every bid is in the public log. | የETB {entry} መግቢያ + {bids} ቢድ (ETB {bidSpend})። በአጠቃላይ {totalBids} ቢዶች ቀርበዋል። እያንዳንዱ ቢድ በግልፅ መዝገቡ ላይ አለ። | existing | |
| `resultStates.cancelTitle` | This drop was cancelled | ጨረታው ተሰርዟል | existing | |
| `resultStates.cancelBody` | It was cancelled because of a technical problem. ETB {refund} (entry + bids) is back in your balance. | ይህ ጨረታ በቴክኒክ ችግር ምክንያት ተሰርዟል። ETB {refund} (መግቢያ + ቢዶች) ወደ ቀሪ ሂሳብዎ ተመልሷል። | existing | the cancelled refund line, to the DROP balance. Use the reason sentence only when it's true; else today's `result.refunded` "{amount} is back in your balance." |
| `resultStates.refund` · `resultStates.balance` | Refunded · Balance now | ተመላሽ · አሁን ያለዎት ቀሪ ሂሳብ | existing | |
| `myDrops.seeTx` | See it in transactions | በግብይቶች ውስጥ ይመልከቱ | existing | cancelled row: "Refunded · See it in transactions" |
| `resultStates.noTitle` | No bids were placed | ምንም ቢድ አልቀረበም | existing | consider "No winner" / "አሸናፊ የለም" so the body doesn't repeat it |
| `resultStates.noBody` | No bids were placed, so there's no winner. Entry fees aren't refunded. | ምንም ቢድ ስላልቀረበ አሸናፊ የለም። የመግቢያ ክፍያዎች አይመለሱም። | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | O7: no refund when nobody bids. TODO(am-review) |
| `resultStates.noBody` (handoff) | So there's no winner. This product will drop again soon. | ስለዚህ አሸናፊ የለም። ይህ ዕቃ በቅርቡ እንደገና ይቀርባል። | removed | silent about the entry (O7); no decision says the product drops again |
| `resultStates.month` · `resultStates.limits` | This month: ETB {spent} spent · My limits | በዚህ ወር ETB {spent} አውጥተዋል · ገደቦቼ | hidden | safer play: hidden in phase 1 (O20) |
| `result.postponedTitle` · `result.postponedBody` (today's app) | This drop was postponed · It won't take place as planned. | ይህ ጨረታ ተራዝሟል · እንደታቀደው አይካሄድም። | removed | POSTPONED is no longer produced; the drop stays scheduled (O6) |
| `myDrops.wonLine` | Won with {bids, plural, one {# bid} other {# bids}} · spent ETB {spent} | በ{bids, plural, other {#}} ቢድ አሸንፈዋል · ወጪ ETB {spent} | approved (the owner, 30 Nov 2026, F42: the singular; am keeps TODO(am-review)) | F30b, V2MyDrops; `{spent}` includes the entry, from the API; Amharic drafted by the lane |
| `myDrops.lostLine` | {winner} won · you made {bids, plural, one {# bid} other {# bids}} · spent ETB {spent} | አሸናፊ፦ {winner} · {bids, plural, other {#}} ቢድ አድርገዋል · ወጪ ETB {spent} | approved (the owner, 30 Nov 2026, F42: the singular; am keeps TODO(am-review)) | F30b; Amharic drafted by the lane |
| `myDrops.cancelledChip` | Cancelled · refunded | ተሰርዟል · ተመልሷል | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | F30b |
| `myDrops.cancelledLine` | Entry and {bids, plural, one {# bid} other {# bids}} came back: ETB {refund} | መግቢያና {bids, plural, other {#}} ቢድ ተመልሰዋል፦ ETB {refund} | approved (the owner, 30 Nov 2026, F42: the singular; am keeps TODO(am-review)) | F30b, the board's line (the owner chose it over "Refunded ETB {refund}") |
| `myDrops.cancelledLineNoBids` | The entry came back: ETB {refund} | TODO(am) | pending | F30b: waits for the Amharic (the owner, 28 Nov 2026) |
| `myDrops.noWinnerChip` | No winner | አሸናፊ የለም | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | F30b |
| `myDrops.noWinnerLine` | No bids were placed · spent ETB {spent} | TODO(am) | pending | F30b: waits for the Amharic (the owner, 28 Nov 2026) |
| `myDrops.soonH` | Upcoming · entry paid | የሚመጡ · መግቢያ ተከፍሏል | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | F30b, the handoff's `myDrops.soonH` |
| `myDrops.forfeitLine` | You made {bids, plural, one {# bid} other {# bids}} · spent ETB {spent} | {bids, plural, other {#}} ቢድ አድርገዋል · ወጪ ETB {spent} | approved (the owner, 30 Nov 2026, F42: the singular; am keeps TODO(am-review)) | F30b: a won row on a FORFEITED drop: an Ended chip, no Claim, "See the result ›" |

## 6. Wallet (H1) and Transactions (H2)

| key | en | am | status | note |
|---|---|---|---|---|
| `wallet.entryRow` (today's app) | Entry fee · {product} | የመግቢያ ክፍያ · {product} | existing | transaction row |
| `transactions.rowBid` | Bid #{n} · {product} | ቢድ #{n} · {product} | approved (the owner, 29 Nov 2026) | handoff row text (H2) has no key or am; meta `{time} · DRP-{code}-B{nn}` |
| `transactions.rowRefund` | Refund · {product} | ተመላሽ · {product} | approved (the owner, 29 Nov 2026) | cancelled drops only, to the DROP balance (O1) |
| `transactions.filters` | All · Top-ups · Entry fees · Bids · Refunds | ሁሉም · መሙያዎች · መግቢያዎች · ቢዶች · ተመላሾች | approved (the owner, 29 Nov 2026; am keeps TODO(am-review)) | H2 chips; "Top-ups" hidden in phase 1. TODO(am-review) |
| `transactions.emptyBody` | Top-ups, entry fees, bids and refunds will show up here. | መሙያዎች፣ መግቢያዎች፣ ቢዶች እና ተመላሾች እዚህ ይታያሉ። | existing | phase 2 (`flags.topup` on) |
| `transactions.emptyBodyDemo` | Entry fees, bids and refunds will show up here. | መግቢያዎች፣ ቢዶች እና ተመላሾች እዚህ ይታያሉ። | approved (the owner, 29 Nov 2026; am is the existing line without "መሙያዎች፣", TODO(am-review)) | phase 1 (`flags.topup` off): H2's empty history. TODO(am-review) |
| `me.txSub` | Every top-up, entry fee, bid and refund | ሁሉም መሙያ፣ መግቢያ፣ ቢድ እና ተመላሽ | existing | Me row |
| `topup.note` (today's app) | Top-ups stay in your DROP balance for entry fees and bids. They can't be returned to telebirr. | የሞሉት ገንዘብ ለመግቢያ ክፍያና ለቢዶች በDROP ቀሪ ሂሳብዎ ውስጥ ይቆያል። ወደ telebirr መመለስ አይቻልም። | hidden | matches O1; returns with top-ups in phase 2 |
| `wallet.topupRow` (today's app) | Top-up · telebirr | ሙሌት · telebirr | hidden | phase 2. TODO(am-review): today's ሙሌት vs the handoff's መሙያ; pick one |
| `wallet.howMuch` … `wallet.pin` · `telebirrHandover.*` · `transactions.topup` · `transactions.missing` | How much to top up? · presets · Top up ETB {amount} with telebirr · Payment failed. You weren't charged. · A top-up shows here within 2 minutes. Still missing? | (handoff am, unchanged) | hidden | H1 presets, H1b and the top-up footer: hidden in phase 1 (`flags.topup`, O30) |
| `wallet.limitNote` · `wallet.myLimits` | Your daily limit is ETB {limit}. · My limits | የዕለት ገደብዎ ETB {limit} ነው። · ገደቦቼ | hidden | safer play: hidden in phase 1 (O20) |

## 7. Me smart button and Me rows

| key | en | am | status | note |
|---|---|---|---|---|
| `me.sBal` | Balance | ቀሪ ሂሳብ | existing | profile stat; value `ETB {balance}` |
| `meSmartButton.low` · `lowSub` | Top up · Balance ETB {balance} · not enough to join a drop | ይሙሉ · ቀሪ ሂሳብ ETB {balance} · ጨረታ ለመቀላቀል አይበቃም | pending | 03-flows §9 priority 3 (en only in the handoff); phase 2, hidden while `flags.topup` is off. TODO(am-review) |
| `meSmartButton.topup` · `topupSub` | Top up · Balance ETB {balance} · pay with telebirr | ይሙሉ · ቀሪ ሂሳብ ETB {balance} · በtelebirr ይክፈሉ | pending | priority 4; phase 2, hidden in phase 1 |
| `meSmartButton.demoLow` · `demoLowSub` | Demo balance used up · Ask the DROP team for more | የሙከራ ቀሪ ሂሳብ አልቋል · ተጨማሪ ለማግኘት የDROP ቡድንን ይጠይቁ | approved (the owner, 27 Nov 2026; opens Help & support) | O30, phase 1 priority 3. Owner: where it opens (Help & support?) |
| `meSmartButton.find` · `findSub` | Find a drop · Balance ETB {balance} · demo money | ጨረታ ይፈልጉ · ቀሪ ሂሳብ ETB {balance} · የሙከራ ገንዘብ | approved (the owner, 27 Nov 2026; opens the Drops tab) | O30, phase 1 priority 4 (no top-up to offer). Owner: confirm the action |
| `me.walletSub` (phase 1) | Balance ETB {balance} · demo money | ቀሪ ሂሳብ ETB {balance} · የሙከራ ገንዘብ | approved (the owner, 27 Nov 2026) | O30; the handoff's "· telebirr" is phase 2 |
| `me.wallet` · `me.walletSub` (handoff) | Wallet & top up · Balance ETB {balance} · telebirr | ዋሌት እና መሙያ · ቀሪ ሂሳብ ETB {balance} · telebirr | hidden | phase 2 |
| `me.gSafe` · `me.limits` · `me.limitsSub` · `me.reality` · `me.realitySub` | Play safe · My limits · Daily ETB {limit} · breaks · Reality check · A reminder every 30 minutes | (handoff am, unchanged) | hidden | "Play safe" group: hidden in phase 1 (O20) |

## 8. Postponed drop (O6, O28)

| key | en | am | status | note |
|---|---|---|---|---|
| `dropCard.moved` | Moved to {when} · your entry carries over and isn't refunded | ወደ {when} ተላልፏል · መግቢያዎ ለአዲሱ ሰዓት ይቆያል፤ አይመለስም | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O6; card and Detail sticky note (`dropDetail.noteMoved`, same text) for a joined player. TODO(am-review) |
| `dropCard.movedOpen` | Moved to {when} | ወደ {when} ተላልፏል | approved (the owner, 27 Nov 2026) | O6; card for someone who hasn't joined (no entry to mention) |
| `join.moved` | Moved from {from}. If it moves again, your entry carries over and isn't refunded. | ከ{from} ተላልፏል። እንደገና ቢተላለፍ መግቢያዎ ለአዲሱ ሰዓት ይቆያል፤ አይመለስም። | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O28: the join sheet on a postponed drop says it plainly. TODO(am-review) |
| `waitingRoom.moved` | This drop moved to {when}. Your entry carries over and isn't refunded, even if you can't make the new time. | ይህ ጨረታ ወደ {when} ተላልፏል። በአዲሱ ሰዓት መገኘት ባይችሉም መግቢያዎ ለአዲሱ ሰዓት ይቆያል፤ አይመለስም። | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | O6/O28: banner on WS `postponed`, above the new countdown. TODO(am-review) |
| `notifications.moved` · `movedSub` | {product} moved to {when} · Your entry carries over and isn't refunded | {product} ወደ {when} ተላልፏል · መግቢያዎ ለአዲሱ ሰዓት ይቆያል፤ አይመለስም | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | O6: inbox row (DROP_POSTPONED); opens the waiting room |
| SMS (DROP_POSTPONED) | DROP: {product} moved to {when}. Your entry carries over and isn't refunded. | DROP፦ {product} ወደ {when} ተላልፏል። መግቢያዎ ይቆያል፤ አይመለስም። | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | O6; sent by drop-backend (B25), wording approved here. Amharic SMS is 70 characters a segment. TODO(am-review) |
| `how.before.2` (today's app) | The entry fee isn't refunded, unless the drop is cancelled or postponed. | ጨረታው ካልተሰረዘ ወይም ካልተራዘመ በስተቀር የመግቢያ ክፍያ አይመለስም። | removed | wrong now: a postponed drop keeps the entry, no refund (O6) |

## 9. Notifications (H3) and SMS

| key | en | am | status | note |
|---|---|---|---|---|
| `notifications.outbid` | {handle} outbid you on {product} · Bid back · ETB {fee} | በ{product} ጨረታ በ{handle} ተበልጠዋል · መልሰው ይጫረቱ · ETB {fee} | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | 02-rules §14 (en only); am passive, no gendered verb about the other player. TODO(am-review) |
| `notifications.refund` | {product} drop was cancelled · ETB {refund} is back in your balance | የ{product} ጨረታ ተሰርዟል · ETB {refund} ወደ ቀሪ ሂሳብዎ ተመልሷል | approved (the owner, 28 Nov 2026; am keeps TODO(am-review)) | in-app + SMS; the handoff says "in your wallet", drafted as "balance" to match the result screen |
| `notifications.topup` | ETB {amount} added to your wallet · telebirr | ETB {amount} ወደ ዋሌትዎ ገብቷል · telebirr | pending | phase 2 only (no top-ups in phase 1) |
| `auth.smsLabel` | SMS notices | የSMS ማሳወቂያዎች | approved en (the owner, 30 Nov 2026); am to the native review | was "SMS reminders"; B22e: the switch covers the T−15 reminder and the result and cancel notices that aren't about money or a win TODO(am-review): drafted by F47 for the native review |
| `auth.smsSub` | A reminder before a drop you joined starts, and its result or any change to its time. Wins and money always come by SMS. | የተቀላቀሉት ጨረታ ከመጀመሩ በፊት ማስታወሻ፣ ውጤቱና የሰዓቱ ማንኛውም ለውጥ። የማሸነፍና የገንዘብ መልዕክቶች ሁልጊዜ በSMS ይመጣሉ። | approved en (the owner, 30 Nov 2026); am to the native review | was "A text before a drop you joined starts"; money and win notices go by SMS regardless (B22e) TODO(am-review): drafted by F47 for the native review |
| `auth.phRateLimited` | Too many codes for now. Try again in {minutes, plural, one {# minute} other {# minutes}}. | ለአሁን ብዙ ኮዶች ተጠይቀዋል። በ{minutes, plural, one {# ደቂቃ} other {# ደቂቃ}} ውስጥ እንደገና ይሞክሩ። | approved en (the owner, 30 Nov 2026, F48b); am to the native review | a wait of a minute or more, rounded up; under a minute `auth.phRateLimitedSeconds` keeps today's line with the countdown TODO(am-review): drafted by F48b for the native review |
| `auth.otpLocked` | Too many wrong codes. Try again in {minutes, plural, one {# minute} other {# minutes}}. | ብዙ የተሳሳቱ ኮዶች ገብተዋል። በ{minutes, plural, one {# ደቂቃ} other {# ደቂቃ}} ውስጥ እንደገና ይሞክሩ። | approved en (the owner, 30 Nov 2026, F48b); am to the native review | a wait of a minute or more, rounded up; under a minute `auth.otpLockedSeconds` keeps today's line with the countdown TODO(am-review): drafted by F48b for the native review |
| `auth.resendIn` | You can ask for a new code in {minutes, plural, one {# minute} other {# minutes}} | በ{minutes, plural, one {# ደቂቃ} other {# ደቂቃ}} ውስጥ አዲስ ኮድ መጠየቅ ይችላሉ | approved en (the owner, 30 Nov 2026, F48b); am to the native review | a wait of a minute or more, rounded up; under a minute `auth.resendInSeconds` keeps today's line with the countdown TODO(am-review): drafted by F48b for the native review |

The postpone inbox row and SMS are in §8.

## 10. Phase-1 demo money (O30)

| key | en | am | status | note |
|---|---|---|---|---|
| `money.demo` | Demo money | የሙከራ ገንዘብ | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O30: wallet balance label while `/config` says the money is demo. TODO(am-review) |
| `money.demoNote` | Demo money is for trying DROP. It isn't real money. | የሙከራ ገንዘብ DROPን ለመሞከር ብቻ ነው። እውነተኛ ገንዘብ አይደለም። | approved (the owner, 27 Nov 2026; shown) | O30, optional line under the wallet balance; drop it if you prefer |
| `money.demoLow` | Your demo balance is used up. Ask the DROP team for more. | የሙከራ ቀሪ ሂሳብዎ አልቋል። ተጨማሪ ለማግኘት የDROP ቡድንን ይጠይቁ። | approved (the owner, 27 Nov 2026) | O30: join low mode, live room, waiting room checklist, wallet. Shown when the balance can't cover the next charge, so "used up" may not be literal; alternative "is too low for this" |
| `liveRoom.demoLowBtn` | Not enough demo balance | በቂ የሙከራ ቀሪ ሂሳብ የለም | approved (the owner, 27 Nov 2026) | O30: the disabled bid button where phase 2 offers "Top up ETB {amount} with telebirr" |
| `transactions.rowDemo` | Demo money · added at sign-up | የሙከራ ገንዘብ · ሲመዘገቡ የተጨመረ | approved (the owner, 29 Nov 2026); not used | O30, B16a: replaced by `money.demo` "Demo money" on every `TEST_CREDIT` row, since the row can't tell sign-up from a later credit (the owner, 29 Nov 2026) |
| `me.verification` | Verified by SMS | በSMS የተረጋገጠ | approved (the owner, 27 Nov 2026) | O30: Me profile card and wallet; replaces "Verified with telebirr" in phase 1 |
| `me.verified` · `wallet.verified` (telebirr) | Verified with telebirr · Verified | በtelebirr የተረጋገጠ · የተረጋገጠ | hidden | phase 2 (`flags.telebirrLogin`) |

## 11. Welcome (A1) and Get started

| key | en | am | status | note |
|---|---|---|---|---|
| `auth.facts.0` | Join a drop from ETB {minEntry} | ከETB {minEntry} ጀምሮ ጨረታ ይቀላቀሉ | pending | O42: shows ETB 10. `{minEntry}` needs a source in `/config` (no hard-coded 10, rule 13) |
| `auth.facts.0` (handoff) | Join a drop from ETB 5 | ከETB 5 ጀምሮ ጨረታ ይቀላቀሉ | removed | ETB 5 was the starter entry (O2) |
| `home.gsDone` | {done} of {total} done | ከ{total} ደረጃዎች {done} ተጠናቋል | approved (the owner, 27 Nov 2026) | O42: 2 steps; step 2 (practice) shows from F35/V12 (O37) |
| `home.gs1` · `home.gs1s` | Signed in with your phone number · Your number is verified by SMS | በስልክ ቁጥርዎ ገብተዋል · ቁጥርዎ በSMS ተረጋግጧል | approved (the owner, 27 Nov 2026; am keeps TODO(am-review)) | O42/O30: phase-1 step 1 (the handoff's says telebirr). TODO(am-review) |
| `home.mOut` | Outbid · bid back ETB {fee} | ተበልጠዋል · መልሰው ይጫረቱ ETB {fee} | approved (the owner, 27 Nov 2026) | B1 Your drops, an outbid player's card; built from `liveRoom.back2`; `{fee}` is the next bid's fee from the API (rule 7) |
| `home.gs2` · `home.gs2s` | Try a free practice drop · 1 minute · nothing to pay | ነፃ የልምምድ ጨረታ ይሞክሩ · 1 ደቂቃ · ምንም አይከፈልም | existing | step 2 |
| `home.gs3` · `home.gs3s` | Join the starter drop · ETB 10 at most · win ETB 1,000 airtime | ጀማሪውን ጨረታ ይቀላቀሉ · ቢበዛ ETB 10 · ETB 1,000 የአየር ሰዓት ያሸንፉ | removed | starter step 3 (O2) |
| `home.stTag` · `stTitle` · `stE` · `stB` · `stM` · `stBody` · `stCta` | Starter · new players only · Your first drop: ETB 10 at most · Entry · Each bid · Most you spend · … · Join starter · ETB 5 | (handoff am, unchanged) | removed | starter card on Home (O2) |
| `starter.*` (B4) · `practice.dLive` | the starter page (cta "Top up ETB 10 & join", note, rules 0–5) · Try the starter drop · ETB 10 at most | (handoff am, unchanged) | removed | starter page and practice link (O2) |

## 12. How it works and the Drops tab

| key | en | am | status | note |
|---|---|---|---|---|
| `drops.sub` | Pay ETB {entry} to join a drop, before it starts or while it is live. The last bid before 0:00 wins. | ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ ETB {entry} ከፍለው ይቀላቀሉ። ከ0:00 በፊት የመጨረሻው ቢድ ያሸንፋል። | existing | |
| `howItWorks.s1` · `howItWorks.s1b` (replaced by §16, F101) | Pay ETB {entry} to join · Join before a drop starts or while it is live. Watching needs a paid entry too, and the fee is non-refundable. | ETB {entry} ከፍለው ይቀላቀሉ · ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ ይቀላቀሉ። ለመመልከትም መግቢያ ያስፈልጋል፤ ክፍያው አይመለስም። | existing | |
| `howItWorks.costEntry` · `costBids` · `costMax` | Entry fee · All {maxBids} bids · Most a drop can cost you (`costMax` now only the practice tour's; How it works shows §16's `costMaxThis`) | የመግቢያ ክፍያ · {maxBids}ሩም ቢዶች · አንድ ጨረታ ቢበዛ የሚያስወጣዎት | existing | cost box; values from the API |
| `howItWorks.s2b` (replaced by §16, F101) | Each bid costs a little more than your last. Max {maxBids} bids (ETB): | እያንዳንዱ ቢድ ከቀዳሚው ትንሽ ይጨምራል። ቢበዛ {maxBids} ቢድ (ETB)፦ | approved (the owner, 29 Nov 2026; the handoff's line with "10" → `{maxBids}` by script, checked by machine) | I1 ladder caption; `{maxBids}` = `ladderSantim.length` |
| `fairness.experts` · `fairness.dayTitle` · `fairness.codeNote` | For experts: the daily verification code · The hash of {date} · A SHA-256 fingerprint of that day's bid logs. If a log is changed later, the code won't match. | (drafted for the native review) · የ{date} ሃሽ · (drafted for the native review) | approved en (the owner, 29 Nov 2026); `dayTitle` am existing; the rest TODO(am-review) | I2: the latest published day (Addis, yesterday from 00:05), named; never "today's" (the contract publishes a day once it is over) |
| `fairness` winner step 3 | A bid that arrives late is never charged. | ዘግይቶ የደረሰ ቢድ አይከፈልበትም። | approved (the owner, 29 Nov 2026; the F4Fairness board's line, copied by script, checked by machine; am to the native review) | I2 "How the winner is decided"; true under the contract (409 TOO_LATE: rejected, never charged) |
| `howItWorks.refund` | Fees aren't refunded, but if a drop is cancelled you get every birr back. | ክፍያዎች አይመለሱም፤ ጨረታ ከተሰረዘ ግን ሙሉ ገንዘብዎ ይመለሳል። | existing | true under O6/O7: cancelled is the only refund, to the DROP balance |

## 13. Parked: safer play (O20, O1)

| key | en | am | status | note |
|---|---|---|---|---|
| `limits.selfExcludeBalance` | Your balance stays in DROP and is yours again when the exclusion ends. | ቀሪ ሂሳብዎ በDROP ውስጥ ይቆያል፤ ማግለሉ ሲያበቃ መልሰው ሊጠቀሙበት ይችላሉ። | pending | O1 + O20: parked until safer play returns (P5), drafted now. "Is yours again" can read as if it isn't yours meanwhile; the am says "you can use it again". TODO(am-review) |
| `limits.selfExcludeBalance` (handoff) | Your balance (ETB 85) goes back to telebirr. | ቀሪ ሂሳብዎ (ETB 85) ወደ telebirr ይመለሳል። | removed | no refund to telebirr, ever (O1) |
| 02-rules §9 withdraw line | Your balance goes back to telebirr | — | removed | same (O1); account closure is a finance case outside DROP |
| `limits.*` · `realityCheck.*` (F5, F7) | My limits screen, breaks, self-exclusion sheet, reality check | (handoff am, unchanged) | hidden | hidden in phase 1 (O20); V11 waits for P5 |

## 14. The MIX drop page (F90)

The owner's own board ("Mix · drop, upcoming (signed in)" and "Mix · business kit, upcoming (signed in)", 7 Dec 2026):
its money lines as drawn, en and am copied from the design file by script (never retyped). `TODO(am-review)` still applies to
the board's Amharic, as to every new line.

| key | en | am | status | note |
|---|---|---|---|---|
| `dropMore.costTitle · entry · eachBid · maxSpend` | What it can cost you · Entry · Each bid · Max spend | ምን ያህል ሊያስወጣዎት ይችላል · መግቢያ · እያንዳንዱ ቢድ · ከፍተኛ ወጪ | approved (the owner's board, 7 Dec 2026; copied by script) | cost card; values from the API (`entryFeeSantim`, the ladder's least–most, `maxSpendSantim`); a free entry shows `dropDetail.free` |
| `dropMore.covers` | Your {balance} covers the entry + {bids, plural, one {# bid} other {# bids}} | ያለዎት {balance} መግቢያውን + {bids, plural, other {#}} ቢዶችን ይሸፍናል | approved (the owner's board, 7 Dec 2026; copied by script) | the balance line: only when the bar offers Join and the balance pays the entry and at least one bid (plan D1); `{bids}` from core-ts readiness on the drop's ladder |
| `dropDetail.bidsFrom` | then bids from {fee} | ከዚያ ቢዶች ከ{fee} | approved (the owner's board, 7 Dec 2026; copied by script) | under Join / Join live on the bar; `{fee}` = the ladder's least fee |
| `dropMore.step1 · step2` | Pay {entry} to join, before it starts or while it's live. · Every bid puts the clock back. Bids cost a little more each time: {fees}… | ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ {entry} ከፍለው ይቀላቀሉ። · እያንዳንዱ ቢድ ሰዓቱን ይመልሳል። ቢዶች በየጊዜው ትንሽ ከፍ ይላሉ፦ {fees}… | approved (the owner's board, 7 Dec 2026; copied by script) | How to win; `{entry}` the drop's entry (a free entry shows `dropMore.noteFree` instead), `{fees}` the first three different fees of its ladder |
| `dropMore.noteFree` | Joining is free | መቀላቀል ነፃ ነው | existing (`dropDetail.noteFree`'s words, moved by F90; not on the board) | How to win step 1 on a free entry |
| `dropMore.kitTotal` | Total value | ጠቅላላ ዋጋ | approved (the owner's board, 7 Dec 2026; copied by script) | the kit's worth line, `referencePriceSantim` |
| `dropMore.fairCancel · fairCancelSub` | Cancelled drop? · Everyone gets every birr back. | ጨረታው ከተሰረዘ? · ለሁሉም ሰው ገንዘቡ በሙሉ ይመለሳል። | approved (the owner's board, 7 Dec 2026; copied by script) | Fair play; true under the contract (a cancelled drop refunds every entry and bid fee) and the approved `howItWorks.refund` |

## 15. The Drops tab, Version B (F92)

The owner's own board ("Final · Version B · signed in", 7 Dec 2026): its one money line as drawn, en and am copied from the
design file by script (never retyped). `TODO(am-review)` still applies to the board's Amharic, as to every new line.

| key | en | am | status | note |
|---|---|---|---|---|
| `drops.trust` | Every drop: {entry} to join, max {max} in total. | በሁሉም ጨረታ፦ መግቢያ {entry}፣ ጠቅላላ ቢበዛ {max}። | approved (the owner's board, 7 Dec 2026; copied by script) | the trust line under the chips; `{entry}` and `{max}` from `/config` `defaultDrop` (`entryFeeSantim`, `maxSpendSantim`); shown only when every drop in view is on those terms, the fee above 0 (the owner, 7 Dec: "Hide it then"); each card keeps its own price |
| `dropCard.join · joinLive · inSoon`, `home.joinFree · backLive` | (existing) | (existing) | existing | the big cards' buttons, each drop's own `entryFeeSantim` |
| `home.wonFor` | Won for | (existing) | existing | read out before Just ended's amount (`winnerSpentSantim`, the server's, entry included), shown bare as the board draws it |

## 16. How it works and Fairness, the new mix (F101)

The owner's boards ("Final · How it works / Fairness (new mix)" and their desktop boards, 9 Dec 2026): their money and
claim lines as drawn, en and am copied from the design file by script (never retyped; the board's figures replaced by
placeholders). `TODO(am-review)` still applies to the board's Amharic, as to every new line. `fairness.pledgeBody`,
`howItWorks.refund` and `costEntry` / `costBids` are the approved lines above, unchanged.

| key | en | am | status | note |
|---|---|---|---|---|
| `howItWorks.s1` · `s1b` | Pay the entry fee to join · Join before a drop starts or while it is live. The fee depends on the product (for example {entry} for a phone) and you see it before you join. Watching needs a paid entry too, and the fee is non-refundable. | የመግቢያ ክፍያ ከፍለው ይቀላቀሉ · ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ ይቀላቀሉ። ክፍያው እንደ ዕቃው ይለያያል (ለምሳሌ ለስልክ {entry})፤ ከመቀላቀልዎ በፊት ያዩታል። ለመመልከትም መግቢያ ያስፈልጋል፤ ክፍያው አይመለስም። | approved (the owner's board, 9 Dec 2026; copied by script) | step 1; `{entry}` = `defaultDrop.entryFeeSantim` |
| `howItWorks.s2b` | Each bid costs a little more than your last, up to {maxBids, plural, one {# bid} other {# bids}}. Bid prices depend on the product too. Example for a phone (ETB): | እያንዳንዱ ቢድ ከቀዳሚው ትንሽ ይጨምራል፤ እስከ {maxBids, plural, other {#}} ቢድ። የቢድ ዋጋም እንደ ዕቃው ይለያያል። ለስልክ ምሳሌ (ETB)፦ | approved (the owner's board, 9 Dec 2026; copied by script) | step 2 over the chips; `{maxBids}` = `ladderSantim.length` ("at most N bids") |
| `howItWorks.costT` · `costTag` | What a drop can cost you · Example: a phone drop | አንድ ጨረታ የሚያስወጣዎት · ምሳሌ፦ የስልክ ጨረታ | approved (the owner's board, 9 Dec 2026; copied by script) | the cost card's title and its "Example" tag |
| `howItWorks.costSub` | Every drop has its own entry fee, bid prices and maximum, shown on the drop's page before you join. In this phone drop: entry {entry}, then each bid adds a little. Even after all {maxBids} bids you stop at {max}. | እያንዳንዱ ጨረታ የራሱ የመግቢያ ክፍያ፣ የቢድ ዋጋና ከፍተኛ ወጪ አለው፤ ከመቀላቀልዎ በፊት በጨረታው ገጽ ላይ ያዩታል። በዚህ የስልክ ጨረታ፦ መግቢያ {entry}፣ ከዚያ እያንዳንዱ ቢድ ትንሽ ይጨምራል፤ {maxBids}ሩንም ቢዶች ቢጠቀሙ እንኳ {max} ላይ ይቆማሉ። | approved (the owner's board, 9 Dec 2026; copied by script) | `{entry}`, `{maxBids}`, `{max}` = `maxSpendSantim` (the server's, plan D10) |
| `howItWorks.costEntry` · `costBids` · `costMaxThis` | Entry fee · All {maxBids} bids · Most this drop can cost you | የመግቢያ ክፍያ · {maxBids}ሩም ቢዶች · ይህ ጨረታ ቢበዛ የሚያስወጣዎት | existing (costEntry, costBids); `costMaxThis` the board's | the numbers box; values from `defaultDrop` (entry, the ladder's total, `maxSpendSantim`) |
| `howItWorks.srEntry` · `srBid` | Entry: {total} · Bid {n}: {fee}. Spent so far: {total}. | መግቢያ፦ {total} · ቢድ {n}፦ {fee}። እስካሁን ያወጡት፦ {total}። | approved (the owner's board, 9 Dec 2026; copied by script) | the chart's screen-reader list |
| `howItWorks.practiceT` · `practiceB` | Try it free first · A 1-minute practice round with pretend money. Nothing to pay. | መጀመሪያ በነፃ ይሞክሩ · በምናባዊ ገንዘብ የ1 ደቂቃ ልምምድ። ምንም አይከፍሉም። | approved (the owner's board, 9 Dec 2026; copied by script) | the practice card: true (practice is client-only, pretend money) |
| `fairness.logCancelled` | cancelled · all refunded | ተሰርዟል · ሁሉም ተመልሷል | approved (the owner's board, 9 Dec 2026; copied by script) | a CANCELLED row of the 3 latest results (every entry and bid goes back, O6/O7) |
| `fairness.rules.cap.k` · `rules.cap.v` | A cap on what you spend · Every drop has a maximum you can spend, shown before you join (for example {max} for a phone). You can't go past it. | የወጪ ገደብ · እያንዳንዱ ጨረታ ከመቀላቀልዎ በፊት የሚታይ ከፍተኛ ወጪ አለው (ለምሳሌ ለስልክ {max})። ከዚያ ማለፍ አይችሉም። | approved (the owner's board, 9 Dec 2026; copied by script) | `{max}` = `defaultDrop.maxSpendSantim` |
| `fairness.rules.limits.k` · `rules.limits.v` | Limits you control · Set a daily spend limit or take a break from your account. | እርስዎ የሚቆጣጠሩት ገደብ · የቀን የወጪ ገደብ ያስቀምጡ ወይም ከመለያዎ እረፍት ይውሰዱ። | approved (the owner's board, 9 Dec 2026; copied by script) | shown only with `flags.saferPlay` (design-spec §2.10; off in phase 1) |
| `fairness.rules.cancelled.k` · `rules.cancelled.v` | Cancelled drop? · Everyone gets every birr back to their DROP wallet. | ጨረታው ከተሰረዘ? · ለሁሉም ሰው እያንዳንዱ ብር ወደ DROP ዋሌቱ ይመለሳል። | approved (the owner's board, 9 Dec 2026; copied by script) | true under O1/O6: to the DROP wallet, never back to telebirr |

## 17. The Winner page (F103)

The owner's Winner detail boards (phone and desktop, 9 Dec 2026): the page's money lines, en and am copied from the
message files by script. `TODO(am-review)` applies as to every new line. The tiles' amounts are the server's
(`referencePriceSantim`, `winnerSpentSantim`), each row's fee the drop's `ladderSantim[bidNumber − 1]`; all through
`formatEtb`.

| key | en | am | status | note |
|---|---|---|---|---|
| `winner.spentTile` | {handle} spent | {handle} ያወጣው | the owner's board (Winner detail, 9 Dec 2026; am with the generic ending, plan D3) | the gold tile's label over the server's `winnerSpentSantim` |
| `winner.spentNote` | {entry} entry + {bids, plural, one {# bid} other {# bids}} ({fees}) | {entry} መግቢያ + {bids, plural, one {# ቢድ} other {# ቢዶች}} ({fees}) | the owner's board (Winner detail, 9 Dec 2026; copied by script) | shown only when `entryFeeSantim` + the first `winnerBidsUsed` ladder fees equal the server's spend (plan D5); `{fees}` joined with `winner.feeSep` |
| `winner.cancelled` | Cancelled · all refunded | ተሰርዟል · ሁሉም ተመልሷል | approved: `fairness.logCancelled` capitalised (the owner's board, 9 Dec 2026) | a cancelled drop's card instead of the winner; the spec's "everyone refunded" is an ask (plan D3) |

## 18. Winners on desktop: the stats row (F100b)

The owner's desktop Winners board (8 Dec 2026; "From 10 winners", "Awarded + delivered only"): the two money labels of
the stats row, en and am copied from the board by script. Each label sits under its amount (`formatEtb`, the server's
figure, contract 0.13.46); the row shows only when the first page's `stats` isn't null. `TODO(am-review)` applies.

| key | en | am | status | note |
|---|---|---|---|---|
| `winners.desk.stats.value` | in prizes | የሽልማት ዋጋ | the owner's board (Desktop · Winners, 8 Dec 2026; copied by script) | the server's `stats.totalPrizeValueSantim` (AWARDED + FULFILLED, null prices left out) |
| `winners.desk.stats.avg` | average spent by a winner | አንድ አሸናፊ በአማካይ ያወጣው | the owner's board (Desktop · Winners, 8 Dec 2026; copied by script) | the server's `stats.averageSpentSantim` (the mean `winnerSpentSantim`, entry included) |

## 19. The live room on desktop (F106)

The owner's Desktop row 4 boards (outbid, leading, final phase): the action column's money lines, en and am copied from
the message files by script. Every figure is the server's (`you`, the snapshot) through `formatEtb`; nothing is summed
on the page. The ladder grid's amounts are the snapshot's `ladderSantim` without "ETB" (the phone's spend line's way).
`TODO(am-review)` applies.

| key | en | am | status | note |
|---|---|---|---|---|
| `liveRoomEdgeCases.nth` | Your {n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} bid of {maxBids} | ከ{maxBids} ቢዶች {n, selectordinal, other {#ኛው}} | the owner's board (Desktop · Live room, 10 Dec 2026; copied by script) | the bid button's second line while outbid or before the first bid: `nextBidNumber` and the drop's most bids (the server's); the first line is the approved `live.bid` with `nextFeeSantim` (plan D6) |
| `liveRoomEdgeCases.leadNext` | Next bid: {fee}, only if someone bids | ቀጣዩ ቢድ፦ {fee}፣ ሌላ ሰው ከጫረተ ብቻ | the owner's board (Desktop · Live room, 10 Dec 2026; copied by script) | the bid button's second line while leading: the server's `you.nextFeeSantim` through `formatEtb`; nothing when it is null (plan D10) |
| `liveRoomEdgeCases.spentL` | Spent | ያወጡት | the owner's board (Desktop · Live room, 10 Dec 2026; copied by script) | the Spent tile's label over the server's `you.spentSantim` (entry included), through `formatEtb` |
| `liveRoomEdgeCases.of` | of {max} | ከ{max} | the owner's board (Desktop · Live room, 10 Dec 2026; copied by script) | under Spent: the snapshot's `maxSpendSantim` (the most this drop can cost, rule 7), through `formatEtb` |
| `liveRoomEdgeCases.charge` | Each bid is charged right away and can't be undone. | እያንዳንዱ ቢድ ወዲያውኑ ይከፈላል፤ መመለስ አይቻልም። | the owner's board (Desktop · Live room, 10 Dec 2026; copied by script) | the action column's note under the ladder, with the lock icon |
