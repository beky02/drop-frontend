# F100 plan — Winners on desktop

**auto-approved** (chain + lane mode, lane B; started by the PM, 9 Dec 2026). Branch `task/F100-desktop-winners` from
main `99da06de`.

## Understanding
At 1024 px and wider, `/winners` gets the owner's desktop board (`DkWinners.dc.html`, rows 1 and 3): under the shell's
guest or signed-in top bar (Winners current) and above its footer, the header ("Winners" 40/48 and the board's line),
winner cards three across from today's `GET /winners` (photo, Delivered chip, prize worth, handle, the phone mask only
when sent, the spent chip), "Show more winners" by `nextCursor`, and the dark "Check any win" band linking to F99's
desktop Fairness. The stats row and the category chips stay out until request 028 (B37) is synced (F100b); no
client-side totals. Loading is desktop-shaped from the first paint (F98's pattern). Below 1024 px the phone Winners is
unchanged.

## Doc conflicts and decisions
Settled by the spec's "Decided" (8 Dec): no stats or chips until 028; the stats show from 10 winners (F100b); a card opens
today's result page; board copy literally in en and am.

Settled by a higher source (no question needed):
- **C1 "Delivery booked".** The board and the spec name a white "Delivery booked" chip; the contract's
  `Winner.deliveryStatus` is `[DELIVERED, null]` only (request 022 B, the owner's call: no booked state is published).
  So the card shows F50's `DeliveredPill` (green "Delivered") or nothing, as the phone and F93's card do.
- **C2 "Next 6".** The handover's "loads the next 6" vs the contract's pages of 20: the spec's "one card per item, the
  next page by `nextCursor`" wins. 20 cards first, 20 more per click.
- **C3 Empty-state copy.** The handover's "First winners coming soon" has no Amharic anywhere in the repo (the
  designer's desktop strings zip isn't here; the board doesn't draw the state). Amharic is never made up (memory "Copy
  Amharic literally"), so the state uses the phone's approved line, as the spec says ("the phone Winners keys where
  they match"; the lead's scope): `winners.empty` "No winners yet. The first one will show here." with "See all drops ›"
  (drops.seeAll's approved en and am, copied literally into `winners.desk.seeAll`) to `/drops/`. Owner ask in the report:
  the designer's line in both languages if wanted.

Decisions I make (the PM may overrule at merge; none is a money rule):
- **D1 Mount.** `WinnersScreen` becomes the layout switch (the drops pattern, F94 D7 + F98 D2): desktop-wide → the lazy
  desktop chunk inside `LazyBoundary` (fallback: the phone page; holding: the desktop skeleton; `reportDesktopFailure`);
  otherwise the phone page, `lg:hidden` (space outside the expression, F99's S1 lesson) plus, while `useDesktopLoading()`,
  the desktop skeleton by CSS (`hidden lg:block`). The phone page's markup is otherwise untouched (renamed
  `WinnersPhone`, internal).
- **D2 Reads.** The desktop page reads `winnersPagesQuery(api, "")`: the phone's no-search key, so both layouts share
  the cache and its 10 min lifetime. No new read, no new key, no invalidation. (Review Q1: `WinnersScreen` observes it
  above the layout switch and hands it to the desktop page, as All drops' `Layouts` does; owned by a layout, the read
  sent while the exported phone page hydrated was cancelled when it unmounted and sent again by the desktop page.)
- **D3 Header.** Text block up to 620 px (title 40/48, 60 px line in Amharic as F94's title; line 17/26, text-2, 10 px
  under it) and a right-hand slot, empty today: F100b puts the 3 number cards there (shown from 10 winners). Cards start 28 px under the header (the board's header→chips gap; F100b puts the
  chips there and the cards 20 px under them).
- **D4 Card.** A new desktop card in `features/winners/desktop/` at the board's sizes (170 px stage, 17/23 name,
  38 px avatar, 28 px gold chip), not F93's Home card (132 px stage, 32 px avatar; it lives in `features/home`, outside
  owns). The stage is a radial white → `--c-stage` (the board's #EAF0F7 is no token; ΔE tiny). The photo `object-fit:
  contain` inside it. The card is one link (ShellLink) to `dropHref("/drop/result", {id, code})`, so the board's lift on
  hover (as F93/F94: the ring and shadow, `translate: 0 -2px` under no-preference). The name wraps (no clipping); the
  winner row sits at the card's foot so a row's cards line up. The kit Avatar at `lg` (40 px) sized to the board's 38 px
  by the module. The chip's amount carries the sr-only "Won for" (F93's way).
- **D5 Show more.** The kit Button (`quiet`, its tap latch and `loading`) sized to the board by the module (auto width,
  52 px, radius 16, 16 px, 28 px sides, 1.5 px line). A failed next page shows the phone's `common.errorTitle` line.
- **D6 States.** Loading: the header and 6 card skeletons (3 × 2) in the chunk, the same shapes the first paint draws.
  Error: the app's `GenericError` (Try again); a network failure without data: the `States` offline G-state; offline over
  a loaded list: the offline `Banner` (All drops' way). Empty: a white card with C3's lines and the link. The band shows
  in every state but loading (the first paint has no band, so nothing moves above it).
- **D7 Shell.** `/winners` appended to `DESKTOP_PAGES` as `"everyone"`. The top bar already links Winners with
  `aria-current` (F94). `app-shell.test.tsx` (outside owns) used Winners as its example of a non-desktop tab in four
  tests; those move to Me (`/me/`), the one tab left without desktop chrome. Same kind of edit as F99's one token there.
- **D8 Copy.** New keys in `winners.desk` (en + am): `sub`, `more`, `logT`, `logB`, `logCta`, `seeAll`. Reused:
  `common.navWinners` (the h1), `common.prizeWorth`, `winners.delivered`, `winners.empty`, `result.wonFor`, the kit's
  `MaskedPhone` ("Verified · number hidden"), `common.errorTitle`, `states.*`. No stats or chip strings (F100b).
- **D9 The spent chip.** The board's bare gold "ETB 38", with the approved "Won for" as its screen-reader name: F93's
  desktop Home card already ships it that way, so no new copy about money. Avatar colours are the kit's hash of the
  handle (the board paints its own; the kit Avatar is on every route).
- **D10 No search on desktop** (no board; F99 also left it out). The phone keeps its search.
- **D11 No slow-network note on Winners.** G1's only approved line is "Slow network? Drops will appear in a moment."
  (`states.loadingSlow`), which names drops; the phone Winners shows none either. The header's slot stays empty while
  loading. Owner ask: a Winners line if wanted.

## The lead's scope (9 Dec)
READY TO PLAN yes; M (~1.75 h). Taken: BACKLOG F88 "Winners has no `<main>` landmark" (the phone page's outer box
becomes `<main>`; the desktop page is a `<main>`). Partly: F98's "error and offline at desktop width" (Winners only;
row not ticked). Left: F97 Q3, F94 L4, F98 Q5 (the shell's `SlowNote` is used, no new `use-slow` importer), F95 D9 (the
footer gap: the shell's spacing as today), F95 D6. The lead's notes on `e2e/winners.ts` (outside owns): the desktop spec
sets up its own data. README drift (F98/F99/F100 lines in Next up) is the PM's, noted in the report.

## Design
- **Contract → API:** `GET /winners` (cursor, pages of 20, `nextCursor` null on the last) → `winnersPagesQuery(api, "")`
  (`useInfiniteQuery`, key `["winnersPages", "", false]`, 10 min). No MSW change: the mock already pages by cursor.
- **Feature:** `features/winners/winners-screen.tsx` (switch, first load) → `desktop/winners-skeleton.tsx` +
  `skeleton.module.css` (first load) → `desktop/desktop-winners-lazy.tsx` → `desktop/desktop-winners.tsx` +
  `desk-winner-card.tsx` + `desktop.module.css` (chunk only).
- **Route:** `app/winners/page.tsx` unchanged (no query params).
- **Money shown:** "Prize worth ETB N" from `referencePriceSantim` (hidden when null) and the chip from
  `winnerSpentSantim` (entry + bid fees, the API's), both `useFormatEtb()` + `noBreak` at render. Nothing summed.
- **Privacy:** `MaskedPhone phoneMask={winner.winnerPhoneMask}`: the API's mask only, else "Verified · number hidden".
- **No idempotency keys, no live state, no clock.**

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Desktop · Winners | `/winners/` | signed in × 1440/1280/1024 × en/am | e2e `desktop-winners.spec.ts`, the mock user | `desk-winners-signed-{w}-{loc}` |
| Desktop · Winners · guest | `/winners/` | guest × 1440/1280/1024 × en/am | bridge outside | `desk-winners-guest-{w}-{loc}` |
| Desktop · Winners | `/winners/` | many winners: 3 across, Show more | 25 winners on the mock db while `/winners` is held | `desk-winners-more-1440-{loc}` |
| Desktop · Winners | `/winners/` | loading (data held) | `/winners` held | `desk-winners-loading-1440-{loc}` |
| Desktop · Winners | `/winners/` | first paint (JS off) | `javaScriptEnabled: false` | attached `desk-winners-nojs-1440-en` |
| Desktop · Winners | `/winners/` | empty | every result's `winnerHandle` null | `desk-winners-empty-1440-{loc}` |
| Desktop · Winners | `/winners/` | error | `winners:INTERNAL` | `desk-winners-error-1440-{loc}` |
| Desktop · Winners | `/winners/` | offline (no data) | `winners:NETWORK` | `desk-winners-offline-1440-{loc}` |
| Phone Winners | `/winners/` | 768 px (480 column, BottomNav) | tablet viewport | `desk-winners-768-{loc}` |
| Phone Winners | `/winners/` | 360 px | `e2e/winners.spec.ts`, unchanged | `winners-*` |

## Files
- `features/winners/winners-screen.tsx`: the switch (D1); the phone page renamed `WinnersPhone`, `lg:hidden` when hidden.
- `features/winners/desktop/winners-skeleton.tsx` + `skeleton.module.css`: the first paint's desktop shape (D6).
- `features/winners/desktop/desktop-winners-lazy.tsx`: the chunk's lazy wrapper.
- `features/winners/desktop/desktop-winners.tsx`: the page (header, grid, Show more, band, states).
- `features/winners/desktop/desk-winner-card.tsx`: the card (D4).
- `features/winners/desktop/desktop.module.css`: the page's styles (chunk only).
- `features/winners/desktop/desktop-winners.test.tsx`: unit tests (card, paging, states, the switch).
- `shell/desktop-pages.ts` + `desktop-pages.test.ts`: `/winners` appended (D7).
- `shell/app-shell.test.tsx` (outside owns, D7): Winners → Me in three non-desktop examples; the fourth ("a guest on
  another tab keeps the column") has no tab left to test (Home, Drops and Winners are desktop pages, Me sends a guest to
  sign in) and goes; a desktop case for Winners, signed in and a guest.
- `packages/i18n/src/messages/winners/{en,am}.json`: `desk.*` (D8).
- `e2e/desktop-winners.spec.ts`: the screens, states and behaviour.
- `e2e/desktop-drops.spec.ts` (inside owns): F94's AC7 used `/winners` as its page without the desktop chrome; Winners is
  a desktop page now, so it opens Me (screen `desk-me-1440`; review S3).
- `e2e/desktop-loading.spec.ts` (inside owns): Winners' settling and chunk moments, and no jump from the first paint
  through the chunk's loading to the cards (review Q2).
- `docs/tasks/F100/{plan,report}.md`, spec status.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `desktop-winners.spec.ts` `desk-winners-{signed,guest}-{1440,1280,1024}-{en,am}` | the content box (1200 / width − 96), 3 columns 24 px apart, 170 px stages, no stats or chips in the DOM, Winners current in the bar, Sign in only for the guest, no horizontal overflow (Amharic at 1024), `checkScreen()` full page |
| 2 | `desktop-winners.test.tsx` "the phone mask only when the API sends it" | a mask → shown; null → "Verified · number hidden", no digits |
| 3 | `desktop-winners.spec.ts` "AC3: Show more loads the next page by cursor, then disappears"; unit "Show more…" | 25 winners: 20 cards, click → `cursor=20` sent, 25 cards, the button gone |
| 4 | unit "a card opens its drop's result"; e2e "AC4: a card opens the result page" | href `/drop/result/?code=…`; click lands on the result |
| 5 | e2e `desk-winners-{loading,empty,error,offline}-1440-*`, "first paint (JS off)" | the states at 1440; with JS off the desktop skeleton, no BottomNav, no 480 column |
| 6 | e2e `desk-winners-768-*` + `e2e/winners.spec.ts` (360, unchanged) | 768: the 480 column with the BottomNav and the phone hero; 360 screens as before |
| 7 | `pnpm size` | every route < 300 kB |
| 8 | `pnpm verify` | green (since the owner's 9 Dec process: the task gate; one full verify on main before a push) |

## Risks
- **Money:** display only; both amounts are the API's santim through `formatEtb()`. money-reviewer on the diff.
- **Privacy:** the mask only from `winnerPhoneMask` (unit test both ways); security-reviewer.
- **Bundle:** the desktop page and its stylesheet in a lazy chunk; the first load gets the switch, the skeleton and its
  small module (no inline styles: CSP; no new utilities that would land in every route's CSS where avoidable).
- **Shell tests:** four tests change their example tab (D7); the behaviour they guard is unchanged.
- **Flakes:** run the final verify alone with the Mac awake.

## Out of scope
The stats row and the chips (F100b, after B37 and the 0.13.46 sync); a desktop result page (no board); search on
desktop (no board); the `/drop/result` page staying the phone column.

## Sub-tasks
None (M).
