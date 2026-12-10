# Handover: My drops, Wallet, Transactions and Me (phone + desktop)

The owner's handover, 10 Dec 2026, as pasted with the boards. The canvas is artifact `HrUPZnUf5jjBGAEtbKzqjW`:
- phone: "Final · English", row 11 "My drops, Wallet, Transactions, Me (phone, flat bar, one story with desktop)";
- desktop: "Desktop · English", row 5 "Account and help (signed in)".

The specs' "Decided" sections win over this text where they differ (phase 1, the contract, standing owner decisions).
F104 builds My drops and Me; F105 builds Wallet and Transactions.

## Where it is on the canvas

| Page | Phone (Final · Amharic / English) | Desktop (Desktop · Amharic / English, 1440 px) |
|---|---|---|
| My drops | Row 11 · **My drops**, **My drops · empty (one screen)** | Row 5 · **My drops** |
| Wallet | Row 11 · **Wallet & top up** | Row 5 · **Wallet** (wallet and transactions on one page) |
| Transactions | Row 11 · **Transactions** | Inside the Wallet board (right panel) |
| Me | Row 11 · **Me** | Row 5 · **Your account** |

Routes: `/me/drops` · `/wallet` · `/wallet/transactions` · `/me`. On desktop, `/wallet/transactions` opens the Wallet page
with the Transactions panel focused.

Earlier versions are reference only: the phone V2 pages (V2MyDrops, V2Wallet, V2Transactions, V2Me) and the old desktop
row 5.

**The same example user is shown everywhere:**
- Selam_42, balance ETB 85.
- In the live Galaxy A17: outbid by Meron_19.
- Joined LG tonight and Tecno Spark 40 on Saturday.
- Won an air fryer on Nov 12, not claimed yet.
- Lost Tecno Spark 30 yesterday.
- The Samsung 32″ drop was cancelled and ETB 15 refunded.
- ETB 38 of the ETB 300 daily limit used today.

**Rules that apply on every page:**
- One strong mint button per screen.
- Phone numbers are always masked (+251 9•• ••• 142).
- Amharic first.
- Copy lives in `strings/*.json` under `myDrops`, `wallet` and `account`.

---

## 1. My drops

**Phone.** Back arrow and title, flat bottom bar with Me active. One scroll with **no tabs**, in this order:

1. **Live now** card:
   - Photo, red **LIVE** chip with a blinking dot, clock chip (0:47).
   - Product name and your state ("↑ Outbid by Meron_19", amber).
   - "4 of 10 bids used" on the left, "Spent ETB 28 of 168" on the right.
   - Full-width mint **Bid back · ETB 10**, which opens the live room. This is the page's one strong button.
2. **Upcoming · entry paid** rows:
   - Photo, name, start line ("Starts in 05:14:30 · tonight 8:00 PM").
   - Chips **✓ Entry paid** (green) and **Reminder on** (grey), and a chevron.
   - Tapping a row opens the drop detail in its "you're in" state.
3. **Finished** cards:
   - **Won:** yellow "You won!" chip, date, "Won with 4 bids · spent ETB 28". The **Claim your prize** button is **dark
     ink, not mint**, so Bid back stays the only strong button. It opens confirm delivery.
   - **Lost:** "Ended" chip, "Yesterday", "Hana_08 won · you made 3 bids · spent ETB 20". Soft button **See the result ›**
     opens the winner detail.
   - **Cancelled:** green "Cancelled · refunded" chip, "Entry and 2 bids came back: ETB 15". Soft button **See it in
     transactions ›**.
4. **Empty state** (nothing joined): "No drops yet" plus one line of explanation, mint **Find a drop**, and a soft **Try a
   free practice first**.

**Desktop.**
- Signed-in top bar with **My drops** active.
- H1 "My drops", subtitle "Everything you joined, live first."
- Two columns: main list and a sticky side column.
  - **Main:** the same three sections as the phone, as wide rows (photo 96 px for live, 80 px for the rest).
    - Live: **Bid back · ETB 10** sits on the right of the card.
    - Upcoming: the chips sit on the right.
    - Finished: the action buttons sit on the right (dark Claim, outlined See the result ›, outlined See it in
      transactions ›).
  - **Side:**
    - **Daily limit** card: progress bar, "ETB 38 of ETB 300 used today", **My limits ›**.
    - Telegram help card: "Question about a drop? We're on Telegram. Send us the drop code."

**Both versions:**
- **No "This month" numbers.** They need a backend change.
- Live drops always come first.
- When nothing is live, the Live now section is hidden. On the phone, the first upcoming row then sits at the top.

---

## 2. Wallet

**Phone.**
1. **Balance card:**
   - "Balance", **ETB 85**.
   - Eye icon hides the amount; remember that choice on the device.
   - **History** pill opens Transactions.
2. **How much to top up?**
   - Subtitle: "Paid from your telebirr. Pick an amount or type your own."
   - telebirr row: badge, masked number, "✓ Verified".
   - Tag **"Example: a phone drop"**: prices depend on the product, so what an amount covers is only an example.
   - 2 × 2 amounts:
     - ETB 50: Entry + 5 bids.
     - **ETB 100: Entry + 8 bids**, selected by default (ink outline, lavender fill).
     - ETB 200: One full drop (ETB 168), with a "Full drop" badge.
     - ETB 500: Two full drops and more.
   - **Other amount** field: "Amount in ETB · from 10".
   - Limit line: "Daily limit ETB 300 · ETB 38 used today · **My limits ›**".
   - Mint **Top up ETB 100 with telebirr**. The label follows the chosen amount. It opens the telebirr payment step.
   - Lock note: "You approve it in telebirr with your own PIN. DROP never asks for your PIN."
3. **Recent**: the 3 latest rows and **See all ›**, which opens Transactions.

**Desktop.**
- H1 "Wallet". The left column is about 364 px.
  - **Dark balance card:** ETB 85, eye icon, "e.g. a phone drop: the entry + 7 bids".
  - **Top-up card:** the phone card unchanged, except the note becomes "We send a payment request to +251 9•• ••• 142.
    Approve it in telebirr on your phone with your own PIN. DROP never sees your PIN."
- The right column is the Transactions panel (section 3).
- No History button, because transactions are on the same page.

**Rules (both):**
- What an amount covers is worked out from an example phone drop. Inside the Join flow, the top-up box works it out for
  the actual drop instead.
- An amount that would go over today's limit is disabled, with a line explaining why.

---

## 3. Transactions

**Phone** (its own page):
- Balance strip with an ink **+ Top up** button, which opens Wallet.
- Search box: "Search by reference".
- Chips **All · Top-ups · Entry fees · Bids · Refunds**, scrolling sideways.
- Rows grouped by day: **Today · Yesterday · Mon, 7 Dec** (Amharic: ዛሬ · ትላንት · ሰኞ፣ ኅዳር 28).
- Footer: "A top-up shows here within 2 minutes. Still missing? **Chat with us ›**".

**Desktop** (right panel of Wallet):
- Title with the search box beside it, the same chips, the same day groups.
- Full product names, without truncation.
- Two footer notes: the top-up delay with Chat with us, and "Cancelled drops are refunded here, every birr."

**Row anatomy (both):**
- Icon:
  - bid: hand tap
  - entry: ticket
  - top-up: green plus
  - refund: green circular arrow
- Title: "Bid #4 · Samsung Galaxy A17", "Entry fee · LG 55″ Smart TV", "Top-up · telebirr", "Refund · Samsung 32″ Smart TV".
- Second line: time and reference (`DRP-7K2Q9-B04`, `TB-8F21C9A07`).
- Amount: money out in ink with a minus, money in in **green with a plus**. On the phone, long titles end in "…".
- Grouping: bids in the same drop within the same minute become one row ("Bids #1–2", refs "B01, B02").

**The numbers must add up:**
- Today's entries and bids = the limit shown as used: 10 + 5 + 5 + 8 + 10 = **ETB 38**.
- The cancelled refund (ETB 15) appears here and on My drops.

---

## 4. Me / Your account

**Phone ("Me").**
- Header: large title, bell with a red dot (opens Notifications), balance chip "ETB 85 (+)" (opens Wallet).
- **Profile card:**
  - Mint avatar, Selam_42, masked phone, "✓ Verified with telebirr", edit pen.
  - 3 tiles: **Balance · Drops joined · Win**.
  - The mint **smart button** below the tiles, which shows the most useful next step. Here: "Claim your prize · Air
    fryer, 3.5 L · confirm and we call you ›".
- **Groups** (rows with icon, title, one-line status, chevron):

  | Group | Rows |
  |---|---|
  | Play | My drops · My wins (yellow count) · Notifications (red count) |
  | Money | Wallet & top up · Transactions |
  | Play safe | My limits ("Daily ETB 300 · ETB 38 used today") · Reality check ("every 30 minutes") · **Take a break** (new) |
  | Account | Language · Drop alerts · Show my phone to others · Sound effects · **Prize delivery** (new) |
  | Help | How it works ("Steps, prices and the clock") · Practice drop · Fairness · Help & support |

- **Log out**: outlined red button, then "Lost your phone? Help can log you out of every device.", then "DROP v0.2 · Terms
  · Privacy".

**Desktop ("Your account").**
- The avatar pill in the top bar is active.
- H1 "Your account".
- **Profile strip** in one row: avatar, nickname with edit pen, phone, verified, 3 tiles, and the mint smart button on the
  right.
- The groups as cards in **3 columns**:
  - Play + Money
  - Play safe + Help
  - Account + Log out, with the lost-phone line and version under it

**Smart button order (suggested):**
1. Unclaimed prize → **Claim your prize**
2. In a live drop → **Back to the live room**
3. Balance under ETB 10 → **Top up**
4. Otherwise the button is hidden.

**Where the rows lead:** limits, reality check, take a break, settings, language and help open the existing V2 pages,
unchanged. Prize delivery and Claim open confirm delivery. Log out returns to sign-in.

---

## 5. Backend / data

The wallet, claim and limits endpoints stay as in V2. The changes:

- `GET /v1/me/drops`:

  ```
  {
    live: [...],
    upcoming: [{ code, title, image, startsAt, entryPaid, reminderOn }],
    finished: [{ code, title, image, endedAt, result: won|lost|cancelled,
                 spentEtb, bidsCount, winnerNickname?, refundEtb?, prizeClaimed? }],
    dailyLimit: { limitEtb, usedTodayEtb }
  }
  ```

  There is **no `month` block**.
- Wallet needs `dailyLimit.usedTodayEtb`.
- Transactions:
  - New query parameters: `type` (chips) and `q` (reference search).
  - Every row carries its reference: `DRP-…` for entry fees and bids, `TB-…` for telebirr top-ups.
  - Results come back grouped by day in the user's time zone.
- Me needs a `nextAction` (`claim | liveRoom | topup | null`) to drive the smart button.

## 6. Done checklist

- [ ] One mint button per screen. Claim is dark on My drops and mint on Me.
- [ ] Phone numbers are masked everywhere.
- [ ] The limit used today matches today's transactions.
- [ ] Refunds show on both My drops and Transactions.
- [ ] Amharic doesn't clip; long product names end in "…" on the phone.
- [ ] Empty states: My drops (built); Transactions and Recent should use the same pattern.
- [ ] No "This month" numbers anywhere.
