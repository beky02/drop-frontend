# The owner's handover: Winner detail, How it works (new mix), Fairness (new mix) (9 Dec 2026)

The owner: "lets work on the winner detail page and updating the how it works and fairness". F101 builds the new How it
works and Fairness, phone and desktop. F103 builds the Winner detail page. Where it disagrees with a spec's "Decided"
section, the spec wins.

| Page | Phone (360 px) | Desktop (1440 px) |
|---|---|---|
| Winner detail | Final pages, row 10: "Winner detail · signed in", "Winner detail · guest" | Desktop pages: row 1 "Winner detail · guest (result + bid log)", row 3 "Winner detail (result + bid log)" |
| How it works | Final pages, row 10: "How it works (new mix)" | Desktop pages: row 1 "How it works · guest", row 5 "How it works" |
| Fairness | Final pages, row 10: "Fairness (new mix)" | Desktop pages: row 1 "Fairness · guest", row 5 "Fairness" |

## 1. Winner detail (`/winners/:code`)
**What it is:** the public result of one finished drop. It shows who won, what they spent, how it ended, and every bid.
Anyone can open it, guest or signed in.

**Opened from:** Winners cards, Home's "They tapped last", All drops' "Just ended", the winner notification, and the
"Bid log" links on Fairness.

**Not on this page any more:** the "last minute" chart and the fingerprint card.

**Phone:**
1. **Header (56 px):** back (→ Winners) · "Winner" · share icon.
2. **Prize card:**
   - photo (210 px) with the delivery status chip ("Delivery booked" / "Delivered");
   - the prize name (18 px bold);
   - "Ended Tue, Dec 8 · 8:31 PM · Hidar 29, 2019 E.C."
3. **Winner card:**
   - a yellow WINNER chip;
   - the avatar (56 px), the nickname (24 px), then the masked phone and "won Tecno Spark 30";
   - 4 tiles, 2 × 2: Prize worth ETB 16,500 · Hana_08 spent ETB 38 (gold tile) · Players 980 · Bids 1,146;
   - "ETB 10 entry + 5 bids (2, 3, 5, 8, 10)";
   - Getting the prize, 3 rows: Won ✓ · We called Hana_08 ✓ · Delivery booked for Dec 11;
   - the strong Find your next drop (52 px).
4. **Bid log card:**
   - the title and "Every bid, stamped by our server. Newest first.";
   - the how-it-was-won line: "Nobody bid in the 10 seconds after Hana_08, so the clock hit 0:00 and Hana_08 won.";
   - a yellow end row, "0:00 · Hana_08 wins";
   - 6 rows: avatar · player · time (11 px) on the left, bid · clock "0:03 → 0:10" on the right. The clock is red at
     0:01 or less, and the winner's rows are tinted;
   - Show all 1,146 bids.
5. **Fairness checks:** No DROP staff or test accounts joined · Every bid timestamped by our server · Bid log locked at
   8:31:47 PM.
6. **More winners:** 3 rows (picture, prize, nickname, spent chip) + "All ›".
7. The flat bottom nav with Winners active (104 px of space above it).

**Guests:** the same content. Home opens the guest home, Me opens sign-in, and Find your next drop opens the guest All
drops.

**Desktop:**
1. The top bar with Winners active; the breadcrumb "Winners › Tecno Spark 30, 256 GB".
2. **Two panels of equal height** (32 px gap):
   - the prize panel (560 px): photo (at least 360 px tall), status chip, name and ended line;
   - the winner panel: the WINNER chip; the avatar (72 px), nickname (34 px) and masked phone; the same 4 tiles in one
     row, plus the spent note; Getting the prize as 3 steps in a row; at the bottom, the strong Find your next drop +
     Share (160 px).
3. **The bid log** (main column) + **Fairness checks** (360 px side card):
   - the log is a table with the columns # · Server time (to the millisecond) · Player · Bid · Clock;
   - the how-it-was-won line, then the yellow end row "0:00 · no new bid in 10 seconds · Hana_08 wins";
   - rows run newest first; the winner's rows are tinted, and the clock turns red at 0:01 or less;
   - underneath: Show all 1,146 bids and Download CSV.
4. **More winners:** 3 cards + "All winners ›". Then the footer.

**Behaviour (both):**
- Privacy: the server sends only the nickname and the last 2 digits of the phone, and only for winners who agreed to be
  shown.
- Bid log: the first 6 rows come with the page, and "Show all" loads more pages of rows. The yellow end row is always on
  top.
- The how-it-was-won line uses the drop's real numbers: the winner, and the seconds of silence (the last restart time,
  10 s here).
- The delivery steps follow the real status (won → called → delivery booked → delivered).
- States: loading skeletons; "This result isn't public yet" while a drop is still settling; a cancelled drop shows
  "Cancelled · everyone refunded" instead of a winner.

**Backend:** `GET /v1/winners/{code}` (public):

```jsonc
{
  "drop": { "code": "DR-…", "title": { "am": "…", "en": "…" }, "image": { "url": "…" }, "prizeValueEtb": 16500,
            "startedAt": "…", "endedAt": "…", "endedAtEc": { "day": 29, "month": 3, "year": 2019 },
            "playersCount": 980, "bidsCount": 1146,
            "deliveryStatus": "delivery_booked",
            "delivery": [ { "step": "won", "at": "…", "done": true }, { "step": "called", "at": "…", "done": true },
                          { "step": "delivery", "at": "…", "done": false } ] },
  "winner": { "nickname": "Hana_08", "maskedPhone": "+251 9•• ••• •21", "spentEtb": 38, "entryEtb": 10,
              "bids": [2, 3, 5, 8, 10] },
  "endSilenceSec": 10,
  "log": { "items": [ { "n": 1146, "serverTime": "…", "player": "Hana_08", "priceEtb": 10, "clockBeforeSec": 3,
                        "clockAfterSec": 10 } ], "nextCursor": "…" },
  "checks": { "noStaff": true, "serverStamped": true, "lockedAt": "…" },
  "more": [ { WinnerCard } ]
}
```

- `GET /v1/winners/{code}/log.csv` for the desktop download.
- The log is locked (read-only) once the drop settles.
- Mask the phone on the server; never send the full number.

## 2. How it works (`/how-it-works`), the new mix
**Content (the same on phone and desktop):**
1. Intro: "A drop is a live countdown for a real prize. Every bid puts the clock back. When it reaches zero, the last
   person who bid wins."
2. **4 numbered steps:**
   - **Pay the entry fee to join:** the fee depends on the product (for example ETB 10 for a phone) and you see it
     before you join. Watching needs a paid entry too, and the fee isn't refunded.
   - **Tap Bid to restart the clock:** each bid costs a little more, up to 10 bids. Bid prices depend on the product
     too. The example for a phone appears as chips: 2 · 3 · 5 · 8 · 10 · 15 · 20 · 25 · 30 · 40.
   - **The clock gets shorter:** it starts at 1 minute and restarts with less time as the drop goes on. A 5-step bar
     shows 1:00 · 0:45 · 0:30 · 0:20 · 0:10, coloured grey, grey, amber, orange, red.
   - **Last bid takes it home:** at 0:00 the last bidder wins, and our team calls to deliver.
3. **What a drop can cost you,** with the tag "Example: a phone drop":
   - the line "Every drop has its own entry fee, bid prices and maximum, shown on the drop's page before you join…";
   - the climb chart: 11 bars, entry 10 → 12 · 15 · 20 · 28 · 38 · 53 · 73 · 98 · 128 · 168, the last bar in mint;
   - the numbers box: Entry fee ETB 10 · All 10 bids ETB 158 · Most this drop can cost you ETB 168;
   - the refund line: "Fees aren't refunded, but if a drop is cancelled you get every birr back."
4. **Try it free first** (mint card): "A 1-minute practice round with pretend money." + the outlined Try a practice
   drop.

**Phone:**
- the header (56 px) with back and the title; no bottom nav;
- the intro line, then all 4 steps in one card (30 px number circles, 30 × 28 px chips);
- the cost card: a 120 px chart area, 9 px labels, the numbers box under the chart;
- the practice card, then "Fairness ›".

**Desktop:**
- the side menu (260 px, sticky: How it works · Fairness · Help & support); the article up to 880 px;
- the title (40 px) and intro, then the steps as 2 × 2 cards (36 px number circles);
- the cost panel, with the chart (170 px area) and the numbers box (300 px) side by side, and the refund line under them;
- the practice card full width.

**Rules:**
- Prices are an example, never the rule. Show them with the tag and the "depends on the product" wording.
- Fill every number from config; never hard-code them.

## 3. Fairness (`/fairness`), the new mix
**Content (the same on phone and desktop):**
1. Intro: "DROP only works if you can trust it. These are the rules we hold ourselves to."
2. **No house bidding card:** "DROP and its staff never bid in our own drops. No bots in real drops."
3. **How the winner is decided,** 3 numbered points:
   - Our server keeps the clock, not your phone.
   - The last bid that reaches us before zero wins.
   - A bid that arrives late is never charged.
4. **Every bid is on record:**
   - "Every bid is saved with its time and can't be changed later. Anyone can open a drop's bid log."
   - 3 recent drops, each with a Bid log link to its winner page (one of them "cancelled · all refunded").
   - A closed row: "For experts: today's verification code".
5. **Rules that protect you:**
   - A cap on what you spend: every drop has a maximum, shown before you join (for example ETB 168 for a phone).
   - Limits you control: a daily limit, or take a break.
   - Cancelled drop? Every birr goes back to the wallet.

**Phone:** the header with back and the title. Then cards in this order: pledge · how the winner is decided · every bid
on record. Then "Rules that protect you" as one card with 3 rows, and "How it works ›".

**Desktop:** the same side menu. The pledge card full width, then 2 columns (how the winner is decided | every bid on
record), and "Rules that protect you" as 3 cards in a row.

**The promises this page makes, as the backend must keep them:**

| Rule | Must be true |
|---|---|
| No house bidding | Staff and test accounts are blocked from joining real drops. |
| Server keeps the clock | The server orders bids and decides the end. A bid that arrives after 0:00 is rejected and not charged. |
| Every bid on record | Each settled drop has a public, locked bid log, kept for at least 12 months. |
| Spending cap | The server refuses any bid past the drop's own maxSpendEtb or past 10 bids. |
| Limits | The daily limit and breaks are checked on every join and bid. |
| Cancelled drop | Entries and bids are refunded automatically, shown in the wallet as "Refund · …". |

## Backend for both pages
- `GET /v1/config/game` → `{ "example": { "label": { "am": "…", "en": "a phone drop" }, "entryFeeEtb": 10, "ladderEtb":
  [2,3,5,8,10,15,20,25,30,40], "maxSpendEtb": 168 }, "maxBids": 10, "phases": [ { "n": 1, "resetToSec": 60 }, { "n": 2,
  "resetToSec": 45 }, { "n": 3, "resetToSec": 30 }, { "n": 4, "resetToSec": 20 }, { "n": 5, "resetToSec": 10 } ] }`
- Real prices are per drop (`entryFeeEtb`, `ladderEtb` and `maxSpendEtb` on every drop). The example must satisfy
  maxSpendEtb = entry + the sum of the ladder (10 + 158 = 168).
- `GET /v1/fairness/recent` → the 3 latest finished drops (code, title, the winner's nickname or cancelled, endedAt) for
  the "Every bid is on record" list.
- `GET /v1/fairness/fingerprint?date=…`, only if you keep the "For experts" row.

## Copy and checklist
Copy: `strings/*.json` → winnerDetail, howItWorks, fairness, helpPages, in both languages (in the handover zip).

- [ ] The winner page matches on phone and desktop: no last-minute chart, no fingerprint; the how-it-was-won line; the
  bid log with a clock column (→ 0:10).
- [ ] Every winner and result link opens the winner page; guests get the guest version.
- [ ] How it works says prices depend on the product, shows the "Example: a phone drop" tag, and has the 5-step clock.
- [ ] Every number on How it works comes from `/v1/config/game`; the Fairness rules are enforced on the server.
- [ ] Both languages fit at 360 px and 1024 px with no clipped Amharic.
