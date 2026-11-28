# F32's copy: the inbox (F32a) and the claim (F32b)

Generated from the sources named in each row (`f32-copy.mjs`): no Amharic is retyped. The lines drafted here were
approved by the owner on 28 Nov 2026; each Amharic draft keeps TODO(am-review). Placeholders: `{fee}`, `{amount}` take
`formatEtb()` (`ETB 10`); `{when}` the date line ("Tomorrow, 7:30 PM"); `{time}` the 12-hour time; `{product}`,
`{handle}` the API's. A row's sub ends with its time: "{sub} · Today, 9:00 AM".

Not listed (used as written, design-spec §2.18): the handoff's `claimConfirm`, `claimCallBack` and `claimStatus` lines,
and V1's approved claim lines copied over (`phoneInvalid`, forfeited, not yours, the 409 notice, save failed, offline).

## The owner's answers (28 Nov 2026)
1. DROP_CANCELLED: ship the approved line's first half now; contract request
   [023](../../contract-requests/023-cancelled-notice-refund.md) asks for the refunded amount.
2. All 17 drafts are approved as written; every Amharic draft keeps TODO(am-review).
3. H6's "We call …" masks the claim's own `contactPhone` in the app with core-ts `maskMsisdn` (as G7 does), not
   `Me.phoneMaskedOwn`.

The split (F32a, then F32b in the same worktree) is OK.

## Questions for the owner (asked at eaf3127)
1. **A cancelled drop's refund amount isn't in the contract.** `notifications.refund` is approved with
   "ETB {refund} is back in your balance", but a DROP_CANCELLED item carries no amount (`params.amountSantim` is
   DEMO_CREDIT's only). Recommended: ship the line's first half ("{product} drop was cancelled") and raise a
   contract request for the refunded amount on DROP_CANCELLED; the second half joins when it lands.
2. **The drafts below** (F32a: `off`, `unreadEmpty`, `starting`, `demo`, the 8 CLAIM_UPDATE lines; F32b: the name
   help, the 3 name errors, `s3`). `notifications.demo` is a money line: DEMO_CREDIT rows can't ship until it is
   approved.
3. **(F32b) The number on H6 and G7.** The spec says H6's "We call …" shows `Me.phoneMaskedOwn`, but the number we
   call is the claim's `contactPhone`, which the winner may change on H4 (and `phoneMaskedOwn` isn't served before
   B22). Recommended: mask `contactPhone` in the app with core-ts `maskMsisdn` (`+251 9•• ••• •42`), as G7 does
   today; never the full number.

### F32a

| key | en | am | source |
|---|---|---|---|
| `notifications.title` | Notifications | ማሳወቂያዎች | handoff i18n (as written, design-spec §2.18) |
| `notifications.emptyTitle` | No notifications yet | እስካሁን ማሳወቂያ የለም | handoff i18n (as written, design-spec §2.18) |
| `notifications.emptyBody` | We'll tell you when a drop starts, when someone outbids you and when you win. | ጨረታ ሲጀምር፣ ሲበለጡ እና ሲያሸንፉ እናሳውቅዎታለን። | handoff i18n (as written, design-spec §2.18) |
| `notifications.findDrop` | Find a drop | ጨረታ ይፈልጉ | handoff i18n (as written, design-spec §2.18) |
| `notifications.markAll` | Mark all read | ሁሉንም እንደተነበበ | handoff i18n (as written, design-spec §2.18) |
| `notifications.all` | All | ሁሉም | handoff i18n (as written, design-spec §2.18) |
| `notifications.unread` | Unread | ያልተነበቡ | handoff i18n (as written, design-spec §2.18) |
| `notifications.onPhone` | Alerts on this phone: | በዚህ ስልክ ማሳወቂያ፦ | handoff i18n (as written, design-spec §2.18) |
| `notifications.on` | On | በርቷል | handoff i18n (as written, design-spec §2.18) |
| `notifications.manage` | Manage | አስተካክል | handoff i18n (as written, design-spec §2.18) |
| `notifications.off` | Off | ጠፍቷል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (the alerts line when `newDropAlerts` is off; the board draws On only) |
| `notifications.unreadEmpty` | No unread notifications | ያልተነበበ ማሳወቂያ የለም | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (the Unread tab, empty; no board) |
| `notifications.more` | Show more | ተጨማሪ አሳይ | existing approved line, copied (`myDrops.more`) |
| `notifications.soon` | Coming soon | በቅርቡ | existing approved line, copied (`me.soon`: live mode before B22) |
| `notifications.outbid` | {handle} outbid you on {product} | በ{product} ጨረታ በ{handle} ተበልጠዋል | money-copy.md, approved 28 Nov (am TODO(am-review)): the line's first half |
| `notifications.outbidSub` | Bid back · {fee} | መልሰው ይጫረቱ · {fee} | money-copy.md, approved 28 Nov (am TODO(am-review)): its second half (left out when `nextFeeSantim` is null) |
| `notifications.refund` | {product} drop was cancelled | የ{product} ጨረታ ተሰርዟል | money-copy.md, approved 28 Nov (am TODO(am-review)): the first half only (see question 1) |
| `notifications.moved` | {product} moved to {when} | {product} ወደ {when} ተላልፏል | money-copy.md, approved 28 Nov (am TODO(am-review)) |
| `notifications.movedSub` | Your entry carries over and isn't refunded | መግቢያዎ ለአዲሱ ሰዓት ይቆያል፤ አይመለስም | money-copy.md, approved 28 Nov (am TODO(am-review)) |
| `notifications.prize` | Your {product} is waiting for you | የ{product} ሽልማትዎ እየጠበቀዎት ነው | 02-rules §14 + V2Notifications frame (as written, templated) |
| `notifications.prizeSub` | Confirm your name and phone so we can call you | እንድንደውልልዎ ስምና ስልክዎን ያረጋግጡ | 02-rules §14 + V2Notifications frame (as written, templated) |
| `notifications.starting` | {product} starts at {time} | {product} {time} ይጀምራል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)): the handoff's "{product} starts tonight at 8:00 PM" with the time alone ("tonight" can't be known; the row's own time says the day) |
| `notifications.startingSub` | You're in | ገብተዋል | 02-rules §14 + V2Notifications frame (as written, templated) |
| `notifications.winner` | {handle} won the {product} | የ{product} አሸናፊ፦ {handle} | 02-rules §14 + V2Notifications frame (as written, templated) |
| `notifications.winnerSub` | See how it was won | እንዴት እንደተሸነፈ ይመልከቱ | 02-rules §14 + V2Notifications frame (as written, templated) |
| `notifications.demo` | {amount} added to your balance | {amount} ወደ ቀሪ ሂሳብዎ ገብቷል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)), **money**: DEMO_CREDIT (`notifications.topup` is phase 2's) |
| `notifications.demoSub` | Demo money | የሙከራ ገንዘብ | existing approved line, copied (`money.demo`, approved 27 Nov) |
| `notifications.claimSub` | See prize status | የሽልማቱን ሁኔታ ይመልከቱ | handoff i18n (as written, design-spec §2.18) (`claimCallBack.status`) |
| `notifications.claim.DETAILS_CONFIRMED` | We'll call you about your {product} | ስለ{product} ሽልማትዎ እንደውልልዎታለን | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (CLAIM_UPDATE; also CALLBACK_REQUESTED) |
| `notifications.claim.CALLING` | We're calling you about your {product} | ስለ{product} ሽልማትዎ እየደወልንልዎ ነው | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.UNREACHABLE` | We couldn't reach you about your {product} | ስለ{product} ሽልማትዎ ልናገኝዎ አልቻልንም | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.DELIVERY_AGREED` | Delivery of your {product} is arranged | የ{product} ማድረሻ ተመቻችቷል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.OUT_FOR_DELIVERY` | Your {product} is on its way | {product} በመንገድ ላይ ነው | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.DELIVERED` | Your {product} was delivered | {product} ደርሶዎታል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.FORFEITED` | Your {product} can't be claimed any more | {product} ከእንግዲህ ሊጠየቅ አይችልም | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) |
| `notifications.claim.other` | Your {product} prize was updated | የ{product} ሽልማትዎ ተዘምኗል | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (any other status) |

### F32b

| key | en | am | source |
|---|---|---|---|
| `claimConfirm.nameHelp` | Must match the ID you show when you receive the prize. We check it then. | ሽልማቱን ሲረከቡ ከሚያሳዩት መታወቂያ ጋር መመሳሰል አለበት። ያኔ እናረጋግጣለን። | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)): the handoff's help mentions telebirr, which a phone account doesn't have (the spec's note) |
| `claimConfirm.nameRequired` | Enter your full name as it is on your ID. | በመታወቂያዎ ላይ ያለውን ሙሉ ስምዎን ያስገቡ። | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (422 NAME_REQUIRED, and an empty field) |
| `claimConfirm.nameRule` | Use {min}–{max} letters, spaces and . ' - only, starting with a letter. | ከ{min}–{max} ፊደላት፣ ክፍተት እና . ' - ብቻ ይጠቀሙ፤ በፊደል ይጀምሩ። | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (outside `config.claimName`, and its 422 VALIDATION) |
| `claimConfirm.nameLocked` | This name comes from your telebirr account and can't be changed. | ይህ ስም ከtelebirr መለያዎ የመጣ ስለሆነ መቀየር አይቻልም። | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)) (422 NAME_LOCKED; phase 2's KYC name) |
| `claimConfirm.nameHelpKyc` | From your telebirr account. It must match the ID you show when you receive the prize, so it can't be changed. | ከtelebirr መለያዎ የተወሰደ ነው። ሽልማቱን ሲረከቡ ከሚያሳዩት መታወቂያ ጋር መመሳሰል ስላለበት መቀየር አይቻልም። | existing approved line, copied (`claim.nameNote`: a read-only KYC name, phase 2) |
| `claimCallBack.s3` | You show an ID with this name and receive the prize | በዚህ ስም ያለ መታወቂያ አሳይተው ሽልማቱን ይረከባሉ | **approved** (the owner, 28 Nov 2026; drafted here, am TODO(am-review)): the handoff's "an ID matching your telebirr name" doesn't fit a phone account |
| `claimStatus.c2b` | Keep your phone close. We call {phone}. | ስልክዎን በአቅራቢያ ይያዙ። በ{phone} እንደውላለን። | handoff i18n (as written, design-spec §2.18), with the masked number (see question 3) |
