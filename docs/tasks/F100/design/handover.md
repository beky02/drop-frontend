# The owner's handover: desktop Winners, How it works, Fairness (8 Dec 2026)

The owner pasted this with the desktop boards: "In Lane B lets work on this desktop version. since the how it works and
Fairness to does not call api, this task should not take too much time". F99 builds How it works, Fairness and Help (the
side-menu pages). F100 builds Winners. Where it disagrees with a spec's "Decided" section, the spec wins.

> These are the desktop pages again (the Desktop canvas pages). I've also added all three pages' copy, in both
> languages, to strings/*.json (winners, howItWorks, fairness, helpPages); the updated zip is attached.
>
> Two things need a decision from you before developers build these:
>
> - **Public result page:** tapping a winner card should open that drop's public result with its bid log, but that page
>   isn't drawn for desktop yet. Right now the link just stays on Winners. Want me to design it next?
> - **Winners numbers:** 126, ETB 4.1M and ETB 41 are placeholders. Should the stats row stay hidden until there are at
>   least 10 winners?

## Winners (`/winners`)
Boards: "Winners · guest" (row 1) and "Winners" (row 3); the only difference is the top bar.

**Idea:** proof that real people win real prizes for little money, and that anyone can check any win.

**Frontend, top to bottom:**
1. **Header row:**
   - Left (up to 620 px): "Winners" (40/48 px) and the line "Real people, real prizes. Every bid of every drop is
     public, so you can check any win." (17/26 px).
   - Right: 3 number cards (white, at least 150 px wide, value 26 px bold, label 13 px): 126 prizes won · ETB 4.1M in
     prizes · ETB 41 average spent by a winner.
2. **Category chips** (40 px): All · Phones · TVs · Home · Kits. One is active (dark). The API sends the list; chips with
   0 winners are left out. The URL follows the chip (`?type=phone`).
3. **Winner cards,** 3 across (24 px gap). Each card has:
   - a photo area (170 px) with the prize picture, and a status chip top left: green Delivered or white Delivery booked;
   - the prize name (17 px bold) and "Prize worth ETB 16,500";
   - under a hairline: the winner's avatar (initial), nickname, masked phone (+251 9•• ••• •21), and a gold chip with
     what they spent (entry included, e.g. ETB 38).
   - Hover lifts the card. Clicking opens that drop's public result.
4. **Show more winners** (outlined button): loads the next 6, newest first.
5. **Dark "Check any win" band:** shield, "Open a result and see every bid, second by second. DROP never bids.", and How
   fairness works ›.

Then the footer.

**Behaviour:**
- Privacy: show only the nickname and the last 2 digits of the phone, and only for winners who agreed to be shown.
- Launch mode: hide the number cards while numbers are small. With no winners yet, show "First winners coming soon"
  with a link to All drops.
- States: loading shows 6 skeleton cards; a chip with no winners shows "No winners in this category yet"; an error
  shows "Couldn't load winners · Try again".
- Below 1024 px: one column. Numbers become a row of 3 small tiles, chips scroll sideways, one card per row.

**Backend:** `GET /v1/winners?type=all|phone|tv|home|kit&cursor=…` returns:

```jsonc
{
  "stats": { "prizesWon": 126, "prizeValueEtb": 4100000, "avgWinnerSpendEtb": 41 },  // null in launch mode
  "filters": [ { "type": "all", "label": { "am": "ሁሉም", "en": "All" }, "count": 126 }, … ],
  "items": [ { "code": "DR-…", "product": { "am": "…", "en": "…" }, "image": { "url": "…" }, "prizeValueEtb": 16500,
               "nickname": "Hana_08", "maskedPhone": "+251 9•• ••• •21", "spentEtb": 38,
               "status": "delivered" | "delivery_booked", "settledAt": "…" } ],
  "nextCursor": "…"
}
```

- Only settled drops with a winner who agreed to be shown. Mask the phone on the server; never send the full number.
- `spentEtb` = entry + all of that winner's bids. `avgWinnerSpendEtb` is the same figure averaged over all winners.
- Cache for about 60 s; refresh when a drop is settled or a delivery status changes.

## How it works (`/how-it-works`)
Boards: "How it works · guest" (row 1) and "How it works" (row 5).

**Layout** (shared with Fairness and Help): a side menu (260 px, sticky) listing How it works · Fairness · Help &
support, with the active row in dark ink. Next to it, an article up to 820 px wide.

**Frontend:**
1. "How DROP works" (40 px) + intro (18/28 px): "A drop is a live countdown for a real prize. Every bid puts the clock
   back. When it reaches zero, the last person who bid wins the prize."
2. **4 step cards** in a 2 × 2 grid. Each card has a mint number circle (36 px), a title (18 px) and a line (15/23 px):
   - **Join for ETB 10:** pay the entry before it starts or while it's live, from your DROP wallet; you top up with
     telebirr.
   - **Bid when you want:** each bid costs a little more than the last (ETB 2, then 3, 5, 8…), up to 10 bids per drop.
   - **Every bid resets the clock:** back to 1:00 when it's hot, and to 0:30 in the final phase.
   - **Last bid wins:** at 0:00 the last bidder wins and the prize is delivered free.
3. **Cost chart, "What it can cost you, at most":**
   - the line under the title: "Entry ETB 10, then each bid adds a little. Even after all 10 bids you stop at ETB 168.";
   - 11 bars: Entry 10, then the running total 12 · 15 · 20 · 28 · 38 · 53 · 73 · 98 · 128 · 168;
   - the value above each bar, and "Entry", "+2" … "+40" below;
   - bar height proportional to the total (168 = 150 px); every bar grey except the last, which is mint;
   - a legend underneath.
4. **"Try it free first" card** (light mint): "A 1-minute practice round with pretend money. Nothing to pay." + soft Start
   a free practice, which opens the practice flow.

**Behaviour:**
- Draw from config: build the chart and every number from the game settings, never from hard-coded text, so the page
  always matches the real rules.
- Accessibility: the chart needs a text version for screen readers, e.g. "After 10 bids you've spent ETB 168 in total."
- Below 1024 px: the side menu becomes 3 chips at the top; step cards stack; the chart keeps all 11 bars with 10 px
  labels.

**Backend:** `GET /v1/config/game` (cache for 1 hour):

```jsonc
{ "entryFeeEtb": 10, "ladderEtb": [2,3,5,8,10,15,20,25,30,40], "maxBids": 10, "maxSpendEtb": 168,
  "phases": [ { "key": "warmup", "resetToSec": 300 }, { "key": "heating", "resetToSec": 180 },
              { "key": "hot", "resetToSec": 60 }, { "key": "final", "resetToSec": 30 } ] }
```

`maxSpendEtb` must equal entry + the sum of the ladder. Check this when the settings are saved.

## Fairness (`/fairness`)
Boards: "Fairness · guest" (row 1) and "Fairness" (row 5); the same side menu as How it works.

**Frontend:**
1. "Fairness" (40 px) + intro: "DROP only works if you can trust it. These are the rules we hold ourselves to."
2. **6 rule cards** in a 2 × 3 grid. Each card has a shield in a mint circle (44 px), a title (17 px) and a line
   (15/22 px):
   - **Every bid is public:** after a drop, anyone can open the bid log and see every bid, who made it and when.
   - **DROP never bids:** no staff, no bots, no fake players in real drops.
   - **One clock, on our server:** everyone sees the same clock; a bid counts only if the server receives it before
     0:00.
   - **A cap on what you spend:** 10 bids at most per drop, so ETB 168 is the most a drop can cost.
   - **Limits you control:** set a daily spend limit or take a break from your account.
   - **Cancelled drop?** Everyone gets every birr back to their DROP wallet.
3. "See a real bid log ›" opens the latest settled drop's public result.

Below 1024 px: cards stack one per row; the side menu becomes chips.

**Backend, the promises the system must keep.** This page is a promise, so each rule needs to be enforced, not just
written:

| Rule | What must be true |
|---|---|
| Every bid is public | Each settled drop has a public bid log (nickname, bid number, price, server time to the millisecond). It's reachable from Winners and the result page and kept for at least 12 months. |
| DROP never bids | Staff and test accounts can't join real drops (blocked at join). Practice drops use pretend money and are labelled. |
| One clock | The server decides the order of bids and the end time. A bid that arrives after 0:00 is rejected ("Too late") and not charged. |
| Spending cap | The server refuses an 11th bid and anything that would take a person past maxSpendEtb in one drop. |
| Limits | A daily spend limit (default ETB 300) and breaks (24 hours, 7 days, longer) are checked on every join and bid, server side. |
| Cancelled drop | All entries and bids are refunded automatically to the DROP wallet, shown in Transactions as "Refund · …". |

## Done checklist
- [ ] Winners: number cards (hidden in launch mode), working chips, 3-across cards with masked phone and
  spent-incl.-entry, more winners loading by cursor.
- [ ] How it works: the chart and every number come from `/v1/config/game`; the chart has a text version.
- [ ] Fairness: each of the 6 rules is enforced on the server as in the table.
- [ ] Side menu: shows the active page and links between the three help pages; guest and signed-in top bars correct.
- [ ] Both languages fit at 1024 px with no clipped Amharic; one-column layout below 1024 px.
