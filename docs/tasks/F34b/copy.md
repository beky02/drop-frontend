# F34b's copy: How it works, Fairness, and the owner's F34a answers

Generated from the sources named in each row (`f34b-copy.py`, `f34b-wallet-copy.py`): no Amharic is retyped. Every row
is approved or existing; the two Amharic drafts keep TODO(am-review) for the native review. `{entry}` and the cost box
take `formatEtb()`; `{maxBids}` is `defaultDrop.ladderSantim.length`.

## The owner's answers (29 Nov 2026; money-copy.md)
1. `howItWorks.s2b` with `{maxBids}`: approved.
2. I2 names the latest published day: `fairness.experts`, `fairness.dayTitle`, `fairness.codeNote` en approved; the am
   of `experts` and `codeNote` drafted, TODO(am-review).
3. I2's third winner step "A bid that arrives late is never charged." as the board writes it: approved.
4. F34a's questions 3–5: every `TEST_CREDIT` row reads `money.demo`; phase 1's empty history reads
   `transactions.emptyBodyDemo`; H1 shows `money.demoLow` on Me's `meSmartButton.demoLow` rule.

| key | en | am | source |
|---|---|---|---|
| `howItWorks.title` | How it works | እንዴት ይሰራል | handoff i18n (as written) |
| `howItWorks.s1` | Pay {entry} to join | {entry} ከፍለው ይቀላቀሉ | money-copy.md §12, existing (`{entry}`) |
| `howItWorks.s1b` | Join before a drop starts or while it is live. Watching needs a paid entry too, and the fee is non-refundable. | ጨረታው ከመጀመሩ በፊት ወይም በቀጥታ ላይ እያለ ይቀላቀሉ። ለመመልከትም መግቢያ ያስፈልጋል፤ ክፍያው አይመለስም። | money-copy.md §12, existing |
| `howItWorks.s2` | Tap Bid to restart the clock | ሰዓቱን ለማስጀመር "ይጫረቱ"ን ይንኩ | handoff i18n (as written) |
| `howItWorks.s2b` | Each bid costs a little more than your last. Max {maxBids} bids (ETB): | እያንዳንዱ ቢድ ከቀዳሚው ትንሽ ይጨምራል። ቢበዛ {maxBids} ቢድ (ETB)፦ | approved (the owner, 29 Nov 2026; money-copy.md): the handoff's, its "10" → `{maxBids}` (`ladderSantim.length`, rule 13) |
| `howItWorks.s3` | The clock gets shorter | ሰዓቱ እያጠረ ይሄዳል | handoff i18n (as written) |
| `howItWorks.s3b` | Each bid resets the clock. As the drop goes on, it resets to less time: | እያንዳንዱ ቢድ ሰዓቱን ያስጀምራል። ጨረታው ሲቀጥል ሰዓቱ ያጥራል፦ | handoff i18n (as written) |
| `howItWorks.s4` | Last bid takes it home | የመጨረሻው ቢድ ይወስደዋል | handoff i18n (as written) |
| `howItWorks.s4b` | When the clock hits zero, the last bidder wins the product. Our team calls you to deliver it. | ሰዓቱ ዜሮ ሲደርስ የመጨረሻው ተጫራች ዕቃውን ያሸንፋል። ለማድረስ ቡድናችን ይደውልልዎታል። | handoff i18n (as written) |
| `howItWorks.costEntry` | Entry fee | የመግቢያ ክፍያ | money-copy.md §12, existing |
| `howItWorks.costBids` | All {maxBids} bids | {maxBids}ሩም ቢዶች | money-copy.md §12, existing (`{maxBids}`) |
| `howItWorks.costMax` | Most a drop can cost you | አንድ ጨረታ ቢበዛ የሚያስወጣዎት | money-copy.md §12, existing |
| `howItWorks.refund` | Fees aren't refunded, but if a drop is cancelled you get every birr back. | ክፍያዎች አይመለሱም፤ ጨረታ ከተሰረዘ ግን ሙሉ ገንዘብዎ ይመለሳል። | money-copy.md §12, existing |
| `howItWorks.practice` | Try a practice drop | የልምምድ ጨረታ ይሞክሩ | handoff i18n (as written); shown once `/practice` is built (F35) |
| `fairness.title` | Fairness | ፍትሃዊነት | V1's line, kept (existing) (the handoff's is the same) |
| `fairness.pledge` | No house bidding | ቤቱ አይጫረትም | handoff i18n (as written) (a string now: BACKLOG's row) |
| `fairness.pledgeBody` | DROP and its staff never bid in our own drops. No bots in real drops. | DROP እና ሰራተኞቹ በራሳችን ጨረታዎች ፈፅሞ አይጫረቱም። በእውነተኛ ጨረታዎች ቦት የለም። | handoff i18n (as written) |
| `fairness.howTitle` | How the winner is decided | አሸናፊው እንዴት ይወሰናል | handoff i18n (as written) |
| `fairness.how.0` | Our server keeps the clock, not your phone. | ሰዓቱን የሚቆጥረው የእኛ አገልጋይ ነው፣ ስልክዎ አይደለም። | the F4Fairness board (as written) |
| `fairness.how.1` | The last bid that reaches us before zero wins. | ሰዓቱ ዜሮ ከመድረሱ በፊት የደረሰን የመጨረሻ ቢድ ያሸንፋል። | the F4Fairness board (as written) |
| `fairness.how.2` | A bid that arrives late is never charged. | ዘግይቶ የደረሰ ቢድ አይከፈልበትም። | the F4Fairness board (as written); approved (the owner, 29 Nov 2026; money-copy.md), am to the native review |
| `fairness.logTitle` | Every bid is on record | እያንዳንዱ ቢድ ተመዝግቧል | handoff i18n (as written) |
| `fairness.logBody` | Every bid is saved with its time and can't be changed later. Anyone can open a drop's bid log. | እያንዳንዱ ቢድ ከሰዓቱ ጋር ይመዘገባል፤ በኋላ ሊቀየር አይችልም። ማንኛውም ሰው የጨረታውን መዝገብ ማየት ይችላል። | handoff i18n (as written) |
| `fairness.seeRecent` | See recent drops | የቅርብ ጨረታዎችን ይመልከቱ | V1's line, kept (existing): the link to Winners (F34's spec) |
| `fairness.experts` | For experts: the daily verification code | ለባለሙያዎች፦ የዕለቱ ማረጋገጫ ኮድ | en approved (the owner, 29 Nov 2026; money-copy.md): a day is published once it is over. am drafted (the handoff's with "የዛሬው" → "የዕለቱ"), TODO(am-review) |
| `fairness.dayTitle` | The hash of {date} | የ{date} ሃሽ | V1's line, kept (existing) |
| `fairness.codeNote` | A SHA-256 fingerprint of that day's bid logs. If a log is changed later, the code won't match. | የዚያ ቀን የቢድ መዝገቦች የSHA-256 ፊርማ ነው። መዝገቡ በኋላ ከተቀየረ ኮዱ አይመሳሰልም። | en approved (the owner, 29 Nov 2026; money-copy.md): "today's" → "that day's". am drafted (the handoff's with "የዛሬው" → "የዚያ ቀን"), TODO(am-review) |
| `fairness.dayPending` | That day's hash is published after midnight, Addis time. | የዚያ ቀን ሃሽ የሚወጣው ከእኩለ ሌሊት በኋላ ነው (በአዲስ አበባ ሰዓት)። | V1's line, kept (existing) |
| `fairness.dayFailed` | We couldn't load that day's hash. | የዚያን ቀን ሃሽ መጫን አልቻልንም። | V1's line, kept (existing) |
| `fairness.bids` | {count, plural, one {# bid} other {# bids}} | {count, plural, one {# ቢድ} other {# ቢዶች}} | V1's line, kept (existing) (G5, G3 read it) |
| `fairness.noBids` | Nobody bid in this drop. | በዚህ ጨረታ ማንም አልተጫረተም። | V1's line, kept (existing) (G5, G3 read it) |
| `fairness.showMore` | Show more | ተጨማሪ አሳይ | V1's line, kept (existing) (G5, G3 read it) |
| `fairness.moreFailed` | We couldn't load more of the log. | ተጨማሪ መዝገብ መጫን አልቻልንም። | V1's line, kept (existing) (G5, G3 read it) |
| `wallet.demoLow` | Your demo balance is used up. Ask the DROP team for more. | የሙከራ ቀሪ ሂሳብዎ አልቋል። ተጨማሪ ለማግኘት የDROP ቡድንን ይጠይቁ። | money-copy.md, approved (`money.demoLow`; on H1, the owner, 29 Nov 2026) |
| `transactions.demo` | Demo money | የሙከራ ገንዘብ | money-copy.md, approved (`money.demo`; every `TEST_CREDIT` row) |
| `transactions.emptyBodyDemo` | Entry fees, bids and refunds will show up here. | መግቢያዎች፣ ቢዶች እና ተመላሾች እዚህ ይታያሉ። | money-copy.md, approved (phase 1's empty history; am TODO(am-review)) |

`transactions.rowDemo` goes (money-copy: "approved; not used"). V1's `fairness` keys that no screen reads any more go with
its general page; G5's and G3's (`bids`, `noBids`, `showMore`, `moreFailed`) stay. V1's `how` namespace stays for F36.
