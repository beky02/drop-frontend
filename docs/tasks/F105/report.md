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
The task gate (the owner, 9 Dec 2026: small tests per task), first on `30307df5`, re-run after the review fixes on
`deb25216` (main unchanged at `72b63db4`, so `git merge main` was a no-op):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 10 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 123/123 (wallet, desktop-wallet, transactions, ledger-groups, app-shell, desktop-pages) | `pnpm exec vitest run src/features/wallet src/features/transactions src/shell/app-shell.test.tsx src/shell/desktop-pages.test.ts` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `pnpm exec prettier --check …` |
| mock build | PASS | `pnpm build:mock -- --concurrency=2` |
| e2e | PASS 110/110: wallet 35/35, desktop-wallet 28/28, desktop-off-phone + back (and a one-off probe of the am chip strip's end inset, review D2: the last pill ends at 343.6 of 360 px when scrolled to the end; deleted) | `pnpm exec playwright test e2e/wallet.spec.ts e2e/desktop-wallet.spec.ts e2e/desktop-off-phone.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F100b's final, main's, in brackets): `/` 298.23 (297.21) · `/drop` 296.44 (295.44) · `/drops`
295.39 (294.38) · `/drop/live` 293.21 · `/drop/wait` 291.93 · `/me` 290.79 · `/drop/result` 289.28 · `/winner` 288.33 ·
`/practice/live` 287.55 · `/drop/joined` 287.13 · `/drop/bids` 285.89 · **`/me/wallet` 285.57 (277.34)** ·
**`/me/transactions` 284.92 (278.08)** · `/me/drops` 284.73 · `/winners` 284.57 · `/legal/terms` 283.71 ·
`/claim/status` 282.18 · `/claim` 282.07 · `/how-it-works` 281.26 · `/legal/privacy` 281.06 · `/help` 280.85 ·
`/me/notifications` 279.46 · `/claim/called` 279.37 · `/me/limits` 278.03 · `/fairness` 277.95 · `/practice` 276.96 ·
`/practice/quiz` 276.94 · `/practice/done` 276.63 · `/story` 274.91 · `/welcome` 274.17 · `/drop/joining` 271.33 ·
`/login/code` 268.57 · `/signup` 268.56 · `/login` 268.55 (267.55). On `deb25216`: the same figures within ±0.13 kB (`/` 298.23).
- **Every route +~1.0 kB (watch item):** compared with main's live build file by file, `/`'s first load holds no wallet
  code or CSS; Turbopack regrouped two shared shell chunks (12.1 + 12.0 kB) into three (8.0 + 9.5 + 7.6 kB) once the two
  wallet routes import the desktop switch the other desktop pages use (LazyBoundary, use-desktop, desktop-pages,
  skeleton shapes). `/` keeps 1.77 kB of headroom; F104 adds two more desktop routes, so the PM's size run on main after
  both merges is the one to watch (the owner, 7 Dec: no trims just to fit).
- `/me/wallet` +8.1 and `/me/transactions` +6.8: the shared ledger parts, both pages' CSS modules and the skeleton.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched, en + am, `checkScreen` (phone 360 in phase 1; desktop 1440/1280/1024) | PASS | `e2e/wallet.spec.ts` `wallet-{demo,hidden,demolow,empty,loading,error,offline}-{en,am}`, `transactions-{all,open,entry,bid,refund,search,code,none,empty,offline}-{en,am}` (35/35); `e2e/desktop-wallet.spec.ts` `desk-wallet-{1440,1280,1024}-{en,am}` + 8 states at 1440 per locale, 768, behaviour, JS-off first paint (28/28); deviations below |
| 2 Search and chips send `q`/`group` with the cursor rules; bad text sends nothing; `?q=` deep links (unit + e2e) | PASS | transactions.test "a chip sets ?group=…", "the search reaches the URL 400 ms after…", "text the contract can't take is never sent", "a server 422 on the search…", "Show more reads the next page from its cursor…", "My drops' cancelled card links ?q=DR-…"; desktop-wallet.test "a chip stays on the route's own URL…", "the search reaches the route's URL…"; e2e `transactions-code-*`, `desk-wallet-none-*` (`?q=ZZZ` fills the field), "a chip and the search replace the route's own URL" |
| 3 Day groups in Addis time (pinned clock) | PASS | transactions.test "Today is Addis's day, not the phone's: at 00:30 in Addis…" (21:30Z), "days read Today and Yesterday…", "in am, a day past Yesterday reads the Ethiopian month and day" |
| 4 Amounts from `amountSantim` via `formatEtb`, credit green +, debit ink −; fold unit test | PASS | ledger-groups.test "the board's story" (−500 santim, refs "B01, B02"), "the same minute is the clock's"; transactions.test fold "−ETB 5", refund fold "+ETB 15" and its three, "a zero amount reads ETB 0, with no sign", top-up "+ETB 50"; wallet.test Recent "−ETB 5" |
| 5 Phase 1: no top-up card, + Top up, Top-ups chip, top-up footer, telebirr wording; no limit line with saferPlay off | PASS | wallet.test "with flags.topup off: no top-up card, preset, button, PIN line or telebirr wording", "no limit line with flags.saferPlay off, and none with it on"; transactions.test "phase 1: no Top-ups chip, no + Top up, no top-up footer; with flags.topup on…"; desktop-wallet.test "phase 1: …" |
| 6 Every route < 300 kB | PASS | `pnpm size`: largest `/` 298.23 (watch item above) |
| 7 The task gate green, small tests only | PASS | the gate table above |

## Screens
Every state in en and am, `checkScreen` passing (overflow, cut-off text, 48 px targets, Amharic ≥ 13 px / 1.5, axe).
| Board | States | Matches? |
|---|---|---|
| V3Wallet (phone Wallet) | demo, hidden, demolow, empty, loading, error, offline | Yes, phase 1 (no top-up card). The BottomNav with Me current (D17). Kit BackBar (chevron, white bar) as every inner page |
| V3Wallet (phone Transactions) | all, open, entry, bid, refund, search, code, none, empty, offline | Yes, phase 1 (no + Top up, no Top-ups chip, no footer). Titles clamp at 2 lines, not "…" (D9) |
| DkWallet (desktop) | 1440, 1280, 1024; transactions (focused, fold open), hidden + demo-low, loading, empty, none, error, offline, history offline; 768 phone column | Yes, phase 1 (no top-up card, example line or top-up footer: the refund note alone). Kit SearchField (white with a line, the board's is filled) |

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
| transactions "a new ?q= from outside (a link to the same route, Back) replaces what was typed…" (review Q1) | the field never following a new `q` (the old code): the old text came back 400 ms later |
| transactions "Show more reads the next page from its cursor, with the filters…" (review S2) | page 2 sent without `group` |
| desktop-wallet "the chip and the search build on the route's fixed path…" (review SEC1) | `base` from `usePathname()` again |
| desktop-wallet "a chip stays on the route's own URL…" (review Q6, now opens on `?group=BID` and checks the read) | as above |

Not proven red: desktop-wallet "signed out…" (review Q5, now waits for the settled anonymous session instead of a
300 ms sleep) stays green with the page's `enabled: signedIn` broken, because SessionGate keeps a signed-in route blank
before the page renders: it guards the gate and the page together, as its title says.

## Review
Five reviewers in parallel on `09c370e5` (spec-verifier, quality-reviewer, design-match, money-reviewer,
security-reviewer): **all PASS, no BLOCKER, no MAJOR.** Fixed on the review-fix commit (not re-reviewed):
| Finding | Severity | Outcome |
|---|---|---|
| Q1 the search field sent its old text back after a link to the same route (the desktop top bar's balance) | MINOR | fixed: a new `q` from outside replaces what was typed; the field's own text arriving leaves it alone; test above |
| SEC1 the desktop chip and search built on `usePathname()` | MINOR | fixed: a fixed path per route, as the phone page's; test above |
| Q2 the chip list copied into both layouts | MINOR | fixed: `useLedgerChips(topup)` in ledger-parts, used by both |
| Q4 the sub line's marker written as an invisible character | MINOR | fixed: `"\uE000"` again |
| Q5 a 300 ms sleep before a negative assertion | MINOR | fixed: waits for the settled session (see above) |
| Q6 the chip test's title claimed a read it didn't check | MINOR | fixed: opens on `?group=BID`, checks the read and the replace |
| Q7 row titles found by markup (`span > span`), a heading by index | MINOR | fixed: `data-row-title`; the panel's first headings as a list; the Galaxy entry rows by exact count |
| Q8 dead exports | NIT | fixed: the `SEARCH_DEBOUNCE_MS` re-export removed; it, `useDayHeading` and `BalanceShape` un-exported |
| S1 the credit colour never asserted | MINOR | fixed: e2e `transactions-all-*` checks a credit amount's colour is `--c-green-text`'s and a debit's `--c-text`'s |
| S2 Show more not tested on a filtered view | MINOR | fixed: test above |
| S3 plan D7 said 440 px only | MINOR | fixed in the plan |
| S4 no Deviations or Follow-ups in the report | MINOR | fixed: the sections below |
| D1 the desktop page's own error state stretched its button across 1200 px | MINOR | fixed: `.pageState` (480 px, centred); screens re-taken |
| M2 the desktop demo-low line not tested hidden with top-ups on | NIT | fixed: the same test, second half |
| D2 the Amharic chip strip's last chip flush with the edge at rest | MINOR | no change: at rest the strip overflows (376 of 360 px, the scroll cue); scrolled to the end the last pill stops 16.4 px from the edge (probe in the gate). BACKLOG's F34b chip-padding row can close |
| D3 Amharic sub lines wrap (ጥዋት/ከሰዓት are longer than "PM") | MINOR | kept: D9 allows the wrap (Deviations) |
| Q3 Recent shows nothing when the ledger read fails | MINOR | not fixed: main's behaviour (F34a G3); History opens Transactions, which has the state. Follow-up |
| SEC2 Hide balance untested on the desktop card and the strip | NIT | already covered: desktop-wallet "Hide balance masks the card's figure…", transactions' strip test |
| SEC3 `?q=` put in the field with no length cap | NIT | main's behaviour since F34a; follow-up |
| M1 phase 2's "+ Top up" opens a Wallet with no top-up card | NIT | for F04g (follow-up) |
| M3 an unparseable `createdAt` would still fold | NIT | not fixed: the contract's `date-time` |
| D4 the focused-search screenshot looks like the unfocused one | NIT | kept: the focus is asserted in the unit test |
| D5–D7 phone skeleton shapes, History pill placement, kit SearchField | NIT | kept (kit as is; phase 1's demo lines) |

## Deviations
| What | Board / spec | Built | Why |
|---|---|---|---|
| D3 limit line | spec: shows with `flags.saferPlay` | not built in any phase | on the board it sits inside the top-up card (`V3Wallet.dc.html`), which is F04g's |
| D4 top-up footer + Chat with us | spec: behind `flags.topup` | not built | its "within 2 minutes" contradicts the contract (`openapi.yaml`: a top-up credit "has no time bound … don't promise one"); the owner's call, with F04g |
| D5 the example line ("e.g. a phone drop …") | board | not built | it belongs to the top-up card (F04g) |
| D7 desktop aside | 440 px | 440 px from 1280, 364 px below | the handover's figure, so the panel keeps its room at 1024 |
| D9 phone titles | one line ending "…" | up to two lines, then clamped; sub lines wrap (Amharic times ጥዋት/ከሰዓት are longer than "PM") | checkScreen fails cut-off text; the full title and reference stay readable |
| D17 bottom bar | both phone boards draw it | added (`NAV_ONLY`, `app-shell.tsx`, outside `owns`) | the boards; lane A also edits that file |
| colours | the board's grey sub text | `--c-text-3` | contrast (axe) |
| kit | the board's arrow back bar, filled search | kit BackBar, kit SearchField | the app's one back bar and search field |

## Contract requests
None: both pages use only contract 0.13.47's `/wallet` and `/wallet/ledger` with `group` and `q`.

## Follow-ups and asks
- **Ask (owner, non-blocking):** the top-up footer's "within 2 minutes" promise vs the contract's "no time bound" (D4),
  for F04g's copy.
- **Ask (owner, non-blocking):** the limit line's wording vs the approved `wallet.limitNote`, and whether it lives in the
  top-up card or on its own with safer play (D3; F06i / F04g).
- F04g: the example line (D5); phase 2's "+ Top up" on Transactions must reach the new top-up card (review M1).
- Recent on the phone Wallet: an offline/error state with Try again when the ledger read fails (review Q3; main's gap).
- `?q=`: pre-fill only text the contract takes (≤ 32 of `A-Z 0-9 -`) (review SEC3; main's since F34a).
- Phase 2: with top-ups on, a `?group=TOPUP` link reads All once before `/config` lands (seen in the S2 test).
- Size watch: every route +~1 kB from Turbopack's shared-chunk regrouping; `/` 298.23 before F104 merges.

## Self-review
- **Server is right:** read-only pages; the balance is `GET /wallet`'s figure, none drawn before it lands or signed out;
  a waiting top-up never added (test kept).
- **Money:** santim end to end; fold totals summed from the rows' integers (groupLedger, unchanged sums); `formatEtb`
  only at render (`useSignedEtb`, `useBalanceText`); no `/ 100`, `toFixed`, `parseFloat` in the two features.
- **Clock:** no countdown; the minute fold reads the server's `createdAt` only (no `Date.now()`, no timers but the
  search debounce).
- **Idempotency:** no writes.
- **New values:** `refundNote` only in the desktop footer; `topup` only on phone + Top up (behind `flags.topup`);
  `low` from `useDemoLow` on both cards; the panel's `base` a fixed path per route for the chip and the search alike
  (review SEC1).
- **Async tests:** each desktop test waits for the panel's rows or the state it asserts (`rowsLanded`, `findBy…`).
- **Static export:** the desktop page's `useSearchParams` sits inside LazyBoundary's `<Suspense>` and never renders at
  build; the build writes both routes.
- **Privacy:** no phone number on either page now (D2); grep finds no `phoneMask`/`+251` in the features.
- **Copy:** every string via `packages/i18n`; two new keys from the board, am copied by script; no banned words.
- **CSS:** new styles in CSS modules (D11); no inline `style` (grep).
- **Docs:** plan Files and the AC table updated to the code (D9 revised, D17 added, the removed keys).
