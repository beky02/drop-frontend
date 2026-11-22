# F04b — report

> **Corrected by F04c (22 Nov 2026).** The M1 fix ("telebirr is never asked to take money twice") didn't hold: the
> order was stored only when the polling ended on a mounted page, so Back, a hand-over or a reload during the sheet
> or the polling allowed a second order. Clearing the join's key on a 401/403 and showing it as refused was also
> unsafe (the contract runs those checks before the replay). See [F04c's report](../F04c/report.md): the join is fixed
> there, the top-up is still open (F04d).

## Review brief

- **Diff:** `git diff main...HEAD`. **Detail** (`apps/miniapp/src/features/drop/*`, `app/drop/page.tsx`): `GET /drops/{id}` after the session settles, read states, content from the API, the pinned bar by state (`cta.ts`), G5, share (`use-share.ts`).
- **Join — the money risk** (`features/join/*`, `features/topup/*`, `detail-screen.tsx`'s `DropDetail`): `useJoin` (one key per join in `sessionStorage`, NETWORK + ≤ 10 s 429 resends, invalidations), `viewAfterJoinError`, `JoinSheet` (A4/A4b/Joined as one `Sheet`), the top-up stub `runTopup` and `topUpAndJoin` (wallet check, then a new top-up, then the join with the kept key).
- **UI kit/i18n:** `FeeTable`, `ActionBar`, `ProductPhoto`, `DropCard` `details`, `Sheet` `step` + `preventScroll`, `noBreak`/`buttonClass` exported; `useFormatNumber`; 27 new keys (Amharic drafted), `detail.rules.4` now from the phases.
- **Moved:** Home's `DropBadge`, `GenericError` → `src/components/`, `useHomeSession` → `src/lib/use-settled-session.ts`; Home's POSTPONED card.
- **User's decisions (plan gate):** contract stays 0.4.0 (0.5.0 sync later); G1 design-spec facts only; G2 POSTPONED = "Postponed" + "See details", no refund wording; G3 the top-up stub (G4 on FAILED or EXPIRED) and the money copy; G4 one PR.
- **Not done:** countdowns (request 010), B2–B4/custom amount/`BALANCE_CAP` message/top-up resume after a reload (F07), G6 countdown, auto-resend on 503 (left to "Try again"), the PRD's extra product facts.

## Automated gate

First run, before review (`pnpm verify`, exit 0, no test passed only on retry):

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static-export source | PASS — 1,428 unit tests (api 414, ui 424, miniapp 173, core-ts 140 incl. golden, live 108, config 44, i18n 17, telebirr 15, scripts 93) | `pnpm check` |
| static export build (live) | PASS — one HTML per route; `/drop/index.html` carries the sr-only `h1` | `pnpm build` |
| size budget | PASS — `/drop` **251.92 kB** (placeholder 234.9 kB: +17 kB for Detail, the sheets, the top-up stub), `/` **248.56 kB** (+2.2 kB: shared copy), other routes **235.43–235.61 kB**, `/welcome` **239.46 kB**, of 300 kB | `pnpm size` |
| live build in a browser | PASS — 14 | `playwright test --project=live` |
| e2e + axe on the mock build | PASS — 156 (incl. axe on every Detail and join state, am + en) | `playwright test --project=static` |
| dev server | PASS — 2 (reused the running `pnpm dev`) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories (axe, 48 px, Amharic, 360 px) | PASS — 220 (FeeTable Priced/Free, ActionBar Join, ProductPhoto WithTag, DropCard Details new) | `E2E_STORIES=1 playwright test --project=stories` |

**Final run, after the review fixes** (`pnpm verify`, exit 0, no test passed only on retry): `pnpm check` PASS — 1,453
unit tests (api 415, ui 427, miniapp 194, core-ts 140 incl. golden, live 108, config 44, i18n 17, telebirr 15, scripts
93); live build PASS; size PASS — `/drop` **252.74 kB**, `/` **248.64 kB**, other routes **235.47–235.64 kB**, `/welcome`
**239.49 kB** of 300 kB (`/drop` +0.8 kB for the review fixes); live 14, static e2e + axe **162** (28 Detail/join
states × am/en), dev 2, stories 220. After the fixes, `pnpm screens --grep "detail-|join-|home-postponed"` (56) and the
changed PNGs looked at again.

## Self-review

- **Server is right:** "Joined", the balance, the count and "Go to waiting room" come from the 201/200 and the refetched
  wallet and drop (`onSettled` invalidates wallet, all lists and the drop — also after an unknown outcome); the Pay and
  Top-up buttons stay busy from the tap to the answer (through a 429's wait and the whole top-up); the SMS switch shows
  `/me` or the PATCH answer, never the tap; G4 only on the server's `FAILED`/`EXPIRED`, PENDING is never shown as failed.
- **Money:** santim from the API to every amount, formatted at render (`useFormatEtb`, `noBreak` in wrapping text); no
  `/ 100`, `toFixed`, `parseFloat` or fee literal in app code (grep: only tests, comments and A4b's design presets
  50/100/200); max spend is `maxSpendSantim`, running totals core-ts `cumulativeSpend`; the balance-after preview is
  API balance − API fee, shown only before paying and only when it covers the fee.
- **Clock:** no countdown anywhere (plan Q1); the only time comparison is "opens at" on the phone's clock, through the
  shared `useNow(10_000)` ticker; no `Date.now()` in render (lint caught one; fixed), none in core-ts; no `setInterval`.
- **Idempotency:** one join key per join, made at the tap on "Pay … & join" and stored before it is sent; the same key on
  the NETWORK resend, the 429 resend, G3's and the generic error's "Try again", the re-join after a top-up and after a
  reload; a new key after any definitive answer; a new key per top-up (G4's retry too) and per SMS tap. Asserted in
  `mock.log` (`join.test.tsx`).
- **New values:** each amount reads its own field — entry `entryFeeSantim` (stat, table, A4, bar, rule 1, G3/error
  retry), range `ladderSantim[0]`/`.at(-1)`, max `maxSpendSantim` (caption, note), balance `wallet.balanceSantim` (A4,
  A4b), shortfall `problem.shortfallSantim` (A4b), top-up `view.amountSantim` (button, G4); checked by grep and exact
  values in the tests.
- **Async tests:** every assertion on money or state waits for the server's answer (`findBy`, `waitFor` on `mock.log`);
  held requests prove the busy states; one test waited too short for a 1 s Retry-After under load — widened (3 s).
- **Static export:** `?id=` via `useSearchParams` inside `<Suspense>`; the exported `/drop/index.html` carries the
  sr-only `h1` "የጨረታው ዝርዝር"; `pnpm check`'s static-export guard passes; no Server Actions, cookies or rewrites.
- **Boundaries and privacy:** no `packages/practice` change; no phone number shown; `sessionStorage` holds only the join
  key (a UUID); the share `url` goes only to `navigator.share`/the clipboard, never an `href`.
- **Copy:** every string via `@drop/i18n` in am and en (Amharic drafted, listed in `packages/i18n/README.md`); no banned
  words (grep).
- **Screens:** 25 states × am/en (`detail-*`, `join-*`, `home-postponed`), looked at; three fixes came from them (sheet
  title scrolled away, amounts split from "ETB", the closing time split).
- **Docs:** plan.md's Files and Design updated to the code (the `join/` folder, `Sheet`'s `step`, the test setup, the
  core-ts dependency).


## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 A3, A4, A4b, Joined, G5 match design-spec in am/en | PASS | 28 states × am/en in `e2e/screenshots/` (`detail-*`, `join-*`, `home-postponed`; Screens below), looked at after each round; axe clean on every state (`e2e/a11y.spec.ts`); design-match PASS |
| 2 double tap sends one request, replays safely | PASS | `join.test.tsx` › a double tap on Pay ETB 10 & join sends one request…; a lost answer is resent with the same key… charged once; after two lost answers G3 offers Try again · ETB 10 with the same key…; a 429 waits Retry-After…; a final 429 keeps the key…; leaving and coming back during a 429's wait…; `join-key.test.ts` |
| 3 A4b → top-up mock → joins with the same Idempotency-Key (MSW) | PASS | `join.test.tsx` › ETB 6 tops up ETB 50… joins with the first Idempotency-Key (`mock.log`: `[409, k]`, `[201, k]`; one top-up of 5000 with its own key; telebirr's `pay` once with that order's payload); the PENDING / PAID-later / FAILED / reload / 404 cases (review M1); `use-topup.test.ts`, `pending-topup.test.ts`, `preset.test.ts` |
| 4 free entry: no entry rows | PASS | `detail.test.tsx` › a free drop has no entry stat or entry row…; `join.test.tsx` › A4 for a free drop has no entry or balance row…; `FeeTable.test.tsx` › without an entry fee there is no entry row…; `detail-free`, `detail-fees-free`, `join-free` screenshots |

## Screens

No frames are exported; compared with design-spec §3/§4/§8 at 360 × 800 (`e2e/screenshots/<name>-{am,en}.png`).

| Frame | State | Screenshot | Matches? |
| --- | --- | --- | --- |
| A3 | priced, top · fee table · fee table free · rules · free · opens later · joined · postponed · share copied | `detail-default`, `detail-fees`, `detail-fees-free`, `detail-rules`, `detail-free`, `detail-opens`, `detail-joined`, `detail-postponed`, `detail-shared` | yes — Deviations: no countdown, "ETB 2 to ETB 40", the postponed bar (G2) |
| G1 / G3 / — / — | loading · offline · not found · generic error | `detail-loading`, `detail-offline`, `detail-notfound`, `detail-error` | yes — "not available" drafted without a frame (title + button) |
| G5 | joining closed (live) | `detail-closed` | yes |
| A4 | pay · sending · free · daily limit | `join-pay`, `join-sending`, `join-free`, `join-limit` | yes |
| A4b | low balance · pending ("Check again") · topping up | `join-low`, `join-low-pending`, `join-low-busy` | yes — ETB 50 preselected for ETB 4 short (spec's rounding; the design's example says ETB 100) |
| G4 | payment failed | `join-payment-failed` | yes |
| Joined | you're in · SMS on | `join-joined`, `join-joined-sms` | yes |
| G3 / — / G6 | join answer lost · outcome unknown · on a break | `join-offline`, `join-error`, `join-break` | yes — G6 without a countdown (no server clock) |
| A2 | postponed card | `home-postponed` | yes — "Postponed" + "See details" (G2) |

## Review findings

Panel: spec-verifier, quality-reviewer, money-reviewer, security-reviewer, design-match, a11y-i18n, perf-budget,
contract-keeper (live-clock-reviewer not chosen: `touches_live: false`; the diff only reads the shared ticker for "opens
at"). Round 1: three FAIL (money: 1 BLOCKER; a11y: 3 MAJOR; quality: 2 MAJOR), five PASS. One round of fixes.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| M1 | money (quality note Q3) | BLOCKER | a top-up left PENDING, then another tap: a second order and telebirr sheet — telebirr could take the money twice | fixed in `5c5824b` (the PENDING order kept across reloads and checked first; "Check again", the user's label), `93b55b1` (a 404 order released) and the commit after it (the kept order is wallet-wide, not per drop — the re-check's one gap); **re-check: CONFIRMED** by money-reviewer |
| A1 | a11y | MAJOR | a join answer that swaps in G3/G5/G6/the error page drops focus to `<body>` | fixed in `17d2325` (the page takes focus when it was lost) |
| A2 | a11y | MAJOR | closing the Joined sheet: its opener (Join) became "Go to waiting room", focus to `<body>` | fixed in `17d2325` (`Sheet` `returnFocus` → the bar's current control) |
| A3 | a11y | MAJOR | G4 opened after A4b recorded `<body>` as its opener | fixed in `17d2325` (same `returnFocus`, through `States`' G4) |
| Q1 | quality | MAJOR | `onSettled` returned the refetches: the answer (G3, "You're in!") waited for them, retries and all | fixed in `17d2325` (fire-and-forget; tests hang `/wallet` and still see the answer) |
| Q2 / S1 | quality, spec-verifier | MAJOR | money-flow tests asserting `toBeDefined()`; the invalidation test not checking the lists, the 200 or the bar | fixed in `ec52f9c` (telebirr `pay` calls, every invalidated key for 201 and 200, the bar's link) |
| M2 | money | MINOR | "Top up ETB 50 & join" could join without a top-up when the balance already covered | fixed in `5c5824b` (A4 instead) |
| Q3 | quality (money note) | MINOR | a failed wallet read before a top-up was used as the balance | fixed in `5c5824b` (no order; the sheet says so) |
| SEC1 | security | MINOR | the share `url` passed on with no scheme check | fixed in `6c0480d` (https only) + contract request 013 (C7) |
| P2 | perf | MINOR | the drop refetched on every focus/remount | fixed in `93b55b1` (`staleTime` 30 s) |
| P3 | perf (spec note) | MINOR | "max 60 s" was 60 polls (~2 min on 3G); no pause while hidden | fixed in `93b55b1` (a 60 s deadline); pausing while hidden → F07 |
| A4 | a11y | MINOR | the fee table's title a `<caption>`, skipped by heading navigation | fixed in `93b55b1` (`FeeTable headingLevel`; the radius moved to a wrapper, a11y's note) |
| C5 / Q5 | contract-keeper, quality | MINOR | a failed SMS save said nothing; `useJoin` returned its raw mutation | fixed in `93b55b1` (`join.smsError` under the switch; the return trimmed) |
| Q6 | quality | MINOR | the Joined sheet promised reminders before `/me` answered; no loading state for the balance rows | reminders fixed in `93b55b1`; the balance rows' skeleton → follow-up |
| Q7 | quality | MINOR | share tests asserted "no toast" before the outcome landed | fixed in `93b55b1` |
| D1 | design-match | MINOR | the closing time split across lines | fixed in `90e725c` (`noBreak`; re-shot) |
| D2, D3, D6 | design-match | MINOR | refusal notes as small print; the chips' label not visible; uneven stat values | fixed in `93b55b1` |
| D4, D5 | design-match | MINOR | no screenshot of the fee table's top; "opens" after the start in test data | fixed in `93b55b1` (`detail-fees`, `detail-fees-free`; the start moved later) |
| C1, S3 | contract-keeper, spec-verifier | MINOR | no Contract requests section; report sections due | fixed (this report) |
| S2 | spec-verifier | MINOR | AC→tests names paraphrased | fixed in `93b55b1` (plan's table uses the code's names) |
| C7 | contract-keeper | MINOR | the https filter assumes what the contract doesn't promise | fixed: contract request 013 |
| P1 / Q4 | perf, quality | MINOR | the 10 s ticker re-renders all of Detail | follow-up (≈ 0.1 renders/s; a `useHasPassed` hook or the ticker in the bar) |
| P4 | perf | MINOR | the share link fetched on every signed-in Detail view | rejected: deliberate — the Web Share API needs the tap's activation, a fetch on the tap would use it up (one 0.5 kB GET, cached for the session) |
| C2 | contract-keeper | MINOR | ON_BREAK's `breakUntil` dropped; G6 could show the end as a date | follow-up (F10, which owns G6; needs a date line in `States`) |
| C3 | contract-keeper | MINOR | "Try again" after a long 429 or a 503 doesn't wait `Retry-After` | follow-up (the key is kept, so it is safe; a locked button with the wait is better) |
| C4 | contract-keeper | MINOR | `BALANCE_CAP` reads as a generic failure; chips not limited by the cap room | follow-up F07 (noted in its spec) |
| C6 | contract-keeper | MINOR | 0.5.0 moves POSTPONED to the results tab | follow-up: the `contracts: sync 0.5.0` PR updates `backFor` and Home's POSTPONED card |
| D7 | design-match | MINOR | "not available" has no icon or body | follow-up (needs copy) |
| D8 | design-match | MINOR | "Wi-Fi" splits in G3's body | follow-up (`states.offBody`, F03c copy, not this task's) |
| D9 | design-match | MINOR | top bar on paper, design-spec §2 lists surface for top bars | follow-up: confirm with design (Home's header is the same) |
| Q8 | quality | MINOR | real-time sleeps (`pastLatch`, 1 s Retry-After) in the join tests | follow-up (fake timers clash with MSW here, F04a Q7; a shared helper) |
| Q9 | quality | MINOR | `DropDetail` owns the whole join flow | follow-up: extract `useJoinFlow` before F07 builds B2–B4 on it |

Notes (no decision needed): the A4 limit state still shows the balance preview (money/design) — it is the sheet the user
came from; English spec labels in Amharic come from the API (`Product.specs`, not localised); Amharic dates ("ኖቬም 22
2:51 ጥዋት") wait for the copywriter (F04a A6); the fee table's title uses `maxSpendSantim` and its last total core-ts — a
mismatch would be a backend bug, and `cumulativeSpend` throws on a malformed ladder (RangeError: better than a wrong
amount); the Joined sheet's reminder rows come from design-spec A4 ("reminders (15 min, 1 min in app)").

## Gaps

- No design frames are exported: screens were compared with design-spec only.
- Amharic screenshots render in macOS's Ethiopic font (ADR-F07 ships none); Android's widths differ.
- telebirr's real bridge, a WebView reload during `pay()` and the timing of telebirr's notify can't be exercised: the
  mock bridge answers at once and the mock order turns PAID on its second poll; the 60 s deadline is unit-tested with a
  short limit, and A4b's pending state is reached by presetting a kept order.
- `navigator.share` and the clipboard are stubbed (Chromium in Playwright has neither reliably); Android's WebView
  usually lacks Web Share, so copy is the real path.
- "Opens at" compares with the phone's clock (contract request 010); a phone minutes off shows the wrong side for those
  minutes — the server's `JOIN_CLOSED` still decides.
- `Retry-After` is read same-origin only; cross-origin it needs CORS exposure (contract request 010).

## Contract requests

- [010 — A server time on REST](../../contract-requests/010-server-time-on-rest.md): relied on — no countdowns, "joining
  opens at" on the phone's clock, G6 without a countdown, `Retry-After` through CORS.
- [002 — Name the 409 codes](../../contract-requests/002-name-the-409-codes.md): relied on — the top-up 409's codes
  (`BALANCE_CAP` …) for F07's messages.
- [012 — Product image sizes](../../contract-requests/012-product-image-sizes.md): new (perf P3 from F04a).
- [013 — The share link's scheme](../../contract-requests/013-share-url-scheme.md): new (review SEC1, C7).

## Tests proven

Each acceptance test was made to fail once by breaking what it guards, then restored (Phase 2, step 3).

| Test | What was broken |
| --- | --- |
| `queries.test.ts` › dropQuery … keyed by the id and whether a session sent it | the drop key without `signedIn` |
| `FeeTable.test.tsx` › without an entry fee there is no entry row … | the entry row kept at 0 (`entryFeeSantim >= 0`) |
| `FeeTable.test.tsx` › lists the entry fee, then every bid with the running total … | each total = its own fee (no `cumulativeSpend`) |
| `cta.test.ts` › a JOIN_CLOSED answer while joining was open: G5 | the `JOIN_CLOSED` answer ignored |
| `preset.test.ts` › picks the smallest preset that covers the shortfall | `>` for `>=` (ETB 50 short → ETB 100) |
| `join-key.test.ts` › a stored value that isn't a UUID v4 is never sent | the stored value returned unchecked |
| `Sheet.test.tsx` › a new step in the same open sheet … moves focus to its title | the step change's focus removed |
| `use-topup.test.ts` › creates the order … polls until PAID (and 4 more) | the polling stopped after the first answer |
| `use-topup.test.ts` › a cancelled sheet is polled once | a cancelled sheet polled to the limit |
| `join.test.tsx` › a double tap on Pay ETB 10 & join sends one request … | the button never busy (`payBusy={false}`): the third tap sent a second join. Removing only `useJoin`'s own `isPending` guard stays green — the button's lock still holds (a second layer) |
| `join.test.tsx` › a lost answer is resent with the same key … charged once | a new key on every send |
| `join.test.tsx` › after two lost answers G3 offers Try again · ETB 10 with the same key … | "Try again" with a new key |
| `join.test.tsx` › a 429 waits Retry-After, busy, and resends the same key | `retryDelay: 0` |
| `join.test.tsx` › a final 429 keeps the key … | `RATE_LIMITED` no longer keeps the key |
| `join.test.tsx` › ETB 6 tops up ETB 50 … joins with the first Idempotency-Key (AC 3) | every join with a new key |
| `join.test.tsx` › still PENDING after the last poll … a late PAID then joins with no second order | (1) no wallet check before a new order (a second top-up); (2) G4 on any status but PAID |
| `join.test.tsx` › a join's 201 refetches the wallet, the drop and the lists | nothing invalidated after the join |
| `join.test.tsx` › A4 for a free drop has no entry or balance row (AC 4) | `free` always false |
| `join.test.tsx` › the SMS switch PATCHes smsReminders … shows the server's value | neither the answer's value nor the `/me` refetch (dropping only one stays green: either shows the server's value) |
| `join.test.tsx` › the switch shows the saved value until the server answers | the switch flipped on the tap |
| `cta.test.ts`, `detail.test.tsx` › before registrationOpensAt the bar says when joining opens | the phone's clock never consulted (`nowMs` always ∞) |
| `detail.test.tsx` › a free drop has no entry stat or entry row … (AC 4) | the entry stat shown at 0 |
| `detail.test.tsx` › a JOIN_CLOSED answer … shows G5 | the `JOIN_CLOSED` answer not remembered |
| `detail.test.tsx` › outside telebirr: … no join and no share | the anonymous check removed from `detailCta` |
| `detail.test.tsx` › an ended drop goes to its result | the redirect effect removed |
| `detail.test.tsx` › an id that isn't a UUID is never fetched | any id fetched |
| `detail.test.tsx` › Share uses the Web Share API with the server's text and url | the share link fetched on the tap only (`enabled: false`) |
| `detail.test.tsx` › the phases and the rule about them come from the API | rule 4 with the design's literal "5:00" |
| `home.test.tsx` › a postponed drop reads Postponed and See details … | written failing before `cardAction`'s POSTPONED case (it read "Join · ETB 10") |
| `Sheet.test.tsx` › focuses its title without scrolling | written failing before `preventScroll` (found in the screenshots: A4 opened with its title scrolled away) |
| `join.test.tsx` › still PENDING … never a second one (review M1) | the kept order ignored (a second order and telebirr sheet) |
| `join.test.tsx` › the pending order turns PAID … no second order | the PENDING order never kept |
| `join.test.tsx` › a wallet that can't be read before a top-up … (review Q3) | the failed read's cached data used as the balance |
| `join.test.tsx` › no pending order but the balance already covers the fee: A4 … (review M2) | the covered case joined straight away |
| `join.test.tsx` › a kept order the server doesn't know (404) no longer holds A4b | written failing before the NOT_FOUND release |
| `join.test.tsx` › the answer shows at once … / a lost answer shows G3 at once … (review Q1) | written failing before `onSettled` stopped returning the refetches (a hung `/wallet` held the answer) |
| `Sheet.test.tsx` › when its opener is gone … focus goes to returnFocus() (and the page-focus case) | written failing before `returnFocus` |
| `join.test.tsx` › a join's answer that replaces the drop (G3) moves focus to that page; closing the Joined sheet …; closing G4 … (review A1–A3) | written failing before the fixes (the first version of the G3 test passed wrongly — `<body>` contains the heading; it now also requires focus off `<body>`) |
| `join.test.tsx` › a join's 201 refetches … the lists …; 200 ALREADY_JOINED … the same refetches (review S1, Q2) | `queryKeys.allDrops` dropped from the invalidations |
| `join.test.tsx` › ETB 6 tops up ETB 50 … (telebirr's payload, once; review Q2) | an extra `bridge.pay` call |
| `queries.test.ts` › a drop's detail stays fresh for 30 s (perf P2) | written failing before `staleTime` |
| `use-topup.test.ts` › the polling stops at its time limit (perf P3) | written failing before the deadline (it polled until Vitest's timeout) |
| `FeeTable.test.tsx` › with a heading level, its title is a heading … (review A4) | written failing before `headingLevel` |
| `join.test.tsx` › a failed SMS save says so under the switch (review C5) | written failing before the note |
| `join.test.tsx` › before /me answers, no promise to remind (review Q6) | written failing before `remindersEnabled === true` |
| `detail.test.tsx` › uses the Web Share API … (review Q7, absence after the outcome lands) | "Link copied" shown after a successful share |
| `detail.test.tsx` › a link that isn't https is never shared or copied (review SEC1) | written failing before the https check |
| `join.test.tsx` › a top-up left pending from one drop holds A4b on another (money re-check) | the kept order not consulted when A4b opens |

## What changed

- **A3 Detail** (`/drop?id=`): the drop from `GET /drops/{id}` once the session settles — photo and tag, stats, specs, the
  fee table from the API's ladder (worst case first), phases and rules — with a pinned bar for every state (priced or
  free join, "Joining opens …", the waiting room, postponed, outside telebirr), G5 for live drops and `JOIN_CLOSED`,
  ended drops sent to their result, Share (https only), G1/G3/not available/the generic error.
- **The join** (A4 → A4b → Joined as one sheet): one Idempotency-Key per join, made at the tap and kept in
  `sessionStorage`, resent on a lost answer and a short 429, reused by "Try again" and the re-join after a top-up; nothing
  optimistic — the wallet, lists and drop are refetched, never patched, and never hold the answer.
- **The top-up stub** for A4b (create → telebirr → poll, 60 s): G4 on FAILED/EXPIRED; an order left PENDING is kept for
  the whole wallet and checked before any new one ("Check again"), so telebirr is never asked to take money twice.
- **The Joined sheet**: reminders from `/me`, the SMS switch (`PATCH /me/preferences`) showing the server's value.
- **Kit and copy**: `FeeTable`, `ActionBar`, `ProductPhoto`, `DropCard details`; `Sheet` `step`, `returnFocus` and
  focus without scrolling; `noBreak`/`buttonClass` exported; `useFormatNumber`; 29 new keys (Amharic drafted). Home's
  POSTPONED card reads "Postponed" + "See details".

## Deviations from the design

- **No countdown** on Detail: "Starts Nov 21, 8:00 PM" (design-spec A3 "Starts in 5:14:30") — no server clock off the
  socket (CLAUDE.md rule 4; F04 plan Q1; contract request 010). G6 from a join likewise has no countdown.
- **"ETB 2 to ETB 40"** for the design's "ETB 2–40" (stats, A4): two amounts in words for screen readers, and messages
  never write "ETB" (a11y A7). The balance row keeps the arrow ("ETB 85 → ETB 75") with a spoken "then".
- **A4b preselects ETB 50** for ETB 4 short (the spec's "rounded up to the next preset"); the design's example says
  ETB 100.
- **POSTPONED** (plan gate G2): no priced button — "This drop has been postponed." + "See upcoming drops", "Postponed"
  in the top bar and on Home's card with "See details"; no refund wording until 0.5.0 and copy confirm it.
- **Product facts** (plan gate G1): design-spec's specs and store line only; the PRD's condition, warranty, delivery
  terms and reference price are a design follow-up.
- **"Check again"** (the user's label, review M1) while a top-up is pending; A4b's chips locked meanwhile.
- **Drafted without a frame** (listed for the copywriter): the sr-only "Drop details", "not available", the fee table's
  column labels and "Bid {n}", "Joining opens …", the postponed note, the share toasts, "Open DROP in telebirr to join",
  the free-entry note and title, the limit and failure lines, the top-up pending/error lines, the SMS error.
- **A visible label** above A4b's chips ("Top up with telebirr", design copy; review D3) and refusal notes in the warning
  colour (review D2).

## Follow-ups

- **F07**: B2–B4 on `useTopup`/`pendingTopups`; `BALANCE_CAP`'s message and chips limited by the cap room (C4); pause the
  poll while hidden (P3); resume a top-up after a WebView reload; extract `useJoinFlow` from `DropDetail` first (Q9).
- **F10**: G6 with the break's end as a date (C2); settings for reminders.
- **0.5.0 sync PR**: `backFor` and Home's POSTPONED card (POSTPONED moves to Results, C6).
- **Small**: "Try again" waits `Retry-After` after a long 429 or a 503 (C3); the ticker re-renders only the bar (P1/Q4);
  balance rows' loading/error look (Q6); real-time sleeps in the join tests → shared fake-timer helper (Q8).
- **Copy/design**: "not available" icon and body (D7); "Wi-Fi" in `states.offBody` (D8); the top bar's surface colour
  (D9); Amharic date wording (F04a A6); localised product specs (API).
- **Contract requests** 012 and 013 to raise in drop-backend.
