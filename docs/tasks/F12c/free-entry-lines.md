# F12c — free entry: the lines for the owner's check (drafted by script, 29 Nov 2026)

Each line is built from approved strings only (no Amharic typed): the word "Free" / "ነፃ" from the cards' `home.joinFree`
("Join · Free" / "ይቀላቀሉ · ነፃ"); "Entry" / "መግቢያ" from `dropDetail.costLine`; the V1 lines `detail.ctaFree` and
`detail.rulesFree`; the toast's own second sentence. Free or paid comes from the server's figure (`entryFeeSantim` before
the join, `entryPaidSantim` after it); a paid entry's lines don't change.

| # | place | en | am |
|---|---|---|---|
| 1 | join (Detail bar, before the drop) | Join · Free | ይቀላቀሉ · ነፃ |
| 2 | joinLive (Detail bar, live; the sheet's live button) | Join live · Free | ቀጥታውን ይቀላቀሉ · ነፃ |
| 3 | noteOk under a free Join (was "The entry fee is non-refundable") | Joining is free | መቀላቀል ነፃ ነው |
| 4 | costLine (Detail cost card) | Entry Free · bids {minBid}–{maxBid} · max {maxSpend} | መግቢያ ነፃ · ቢድ {minBid}–{maxBid} · ቢበዛ {maxSpend} |
| 5 | join sheet entry row | Entry fee  →  Free | የመግቢያ ክፍያ  →  ነፃ |
| 6 | join sheet button (before the drop; was "Pay ETB 0 & join") | Join drop · Free | ጨረታውን ይቀላቀሉ · ነፃ |
| 7 | toast (after the 201; was "Entry ETB 0 paid. …") | Joining is free. Tap Bid when you are ready. | መቀላቀል ነፃ ነው። ሲዘጋጁ ይጫረቱን ይንኩ። |
| 8 | waiting room "Get ready" row (was "Entry paid · ETB 0") | Entry · Free | መግቢያ · ነፃ |
| 9 | You're in (C4) row (was "Entry paid  ETB 0") | Entry  →  Free | መግቢያ  →  ነፃ |

Hidden for a free entry (no line): the join sheet's before → after balance row (nothing changes), and its "Paid from
your DROP balance" foot. Unchanged (the owner may say otherwise): the sheet's titles, the entry-fee consent tick and
the live sheet's warning "…The entry fee isn't refunded." (the server still asks for the tick).
