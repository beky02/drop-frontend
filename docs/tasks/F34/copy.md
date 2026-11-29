# F34's copy: F34a (wallet, transactions)

Generated from the sources named in each row (`f34-copy.mjs`): no Amharic is retyped. Lines marked **draft** need the
owner's approval (each Amharic draft keeps TODO(am-review)). `{range}` is "#1–2"; `{product}` the ledger's
`productName`; amounts take `formatEtb()`. F34b's copy (How it works, Fairness, Help) comes with F34b.

## The owner's answers (29 Nov 2026; money-copy.md and the board's owner's notes)
1. `transactions.rowBids`, `transactions.refundSub` and `transactions.noResults` are **approved** as drafted; the Amharic
   goes to the native review (TODO(am-review) kept).
2. **A waiting top-up** shows nothing while `flags.topup` is off, and is never added to the balance (tested).

## Questions after review (MINOR; nothing ships on a guess)
3. **Later demo money.** Every `TEST_CREDIT` reads `rowDemo` "Demo money · added at sign-up", but drop-backend also
   writes one when the team adds demo money (`POST /admin/users/{id}/test-credit`; `money.demoLow` tells users to ask for
   it), and the row can't tell the two apart. Options: keep `rowDemo` for every one (today), or show the server's label
   ("Demo money") for every `TEST_CREDIT`. (money-reviewer M4)
4. **The empty history in phase 1** says "Top-ups, entry fees, bids and refunds will show up here." (the handoff's), but
   top-ups are hidden. Keep it, or a phase-1 line such as "Entry fees, bids and refunds will show up here."? The en is
   yours to approve; the Amharic would be drafted for the native review. (design-match D9)
5. **The low-balance line** (`money.demoLow`) lists the wallet among its places, but neither F34's spec nor this plan
   draws it on H1. Add it to H1 (a follow-up), or keep it to the places that draw it now? (spec-verifier S8)

**The owner's answers (29 Nov 2026, after the merge):** 3. every `TEST_CREDIT` row reads `money.demo` "Demo money";
4. phase 1's empty history reads `transactions.emptyBodyDemo` "Entry fees, bids and refunds will show up here." (Amharic:
the existing line without its first word, to the native review); 5. H1 shows `money.demoLow` on Me's
`meSmartButton.demoLow` condition. Built in F34b (lane B).

| key | en | am | source |
|---|---|---|---|
| `wallet.title` | Wallet | ዋሌት | handoff i18n (as written) (`wallet.title`) |
| `wallet.hide` | Hide balance | ሂሳቡን ደብቅ | handoff i18n (as written) (`wallet.hide`) |
| `wallet.history` | History | ታሪክ | handoff i18n (as written) (`wallet.history`) |
| `wallet.recent` | Recent | የቅርብ ጊዜ | handoff i18n (as written) (`wallet.recent`) |
| `wallet.seeAll` | See all | ሁሉም | handoff i18n (as written) (`wallet.seeAll`) |
| `wallet.balance` | Balance | ቀሪ ሂሳብ | existing approved line, copied (`wallet.balance`) |
| `wallet.demo` | Demo money | የሙከራ ገንዘብ | money-copy.md, approved (`money.demo`) |
| `wallet.demoNote` | Demo money is for trying DROP. It isn't real money. | የሙከራ ገንዘብ DROPን ለመሞከር ብቻ ነው። እውነተኛ ገንዘብ አይደለም። | money-copy.md, approved (`money.demoNote`, shown) |
| `wallet.verification` | Verified by SMS | በSMS የተረጋገጠ | money-copy.md, approved (`me.verification`) |
| `transactions.title` | Transactions | ግብይቶች | handoff i18n (as written) (`transactions.title`) |
| `transactions.emptyTitle` | No transactions yet | እስካሁን ግብይት የለም | handoff i18n (as written) (`transactions.emptyTitle`) |
| `transactions.emptyBody` | Top-ups, entry fees, bids and refunds will show up here. | መሙያዎች፣ መግቢያዎች፣ ቢዶች እና ተመላሾች እዚህ ይታያሉ። | handoff i18n (as written) (`transactions.emptyBody`) |
| `transactions.search` | Search by reference | በማጣቀሻ ቁጥር ይፈልጉ | handoff i18n (as written) (`transactions.search`) |
| `transactions.filter` | Filter transactions | ግብይቶችን ያጣሩ | handoff i18n (as written) (`transactions.filter`) |
| `transactions.chipAll` | All | ሁሉም | money-copy.md, approved (`transactions.filters`) |
| `transactions.chipTopup` | Top-ups | መሙያዎች | money-copy.md, approved (`transactions.filters`; hidden in phase 1) |
| `transactions.chipEntry` | Entry fees | መግቢያዎች | money-copy.md, approved (`transactions.filters`) |
| `transactions.chipBid` | Bids | ቢዶች | money-copy.md, approved (`transactions.filters`) |
| `transactions.chipRefund` | Refunds | ተመላሾች | money-copy.md, approved (`transactions.filters`) |
| `transactions.rowBid` | Bid #{n} · {product} | ቢድ #{n} · {product} | money-copy.md, approved |
| `transactions.rowRefund` | Refund · {product} | ተመላሽ · {product} | money-copy.md, approved |
| `transactions.rowDemo` | Demo money · added at sign-up | የሙከራ ገንዘብ · ሲመዘገቡ የተጨመረ | money-copy.md, approved |
| `transactions.rowEntry` | Entry fee · {product} | የመግቢያ ክፍያ · {product} | existing approved line, copied (`wallet.entryRow`) |
| `transactions.rowBids` | Bids {range} · {product} | ቢዶች {range} · {product} | **money**, approved 29 Nov 2026 (Amharic to the native review): the V2Wallet board (as written, templated): two or more bids of one drop on one day, folded |
| `transactions.refundSub` | {bids, plural, =0 {cancelled · entry} one {cancelled · entry + # bid} other {cancelled · entry + # bids}} | {bids, plural, =0 {ተሰርዟል · መግቢያ} other {ተሰርዟል · መግቢያ + # ቢድ}} | **money**, approved 29 Nov 2026 (Amharic to the native review): the V2Wallet board (as written, templated) ("cancelled · entry + 2 bids"), with the count; drawn only when the entry refund is in the fold (review S2) |
| `transactions.noResults` | No transactions match. | የሚዛመድ ግብይት የለም። | approved 29 Nov 2026 (Amharic to the native review): a search or a chip with nothing; a 422 on the search |
| `transactions.more` | Show more | ተጨማሪ አሳይ | existing approved line, copied (`myDrops.more`) |
| `transactions.balance` | Balance | ቀሪ ሂሳብ | existing approved line, copied (`wallet.balance`): H2's balance card |

The other `transactions` keys hold no words: `withRef` "{time} · {ref}", `credit` "+{amount}", `debit` "−{amount}",
`dayHeading` "{weekday}, {day} {month}" (am "{weekday}፣ {month} {day}", the board's).
