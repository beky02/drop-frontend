---
id: F105
title: "Wallet and Transactions (the owner, 10 Dec 2026): phone row 11 and desktop row 5 (one page, Transactions as its right panel)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F100b] # main f68adea9 (pushed)
frames: ["Final · Wallet & top up", "Final · Transactions", "Desktop · Wallet & top up"]
touches_money: true # balance, ledger amounts and signs, refunds
touches_live: false
touches_ui: true
touches_api: false # reads only what 0.13.47 serves: /wallet, /wallet/ledger (group, q), /me, /config
touches_security: true # own masked phone (rule 9)
owns:
  - docs/tasks/F105/**
  - apps/miniapp/src/features/wallet/**
  - apps/miniapp/src/features/transactions/**
  - "packages/i18n/src/messages/wallet/** and packages/i18n/src/messages/transactions/**: new strings from the boards"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/me/wallet` and `/me/transactions` only (lane A appends its two; a merge conflict there is one line each)"
  - e2e/wallet*.spec.ts
  - e2e/transactions*.spec.ts
  - e2e/desktop-wallet*.spec.ts
---
# F105 — Wallet and Transactions, phone and desktop

**Read first:**
- **The boards:** `docs/tasks/F105/design/V3Wallet.dc.html` (phone; `page="transactions"` draws Transactions) and
  `DkWallet.dc.html` (desktop).
- **Rendered images:**
  - phone: `FinWalletEN.png` and `FinTransactionsEN.png`, plus the Amharic `FinWallet.png` and `FinTransactions.png`;
  - desktop: `DeskWalletEN.png`, plus the Amharic `DeskWallet.png`.
- **The owner's handover:** `docs/tasks/F104/design/handover.md`, sections 2 and 3. "Decided" below wins over it.
- **What it builds on:**
  - today's `features/wallet/` (phase 1's demo variant: the balance, the demo line, the eye toggle, History, the last 3
    rows) and `features/transactions/` (`GET /wallet/ledger` with `group` and `q` (B24), the bid folding in
    `ledger-groups.ts`, top-ups hidden while `flags.topup` is off);
  - `lib/addis-date.ts` for day groups;
  - F98's CSS-decided first paint and F102's lazy desktop chunks.
- CLAUDE.md rules 3, 8, 9 and 12; the memories on small tests per task and on API calls only when needed.

## Goal
Restyle Wallet and Transactions on the phone to row 11 of the final design. On desktop (1024 px and wider), make them one
page from row 5: the balance on the left, the Transactions panel on the right.

## Scope
1. **Wallet, phone** (`/me/wallet`):
   - **The balance card:** "Balance" and the amount (`GET /wallet`, `formatEtb()`), the eye toggle (kept on the device,
     as today), the History pill (opens Transactions), and phase 1's demo line and demo-low line as today.
   - **The top-up card** ("How much to top up?") only while `flags.topup` is on. See Decided: in phase 1 it isn't drawn
     and isn't built now.
   - **Recent:** the 3 latest rows in the new row style, and **See all ›**.
   - **Empty Recent:** the same pattern as My drops' empty state.
2. **Transactions, phone** (`/me/transactions`):
   - **The balance strip.** Its ink **+ Top up** shows only with `flags.topup`.
   - **The search box** "Search by reference" → `q`. Only letters, digits and `-` are sent. Anything else shows "no
     results" without a request (the contract's 422 rule).
   - **The chips:** All · Top-ups (only with `flags.topup`) · Entry fees · Bids · Refunds → `group`, scrolling sideways.
     A deep link `?q=DR-XXXXX` (from My drops' cancelled card, F104) fills the search.
   - **Day groups:** Today · Yesterday · "Mon, 7 Dec", in Addis time (Amharic as the board: ዛሬ · ትላንት · ሰኞ፣ ኅዳር 28).
   - **The row anatomy:**
     - the icon per group;
     - the title from `group` and `productName` (or `label`), with the bid number;
     - the time and `reference`;
     - the amount: money out in ink with a minus, money in in green with a plus (`amountSantim`'s sign);
     - long titles end in "…" on the phone;
     - bids in one drop within the same minute fold into one row ("Bids #1–2", refs "B01, B02"), on today's folding rule
       if it matches; otherwise this rule.
   - **The footer:** the top-up line with Chat with us only with `flags.topup`. Chat with us comes from
     `support.chatUrl` and is hidden when null.
3. **Wallet, desktop** (append `/me/wallet` and `/me/transactions` to `DESKTOP_PAGES`; both routes draw this page):
   - H1 "Wallet";
   - the left column (~364 px): the dark balance card with the eye. Its "e.g. a phone drop: the entry + 7 bids" line is
     only with `flags.topup`, and the top-up card is only with `flags.topup`;
   - the right column: the Transactions panel, with the title and search box beside it, the chips, the day groups, full
     product names, and the footer notes ("Cancelled drops are refunded here, every birr." always; the top-up line only
     with `flags.topup`);
   - no History button;
   - `/me/transactions` on desktop opens this page with the panel focused (the search box takes focus).
4. **States:** loading skeletons (desktop-shaped from the first paint), the empty ledger, "no results" for a search or a
   chip, error and offline as the app's, signed out as today.

## Acceptance criteria
1. **Boards matched**, in en and am, with `checkScreen()` passing:
   - Wallet and Transactions at 360 px, in phase 1 (no top-up card, no + Top up, no Top-ups chip);
   - desktop Wallet at 1440, 1280 and 1024 px.
2. **Search and chips:**
   - Search and chips send `q` and `group` with the cursor rules. A disallowed character sends nothing and shows "no
     results".
   - `?q=` deep links fill the search (unit + e2e).
3. **Day groups** follow Addis time (unit test with a pinned clock, as F42 and F96 do).
4. **Signs and money:**
   - Every amount comes from `amountSantim` through `formatEtb()`.
   - Money in is green with a plus, money out ink with a minus.
   - The bid folding has a unit test.
5. **Phase 1:** with `flags.topup` off there's no top-up card, + Top up, Top-ups chip or top-up footer line, and no
   telebirr wording. With `flags.saferPlay` off there's no limit line (unit test on the flags).
6. Every route stays under the 300 kB gate.
7. **The task gate is green:** small tests only. That's `pnpm check-changed`, the touched Vitest files,
   `pnpm build:mock`, the wallet, transactions and desktop e2e specs, and `pnpm size`.

## Decided (the PM, 10 Dec 2026; the owner's standing calls)
- **No contract change:**
  - `GET /wallet/ledger` already takes `group` and `q` (B24) and carries `reference`, `productName` and `bidNumber`.
  - Days are grouped on the client in Addis time.
  - `GET /wallet` has `todaySpentSantim` and `dailyLimitSantim`, but they're shown only with `flags.saferPlay`.
- **Phase 1 (rule 12): top-ups are out, as today.**
  - The top-up card, + Top up, the Top-ups chip, the top-up footer line, the telebirr row and the example-drop lines
    aren't drawn while `flags.topup` is off.
  - The new top-up card isn't built in this task. Phase 2's top-ups ([F04g](../F04g/spec.md)) take the new board, and
    its money copy (what each amount covers, the PIN note) needs the owner's approval then.
- **Limits:** the limit line shows only with `flags.saferPlay`.
- **Routes stay as built:** `/me/wallet` and `/me/transactions` (the handover's `/wallet` paths are the designer's).
- **Copy:**
  - New strings come from the board in en and am, the am copied literally.
  - "Cancelled drops are refunded here, every birr." is on the board.
  - Money copy that isn't on a board or already approved: stop and ask the PM.

## Notes
- **Size:** M–L (two pages on the phone, one desktop page). The owner expects it quickly: no contract work, no new routes,
  no top-up card.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and security-reviewer.
- **The Mac is short on memory:** run Playwright with `--workers=2` and turbo with `--concurrency=2`. Lane A runs at the
  same time.
- **Smoke:** none per task. The PM runs the full verify and the full smoke on main after both lanes merge (the owner, 10
  Dec).
- Lane B, alongside F104 (lane A). Merge yourself into local main when the task gate is green (never push).
