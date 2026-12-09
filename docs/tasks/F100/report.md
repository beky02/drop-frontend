# F100 — Report

## Review brief
- **What:** `/winners` from 1024 px as the owner's boards "Desktop · Winners" and "· guest": header (title + line, a right-hand slot left empty for F100b's stats), winner cards three across from today's `GET /winners`, "Show more winners" by cursor, the dark "Check any win" band to `/fairness/`, desktop-shaped loading from the first paint (F98), and the loading, empty, error and offline states.
- **Switch + shell:** `features/winners/winners-screen.tsx` (the phone page is now `WinnersPhone` in a `<main>`, `lg:hidden` while desktop; the lazy desktop chunk falls back to it); `shell/desktop-pages.ts` + test (`/winners` for everyone); `shell/app-shell.test.tsx` (outside owns, plan D7: Winners leaves the phone-column list, those checks move to Me).
- **Desktop page:** `features/winners/desktop/` `desktop-winners.tsx` (lazy; same query key as the phone page, so the cache is shared), `desk-winner-card.tsx`, `winners-skeleton.tsx` + `skeleton.module.css` (first load), `desktop.module.css` (the page), `desktop-winners-lazy.tsx`.
- **Money (rule 3):** "Prize worth ETB N" from `referencePriceSantim` (hidden when null) and the spent chip from `winnerSpentSantim`, both through `useFormatEtb()` at render; nothing summed or computed on the client.
- **Privacy (rule 9):** `winnerPhoneMask` only through the existing `MaskedPhone`, otherwise "Verified · number hidden". Card hrefs are built by `dropHref()` (the normalised drop code through `URLSearchParams`, no id), falling back to `/winners/` when the code is missing.
- **Copy:** `winners.desk.*` in en and am, the Amharic copied literally from the board (`seeAll` is drops' existing line).
- **Tests:** `desktop-winners.test.tsx` (15), `e2e/desktop-winners.spec.ts` (29: 3 widths × guest/signed × en/am, the states, paging, a click, first paint with JS off, no jump, 768); `e2e/desktop-drops.spec.ts` AC7 now uses Me as its non-desktop page.
- **Owner decisions applied:** the stats row waits for B37 (shown from 10 winners, in F100b); a card opens today's phone result page.
- **Deliberately not done:** stats and chips (F100b); "Delivery booked" (the contract's `deliveryStatus` is only `DELIVERED` or null, request 022 B); search on desktop (the board has none); a slow-network line (the phone's names drops: owner ask).
- **Risk:** the page's CSS (~1.2 kB gz) has been merged by Turbopack into the skeleton CSS every route loads (see Gaps). Every route is still under 300 kB.

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| typecheck, lint, unit (2,736 miniapp + 431 scripts), golden, i18n, contract types, Prettier, static export | PASS | `pnpm check` |
| live build | PASS | `pnpm build` |
| size-limit | PASS (all < 300 kB) | `pnpm size` |
| area e2e | PASS: `desktop-winners` 29/29, `winners`, `desktop-drops` AC7 | `pnpm build:mock` + `npx playwright test --project=static …` |

Size-limit (kB gzipped, F99's main figures in brackets where they were recorded): `/` 298.36 (297.13) · `/drops` 298.6 (297.42) · `/drop` 296.92 (295.73) · `/drop/live` 294.39 · `/drop/wait` 293.1 · `/me` 291.91 · `/drop/result` 290.44 · `/practice/live` 288.72 · `/drop/joined` 288.32 · `/drop/bids` 287.13 · `/me/drops` 286.91 · `/winners` 284.56 · `/legal/terms` 284.51 · `/claim` 283.39 · `/help` 282.03 · `/claim/status` 282.29 · `/legal/privacy` 281.78 · `/how-it-works` 279.7 · `/me/notifications` 280.62 · `/claim/called` 280.55 · `/me/transactions` 280.28 · `/me/wallet` 279.52 · `/me/limits` 279.22 · `/practice` 278.16 · `/practice/quiz` 278.14 · `/practice/done` 277.84 · `/fairness` 276.22 · `/story` 276.09 · `/welcome` 275.36 · `/drop/joining` 272.44 · `/login/code` 269.77 · `/login` 269.75 · `/signup` 269.75.

The final `pnpm verify` summary goes below after the review fixes.

## Tests proven
Each mutation was applied by `scratchpad/mutate.py`, the test run with `-t`, then the source restored.
| Test | What was broken | Result |
|---|---|---|
| AC2: the phone mask only when the API sends it | the card passed `phoneMask={null}` | red |
| money as written | the spent chip showed `referencePriceSantim` | red |
| no worth line when the API has none | the worth line rendered for null | red |
| AC3: Show more… | the button rendered with no next page | red |
| AC4: a card opens its drop's result | href to `/drop/bids` | red |
| narrower than 1024: the phone page | `lg:hidden` dropped from the phone `<main>` | red |
| loading: six card skeletons, no band | the band rendered while loading | red |
| from 1024 px: the desktop page | the switch's desktop branch disabled | red |
| the chunk fails: the phone page, visible | `hidden={!failed}` → `hidden={true}` (the fallback-prop mutation was a no-op: the switch re-renders the non-desktop branch) | red |

## Screens
All in `e2e/screenshots/` (full page, en and am).
| Frame | State | Files | Matches? |
|---|---|---|---|
| Desktop · Winners | signed in, 1440 / 1280 / 1024 | `desk-winners-signed-{1440,1280,1024}-{en,am}.png` | yes, stats and chips absent by design; see Deviations |
| Desktop · Winners · guest | guest, 1440 / 1280 / 1024 | `desk-winners-guest-{1440,1280,1024}-{en,am}.png` | yes |
| (states) | loading, more, empty, error, offline at 1440 | `desk-winners-{loading,more,empty,error,offline}-1440-{en,am}.png` | yes (no board for these; F98's skeleton and today's G-states) |
| phone | 768 | `desk-winners-768-{en,am}.png` | the 480 column with the hero and BottomNav, unchanged |
| phone | 360 | `winners-*-{en,am}.png` (`e2e/winners.spec.ts`) | unchanged |

## Deviations
- **"Delivered" only:** the boards show a "Delivery booked" chip; the contract has no such status (plan C1).
- **Pages of 20,** not the handover's 6 (the spec and the API; plan C2).
- **Empty state:** the phone's `winners.empty` with "See all drops"; the handover's "First winners coming soon" has no Amharic (plan C3, owner ask below).
- **No slow-network line** on Winners: `states.loadingSlow` names drops (plan D11, owner ask below).
- **Avatar colours** come from the kit's handle hash, not the board's fixed palette (plan D9).
- **The header line** wraps at 620 px, not about 566 px: on the board the stats narrow it, and they're absent here.
- **Amharic at 1024:** "Verified · number hidden" wraps to two lines on a card without a mask, so that card's hairline sits a few px higher than its neighbours'.

## Review findings
(after the panel)

## Gaps
- **Shared CSS (+~1.2 kB on every route):** Turbopack's default `experimental.cssChunking: true` merges CSS to save requests. It put this page's lazy `desktop.module.css` into the skeleton CSS file every route loads (the lazy loader asks for `[chunk.js, <shared>.css]`). Reordering the imports didn't change it; All drops' page CSS stays separate. A fix is `cssChunking: 'graph'` (Turbopack's cost-based grouping) in `next.config`, which touches every route and wants its own measured task (follow-up). AC7 still holds: the largest route is `/drops` at 298.6.
- Smoke: none (the read is today's `GET /winners`, spec Notes).

## Contract requests
None. Request 028 (B37) already covers the stats and chips for F100b.

## Follow-ups
- **F100b:** the stats row (from 10 winners) and the category chips, after B37 and the 0.13.46 sync.
- **Perf task:** try `experimental.cssChunking: 'graph'` and measure every route (the merged Winners CSS above, and any other lazy CSS merged the same way).
- **PM:** F94's report still names `desk-winners-1440` for its AC7 screen; that test now writes `desk-me-1440`.

## Owner asks
- The desktop empty-state line ("First winners coming soon" in the handover) in en and am, or keep the phone's.
- A slow-network line for Winners in en and am (the shared one names drops), or none.
