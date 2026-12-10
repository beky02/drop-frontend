# F105 — Report

## Review brief
- **What:** Wallet (`/me/wallet`) and Transactions (`/me/transactions`) restyled to the owner's row-11 phone boards, and
  from 1024 px one desktop Wallet page on both routes (the dark balance card left, the Transactions panel right), from
  the "Desktop · Wallet" board. Phase 1 only: no top-up card, + Top up, Top-ups chip or top-up footer while
  `flags.topup` is off; no limit line (D3).
- **Ledger:** `transactions/ledger-groups.ts` (bids fold only within one clock minute, D1), `use-ledger.ts` (one ledger
  read per view, its status), `ledger-parts.tsx` + `.module.css` (search, day groups, empty, no results, Show more, both
  layouts), `components/ledger-row.tsx` + `.module.css` (the board's row: tiles, titles, signed amounts).
- **Phone:** `wallet/wallet-screen.tsx` + `wallet.module.css` (balance card, Recent or the empty card; the own-number row
  removed, D2), `transactions/transactions-screen.tsx` + `transactions.module.css` (balance strip, chips, rows).
- **Desktop:** `wallet/wallet-layout.tsx` (the width switch both routes use), `wallet/desktop/{desktop-wallet,
  desktop-wallet-lazy,wallet-skeleton}.tsx` + `desktop.module.css`, `skeleton.module.css` (lazy chunk, F98 first paint).
  The chip and the search replace the route's own URL; `/me/transactions` focuses the search once.
- **Shared:** `wallet/use-demo-low.ts` (Me's demo-low rule for both layouts), `wallet/wallet-icons.tsx`.
- **Outside owns:** `lib/page-messages.ts` (wallet copy on `/me/transactions`), `shell/desktop-pages.ts` (+ test),
  `shell/app-shell.tsx` (+ test: the bottom bar on both phone pages, D17), `e2e/desktop-off-phone.spec.ts` (two visits).
- **Copy:** `transactions.refundNote`, `transactions.topup` from the board (am copied by script); `wallet.topup` and
  `wallet.verification` removed (only the old own-number row read them).
- **Risk:** fold totals and signs (money), the Addis day split, `/` near the 300 kB gate, lane A's edits to the same
  shell files. **Decisions:** auto-approved plan D1–D17. **Not done:** the top-up card, example line and top-up footer
  (F04g; the footer's "within 2 minutes" conflicts with the contract), the limit line (safer play).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), on `30307df5`:
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 10 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 121/121: wallet 15 + desktop-wallet 16, transactions 31, ledger-groups 9, app-shell, desktop-pages | `pnpm exec vitest run src/features/wallet src/features/transactions src/shell/app-shell.test.tsx src/shell/desktop-pages.test.ts` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `pnpm exec prettier --check …` |
| mock build | PASS | `pnpm build:mock -- --concurrency=2` |
| e2e | PASS: wallet 35/35, desktop-wallet 28/28, desktop-off-phone + back (in the 104-test run with them) | `pnpm exec playwright test e2e/wallet.spec.ts e2e/desktop-wallet.spec.ts e2e/desktop-off-phone.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F100b's final, main's, in brackets): `/` 298.23 (297.21) · `/drop` 296.44 (295.44) · `/drops`
295.39 (294.38) · `/drop/live` 293.21 · `/drop/wait` 291.93 · `/me` 290.79 · `/drop/result` 289.28 · `/winner` 288.33 ·
`/practice/live` 287.55 · `/drop/joined` 287.13 · `/drop/bids` 285.89 · **`/me/wallet` 285.44 (277.34)** ·
**`/me/transactions` 284.87 (278.08)** · `/me/drops` 284.73 · `/winners` 284.57 · `/legal/terms` 283.71 ·
`/claim/status` 282.18 · `/claim` 282.07 · `/how-it-works` 281.26 · `/legal/privacy` 281.06 · `/help` 280.85 ·
`/me/notifications` 279.46 · `/claim/called` 279.36 · `/me/limits` 278.03 · `/fairness` 277.95 · `/practice` 276.96 ·
`/practice/quiz` 276.94 · `/practice/done` 276.63 · `/story` 274.91 · `/welcome` 274.17 · `/drop/joining` 271.33 ·
`/login/code` 268.57 · `/signup` 268.56 · `/login` 268.55 (267.55).
- **Every route +~1.0 kB (watch item):** compared with main's live build file by file, `/`'s first load holds no wallet
  code or CSS; Turbopack regrouped two shared shell chunks (12.1 + 12.0 kB) into three (8.0 + 9.5 + 7.6 kB) once the two
  wallet routes import the desktop switch the other desktop pages use (LazyBoundary, use-desktop, desktop-pages,
  skeleton shapes). `/` keeps 1.77 kB of headroom; F104 adds two more desktop routes, so the PM's size run on main after
  both merges is the one to watch (the owner, 7 Dec: no trims just to fit).
- `/me/wallet` +8.1 and `/me/transactions` +6.8: the shared ledger parts, both pages' CSS modules and the skeleton.

## Tests proven
Each broken once, seen red, restored (a script patched the source, ran the one test, restored it; 18/18 red):
| Test | What was broken |
|---|---|
| ledger-groups "the board's story", "the same minute is the clock's" | written before the code: red (2) on the old per-day fold, green after D1 |
| transactions "…bids of one drop in one minute fold…"; wallet "Recent: the newest 3 rows…" | the fold key without the minute (`bid:<code>`) |
| transactions "Today is Addis's day, not the phone's" | the day key in UTC instead of Africa/Addis_Ababa |
| transactions "phase 1: no Top-ups chip, no + Top up…" | the Top-ups chip shown whatever the flag; then + Top up shown whatever the flag |
| desktop-wallet "phase 1: no Top-ups chip…" | the desktop's Top-ups chip shown whatever the flag |
| transactions "My drops' cancelled card links ?q=DR-…" | the ledger read sent without `q` |
| desktop-wallet "/me/transactions draws the same page, its search focused once…" | `autoFocus` never set; then always set (focus on `/me/wallet` too) |
| desktop-wallet "a chip stays on the route's own URL…" | the chip replacing `/me/transactions/` whatever the route |
| desktop-wallet "the search reaches the route's URL after the debounce…" | the search's base fixed to `/me/transactions/` |
| desktop-wallet "the history failing: the state inside the panel…" | the panel's failed state never drawn |
| desktop-wallet "the wallet read offline…" | the wallet's error branch skipped (the panel drawn instead) |
| desktop-wallet "from 1024 px: the board's page…" | the refund footer removed |
| desktop-wallet "the demo-low line (Me's rule) in the card…" | `low={false}` on the desktop card |
| desktop-wallet "a desktop chunk that fails…" | the phone page kept `lg:hidden` after a failed chunk |
| wallet "Recent with no history: the empty card…" | the empty card not drawn |
| wallet "no own-number row…" | a masked number added back to the card |

## Self-review
- **Server is right:** read-only pages; the balance is `GET /wallet`'s figure, none drawn before it lands or signed out;
  a waiting top-up never added (test kept).
- **Money:** santim end to end; fold totals summed from the rows' integers (groupLedger, unchanged sums); `formatEtb`
  only at render (`useSignedEtb`, `useBalanceText`); no `/ 100`, `toFixed`, `parseFloat` in the two features.
- **Clock:** no countdown; the minute fold reads the server's `createdAt` only (no `Date.now()`, no timers but the
  search debounce).
- **Idempotency:** no writes.
- **New values:** `refundNote` only in the desktop footer; `topup` only on phone + Top up (behind `flags.topup`);
  `low` from `useDemoLow` on both cards; the panel's `base` from the route for the chip and the search alike.
- **Async tests:** each desktop test waits for the panel's rows or the state it asserts (`rowsLanded`, `findBy…`).
- **Static export:** the desktop page's `useSearchParams` sits inside LazyBoundary's `<Suspense>` and never renders at
  build; the build writes both routes.
- **Privacy:** no phone number on either page now (D2); grep finds no `phoneMask`/`+251` in the features.
- **Copy:** every string via `packages/i18n`; two new keys from the board, am copied by script; no banned words.
- **CSS:** new styles in CSS modules (D11); no inline `style` (grep).
- **Docs:** plan Files and the AC table updated to the code (D9 revised, D17 added, the removed keys).
