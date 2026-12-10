# F100b plan — Winners' stats row and chips, the bid log's Clock column (contract 0.13.47)

**Auto-approved** (`/task F100b auto`, lane B, started by the PM's session). The PM scoped the spec at main `57276ebc`
(size S–M, the panel named in its Notes), so no separate scope pass. Lane mode for the board: README and BACKLOG stay
the PM's; the task merges itself into local main when its gate is green (the spec's Notes).

## Understanding
Contract 0.13.47 (B37 + B38) gives `GET /winners` a category or Kits filter plus, on its first page, the stats row's
three figures and the chips' counts; and gives every `PublicBid` its clock (`clockLeftMs`, `resetS`). F100 left the
desktop Winners' stats slot and chips empty, and F103 left the Winner page's log without its Clock column. This task
syncs the contract (done, `21db8d1d`), fills the two Winners parts on desktop from the server's own numbers (no client
totals), adds the Clock column to the Winner page's log (phone rows and the desktop table), and makes the mocks answer
the new members. Old servers (staging at 0.13.44) may omit them: nothing breaks, nothing shows.

## Doc conflicts and decisions
- **D1 The clock's rounding: up, through core-ts `formatCountdown`** (rule 4: clock display through core-ts). The
  live room showed a bid's moment with the same rounding, so the log reads as the room did; `resetS` is itself
  "rounded up"; and a bid accepted with 400 ms left reads 0:01 (red), never 0:00 (which means the drop ended). The
  request's example (3412 ms beside the board's "0:03") is placeholder data: it would read 0:04 here.
- **D2 Red at 0:01 or less = `clockLeftMs ≤ 1000`** (what reads 0:01 or 0:00 under D1). Both values of the row are red
  and bold, as the boards'. The text red is `--c-red-text` (the token for red text; the boards' #D62F33 is `--c-red`,
  the panel red), for contrast at 11–14 px.
- **D3 "—" for a null; no column for absent members.** Either member null → "—" (spec 5). An old server (no members at
  all on the loaded rows) → the log shows as F103 left it, without the column (the changelog's "treat both as possibly
  absent"), never a column of dashes.
- **D4 Chip counts:** the spec says "with its count"; the board draws none. The spec wins (the PM's spec, after the
  board; All drops' chips show counts too): "Phones · 58" in the kit's chip format. **All has no count** (the server
  sends none; a sum would be a client total, F100's rule).
- **D5 The chip in the URL is always shown** (the changelog: filters may lag 10 s), without a count when `filters`
  doesn't list it, at the end of the row (built: the list is the server's order, most first; the URL's chip that it
  lacks is appended, so the other chips never move under the pointer). `filters` null hides the row (spec 3; the
  contract's text says "show the All chip only", but All alone is no choice), unless the URL names a chip: then All and
  that chip show, so the filter in force stays visible and undoable. `filters` absent (a server before 0.13.46, which
  ignores `category` too) hides the row whatever the URL, so no chip claims a filter the cards don't have (review S2).
  A row that would hold All alone is hidden.
- **D6 Unknown categories** (a later patch's value) are left out of the chips: the URL can't name them and two "Other"
  chips would read the same. Their winners stay under All. The contract suggests OTHER's label for them; until a sync
  adds a value this never happens (`PRODUCT_CATEGORIES` is exhaustive, so the sync's typecheck names it; review C2).
- **D7 Labels** are app copy (spec 3): the board's en and am for All, Phones, TVs, Home (APPLIANCE) and Kits; new en +
  am for the rare ones (AIRTIME, OTHER, GAMING, BARBER, CAFE, JUICE, TAILORING), am to the native review (an ask).
- **D8 The stats total uses `formatEtb()`** (spec 2): "ETB 4,100,000", not the board's compact "ETB 4.1M" (a deviation
  from the board, by the spec; no compact money format exists).
- **D9 A chip with no winners** shows the handover's line "No winners in this category yet" (new en + am); the chip row
  stays, so All is one tap away.
- **D10 The read:** the desktop chunk reads `?type=` (useSearchParams, inside the lazy boundary's Suspense) and owns the
  chosen chip's pages (`winnersPagesQuery(api, "", chip)`, the previous chip's answer kept dimmed while the next loads).
  WinnersScreen still observes All's first page above the layout switch (F100 review Q1: one read through the hydration
  swap). A desktop deep link with `?type=` therefore also has All's first page, which the hydrating phone page sent
  before the width was known. The phone page has no chips and ignores `?type=` (as today).
- **D11 The bid log page (G5)** shows no per-bid clock, so it gets no column (spec 5: "if it shows a clock").
- **Files outside `owns`:** `packages/i18n/src/messages/winner/{en,am}.json` (the Clock column's header, the boards'
  "Clock" / "ሰዓት"); `docs/v2/money-copy.md` §18 (the stats row's money labels, as F103's §17);
  `packages/api/src/mocks/store.test.ts` (the bid row's new members); `packages/api/src/queries.test.ts` (checked: its
  winners key row passes unchanged); e2e `winner-states.ts` (the board's red row) and `desktop-winner.spec.ts` (column assertions).

## Design
- **API (`packages/api/src/queries/winners.ts`):** `WinnersChip = ProductCategory | "kit"`; `winnersPagesQuery(api, q,
  chip?)` sends `category=` or `kind=kit` on every page (first and later), key `["winnersPages", q, false,
  chip ?? "all"]` (the chip after the spectator mark `isUserScopedKey` reads at index 2); the cursor is the chip's own query's page param, so it is never sent with another chip. `chipOf(filter)`
  maps a `filters` entry to its chip (null for an entry with neither member).
- **Mocks:** `GET /winners` validates `category` / `kind` (both → 422 `loc: kind`; unknown → 422), narrows (a kit
  under `kit` only), answers `stats` (AWARDED + FULFILLED, null below 10, total without null prices, mean spend half up)
  and `filters` (AWARDED + FULFILLED + FORFEITED, most first, ties in `ProductCategory`'s order then kit) on the first
  page, null on later pages. Its cursor carries its chip (`all-20`, `PHONE-20`, `kit-20`): another chip's or none's is
  422 `loc: cursor`. Bid rows: the sample logs compute `clockLeftMs` from the previous row and the reset (bid 1 null,
  as seed data), `resetS` the reset; a mock bid computes both from the deadline in force and the new one.
- **Winners desktop (`features/winners/desktop/`):** `chips.ts` (pure: URL ↔ chip, the chip list with D4–D6, labels'
  keys); `desktop-winners.tsx` reads the chip, owns the chip's pages, renders `WinnersHead aside={<Stats/>}`, the chip
  row (toggle buttons, `aria-pressed`, 48 px targets, the board's 40 px pills), the cards, Show more (disabled while a
  chip's first page loads), the empty-chip line. `router.replace` (no history entry, no scroll) as All drops.
- **Winner page (`features/winner/`):** `bid-clock.ts` (pure: `bidClock(bid)` → `{left, after, red}` or null;
  `logHasClocks(rows)`); the phone row's end column gains the clock line under the fee; the desktop table gains the
  Clock column (header `winner.colClock`), colspans follow.
- **i18n:** `winners.desk.stats.{won,value,avg}`, `winners.desk.chipsLabel`, `winners.desk.chip.*`,
  `winners.desk.emptyChip`; `winner.colClock`. Amounts: `stats.totalPrizeValueSantim` and `averageSpentSantim` via
  `formatEtb`; `prizesWon` via the number formatter.
- No idempotency keys, no live state, no error codes beyond the list's existing G-states.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Desktop · Winners | /winners/ 1440/1280/1024 | 12 winners: stats + chips (signed in) | e2e seed 12 rows (phones + TVs) | desk-winners-stats-{w}-{am,en} |
| Desktop · Winners | /winners/ 1440/1280/1024 | 6 winners: no stats, chips (signed, guest) | existing F100 seed | desk-winners-{signed,guest}-{w}-{am,en} |
| Desktop · Winners | /winners/?type=phone 1440 | a chip chosen | click Phones | desk-winners-chip-1440-{am,en} |
| Desktop · Winners | /winners/?type=kit 1440 | a chip with no winners | URL `?type=kit` | desk-winners-chip-empty-1440-{am,en} |
| Winner (phone) | /winner/?code= 360 | won, the Clock under each fee, a red row | e2e state `won` (seq 410 at 0.8 s) | winner-won-{am,en} (existing) |
| Desk · Winner | /winner/?code= 1440 | the Clock column, a red row | e2e state `won` | desk-winner-won-1440-{am,en} (existing) |

## Files
- `packages/api/src/queries/winners.ts` (+ test): the chip parameter and key; `chipOf`.
- `packages/api/src/index.ts`: not needed (`export *` from the winners queries).
- `packages/api/src/mocks/areas/winners/handlers.ts` (+ test): filters, stats, the chip's cursor, 422s.
- `packages/api/src/mocks/chain.ts`, `areas/bids/fixtures.ts`, `areas/bids/handlers.ts` (+ `store.test.ts`,
  `mocks/fixtures.test.ts`): bid clocks; `areas/drops/fixtures.ts` exports `PHASES` for the fixtures' deadlines.
- `packages/api/src/queries.test.ts`: checked, unchanged (the chip sits after the spectator mark).
- `apps/miniapp/src/features/winners/desktop/chips.ts` (+ test): URL ↔ chip, the chip list.
- `apps/miniapp/src/features/winners/desktop/desktop-winners.tsx`, `desktop.module.css` (+ test): stats, chips, chip pages.
- `apps/miniapp/src/features/winners/winners-screen.tsx` (+ `winners.test.tsx`: the cursor `all-20`): hands `api` to
  the desktop chunk (still observes All).
- `apps/miniapp/src/features/winners/desktop/winners-skeleton.tsx`, `skeleton.module.css`: the chip row in the first
  paint (`ChipsSkeleton`); the header wraps the stats under the title when they don't fit.
- `apps/miniapp/src/features/winner/bid-clock.ts` (+ test); `parts.tsx` (`BidClock`); `winner-screen.tsx`, `winner.module.css`,
  `desktop/desktop-winner.tsx`, `desktop/desktop.module.css`, `winner.test.tsx`: the Clock column.
- `packages/i18n/src/messages/winners/{en,am}.json`, `winner/{en,am}.json`; `docs/v2/money-copy.md` §18.
- `e2e/desktop-winners.spec.ts`, `e2e/winner-states.ts`, `e2e/winner.spec.ts`, `e2e/desktop-winner.spec.ts`.
- `docs/contract-requests/028-…`, `029-…`: `synced`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | e2e `desk-winners-stats-{1440,1280,1024}-{en,am}` + `desk-winners-{signed,guest}-…` | the row with 12, none with 6, chips, checkScreen |
| 1 | e2e `chips filter the cards and follow the URL` | a chip click narrows the cards and writes `?type=` |
| 1 | unit `desktop-winners.test.tsx` "the stats row from 10 winners" / "a chip in the URL is read with its filter" | values via formatEtb; the request's `category` |
| 2 | unit `desktop-winners.test.tsx` "stats and filters null or absent: no row, no chips"; `chips.test.ts` | null and absent both hide |
| 3 | e2e `AC3 (F100b): pages within a chip by its own cursor, never mixing` | every request's cursor has its chip; no 422 |
| 3 | unit mock `handlers.test.ts` "a cursor belongs to its chip" | the mock refuses a mix (422 loc cursor) |
| 4 | requests 028, 029 frontmatter | `synced` |
| 5 | unit `bid-clock.test.ts` (null → "—", max rule, red ≤ 1000) | the rules |
| 5 | unit `winner.test.tsx` "each row's clock"; e2e winner/desktop-winner `won` screens | phone rows + desktop table, en + am |
| 6 | the task gate in report.md | green |

## Risks
- **Money:** stats amounts are the server's, `formatEtb` only; no sums of our own (All has no count). money-reviewer.
- **Contract:** a mock that fails the 0.13.47 schema → `contract.test.ts` validates every answer; the chip's 422s mirrored.
- **Clock:** display only, `formatCountdown` from core-ts; no clock maths of our own beyond `max()` the contract names.
- **Bundle:** the desktop chunk is lazy, but Turbopack merges its CSS into the shared skeleton CSS (F100's watch): keep
  the new CSS small; `pnpm size` on every route.
- **Privacy:** nothing new shown about people (counts and sums only).

## Out of scope
- Chips and stats on the phone Winners (the handover's below-1024 tiles; the spec is desktop only): a follow-up if the
  owner wants them.
- The search on desktop (no board), a compact money format, the G5 bid log page (no clock there).

## Sub-tasks
None (S–M).
