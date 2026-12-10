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
