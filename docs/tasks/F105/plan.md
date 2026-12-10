# F105 plan: Wallet and Transactions, phone row 11 and desktop row 5

**Auto-approved** (chain mode, lane B, 10 Dec 2026). The lead's scope: ready, L (~3–3.5 h), no split (fallback: phone
pages and the fold first, the desktop page second).

## Understanding
Restyle `/me/wallet` and `/me/transactions` at phone width to the owner's row-11 boards (V3Wallet, `page="transactions"`),
and from 1024 px draw both routes as one desktop Wallet page (DkWallet): the dark balance card on the left, the
Transactions panel (title + search, chips, Addis day groups, full names, footer note) on the right. Phase 1 stays as
today: demo money, no top-up card or controls, no limit line. Every amount stays the API's signed `amountSantim` through
`formatEtb()`; the fold rule moves to the board's (bids of one drop within the same minute). No contract change, no new
read: `/wallet`, `/wallet/ledger` (`group`, `q`), `/config`, and the drop lists the demo-low rule already reads.

## Doc conflicts and decisions
- **D1 fold rule.** The board folds bids "within the same minute" (Bid #4 7:58, Bid #3 7:56, Bids #1–2 7:53); today folds
  every consecutive bid of a drop in a day, so today's rule doesn't match and the spec says to take the board's:
  consecutive `BID_DEBIT` rows of one drop in the same Addis minute fold ("Bids #1–2", "DRP-7K2Q9-B01, B02",
  "…B01…B03"). The refund fold (entry + N bids, only with the entry refund) is unchanged.
- **D2 the standalone phone row goes.** The new board shows the own masked number only in the top-up card's telebirr row
  (phase 2). Phase 1's Wallet is the balance card and Recent, so the "masked number · Verified by SMS" row (F34a D11) is
  removed and the page no longer reads `/me` (one read fewer; Me's card keeps the number). Rule 9 is then trivially met.
- **D3 no limit line in this task** (the lead's recommendation). The board's "Daily limit ETB 300 · ETB 38 used today."
  differs from the approved `wallet.limitNote`, and safer play is parked (F06i). Nothing is drawn with `flags.saferPlay`
  off (AC5's test); the line comes with safer play.
- **D4 the top-up footer isn't built** ("A top-up shows here within 2 minutes. Still missing? Chat with us ›", phone and
  desktop). Its 2-minute promise conflicts with the contract (`POST /wallet/topups`: a credit "has no time bound … so
  don't promise one"), and it is hidden in phase 1 anyway. F04g takes it with the owner's copy. Non-blocking ask in the
  report. "Chat with us" only lives in that line, so it waits too.
- **D5 the "e.g. a phone drop: the entry + 7 bids" line isn't built**: its figures are worked out from an example drop
  (F04g's money copy, owner approval then); hidden in phase 1 either way.
- **D6 + Top up** (the phone strip's ink button) is built behind `flags.topup` and opens `/me/wallet/` (the board).
- **D7 desktop aside 440 px from 1280 px** (the board's code and render), **364 px below** (the handover's figure, so the
  panel keeps its room at 1024–1279); the panel takes the rest (review S3).
- **D8 one desktop page on both routes.** Chips and search live in the URL of the route it's on (`usePathname`, replaced,
  never pushed, no scroll). `/me/transactions` focuses the search box once on desktop; the phone never autofocuses.
- **D9 titles:** the phone truncates the title and the sub line with "…" (the board); desktop wraps (full names).
  *Revised while implementing:* checkScreen fails any cut-off text, ellipsis included (06-acceptance §8, F39), so a phone
  title clamps at two lines instead of one with "…", and the sub line (time · reference) wraps where it must. A deviation in
  report.md.
- **D10 empty states** have no frame: a local card in My drops' empty pattern (mint circle, receipt icon) with the
  approved `transactions.emptyTitle` and `emptyBodyDemo`/`emptyBody`, no CTA (no new copy). Used by Recent and by the
  empty ledger (phone and desktop).
- **D11 styles in CSS modules** (wallet, transactions, the row, the desktop page and its skeleton): new Tailwind utilities
  would grow every route's stylesheet (`/` is at 297.21 of 300).
- **D12 desktop states:** loading = the skeleton's shapes in place (F98); the wallet read failing = H1 + the app's G-state
  (offline or generic) across the page; the ledger failing = the G-state inside the panel; signed out = the H1 alone
  (as today: no balance the server didn't send). This also takes BACKLOG's F98 "error and offline at desktop width" for
  this page.
- **D13 icons from the board:** the bid tile's hand tap (was coins), the History pill's list icon, tiles 36 px radius 12.
- **D14 reads:** the phone Recent reads the unfiltered first page; the desktop panel reads the URL's filtered key
  (unfiltered = the same key). The demo-low rule's reads move into a hook both wallet layouts call (unchanged reads).
- **D15 copy:** new keys `transactions.refundNote` ("Cancelled drops are refunded here, every birr.", in money-copy.md's
  sense already) and `transactions.topup` ("Top up"), en and am copied by script from the board. `/me/transactions` adds
  the `wallet` namespace (the desktop page draws the balance card there).
- **D16 files outside `owns`:** `apps/miniapp/src/lib/page-messages.ts` (D15, one line); `e2e/desktop-off-phone.spec.ts`
  (its coverage test fails until each `DESKTOP_PAGES` entry is opened: two visits); `shell/desktop-pages.test.ts` (the
  list's exact-equality test). Lane A edits the same three; on a conflict keep both sides.
- **D17 the phone's bottom bar (added while implementing):** both row-11 boards draw the BottomNav with Me current under
  Wallet and Transactions (the page keeps its own BackBar). Done the F103 way: `"/me/wallet"` and `"/me/transactions"`
  join `NAV_ONLY` in `apps/miniapp/src/shell/app-shell.tsx` (+ its test; outside owns). F104 adds `"/me/drops"` to the
  same object (its status note invites this): on a conflict keep every line.
- **Backlog rows taken:** F34b's chip end padding in Amharic at 360 px (the chips are restyled; checked in the screens);
  F98's error/offline at desktop width (this page); F10 D3's refund ledger label (ticks once the refund row matches).

## Design
- **API:** `walletQuery`, `ledgerPagesQuery(api, { group, q })`, `LEDGER_Q`, `configQuery` via `useConfig` (unchanged).
  No MSW change: e2e sets rows on the mock's db (two bids in one minute for the fold).
- **Shared ledger view** (`features/transactions/use-ledger.ts`): `useLedger({ api, session, group, q, topup })` → the
  query, the effective group (TOPUP off in phase 1), `days`, and a `status` (`noResults` | `loading` | `failed` |
  `empty` | `rows`), with today's rules (unsendable text and a 422 on a filtered first page read "no results").
- **Phone Transactions** (`transactions-screen.tsx`): the strip (wallet icon, Balance, amount masked by Hide balance;
  + Top up with `flags.topup`), `SearchBox` (`basePath`, `autoFocus`), `FilterChips`, `Days` (white card a day), Show
  more, states. `TransactionsRoute` = Suspense → URL → `WalletLayout` with this page as the phone layout.
- **Phone Wallet** (`wallet-screen.tsx`): balance card (Balance + Demo money, 32/40 amount, eye, History pill), the demo
  note and demo-low lines, Recent (3 rows) + See all ›, the empty card. `WalletScreen` = `WalletLayout` with it.
- **Layout switch** (`features/wallet/wallet-layout.tsx`, F100/F103's way): desktop → `LazyBoundary` (fallback: the
  phone layout; holding: the skeleton; `reportDesktopFailure`) around `LazyDesktopWallet`; phone → the phone layout,
  `lg:hidden` unless a chunk failed, plus the skeleton `hidden lg:block` while `useDesktopLoading()`.
- **Desktop page** (`features/wallet/desktop/`): `desktop-wallet.tsx` (H1 40/48; aside: the dark card with the eye, the
  demo label/note, demo-low; main: the panel with title + 300 px search, chips, day labels with rows on hairlines, Show
  more, the footer note), `desktop-wallet-lazy.tsx`, `wallet-skeleton.tsx` (first load; `data-desktop-skeleton="wallet"`)
  and their CSS modules; mark `data-desktop-wallet`.
- **Row** (`components/ledger-row.tsx` + `ledger-row.module.css`): `layout: "phone" | "desk"`; icon by group, title
  (approved lines, `label` fallback), "time · reference" (unbroken reference), signed amount (green + / ink −, zero no
  sign); folds stay buttons opening into their rows.
- **Query keys:** unchanged (`wallet`, `ledger` with filters). **Errors:** NETWORK → G offline; 422 on a filtered first
  page → no results; other → `GenericError`. **Idempotency:** none (reads only). **ETB shown:** the balance
  (`balanceSantim`), each row's `amountSantim`, fold totals (sum of the rows' santim). **i18n:** D15.
- **Shell:** `DESKTOP_PAGES` gets `/me/wallet` and `/me/transactions` ("everyone").

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| V3Wallet | /me/wallet | demo, hidden, demolow, loading, error, offline | wallet.spec (mock db, scenarios) | wallet-<state>-<am\|en> |
| V3Wallet | /me/wallet | empty Recent | ledger emptied on the db | wallet-empty-* |
| V3Wallet tx | /me/transactions | all, open, entry, bid, refund, search, none, empty, offline | wallet.spec (pinned noon; two bids moved into one minute for the fold) | transactions-<state>-* |
| V3Wallet tx | /me/transactions?q=DR-… | deep link fills the search | wallet.spec | transactions-deeplink-* |
| DkWallet | /me/wallet | board at 1440, 1280, 1024 | desktop-wallet.spec | desk-wallet-<w>-* |
| DkWallet | /me/transactions | the panel focused (search has focus) | desktop-wallet.spec | desk-wallet-tx-1440-* |
| DkWallet | /me/wallet | loading (skeleton), empty, no results, error, offline | desktop-wallet.spec | desk-wallet-<state>-1440-* |
| DkWallet | /me/wallet | JS off: the exported HTML's desktop shape | desktop-wallet.spec | (assertion) |

## Files
- `docs/tasks/F105/{plan,report,spec}.md`: the task's record.
- `apps/miniapp/src/features/transactions/ledger-groups.ts` (+ `.test.ts`): D1.
- `…/transactions/use-ledger.ts`: the shared ledger view (phone and desktop).
- `…/transactions/components/ledger-row.tsx` + `ledger-row.module.css`: the row anatomy, D9, D13.
- `…/transactions/transactions-screen.tsx` + `transactions.module.css` (+ `transactions.test.tsx`): the phone page.
- `…/wallet/wallet-screen.tsx` + `wallet.module.css` (+ `wallet.test.tsx`): the phone page, D2.
- `…/wallet/use-demo-low.ts`: Me's demo-low rule for both layouts.
- `…/wallet/wallet-layout.tsx`: the width switch both routes use.
- `…/wallet/desktop/{desktop-wallet,desktop-wallet-lazy,wallet-skeleton}.tsx`, `desktop.module.css`,
  `skeleton.module.css`, `desktop-wallet.test.tsx`: the desktop page.
- `packages/i18n/src/messages/transactions/{en,am}.json`: D15.
- `packages/i18n/src/messages/wallet/{en,am}.json`: `wallet.topup` and `wallet.verification` removed (only the old
  own-number row read them, D2; the i18n check fails a key no code reads; the top-up sheet has its own copy).
- `…/wallet/wallet-icons.tsx`: the eye and the History list icon (the feature's own: kit icons land on every route).
- `…/transactions/ledger-parts.tsx` + `ledger-parts.module.css`: the search, day groups, empty, no results and Show more
  both layouts draw.
- `apps/miniapp/src/shell/desktop-pages.ts` (+ `.test.ts`): two entries.
- `apps/miniapp/src/lib/page-messages.ts`: `wallet` on `/me/transactions` (outside owns, D16).
- `apps/miniapp/src/shell/app-shell.tsx` (+ `app-shell.test.tsx`): Wallet and Transactions in `NAV_ONLY` (outside owns,
  D17).
- `e2e/wallet.spec.ts`: the new states; `e2e/desktop-wallet.spec.ts` (new); `e2e/desktop-off-phone.spec.ts` (outside
  owns, D16).

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | e2e/wallet.spec.ts `wallet-*`, `transactions-*` (checkScreen, en/am, 360) | phone boards in phase 1 |
| 1 | e2e/desktop-wallet.spec.ts `desk-wallet-{1440,1280,1024}-*` | desktop board, three widths |
| 2 | transactions.test.tsx "a chip sets ?group=…", "the search reaches the URL…", "text the contract can't take…", "a server 422…" | `group`/`q` sent, cursor rules, no request for bad text |
| 2 | transactions.test.tsx "My drops' cancelled card links ?q=DR-…"; desktop-wallet.test.tsx "a chip stays on the route's own URL", "the search reaches the route's URL…"; e2e `transactions-code-*`, desktop "a chip and the search replace the route's own URL" | deep links (unit + e2e) |
| 3 | transactions.test.tsx "Today is Addis's day, not the phone's", "days read Today and Yesterday…", "in am, a day past Yesterday reads the Ethiopian month" | Addis day groups |
| 4 | ledger-groups.test.ts "the board's story", "the same minute is the clock's"; transactions.test.tsx "…bids of one drop in one minute fold…", zero/credit tests; wallet.test.tsx "Recent: the newest 3 rows…" | signs, totals, fold |
| 5 | wallet.test.tsx / transactions.test.tsx / desktop-wallet.test.tsx "phase 1: no top-up card, + Top up, Top-ups chip, footer, telebirr wording"; "no limit line with saferPlay off" | phase 1 flags |
| 6 | `pnpm size` | every route < 300 kB |
| 7 | the gate (report) | green |

## Risks
- **Money:** the fold change could misstate totals: exact-string tests on totals and signs; the refund fold's tests stay.
- **Bundle:** `/` at 297.21. The desktop page is its own lazy chunk; styles in CSS modules; no kit or shell additions;
  every route measured by `pnpm size`.
- **Privacy:** the phone row goes (D2); no number shown on these pages.
- **a11y:** chips keep 48 px targets; autofocus only on desktop `/me/transactions`; Amharic captions ≥ 13 px, 1.5.
- **Lane conflicts:** D16's three files and `desktop-pages.ts`: keep both sides.

## Out of scope
The top-up card, + Top up's destination card, the example line, the top-up footer and Chat with us (F04g); the limit
line (safer play); mock changes; My drops' empty state (F104); Me (F104).

## Sub-tasks
None (L, under the ~4 h split line).
