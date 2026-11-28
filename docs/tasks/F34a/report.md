# F34a report: Wallet and transactions

## Review brief
- **H1 `/me/wallet`** (`apps/miniapp/src/features/wallet/wallet-screen.tsx`):
  - the balance (`GET /wallet`, formatted once) with "Demo money" and its note while `config.money.demo`;
  - the eye toggle "Hide balance" (`aria-pressed`; F24's device-prefs store, kept across a reload);
  - History; the own mask (`phoneMaskedOwn ?? phoneMasked`) with "Verified by SMS";
  - Recent: the newest 3 rows, folded;
  - top-ups and limit notes render nothing in phase 1 (their flags are off), and a waiting top-up is never added.
- **H2 `/me/transactions`** (`features/transactions/`):
  - the ledger in pages of 50, grouped in Addis days (Today, Yesterday, then "Mon, 23 Nov" in en and the Ethiopian date
    in am);
  - the chips (All · Entry fees · Bids · Refunds; Top-ups hidden in phase 1) and the search live in the URL;
  - the search is debounced 400 ms and trimmed; text the contract can't take is never sent, and a 422 reads "no
    results".
- **Folds** (`ledger-groups.ts`, pure):
  - consecutive bids of one drop on one day fold into "Bids #1–4 · product" (their total, the newest time, "DRP-…-B01…B04"),
    and open into their rows;
  - a cancelled drop's refunds fold into "Refund · product" with "cancelled · entry + N bids".
- **API and mock:**
  - `ledgerPagesQuery` (`queries/wallet.ts`, key `["ledger", group, q]`);
  - the mock's ledger reads `group`, `q` (a reference prefix or a whole drop code) and `cursor`, with 422s;
  - refund rows, and `cancelledDropLedger()` for the screens that draw refunds.
- **Deleted:** `/wallet` (page, route row). The e2e visits `/me/wallet/`.
- **Where the risk is:**
  - the folds' sums and signs (money);
  - the copy drafts waiting for the owner (`rowBids`, `refundSub`, `noResults`; `docs/tasks/F34/copy.md`): the merge
    waits for the answer;
  - e2e files outside `owns` (smoke, welcome).
- **Not done:** F34b (How it works, Fairness, Help, limits, `/settings/*`); top-ups (phase 2).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,465, api 1,623, ui 785, live 237, core-ts 179, root 181. It took three fixes: a V1 type name (`text-display`), V1's wallet lines for V1's LedgerRow stories, and a test's direct localStorage | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/me/wallet` 264.56 kB, `/me/transactions` 265.72 kB; the largest route 282.26 kB | `pnpm size` |
| e2e | PASS 208 (wallet and transactions × en, am; session, smoke, welcome, routes, messages) | `pnpm build:mock && playwright test --project=static --grep …` |

## Self-review
- **Server is right:** nothing optimistic. The balance and every row are the API's, and the toggle only masks the
  display.
- **Money:**
  - santim end to end, formatted once by `formatEtb`;
  - a fold sums santim before formatting;
  - the sign comes from `amountSantim`;
  - no literals, and the waiting top-up is never added.
- **Clock:** no countdown. Day words come from the shared ticker (`useNow(60_000)`), and days are cut in Addis time.
- **Idempotency:** no writes.
- **Async tests:** each runs the timers past the reads; the debounce is tested before and after 400 ms.
- **Static export:** `useSearchParams` inside `<Suspense>`; both routes' headings are in the exported HTML.
- **Privacy:** the own mask only (the API's).
- **Copy:** `wallet` (rewritten for V2; V1's `credit` kept for V1's LedgerRow until F36) and `transactions`, en + am.
- **Screens:** 14 states × en, am.

## Tests proven
Each test failed against the break, then passed restored (`proofs-f34a.json`, `proofs-f34a-2.json`):

| test | what was broken |
|---|---|
| wallet "a waiting top-up is never added to the balance" | the waiting top-up added |
| wallet "Hide balance masks it, and it stays hidden after a reload" | the saved preference never read |
| folds "a bid of another drop between them breaks the fold; one bid alone stays a single row" | a run of one folded |
| folds "a bid of another drop between them breaks the fold …" | bids of any drop joining one run |
| folds "days split in Addis time …" | days cut in UTC |
| folds "a cancelled drop's refunds fold to one refund: the entry and N bids …" | the entry counted as a bid |
| history "the search reaches the URL 400 ms after the last key …" | no debounce |
| history "text the contract can't take is never sent: no results" | any text sent |
| history "a server 422 on the search reads no results, never an error" | the 422 shown as an error |
| history "a chip sets ?group= …" | the chip not reaching the URL |
| history "a chip sets ?group= … the request carries the group" | the group left out of the request |
| mock "q keeps a reference prefix, ignoring case, or a whole drop code's entries" | a drop code finding nothing |

## Screens
`e2e/wallet.spec.ts`, `checkScreen()` at 360×800, en and am: wallet demo, hidden, loading, error, offline;
transactions all (with a refund fold), open, entry, bid, refund, search, none, empty, offline. `/wallet/` is the
not-found page.

## Deviations from the design
- **The own mask** sits in its own card under the balance. The board draws it inside the top-up section (phase 2),
  with a telebirr badge.
- **Signed amounts** read "−ETB 8" / "+ETB 100" as the board writes them; the spec's "− ETB X" has a space.
- **The balance** is `text-h1` (26 px bold): the V2 scale has no 34 px size (the board's), and V1's `text-display` may not
  be used in a V2 file.
- **A long reference wraps** at its hyphens on 360 px when the fold's time is long ("DRP-0M5R0-B01…B04").

## Gaps
- **Copy waiting for the owner:** `transactions.rowBids`, `refundSub`, `noResults` (copy.md). They are built on the
  drafts.
- **The sample's ledger** has no refund (Selam_42 didn't play the cancelled drop). The refund fold's screens and tests
  add `cancelledDropLedger()`, which nets to zero.
