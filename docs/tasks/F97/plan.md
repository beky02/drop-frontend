# F97 plan — the signed-in Home on desktop

**Auto-approved** (`/task F97 auto`, chain mode: the task merges itself into local main when green; never pushed).

## Understanding
A signed-in player at 1024 px and wider gets the owner's board "Desktop · Home · Next up: outbid" instead of the phone
column. The page has the greeting (40/48), one wide Next up card with the page's one strong button, Starting soon three
across, Start a business (two kits and the signed-in vote card), They tapped last, and the shell's desktop footer. Every
part comes from the phone signed-in Home's reads and rules: the greeting's counts, Next up's pick and its states, the
lists' "joined". F93's desktop grid, cards and winners are reused. Nothing new is read and no money rule changes. "Bid
back · ETB N" opens the live room: no bid from Home and no sheet (rule 7, O38). In `shell/desktop-pages.ts`, `"/"`
becomes `"everyone"`, so the shell draws F94's signed-in top bar (Home active) and the footer here too.

## Doc conflicts and decisions
None needs the owner. The spec's "Decided" section settles Bid back, the reads and the copy rule. The calls below are
design and technical details (the PM's, by the owner's 5 and 7 Dec rule), each with its reason:

- **D1 — its own lazy chunk.** `desktop/desktop-signed-in.tsx` loads behind `desktop/desktop-signed-in-lazy.tsx`, only
  for a settled signed-in player when `useDesktopLayout()` holds (F93's pattern). Its fallback is the phone signed-in
  Home. A failure calls `reportDesktopFailure`, which brings back the column and the BottomNav (F94 D19). The guest's
  chunk stays as it is, so a guest never loads Next up and a phone never loads either chunk.
- **D2 — chrome on `/` for everyone.** `"/"` becomes `"everyone"` (spec scope 1). Two shell lines change
  (`app-shell.tsx`, outside `owns`, listed in Files):
  - the phone AppHeader box gets `lg:hidden` on a chrome page. Without it, the signed-in Home would show two headers
    at 1024 px. `lg:hidden` is already in the shared stylesheet (the BottomNav's).
  - the top bar keeps its hairline on the signed-in Home (`lined` when signed in), as the board draws it. The guest
    Home's transparent bar is unchanged.

  Before the session settles, `/` at 1024 px now has the desktop chrome (no column, the bar's 76 px held). Until it
  settles, `/` shows the phone's two loading cards centred, as `/drops` does. This is a side effect of "everyone".
- **D3 — greeting.** `greeting.tsx`'s rules move into `useGreeting(live, deps)`, which gives the line and its sub or
  null. The phone `Greeting` renders it as before; the desktop renders it at 40/48 (800, −0.8 px) with a 17 px sub,
  8 px apart. Amharic gets line-height 1.5 (rule 8).
- **D4 — Next up's states at desktop width.**
  - `NextUp` takes an optional `Card` (default: the phone `NextUpCard`) and `className`. The desktop passes
    `WideNextUpCard` (`desktop/next-up-wide.tsx`), so the pick, the followers and the room's `you` stay one code path.
  - `LiveStepCard`'s rules (own `you` ⇄ row, fee, spend, leader, count) move into `useLiveStep()` in
    `next-up-card.tsx`. The phone card renders the same output from it.
  - The wide card is the board's layout: a 300 × 200 picture | NEXT UP, a 28/36 title, the lines, and for live steps a
    progress bar and the spend line | a 280 px column with the strong button. Each state fills it from the phone
    card's own data:

    | State | Picture | Title | Lines | Button |
    |---|---|---|---|---|
    | outbid (the board) | LIVE + "Live clock 0:47" (red) | "Outbid by {leader}" (red; the phone's `nuOutbid`, D12) | name · N bidding; phase line; bar; spend | Bid back · ETB N, and "Open the live room" under it |
    | leading | LIVE + live clock (indigo) | "You're leading" (green) | as outbid | Back to the live drop |
    | claim | the trophy | "You won!" / "We couldn't reach you" | the prize's name | Claim your prize |
    | waiting (joined, starts within 15 min) | ✓ You're in + "Starts in 12:04" | name | when | Go to waiting room |
    | join upcoming | UPCOMING + starts-in boxes | name | N players · when | Join · ETB N |
    | join live | LIVE + live clock | name | N bidding; phase line | Join live · ETB N (none while paused) |
    | none | — | — | — | the card is absent |
- **D5 — the bar is the spend.** Its width is `spentSantim / maxSpendSantim`, capped at 1. The board's 17 % is
  28 / 168, from the same numbers as the spend line (the room's `you` and snapshot, else the row). It's an inline width
  on an element drawn only after the reads (client-only), so the CSP's `style-src-attr` is never met in exported HTML.
  The bar is `aria-hidden`; the spend line says the same.
- **D6 — one strong button per view.** The Next up card's button is the strong mint one in every state (spec scope 9:
  "none is forced" otherwise). The cards' buttons are soft at desktop size: `useAction(drop, guest, soft)` turns
  `strong` into `soft` for `HomeCard size="desktop"` and `KitCard fluid`. The guest's are soft already, so F93 is
  unchanged. The joined green "You're in · waiting room" stays green.
- **D7 — Starting soon.** F93's `DesktopDrops` takes `title`, `guest` and `joinedPending`. It runs the phone's list
  rule: live first, then the soonest, three cards, "See all N drops ›" counting kits. The board's sample shows three
  upcoming drops. With a live drop (the mock's Galaxy) the first card is that drop, as on the phone. The live card's
  clock is the F93 desktop card's; a signed-in player follows the drop.
- **D8 — Start a business.**
  - F93's `DesktopKits` takes `guest`, and `next` to leave out "Coming next…": the board doesn't draw it under the
    signed-in grid.
  - The vote card is the phone's signed-in F81 card, ending in "You voted for {label}". The board's extra "· results
    update live" isn't added: the poll is read once and doesn't update live (phase-1 copy, no claim the app can't keep).
- **D9 — spacing (the board).**
  - The greeting sits 40 px under the bar and Next up 28 px under the greeting.
  - Sections are 56 px apart, against the guest's 72.
  - Grids sit 18 px under their heads.
  - A `.signedIn` modifier in `desktop.module.css` sets these.
- **D10 — what the board leaves out.** There's no Your drops section and no Get started on the desktop page: the board
  and the spec's scope have neither. The top bar's My drops and the Next up card carry them. Get started on a first
  desktop visit goes in Follow-ups.
- **D11 — the clock in the picture.**
  - It's indigo, and red in FINAL and LAST only. The board draws it red while outbid in HOT, but design-spec §2.5's
    correction wins over the boards ("red … in FINAL and LAST only"), and the phone's Next up keeps it indigo too
    (review D1, after the panel). The outbid title stays red, as the board draws it: §2.5 covers the clock only.
  - Stale is `text-3`, and "–:––" shows before any value.
  - It's its own leaf on the shared ticker (`useCardClock`), so only the digits re-render each tick. The phase line is
    a second leaf.

- **D12 — copy.** The title reuses the phone's `nuOutbid` ("Outbid by {handle}"; the Amharic is the board's word for
  word). The board's English "You were outbid by" isn't added: the spec says reuse the phone's keys, and the lead's scope
  agreed. "Open the live room" is the one new key, copied from the board (the Amharic literally). The winners keep
  "Delivered" only (the owner, 30 Nov, 022), never "Delivery booked". No bell on the kit cards either (the owner, 7 Dec).
- **D13 — taken from the backlog (the lead's scope).**
  - F93 L4: a guest's Home card follows nothing. It passes `follow: !guest` to `useLiveCard`, as F92's Drops card does,
    with a test.
  - F93 D3: a desktop prize style for the kit cards (13 px "ETB", a 22/28 figure). Its `nowrap` players and date
    cells were tried and dropped: at 1024 the one-line date ran past the card's edge (Amharic by ~30 px, English by
    1–2 px), so the cells wrap as the phone's. The e2e page test checks no text leaves its card.
  - Left in the backlog: F93 Q5, P3, D6; F94 D1, D3, D7; F95 D9; F94 L4; F90b Q2, D1 (other files, or the shell
    chrome's task).

**Assumptions:** the board's "1,284 bidding" follows launch mode (no small count), as on the phone. Amharic keeps the
board's strings. The hover rules are F93's (`.page` selectors), so the Next up card lifts like the other cards.

## Design
- **Reads:** none new. The `HomeScreen` lists (products, kits, every drop), `/me`, `/me/drops?tab=active`, the wallet
  (the shell's), the winners and the poll, as the phone signed-in Home. The query keys are unchanged.
- **Route:** `/` (static export, no params). `HomeScreen` goes: settled signed in + `useDesktopLayout()` →
  `LiveSlotsProvider` → `LazyDesktopSignedInHome` (fallback: the phone `<main>` with `SignedInHome`).
- **Page** (`DesktopSignedInHome`): `[data-desktop-home="signed-in"]`, holding:
  - an sr-only h1 "Home" and the notice (status line, offline banner);
  - `DesktopGreeting`;
  - `NextUp Card={WideNextUpCard}`;
  - `DesktopDrops` (title "Starting soon", guest false, joinedPending);
  - `DesktopKits` (guest false, next false);
  - `DesktopWinners`.
- **Live:** `useFollowedDrop` / `useCardClock` through the shared slots, as the phone Next up. `you`, the snapshot's
  `leaderHandle` and `maxSpendSantim`, `lobby.registeredCount` and `lobby.joinOpen` change the card in place.
- **Money:**
  - "Bid back · ETB N" uses the room's `you.nextFeeSantim`, else the pick's (`rowState`).
  - The spend line uses `you.spentSantim` / `maxBids` / `bidsUsed` and `snapshot.maxSpendSantim`, else the row's.
  - Join prices come from `cardAction`.
  - The kits line keeps F93's `SubLine` (`defaultDrop`'s fee and max).
  - Prizes come from `referencePriceSantim`.

  All of it is formatted by `useFormatEtb` at render. No idempotency key: nothing on Home charges (Join opens the join
  sheet on `/drop`, Bid back opens the room).
- **Errors:** the phone's. A failed list read gives the G-state in the page (F93's `DesktopDrops`). A failed winners or
  poll read hides only that section. A failed `/me/drops` read lets the pick go on without it (the phone's rule).
- **i18n (`home`, en + am, from the board, Amharic copied literally):** `nuOpenRoom`: "Open the live room" /
  "የቀጥታ ክፍሉን ይክፈቱ". Everything else reuses keys: `nextUp`, `bidding`, `liveClock`, `nuPhase`, `nuOutbid`,
  `nuBidBack`, `nuSpend`, `mLead`, `mOutbid`,
  `backLive`, `nuWon`, `nuClaim`, `nuToWaiting`, `soon`, `allDrops`, `kits.*`, `seeAll`, `winners`, `voted`, and the
  greetings.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Desktop · Home · Next up: outbid | `/` 1440, 1280, 1024 | the board, whole | mock user, fake live (snapshot leader Meron_19, `you` not leading), third upcoming drop + 2 kits | `desktop-home-signed-{w}-full-{en,am}` |
| ″ | `/` 1440 | first screen | ″ | `desktop-home-signed-1440-{en,am}` |
| ″ | `/` 1440 | Next up leading | `db.leaders[galaxy] = me`, `you.isLeader` | `desktop-home-signed-leading-{en,am}` |
| ″ | `/` 1440 | Next up waiting (joined upcoming) | not in Galaxy, LG TV joined, starting in 10 min | `desktop-home-signed-waiting-{en,am}` |
| ″ | `/` 1440 | Next up none | no rows, nothing to join (every drop joined or none to play) | `desktop-home-signed-none-{en,am}` |
| ″ | `/` 1440 | Next up claim | the mock's pending claim | `desktop-home-signed-claim-{en,am}` |
| ″ | `/` 1440 | Next up join (first visit, live) | `dropJoined: false`, no rows | `desktop-home-signed-join-{en,am}` |
| ″ | `/` 1440 | the lists failed offline: the G-state in the page | `drops:NETWORK` scenario | `desktop-home-signed-error-{en,am}` |
| (phone in column) | `/` 768 | the phone signed-in Home centred at 480 | signed in, 768 × 1024 | `desktop-home-signed-768-{en,am}` |
| phone Home | `/` 360 | unchanged | `home-signed-in.spec.ts` untouched | existing `home-signed-in-*` |
| guest desktop | `/` all widths | unchanged | `desktop-home.spec.ts` untouched | existing `desktop-home-*` |

## Files
- `apps/miniapp/src/features/home/home-screen.tsx`: the signed-in desktop branch (D1).
- `apps/miniapp/src/features/home/desktop/desktop-signed-in-lazy.tsx` (new): the chunk boundary, holding and fallback.
- `apps/miniapp/src/features/home/desktop/desktop-signed-in.tsx` (new): the page and `DesktopGreeting`.
- `apps/miniapp/src/features/home/desktop/next-up-wide.tsx` (new): `WideNextUpCard` and its states (D4, D5, D11).
- `apps/miniapp/src/features/home/desktop/desktop-sections.tsx`: `DesktopDrops` (title, guest, joinedPending) and
  `DesktopKits` (guest, next) (D7, D8).
- `apps/miniapp/src/features/home/desktop/desktop.module.css`: the signed-in page's spacing, greeting and Next up card
  (D9).
- `apps/miniapp/src/features/home/greeting.tsx`: `useGreeting` (D3).
- `apps/miniapp/src/features/home/next-up/next-up.tsx`: `Card` and `className` props (D4).
- `apps/miniapp/src/features/home/next-up/next-up-card.tsx`: `useLiveStep`, with the helpers exported for the wide
  card (`useWhen`, `useStartRemaining`, `useJoinLabel`, `PHASE_WORD`, `amountOnly`).
- `apps/miniapp/src/features/home/home-card.tsx`: soft buttons at desktop size (D6), and a guest follows nothing (D13,
  F93 L4).
- `apps/miniapp/src/features/home/kit-card.tsx`: soft buttons in `fluid` (D6), the desktop prize style (D13, F93 D3).
- `apps/miniapp/src/shell/desktop-pages.ts` and its test: `"/"` → `"everyone"`.
- `apps/miniapp/src/shell/app-shell.tsx` (**outside `owns`**, D2): `lg:hidden` on the phone header box on a chrome
  page, and the hairline when signed in. Lane B is idle, so no other lane touches it.
- `apps/miniapp/src/shell/app-shell.test.tsx` (**outside `owns`**): its signed-in-Home expectations follow the new
  list.
- `packages/i18n/src/messages/home/{en,am}.json`: the one key, `nuOpenRoom`.
- `apps/miniapp/src/features/home/desktop/desktop-signed-in.test.tsx` (new): unit tests for the page and Next up's
  states.
- `apps/miniapp/src/features/home/desktop/desktop-home.test.tsx`: its "signed in, however wide: the phone Home" test
  now expects the signed-in desktop page.
- `e2e/desktop-home-signed-in.spec.ts` (new): the screens at 1440/1280/1024/768 in en and am, Next up's states, hover,
  one strong button, no bell.
- `docs/tasks/F97/plan.md`, `report.md`.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/desktop-home-signed-in.spec.ts` "the board's page, whole ({w}, {locale})" ×3 widths ×2 | The content box (1,200 / width − 96), the sections in the board's order, three cards a row, `checkScreen()` (no Amharic clipping) at each width. |
| 2 | `desktop-signed-in.test.tsx` "Next up outbid: the board's card…", "leading", "waiting", "claim", "join", "none: no card"; e2e "Next up {state}" | Each state's `data-card`, title, lines and button. Bid back's `href` is `/drop/live/?…` with the price on it, and no request is sent (no bid). |
| 2 | `desktop-signed-in.test.tsx` "the desktop chunk that fails: the phone signed-in Home, and the chrome off for the visit" | The fallback and `reportDesktopFailure` (F94 Q1's lesson). |
| 3 | e2e "768: the phone signed-in Home centred at 480"; `home-signed-in.spec.ts` untouched | The column box at 768 and the 360 screens unchanged. |
| — (L4) | `desktop-home.test.tsx` "a guest's live card follows nothing: no live slot for the clock it never shows" | `useFollowedDrop`'s `follow` is false for a guest's card (a spy). |
| 4 | `e2e/desktop-home.spec.ts` untouched; `desktop-home.test.tsx` guest tests untouched | The guest desktop page is unchanged. |
| 5 | `desktop-signed-in.test.tsx` "Starting soon: no bell; a joined drop's ✓ and You're in · waiting room; soft buttons"; e2e "one strong button and no bell" | No bell button or link in any card; the joined card's tag and green button; mint fill only on Next up's button. |
| 6 | `pnpm size` | Every route under 300 kB. |
| 7 | `pnpm verify` | Green. |

## Risks
- **Money:** Bid back's price and the spend line come from `useLiveStep`, the phone's rules moved, not changed. The
  phone's `next-up.test.tsx` stays green (its outbid/leading price and spend tests). The desktop tests assert the exact
  strings ("Bid back · ETB 10", "6 of 10 bids left · spent ETB 28 of 168").
- **Live/clock:** the clocks and the phase come only through `useCardClock` and the shared ticker. Followers and slots
  are unchanged; one subscription per drop, shared with Starting soon's card. A live-clock review is in the panel.
- **Privacy:** the winners use F93's card (`phoneMask` from the API only). No other phone number is shown.
- **A11y:** one h1 (sr-only) and an h2 per section. The Next up card is an `article` labelled by its title, with
  buttons and links of 48 px or more. Amharic gets line-height 1.5. `checkScreen()` runs at each width.
- **Bundle:** `/` was 292.30 at F94 and 293 after F95. The new code is all in the lazy chunk except the boundary and
  `HomeScreen`'s branch (well under 1 kB). The risk is a chunk regroup (the route-gate lessons). It's measured against
  main after the build; if it can't fit, stop and tell the PM.

## Out of scope
- The notifications panel board (the bell opens today's Notifications page).
- Every other signed-in desktop page.
- Your drops and Get started on the desktop Home (D10).
- The board's bells on drops not joined (the owner, 7 Dec).
- "· results update live" on the vote (D8).

## Sub-tasks
None. It's one page, mostly reused parts, about 900 changed lines.
