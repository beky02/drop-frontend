# F100b — Report

## Review brief
- **Contract:** `contracts: sync 0.13.47` (`21db8d1d`, the owner's "Yes, sync 0.13.47", 10 Dec 2026): B37 (`GET /winners` takes `category` or `kind=kit`; `stats` and `filters` required, nullable, first page only; a cursor belongs to its chip) and B38 (`PublicBid.resetS`, `clockLeftMs`, required, nullable). Requests 028 and 029 set to `synced`.
- **API:** `packages/api/src/queries/winners.ts`: `winnersPagesQuery(api, q, chip)` sends the chip on every page; key `["winnersPages", q, false, chip ?? "all"]` (the chip after the spectator mark `isUserScopedKey` reads); `chipOf`, `PRODUCT_CATEGORIES` (exhaustive over the enum).
- **Mocks:** winners handler answers `stats` (AWARDED + FULFILLED, null below 10, half-up mean) and `filters` (most first, ties in enum order then kits), narrows by chip, cursors `all-20` / `PHONE-20` / `kit-20`, 422s for a mixed cursor and category + kind; bid rows answer `resetS` / `clockLeftMs` from a cumulative deadline (`chain.ts` `bidClock`, `bids/fixtures.ts`, POST bid).
- **Desktop Winners** (`features/winners/desktop/`): the stats row beside the title (`formatEtb` at render), the chips under it (`chips.ts`: URL `?type=` ↔ chip, the server's list, a URL chip it lacks appended), one infinite query per chip with `keepPreviousData` (the grid dimmed, Show more hidden while the old chip shows), the empty-chip line, a chip row in the skeleton. `winners-screen.tsx` still observes All (F100 Q1) and hands `api` to the lazy chunk.
- **Clock column** (`features/winner/`): `bid-clock.ts` (`formatCountdown` from core-ts; after = max(left, resetS × 1000); red at ≤ 1,000 ms; null → "—"; absent on an older server → no column); phone rows under the fee, desktop table's 5th column. The G5 bid log shows no clock (plan D11), so it's unchanged.
- **Copy:** `winners.desk.chip.*`, `desk.stats.*`, `desk.chipsLabel`, `desk.emptyChip`; `winner.colClock`; money-copy §18 for the two money labels.
- **Outside owns** (plan.md Files): `packages/i18n/.../winner/*`, `docs/v2/money-copy.md` §18, `e2e/winner-states.ts`, `e2e/desktop-winner.spec.ts`, `packages/live/src/ws-types.ts` (sync only), `docs/contract-requests/028`, `029`.
- **Risk:** money labels (total, average) via `formatEtb` only; the chip's cursor never crossing chips (query key per chip); the red threshold; `/winners` and `/winner` route size.
- **Decisions:** auto-approved plan, D1–D11; owner answers up front: "From 10 winners", "Awarded + delivered only", "Yes, sync 0.13.47". **Not done:** phone chips and stats (the boards are desktop only), unknown future categories (left out, D6).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), on `06142fe2`:
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; warnings only in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS: api 1,396/1,396 (winners handlers, fixtures, store, queries/winners, queries, contract: every mock answer against 0.13.47), miniapp 78/78 (bid-clock, winner, chips, desktop-winners, winners) | `pnpm exec vitest run <files>` per package |
| i18n key check, Prettier on the diff | PASS | `node scripts/check-i18n.mjs`, `prettier --check` |
| mock build | PASS | `pnpm build:mock` |
| the area e2e | PASS **185/185**, no flakes: desktop-winners 40, winners 18, winner 25, desktop-winner 21, desktop-loading 61, bid-log 20 | `pnpm exec playwright test <those 6 files> --project=static` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F103's final in brackets): `/` 297.21 (296.92) · `/drop` 295.44 (295.14) · `/drops` 294.38 (294.08) · `/drop/live` 292.2 · `/drop/wait` 290.91 · `/me` 289.78 · `/drop/result` 288.27 · **`/winner` 287.31 (286.64)** · `/practice/live` 286.54 · `/drop/joined` 286.13 · `/drop/bids` 284.88 · `/me/drops` 283.72 · **`/winners` 283.56 (282.62)** · `/legal/terms` 282.56 · `/claim` 281.06 · `/how-it-works` 280.25 · `/claim/status` 280.09 · `/legal/privacy` 279.91 · `/help` 279.84 · `/me/notifications` 278.45 · `/claim/called` 278.35 · `/me/transactions` 278.08 · `/me/wallet` 277.34 · `/me/limits` 277.02 · `/fairness` 276.94 · `/practice` 275.95 · `/practice/quiz` 275.93 · `/practice/done` 275.62 · `/story` 273.9 · `/welcome` 273.16 · `/drop/joining` 270.33 · `/login/code` 267.57 · `/signup` 267.55 · `/login` 267.55. Every route +~0.3 kB: Turbopack's CSS chunking puts the lazy desktop Winners CSS (the stats and chips rules) in the shared skeleton CSS every route loads (F100's watch item).

**Final, after the review fixes (`af48cc6e` and the nickname check commit) and `git merge main` (already up to date: main `57276ebc`):** `pnpm check-changed` 0 errors · touched Vitest files api 1,397/1,397, miniapp 93/93 (winner, winners: +2 chip-switch tests, +1 chips, +1 half-up mock test) · `pnpm build:mock` OK · the same 6 e2e files **185/185**, then winner + desktop-winner 46/46 after the nickname check's fix · `pnpm build` OK · `pnpm size` every route < 300 kB, the figures above ±0.01 kB.

Not run here (the owner's rule): the full `pnpm verify` and the smoke; the PM runs both on main before a push. No smoke needed for this task's own flow (the mock and the contract cover it; drop-backend 0.13.47 serves both fields).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Stats row from 10 winners at 1440/1280/1024 in en + am, hidden below; chips filter and follow the URL; `checkScreen` | PASS | e2e `desk-winners-stats-{1440,1280,1024}-{en,am}` (12 winners: the three figures, the chips with counts, nothing clipped, `checkScreen`); `desk-winners-{signed,guest}-{w}-{en,am}` (6 winners: no stats, the chips); e2e "AC1 (F100b): the chips filter the cards and follow the URL", "… a chip's URL opens on that chip"; unit desktop-winners "the stats row from 10 winners …", "9 winners: no stats row …", "a chip in the URL is read with its filter …" |
| 2 Unit test: `stats` / `filters` null or absent → no row, no chips | PASS | desktop-winners "AC2: stats and filters null …" and "… absent …" (middleware strips or nulls both members); chips "null or absent filters: no row …" |
| 3 E2e pages within a chip by its own cursor, never mixing | PASS | e2e "AC3 (F100b): pages within a chip by its own cursor, never mixing" (Phones 20 → 25 by `PHONE-20` with `category=PHONE`, TVs, All 20 → 28 by `all-20`; no 422); unit desktop-winners "AC3: Show more within a chip …"; mock handlers "a cursor belongs to its chip …" |
| 4 Requests 028 and 029 `synced` | PASS | `docs/contract-requests/028-winners-stats-and-category-filter.md`, `029-bid-clocks.md` frontmatter |
| 5 Clock column at 360 and 1440 in en + am; unit test for null, max(), red | PASS | e2e `winner-won-{en,am}` and `desk-winner-won-{1440,1280,1024}-{en,am}` (each row's clock, seq 410 red "0:01 → 0:30"), the guest/delivered states (no red); unit bid-clock (5), winner "F100b: each row's clock …", "… an older server …", "the Clock cell, red at 0:01 or less, — for a null; an older server's log has no Clock column" |
| 6 Task gate green | PASS | above |

## Tests proven
Each broken once, seen red, restored:
| Test | What was broken |
|---|---|
| mock handlers "a cursor belongs to its chip: … 422 at cursor …" | the cursor's chip check removed from the mock |
| mock handlers "stats: AWARDED and FULFILLED only …" | stats counted every listed status (FORFEITED too) |
| bid-clock "red at 0:01 or less: 1000 ms and under …" | `<=` turned into `<` |
| bid-clock "the clock after is max(clockLeftMs, resetS × 1000) …" | after = `resetS × 1000` alone |
| bid-clock "null when either member is null or absent …"; winner "F100b: each row's clock …" | a null `clockLeftMs` read as 0 |
| winner "F100b: an older server …" (phone and desktop) | the Clock shown whatever the server sent |
| desktop-winners "the stats row from 10 winners …" | the total cell given `averageSpentSantim` |
| desktop-winners "a chip in the URL is read with its filter …", "the Kits chip reads kind=kit …", "AC3: Show more within a chip …", "filters null with a chip in the URL …" | the URL's chip not sent with the read (4 red) |
| desktop-winners "AC2: stats and filters null/absent …", "filters null with a chip in the URL …", chips "null or absent filters …" | null filters made to show All alone (3 red) |
| desktop-winners "the stats and chips stay after Show more …" | the stats read from the latest page, not the first |
| e2e desktop-winners "AC3 (F100b): pages within a chip by its own cursor, never mixing" | the chip sent on the first page only (Show more asked `PHONE-20` without `category`: refused) |
| e2e desktop-winners "AC1 (F100b): the chips filter the cards and follow the URL" | `router.replace` dropped (the URL stays `/winners/`) |
| e2e desktop-winners `desk-winners-signed-1440-en` (the spend chip and chip-button check) | the chip button given the card's `.chip` class again (`rgb(255, 246, 204)` fill) |
| e2e winner `winner-won-en`, desktop-winner `desk-winner-won-1440-en` (the red row) | seq 410's 0.8 s not applied (no red row: 0 ≠ 1) |
| e2e desktop-winner `desk-winner-{won,guest}-1024-{en,am}` (each nickname on one line; review D1) | the under-1280 column rules off (lines `[2,2,2,2,2,2]`); a first version counting client rects stayed green (a flex item has one rect), so it counts height over line height |
| desktop-winners "from a chip with no winners to one not answered yet: the skeleton …" (review Q1) | the placeholder guard removed ("No winners yet" and See all drops shown) |
| desktop-winners "from All to a chip not answered yet: All's cards dimmed and busy …" (review Q2) | `aria-busy` fixed at false. Dropping `!isPlaceholderData` from Show more stays green: TanStack v5's `hasNextPage` reads the new chip's own (empty) state, so that guard is belt and braces; the test pins the behaviour |
| chips "absent filters (a server before 0.13.46 …): no row, whatever the URL" (review S2) | written red first against the old rule (All + the URL's chip) |
| mock handlers "stats: the mean on an exact half rounds up …" (review M1) | `2 × remainder > n` (half down): 1580 ≠ 1581 |

## Review findings
Panel: spec PASS, quality PASS, design **FAIL → fixed**, money PASS, contract PASS. Fixed in `af48cc6e` and the nickname check's follow-up commit, **not re-reviewed** (each new test proven red → green):
| ID | Sev | Finding | Outcome |
|---|---|---|---|
| D1 | MAJOR | Desktop Winner at 1024: the Clock column squeezed the player column, nicknames broke mid-word | fixed: under 1280 px columns 48/160/72/108 and 10 px cell sides (measured: Amharic time 136, clock 85, fee 49 px); e2e asserts one line per nickname at 1440/1280/1024 en + am |
| Q1 | MINOR | An empty chip's answer as placeholder showed the page's "No winners yet" + See all drops while the next chip loaded | fixed: the skeleton; unit test |
| Q2 | MINOR | No test for the moment between two chips | fixed: two unit tests (the nav mock re-renders) |
| Q3, Q4 | MINOR | e2e counts passed on the dimmed placeholder | fixed: wait for `aria-busy="false"`, assert the content |
| Q5–Q8 | NIT | Same-chip tap navigates; optional classes could print "undefined"; two `bidClock`s; runtime exhaustiveness object | fixed: no-op, required props + join, `bidClockMembers`, a type-only check |
| S1, S3 | MINOR | Plan's key order and Files list behind the code | fixed |
| S2 | MINOR | Absent `filters` with `?type=` showed a chip an old server ignores; null vs the contract's "All only" unrecorded | fixed: absent hides the row whatever the URL; both recorded in D5 |
| M1, M3 | MINOR/NIT | No half-up tie test; float mean in the mock | fixed: tie test, integer half up |
| M2 | MINOR | Fee and clock asserted as one blended string | fixed: asserted apart (it showed row 411's fee is ETB 2, not 20) |
| C2 | MINOR | Contract suggests OTHER's label for unknown categories | kept (D6), recorded; never happens until a sync adds one |
| C1 | MINOR | `e2e/live-build.spec.ts` and `features/home/winners-strip.test.tsx` stub `/winners` without `stats`/`filters` | follow-up (outside owns; the app reads absent as an old server) |
| C3, C4 | NIT | "—" when only `clockLeftMs` is null; the test's red row doesn't chain | kept (D3); test-only |
| D2 | MINOR | "→" renders from a fallback font (the Inter subset lacks U+2192), app-wide | follow-up |
| D3 | NIT | The average shows santim ("ETB 51.67") where the board drew whole birr | kept: `formatEtb`'s rule (an owner ask below) |

## Self-review
- **Server is right:** nothing chargeable; stats, chip counts and clocks are the server's numbers as sent, shown only once answered (skeleton while loading).
- **Money:** `totalPrizeValueSantim` and `averageSpentSantim` are integers formatted by `useFormatEtb` at render (`noBreak`); no `/ 100`, `toFixed` or `parseFloat` in the diff (grepped). The mock rounds the mean half up as the contract says.
- **Clock:** `bid-clock.ts` only calls core-ts `formatCountdown` on the server's `clockLeftMs` / `resetS`; no `Date.now()`, no timer (history, not a countdown).
- **Idempotency:** no chargeable action.
- **New values:** the stats are read from `pages[0]` (a later page sends null; proven); each chip's cursor stays in its own query key (`chip ?? "all"` after the spectator mark; proven by unit and e2e AC3).
- **Async tests:** every unit test waits for the answered data (`findBy…`, the request log); the e2e waits for the card counts and the URL.
- **Static export:** `useSearchParams` inside the lazy desktop chunk under its Suspense; `router.replace` with `{ scroll: false }`; no new route; both builds pass.
- **Boundaries and privacy:** no new import across packages; no phone shown beyond the existing masks.
- **Copy:** every new string in `winners` / `winner` en + am; no banned word (design-spec §2: bet, chance, luck, jackpot, win big); the two money labels in money-copy §18.
- **Screens:** every row of the plan's Screens table has am and en shots (below).
- **Docs:** plan D5 now says the URL's chip goes at the end (built that way so the other chips never move); Files and AC→tests match.
- **Found here and fixed:** the new `.chip` rule merged into the card's spend `.chip` in the same CSS module (yellow halo on the chips, 48 px spend chips): renamed `.chipButton`, guarded in e2e. The 200 px stat cap clipped `ETB 1,098,000`: removed, and the header wraps the stats under the title at 1024.

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| Desktop · Winners | 12 winners: stats + chips, 1440 / 1280 / 1024 | `desk-winners-stats-{1440,1280,1024}-am` | `…-en` | yes, with D8 (whole amounts, not "4.1M") and the counts on the chips (D4); at 1024 the stats sit under the title |
| Desktop · Winners (+ guest) | 6 winners: chips, no stats, 1440 / 1280 / 1024 | `desk-winners-{signed,guest}-{w}-am` | `…-en` | yes |
| Desktop · Winners | Phones chosen, 1440 | `desk-winners-chip-1440-am` | `…-en` | yes |
| Desktop · Winners | Kits from the URL, no winners, 1440 | `desk-winners-chip-empty-1440-am` | `…-en` | not on the board (D9): the line, All one tap away |
| Winner (phone) | won: the clock under each fee, the red row | `winner-won-am` | `winner-won-en` | yes (F103 boards' Clock) |
| Desk · Winner | won: the Clock column, the red row, 1440 / 1280 / 1024 | `desk-winner-won-{w}-am` | `…-en` | yes (at 1024 after D1's fix: tighter columns, one-line names) |

## Deviations
- **D8:** the stats show whole amounts through `formatEtb` ("ETB 1,098,000"), not the board's "4.1M": no compact money format exists, and money copy isn't invented (CLAUDE.md rule 3).
- **D4:** the chips carry their counts ("Phones · 6"); the board's chips have none, but the contract sends them for this.
- **D2:** red is the `--c-red-text` token at weight 700 (the board's red hex is close to it).
- **Layout at 1024:** the stats move under the title when they don't fit beside it (the board is drawn at 1440 only).

## Gaps and follow-ups
- **Phone Winners** has no stats row or chips (the boards are desktop only): a phone board, if the owner wants them there.
- **A category added later** (a new `ProductCategory`) is left out of the chips until it has a label (D6; `PRODUCT_CATEGORIES` is exhaustive, so the sync's typecheck names it).
- **Amharic for the new chip labels** (Game zones, Barber shops, Cafés, Juice bars, Tailoring, Kits) and the empty-chip line: native review (D7).
- **Compact money** ("4.1M" on the board) would need an approved format in money-copy (D8).
- The `queries.test.ts` row for `winnersPages` needed no change (the chip sits after the spectator mark it reads).

- **Stubs behind the sync** (review C1): `e2e/live-build.spec.ts` and `features/home/winners-strip.test.tsx` answer `/winners` without `stats` / `filters` (now required); add `stats: null, filters: []` in a task that owns them.
- **The "→" glyph** (review D2): Inter's loaded subset lacks U+2192, so the Clock's arrow (and the join sheet's) comes from a fallback font; an inline SVG or the glyph's range.
- **A cold `/winners/?type=phone`** sends All's first page (observed above the layout switch, F100 Q1) and Phones' first page; fine at today's load, worth one look in the API-calls work.

## Asks for the owner
- The average spent shows santim when it isn't whole ("ETB 51.67"); the board drew "ETB 41". Keep `formatEtb`'s exact amount, or approve a whole-birr rounding for this label?
- The total shows the whole amount ("ETB 1,098,000"), not "4.1M" (D8): a compact money format needs your copy.
- Native review of the new Amharic chip labels (Game zones, Barber shops, Cafés, Juice bars, Tailoring, Kits) and "በዚህ ምድብ እስካሁን አሸናፊ የለም".

## Contract requests
None. Requests 028 and 029 are `synced` (contracts 0.13.47, `21db8d1d`).
