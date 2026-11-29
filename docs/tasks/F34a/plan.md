# F34a plan: Wallet and transactions

**Auto-approved** (`/task F34 auto`, chain mode, lane mode; the PM's start message 29 Nov 2026). The lead's scope: F34 is
L, ~7–9 h, past ~4 h, so split: **F34a** (H1, H2, the `/wallet` delete; ~4 h, this plan) and **F34b** (I1, I2, I5, I3,
the `/settings/*` deletes; after F31a, which rewrites `features/fairness/**` and `mocks/areas/public/**`).

## Understanding
`/me/wallet` shows the demo balance (`GET /wallet`, formatted once), labelled demo money while `config.money.demo`, an
eye toggle that hides it (the device-prefs store, kept across reloads), History, the own masked number with "Verified by
SMS", and the last 3 ledger rows. `/me/transactions` lists `GET /wallet/ledger` newest first in pages of 50, grouped by
Addis day. The search (`?q=`) and the chips (`?group=`) reach the request, and folds make a drop read as one story:
consecutive bids of one drop on one day fold into "Bids #1–2", and a cancelled drop's refunds into one refund row.
Top-ups stay hidden in phase 1. `/wallet` goes.

## Doc conflicts and decisions
- **D1: the split** (the lead). The PM adds the board rows.
- **D2: copy** (`docs/tasks/F34/copy.md`, sent to the PM).
  - Used as written: the handoff's `wallet` and `transactions` lines; the approved `transactions.rowBid`, `rowRefund`,
    `filters` and `rowDemo`, `money.demo`, `money.demoNote` and `me.verification`; V1's `wallet.balance` and
    `entryRow`.
  - Drafted, then approved by the owner (29 Nov 2026; Amharic to the native review): the bid fold `rowBids` (the
    board's), the refund line `refundSub` (the board's, with the count), and `noResults`.
- **D3: no contract sync** (the PM). Main is on 0.13.16, where B24's ledger fields are served.
- **D4: `group` is served and required**, so `label` is the row text only for OTHER (ADMIN_ADJUSTMENT). TEST_CREDIT
  reads `rowDemo`.
- **D5: the search** sends the trimmed text as `q` after 400 ms. Text with characters outside `[A-Za-z0-9-]`, or
  longer than 32, isn't sent; it shows "no results", and so does a server 422 (BACKLOG's F34 row).
- **D6: the folds** (`ledger-groups.ts`, pure), newest first:
  - consecutive BID rows of one `dropCode` on one Addis day (two or more) fold into "Bids #lo–hi · product":
    - their total;
    - the newest one's time;
    - references "DRP-XXXXX-B01, B02" for two, "DRP-XXXXX-B01…B03" for more;
    - a tap opens them into the single rows (a button, `aria-expanded`);
  - consecutive DROP_CANCEL_REFUND and ENTRY_FEE_REFUND rows of one drop on one day fold into "Refund · product" with
    "cancelled · entry + N bids" and their total, only when the entry refund is in the run (else single rows: the line
    never claims an entry; review S2). A DISPUTE_REFUND stays a single row, with the server's label (`rowRefund` is
    approved for cancelled drops only).
  - A row of another drop between two breaks the fold.
- **D7: days:** "Today", "Yesterday" (common's), else the weekday and date in Addis time: "Mon, 23 Nov" in en, the
  weekday and the Ethiopian month and day in am (the board's "ሰኞ፣ ኅዳር 14"). A `dayHeading` helper goes in
  `packages/i18n/src/format.ts`.
- **D8: amounts:**
  - spend is "− ETB X" in text colour (the board's indigo), credits "+ ETB X" in green;
  - all `formatEtb(|amountSantim|)` with the sign from `amountSantim`;
  - a fold's total is the sum of its rows' santim.
- **D9: the eye toggle:** a button "Hide balance" with `aria-pressed`. While pressed, the balance reads "ETB •••" (the
  WalletChip's mask), from F24's `hideBalance` (the store's storage wrapper keeps it across a reload).
- **D10: the waiting top-up:** no line while `flags.topup` is off (copy.md question 2); it is never added to the balance.
- **D11: the own number:** `Me.phoneMaskedOwn ?? Me.phoneMasked` (as Me's card), with "Verified by SMS" only when
  `Me.verification` is SMS (as Me's card; drop-backend doesn't send it yet, B22: then no line; review S1). No telebirr line
  in phase 1.
- **D12: chips:** All · Entry fees · Bids · Refunds ("Top-ups" hidden while `flags.topup` is off: the owner).
  - OTHER rows show under All only.
  - A chip and the search stay in the URL (`router.replace`), so Back keeps them.
- **D13: `/wallet`** is deleted (page and route row). Its visits in `e2e/session.spec.ts` move to `/me/wallet/`.

## Design
- **API** (`queries/wallet.ts`): `walletQuery` (kept) and `ledgerPagesQuery(api, {group, q})`, an infinite query keyed
  `["ledger", group, q]` (user-scoped).
- **Mock** (`mocks/areas/wallet/`): GET /wallet/ledger reads `group`, `q` (a reference prefix ignoring case, or a whole
  drop code) and `cursor` (50 a page), with 422 for a bad `q` or `group`.
- **Feature:**
  - `features/wallet/wallet-screen.tsx` (H1);
  - `features/transactions/{transactions-screen.tsx, ledger-groups.ts, components/ledger-row.tsx}` (H2, and H1's
    Recent through the same row);
  - kit: BackBar, SearchField, FilterChips, EmptyState, Skeleton, `States` offline.
- **Money shown:** `Wallet.balanceSantim`, each `amountSantim`, the fold totals. Nothing else.
- **i18n:** `wallet` (rewritten for V2: H1's lines) and `transactions`.

## Screens and states
| frame | route | state | screenshot |
|---|---|---|---|
| V2Wallet | `/me/wallet/` | demo balance, Recent | `wallet-demo` |
| V2Wallet | `/me/wallet/` | balance hidden | `wallet-hidden` |
| — | `/me/wallet/` | loading, error, offline | `wallet-{loading,error,offline}` |
| V2Transactions | `/me/transactions/` | the list with folds | `transactions-all` |
| V2Transactions | `/me/transactions/` | a fold opened | `transactions-open` |
| V2Transactions | `?group=ENTRY` / `BID` / `REFUND` | each chip | `transactions-{entry,bid,refund}` |
| V2Transactions | `?q=DRP-…` | search | `transactions-search` |
| V2Transactions | `?q=zz` | no results | `transactions-none` |
| V2TransactionsEmpty | `/me/transactions/` | empty | `transactions-empty` |
| — | `/me/transactions/` | offline | `transactions-offline` |

## Files
- `apps/miniapp/app/me/{wallet,transactions}/page.tsx`; `apps/miniapp/app/wallet/page.tsx` deleted.
- `apps/miniapp/src/features/wallet/**`, `apps/miniapp/src/features/transactions/**` (with their tests;
  `wallet/balance-text.ts`, H1 and H2's masked balance, and `transactions/components/receipt-icon.tsx` after review).
- `packages/i18n/src/messages/{wallet,transactions}/{en,am}.json`.
- `packages/api/src/queries/wallet.ts` (+ its test row), `packages/api/src/mocks/areas/wallet/**`.
- `e2e/wallet.spec.ts`; `e2e/session.spec.ts` (`/wallet/` → `/me/wallet/`).
- `apps/miniapp/src/routes.ts` (the rows), `apps/miniapp/src/lib/page-messages.ts` (the entries).
- **Outside `owns`:**
  - `packages/i18n/src/format.ts`: the `weekday` and `month` date formats for the day headings;
  - `packages/api/src/queries.test.ts`: the ledger keys' rows;
  - `packages/ui/src/v1-files.txt`: the deleted `/wallet` page;
  - `e2e/smoke.spec.ts` and `e2e/welcome.spec.ts`: their `/wallet/` visits move to `/me/wallet/`;
  - `e2e/session.spec.ts`: its log counts the session's own requests (the real wallet page reads more than the old
    placeholder did);
  - `e2e/live-backend.smoke.ts`: F34a's real-backend test (H1 and H2 for the smoke's new account), after F32b's
    pattern.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `wallet.test.tsx` | the balance formatted once; Hide balance masks it and survives a remount; no preset, top-up or PIN with `flags.topup` off; `waitingTopupSantim` never added |
| 2 | `ledger-groups.test.ts` | the bid fold and its sum; another drop breaks it; the refund fold (entry + N bids); Addis days |
| 3 | `transactions.test.tsx` | a chip sets `?group=` and the request; the search sets `?q=` after the debounce; both kept on Back (the URL); OTHER's `label`; a 422 → no results |
| 4 | `e2e/wallet.spec.ts` | `checkScreen()` en + am for every row above |
| 5 | `e2e/routes.spec.ts` / `wallet.spec.ts` | `/wallet/` is the not-found page |
| 6 | report.md | the gate |

## Risks
- **Money:** every amount is the API's santim through `formatEtb` (a fold sums santim before formatting). The sign comes
  from the data; there are no literals.
- **Privacy:** the own mask only (the API's).
- **Bundle:** two routes; the ledger code is shared by H1 and H2.

## Out of scope
F34b's screens; top-ups and their footer (phase 2); limits notes (P5).
