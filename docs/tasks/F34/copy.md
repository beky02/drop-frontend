# F34's copy: F34a (wallet, transactions)

Generated from the sources named in each row (`f34-copy.mjs`): no Amharic is retyped. Lines marked **draft** need the
owner's approval (each Amharic draft keeps TODO(am-review)). `{range}` is "#1–2"; `{product}` the ledger's
`productName`; amounts take `formatEtb()`. F34b's copy (How it works, Fairness, Help) comes with F34b.

## Questions for the owner
1. **The drafts below:**
   - `transactions.rowBids`: the board's folded bids, "Bids #1–2 · Samsung Galaxy A17";
   - `transactions.refundSub`: the board's refund line, "cancelled · entry + 2 bids", with the count;
   - `transactions.noResults`: new copy.

   The first two are money rows, so they need your approval even though they're the board's own text.
2. **A waiting top-up** (`waitingTopupSantim` above 0) has no phase-1 line. Recommended: show nothing while
   `flags.topup` is off (no top-ups in phase 1), and never add it to the balance (tested).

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
| `transactions.rowBids` | Bids {range} · {product} | ቢዶች {range} · {product} | **draft: needs approval**, **money**: the V2Wallet board (as written, templated): two or more bids of one drop on one day, folded |
| `transactions.refundSub` | {bids, plural, =0 {cancelled · entry} one {cancelled · entry + # bid} other {cancelled · entry + # bids}} | {bids, plural, =0 {ተሰርዟል · መግቢያ} other {ተሰርዟል · መግቢያ + # ቢድ}} | **draft: needs approval**, **money**: the V2Wallet board (as written, templated) ("cancelled · entry + 2 bids"), with the count |
| `transactions.noResults` | No transactions match. | የሚዛመድ ግብይት የለም። | **draft: needs approval** (a search or a chip with nothing; a 422 on the search) |
| `transactions.more` | Show more | ተጨማሪ አሳይ | existing approved line, copied (`myDrops.more`) |
