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
  - e2e files outside `owns` (smoke, welcome).
- **The owner's answers (29 Nov 2026):** `rowBids`, `refundSub` and `noResults` approved (Amharic to the native
  review); no waiting-top-up line while `flags.topup` is off.
- **Not done:** F34b (How it works, Fairness, Help, limits, `/settings/*`); top-ups (phase 2).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,465, api 1,623, ui 785, live 237, core-ts 179, root 181. It took three fixes: a V1 type name (`text-display`), V1's wallet lines for V1's LedgerRow stories, and a test's direct localStorage | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/me/wallet` 264.56 kB, `/me/transactions` 265.72 kB; the largest route 282.26 kB | `pnpm size` |
| e2e | PASS 208 (wallet and transactions × en, am; session, smoke, welcome, routes, messages) | `pnpm build:mock && playwright test --project=static --grep …` |

## Final gate (after review, main merged: F31a, contract 0.13.18; under the verify lock)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,491, api 1,638, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 181 | `pnpm check` (in `pnpm verify`) |
| static build, size | PASS: `/me/wallet` 265.17 kB (+0.61), `/me/transactions` 266.46 kB (+0.74); the largest route 282.56 kB | `pnpm verify` |
| e2e | PASS: live 35, static 813 (`live-socket.spec.ts` 3/3 passed here), dev 2 | `pnpm verify` (exit 0) |
| real-backend smoke | 14 passed, 1 failed. F34a's new test passes: H1 "ETB 988" with Demo money from `GET /wallet`, H2 today first with the sign-up's `rowDemo` row, a search by the bid's reference (`DRP-GNZPK-B01`) finding that row, and the Bids chip sending `group=BID`. The failure is F32b's claim test: drop-backend answers 429 RATE_LIMITED ("too many codes for this number") to the seed winner's OTP request, a number every lane's smoke uses. It isn't F34a code | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm run build && npx playwright test -c playwright.smoke.config.ts` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 F34 AC 1 | met | `wallet.test.tsx` 10/10: the balance formatted once; Hide balance masks it and survives a remount; no preset, top-up or PIN with `flags.topup` off; `waitingTopupSantim` never added; Verified by SMS only with `Me.verification` SMS; signed out, no balance |
| 2 F34 AC 2 | met | `ledger-groups.test.ts` 7/7: the bid fold and its sum; another drop breaks it; the refund fold (entry + N bids) only with its entry refund; Addis days |
| 3 F34 AC 3 + label + 422 | met | `transactions.test.tsx` 18/18: a chip sets `?group=` and the request; the search sets `?q=` after 400 ms, trimmed; a `?q=` fills the field; text the contract can't take is never sent; a 422 on the search reads no results; a 422 on Show more keeps the rows; Show more sends the cursor; OTHER reads the server's label; the refund fold's strings; exact day headings, am's Ethiopian date |
| 4 F34 AC 7 (H1, H2) | met | `e2e/wallet.spec.ts`: 14 states × en, am, each ending in `checkScreen()` (the final verify); the real-backend smoke's F34a test |
| 5 `/wallet` not found | met | `e2e/wallet.spec.ts` "/wallet/ is the not-found page (F34a AC 5)"; the page and its route row deleted |
| 6 gate | met | the gate tables (lean before review, final after). F10c is already `superseded` |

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

After review (`proofs-f34a-fix.json`; the fold's was red before its fix):

| test | what was broken |
|---|---|
| wallet "signed out: no balance at all, never an ETB 0 the server didn't send" | the card drawn with `?? 0` |
| wallet "Verified by SMS only when Me.verification says SMS …" | the line always drawn |
| folds "bid refunds without their entry refund … stay single rows" | (before the fix) any refund run folded |
| history "a ?group=TOPUP link while top-ups are hidden (phase 1) shows everything, under All" | the link's group kept |
| history "a 422 on Show more keeps the rows and says so; never no results" | any 422 read as no results |
| history "Show more reads the next page from its cursor …" | Show more refetching page 1 |
| history "the balance follows Hide balance: masked here too" | H2's balance unmasked |
| history "a cancelled drop's refunds read as one …" | the fold's bid count off by one |
| history "in am, a day past Yesterday reads the Ethiopian month and day" | am headings in the Gregorian date |
| history "days read Today and Yesterday …" (exact headings) | no Yesterday |
| history "an adjustment (OTHER) reads the server's label, its amount signed" | the label replaced |
| history "a zero amount reads ETB 0, with no sign" | zero signed as spend |
| mock "a cancelled drop's refunds give back the entry and each bid …" (labels) | a bid refund's label not drop-backend's |

## Screens
`e2e/wallet.spec.ts`, `checkScreen()` at 360×800, en and am: wallet demo, hidden, loading, error, offline;
transactions all (with a refund fold), open, entry, bid, refund, search, none, empty, offline. `/wallet/` is the
not-found page.

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper, security-reviewer. Fixes in
bd7e35c (not re-reviewed).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money (BLOCKER); quality Q1 (MAJOR); spec note | BLOCKER | signed out, H1 drew "ETB 0", a balance the server never sent | fixed: the card only with `GET /wallet`'s answer; tested |
| S2 | spec (MAJOR); money M2 (MAJOR); quality Q3; contract note | MAJOR | the refund fold said "entry + N bids" when the run had no entry refund (a search by bid, a page cut, a free drop) | fixed: the fold is drawn only with its entry refund, else single rows; tested |
| M3 | money | MAJOR | no test read the refund fold's strings | fixed: "+ETB 15", "cancelled · entry + 2 bids", the three nested amounts |
| S1 | spec (MAJOR); contract C1 (MINOR) | MAJOR | "Verified by SMS" drawn without `Me.verification` | fixed: only when it is SMS, as Me's card; tested (KYC, none) |
| S3 | spec | MAJOR | three draft lines shipping | resolved: the owner approved them (main 723363a); copy.md updated |
| SEC2 | security; money M6; spec S4 | MINOR | H2's balance ignored Hide balance | fixed: one `useBalanceText()` for H1 and H2; tested |
| S5 | spec; notes from security, money, contract | MINOR | a `?group=TOPUP` link filtered to top-ups in phase 1 | fixed: All while `flags.topup` is off; tested |
| C2 | contract; quality Q2 | MINOR | a 422 on Show more replaced the rows with no results | fixed: no results only for a first page of a search or chip; tested |
| S6 | spec; quality Q12 | MINOR | the adjustment test's label was a top-up's | fixed: the mock's "Balance correction" (drop-backend's), asserted with "+ETB 5" |
| S7 | spec; money M5 | MINOR | a dispute refund read `rowRefund` (approved for cancelled drops only) | fixed: the server's label (no test) |
| M7 | money | MINOR | a 0 amount read "−ETB 0" | fixed: "ETB 0"; tested |
| M4 | money | MINOR | every `TEST_CREDIT` reads "added at sign-up", later demo credits too | question 3 in copy.md (the owner's) |
| S8 | spec | MINOR | the low-balance line (`money.demoLow`) isn't on H1 | question 5 in copy.md |
| S9 | spec | MINOR | no AC table; `transactions.balance` not in copy.md; board rows | fixed: the AC table above, the copy row; the board rows are the PM's (lane mode) |
| C3 | contract | MINOR | the mock's refund labels weren't drop-backend's | fixed: "Entry fee back · …", "Refund for bid #n · …" (am copied from `ledger_labels.py`); tested. The older bid and top-up mock labels differ too (not this diff): follow-up |
| C4 | contract | MINOR | `cancelledDropLedger()`'s times contradicted the sample's cancelled drop | fixed: bids while live, refunds after the cancel. Its DropResult (`mine`, `refundedSantim`) and the balance chain are left (e2e-only rows): follow-up |
| C5 | contract | MINOR | main's exact reference pins (TB-, ADJ-, DEMO-) were dropped | fixed: restored beside the filter tests |
| Q4 | quality | MINOR | every key and every minute re-rendered every row | fixed: the search box and the day heading are their own components; the folds memoised |
| Q5 | quality | MINOR | every search or chip drops to the skeleton | follow-up (keep the previous list while the next loads: a UX choice) |
| Q6 | quality | MINOR | H1's Recent and the mask card have no loading or error state | follow-up |
| Q7 | quality | MINOR | after a language change the cached ledger keeps the old language's labels | follow-up (`use-change-locale.ts`, outside `owns`, with a locale test) |
| Q8 | quality | MINOR | H1 repeated the shell's hydrate | fixed: the tests hydrate |
| Q9 | quality | MINOR | only "Today" was asserted | fixed: every heading, and an am render |
| Q10 | quality | MINOR | no screen test for Show more | fixed: the cursor, the added rows, its 422 |
| Q11 | quality | MINOR | loose counts | fixed: exact |
| Q13 | quality | MINOR | two renders shared the DOM | fixed: split |
| SEC1 | security; quality Q14 | MINOR | the session e2e stopped checking the page's own reads | fixed: every user read carries the token and isn't refused |
| D1 | design-match | MINOR | an opened fold's rows covered the card's edge | fixed: white, indented, under a divider |
| D2 | design-match | MINOR | the reference broke inside itself | fixed: it never breaks |
| D3 | design-match | MINOR | phase-1 screens show the sample's telebirr top-ups; `rowDemo` is in no PNG; the empty screen shows ETB 85 | follow-up (the shared sample) |
| D4 | design-match | MINOR | rows 72 px, dividers edge to edge | fixed: 60 px; the inset dividers are a follow-up |
| D5 | design-match | MINOR | the bid and ticket icons weren't the board's | fixed |
| D6 | design-match | MINOR | no History icon; H2 had no wallet icon and a 20 px balance | fixed: both icons, 18 px |
| D7 | design-match | MINOR | H1's loading skeleton isn't the card's shape | follow-up |
| D8 | design-match | MINOR | am's last chip touches the edge at 360 px | follow-up (the kit's FilterChips) |
| D9 | design-match | MINOR | the empty body names top-ups in phase 1; its icon circle is grey | question 4 in copy.md; the tint is a follow-up |

Notes (no decision needed):
- The field seeds from `?q=` once (security's note): `router.replace` adds no history entry, so `?q=` changes only
  through the field.
- "Back keeps them" is the URL driving a fresh mount (quality's note), as designed.
- The e2e builds the cancelled drop's rows from the real clock (quality's note): near Addis midnight its day headings
  move. Those states are screenshots only.
- The shared clock format's Amharic time of day reads ከሰዓት for 10–11 PM (design-match's note to a11y): packages/i18n,
  not this task.

## Deviations from the design
- **The own mask** sits in its own card under the balance. The board draws it inside the top-up section (phase 2),
  with a telebirr badge.
- **Signed amounts** read "−ETB 8" / "+ETB 100" as the board writes them; the spec's "− ETB X" has a space.
- **The balance** is `text-h1` (26 px bold): the V2 scale has no 34 px size (the board's), and V1's `text-display` may not
  be used in a V2 file.
- **The opened fold's rows** are white and indented under a divider (D1), where the board has none open.

## Gaps
- **Not re-reviewed:** the fixes in bd7e35c.
- **S7 (a dispute refund's label)** has no test: the mock has no dispute row.
- **The sample's ledger** has no refund (Selam_42 didn't play the cancelled drop). The refund fold's screens and tests
  add `cancelledDropLedger()`, which nets to zero.

## Follow-ups
- The owner's questions 3–5 in `docs/tasks/F34/copy.md` (later demo credits, the phase-1 empty line, the low-balance
  line on H1).
- Q5 keep the previous list while a search or chip loads; Q6 H1's Recent and mask card loading and error states; Q7
  invalidate the ledger after a language change (`use-change-locale.ts`).
- C3 the mock's bid ("ቢድ" vs drop-backend's "ጨረታ") and top-up ("Top-up · telebirr" vs "Top-up from telebirr") labels; C4
  the cancelled drop's DropResult for a player who was in it.
- D3 a phase-1 sample ledger (a `TEST_CREDIT` sign-up row, no telebirr top-ups); D4 inset dividers; D7 H1's skeleton;
  D8 the kit's chips' end padding; D9 the empty state's indigo tint.
