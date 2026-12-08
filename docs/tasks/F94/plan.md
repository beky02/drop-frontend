# F94 plan — All drops on desktop, and the desktop chrome in the shell

**Auto-approved** (`/task F94 auto`, chain mode, 8 Dec 2026). No conflict needs the owner: the spec's "Decided" section
and the owner's standing answers settle every difference between the board and the rules (listed below).

## Understanding
On a laptop (1024 px and wider) the Drops tab gets the owner's desktop board: a page head ("Drops" and the ● N LIVE
pill), a sticky 280 px sidebar (the filter card, the trust card, then "Looking is free" for guests or "Your drops" for
signed-in people) and a main column (Live now beside Tonight, the week's tiles 4 or 3 across, Just ended 2 per row, the
end card). The data, the sections, the chips' rules and the live behaviour stay F92's: nothing new is read. The page sits
in the desktop chrome, which becomes the shell's: one list says which pages get the top bar, no BottomNav and the
footer at 1024 px and wider (the guest Home and `/drops` now; F95 adds `/drop`). The shell's top bar has F93's guest
variant and a new signed-in one (Home · Drops · Winners · My drops, the bell, the wallet pill, the avatar and nickname).
Below 1024 px nothing changes: 600–1023 px is the phone page centred at 480 px, under 600 px the phone exactly as F92.

## Doc conflicts and decisions
Settled by the spec's "Decided" section or the owner's standing answers (the board loses):
- **C1 No bell** on any card or tile (the board draws one on Tonight and on every tile not joined): the owner, 7 Dec.
- **C2 No live clock for guests** (the guest board shows 0:47): the owner, 7 Dec. The guest's live card shows LIVE and
  the count, as F92's phone card.
- **C3 The trust card only when true** of every drop in view (F92's `trustShown`); the whole card hides with the line.
- **C4 No `yourDrops` field and no `GET /drops?type=`** (the handover's backend lines): drop-backend's PM, 8 Dec. Your
  drops reads `GET /me/drops?tab=active`, the query the Joined filter already holds (no new call).
- **C5 "Back to the live room"** (board) → the phone's key `home.backLive` ("Back to the live drop"): the spec's Decided
  copy rule (reuse the phone's keys; only Show, Your drops, the row states and the desktop end card are new).
- **C6 Just ended's spent amount** is the server's `winnerSpentSantim` (entry included), as F92.

Decisions (mine, recorded for the reviewers; the PM decides technical and design details, memory 5/7 Dec):
- **D1 The desktop chrome is the shell's.** `shell/desktop-pages.ts` holds `DESKTOP_PAGES = { "/": "guests", "/drops":
  "everyone" }` and `hasDesktopChrome(path, session)`. On such a page AppShell drops the 480 px column, hides the
  BottomNav and its padding from `lg:` (CSS, as F93), and, when `useDesktop()` matches, mounts the lazy chrome chunk
  (`shell/desktop/`): the top bar above the page, the footer under it. F95 adds `"/drop": "everyone"` and nothing else.
- **D2 F93's top bar and footer move into that chunk.** `features/home/desktop/top-bar.tsx` (and its test) move to
  `shell/desktop/top-bar.tsx`; the guest Home's desktop chunk stops drawing the bar and the footer (the shell does).
  Outside F94's `owns` (`features/home/desktop/**`), on purpose: one bar for every desktop page is the spec's point 2.
  Lane B is idle; no other task touches these files.
- **D3 The chunk brings its own copy** (`WithMessages`, the sign-in sheet's and Detail's way): the shell's chrome
  is outside each page's `WithMessages`, so the footer's and the guest bar's `home` lines come with the chunk, and the
  signed-in bar's two new labels go in `common` (`navMyDrops`, `account`). So `/drop` needs no page messages for it.
- **D4 Guest Sign in is a button opening the sign-in modal over the current page** (`openSignIn`), as the phone's Drops
  header: `/drops?type=kit` stays where it is. On Home it is the same sheet over Home as F93's link.
- **D5 Signed-in bar:** the bell (42 px drawn, 48 px target) with the red dot while `Me.unreadNotifications` > 0, named
  "Notifications, N new"; the shell's `WalletChip` (masked while loading or hidden, amber when low, `+` only with
  `flags.topup`, as the phone header); the avatar and `Me.handle` to `/me/` (named "Your account, Selam_42"; before
  `/me` answers, the avatar's user icon and "Me"). No language button signed in (the board; language is in Me).
- **D6 The bar's hairline:** always on desktop pages other than Home (the Drops board draws it at the top); Home keeps
  F93's transparent bar until scrolled.
- **D7 One view model, two layouts.** F92's page rules (`Page` in drops-screen.tsx) move into `useDropsView`
  (`drops-view.ts`): the week, the chip in the URL, the chips with the empty-chip insertion, the trust line, the states,
  the scroll to Live now. The phone page renders exactly the same markup from it (AC2). At 1024 px and wider
  DropsScreen renders the desktop layout, its own lazy chunk (`features/drops/desktop/`), with the phone page as its
  fallback if the chunk fails; the exported HTML and the first render stay the phone's.
- **D8 Sidebar sticky at 100 px** (the 76 px bar + the board's 24) and only when the window is at least 720 px tall, so
  a short window never cuts its bottom off; it ends with its column, before the footer.
- **D9 Big rows (pure `bigRows()`):** Live ≤ 1 and Tonight ≤ 1 → one row of two columns (one empty: the other on the
  left); more → each non-empty section its own row, cards two per row.
- **D10 The desktop live card's meta** adds "you're in" after the bidding count when joined (`drops.inMeta`, new: Home's
  `youreIn` is a sentence, the board's meta is lower case; am copied from the board), a prop the phone never sets. Every other card part is F92's `BigCard` / `WeekTile` as they are.
- **D11 Your drops:** the `/me/drops?tab=active` rows still to play (`stillToPlay`), live first, then by start; 3 at most;
  hidden while loading, on failure and with none. A running row follows its drop through the page's live slots (the
  same channel as its Live now card, no read) and prefers the room's `you` over the row's `mine` (the lead's spec fix 3;
  Home's `rowState(row, you)`), else the row's numbers. The line (server numbers only, no overdue, as Home's Next up): leading → "Live now · you're leading"; outbid (bids used, a leader, not them) → "Live now · you
  were outbid"; running with no bid → "Live now · you're in"; upcoming → "<day>, <time> · you're in" (Today/Tomorrow/
  weekday from `useDayWord`). A live row opens the room (`/drop/live?code=`), an upcoming one the drop (`/drop?code=`).
  Pure `yourDropLine(row, you)` with its unit test (AC4).
- **D19 One lazy boundary** (`src/components/lazy-boundary.tsx`, backlog F93 Q2 + F90 Q8): the shell's chrome, the
  desktop Drops and the desktop Home use it, and Home's `LazyPart` becomes a wrapper over it. A desktop chunk that fails
  reports it (`reportDesktopFailure`), and the shell drops the chrome for the rest of the visit: the phone column and
  its BottomNav come back with the phone page (Q2's "keyed on the desktop page actually shown").
- **D20 One account source** (backlog F92 Q6): `useAccountChrome()` (shell/use-shell-data.ts) gives the balance, its
  hidden and low flags and the unread count to the phone header, the Drops header and the desktop bar.
- **D21 `useDesktop` moves to `shell/`** (the shell mounts the chrome by it; the lead: the shell shouldn't import Home).
- **D22 The tile's day chip keeps "·" with the time** (backlog F92 D2): a no-break space after the dot in `drops.dayChip`
  (en and am), so a wrap never leaves the dot at a line end (3 across at 1024 in am).
- **D12 Just ended on desktop: 2 cards, one row** (the board), from F92's `/winners` read.
- **D13 End card:** the desktop line `drops.endSubDesk` ("…in your account…"); signed in → `/me/` (the alerts are there),
  guests → the sign-in modal.
- **D14 Loading:** the head, 2 big card skeletons side by side and 4 tile skeletons; while loading or on error the
  sidebar shows only its third card (Looking is free / Your drops), which doesn't depend on the lists.
- **D15 Tiles 4 across from 1200 px, 3 across from 1024 to 1199 px** (CSS); more than 8 later drops → one section per
  day (F92's `laterDays`).
- **D16 The ● N LIVE pill** counts every live drop (the unfiltered week), hides at 0, and scrolls to Live now (back to
  All first when filtered, F92's rule); the sections keep 100 px clear of the sticky bar (`scroll-margin-top`).
- **D17 Hover:** cards, tiles and Just ended's cards lift (F93's rule, reduced motion respected), text links underline,
  every control has the pointer cursor.
- **D18 Copy** (en and am from the board; am copied literally): `drops.show` ("Show" / "አሳይ"), `drops.yoursT`
  ("Your drops" / "የእርስዎ ጨረታዎች"), `drops.yourOutbid` ("Live now · you were outbid" / "አሁን ቀጥታ · ተበልጠዋል"),
  `drops.yourSoon` ("{day}, {time} · you're in" / "{day} {time} · ገብተዋል"), `drops.endSubDesk`, and composed from
  approved lines: `drops.yourLead` ("Live now · you're leading" / "አሁን ቀጥታ · እየመሩ ነው", Home's `mLead`), `drops.yourIn`
  ("Live now · you're in" / "አሁን ቀጥታ · ገብተዋል"); `common.navMyDrops` ("My drops" / "የእኔ ጨረታዎች"), `common.account`
  ("Your account" / "መለያዎ"). No money line is new (the trust line, Join prices and spent are F92's).

Backlog rows taken (the lead's scope): F93 Q2 + F90 Q8 (D19), F92 Q6 (D20), F92 L3 (a list read racing `started`:
`drops-screen.test.tsx`, guarding the view-model move), F92 D2 (D22). Left: F93 L4, P3, D3, D6, Q5 (no kit Button fill
selector is added), F92 L6, D6, D7.

Assumptions: the mock build's data and the fake live server reach every state (F92's e2e setup, shared); `Me.handle` is
the nickname the board shows.

## Design
- **Reads (unchanged):** `dropsQuery(api, "live" | "upcoming")` with `useSelectJoined`, `myDropsQuery(api, "active")`
  (useJoined, and Your drops' rows from the same cache entry), `winnersQuery` (All only), `useDefaultDrop` (`/config`),
  `walletQuery` and `meQuery` (the shell's account, as the phone header), `useConfig().flags.topup`. No new query key,
  endpoint, MSW handler or fixture.
- **Live:** BigCard's own `useLiveCard` (clock, phase, count, lifecycle → heard-status → re-sectioning), the shared
  ticker for the starts-in boxes, `useHomeOffset` for the server's today. Nothing new.
- **Money:** Join prices from the drop's `entryFeeSantim` (`cardAction`), the trust line from `defaultDrop`, Just
  ended's `winnerSpentSantim`, the wallet pill's `balanceSantim` — all santim, `formatEtb` at render. No new amount.
- **Errors/states:** F92's: the lists' first load failing → `States offline` (NETWORK) or `GenericError` ("Couldn't load
  drops."), the offline banner over loaded lists, the empty chip ("No kits this week · See all drops"), nothing
  scheduled.
- **Idempotency:** none (no chargeable action on this page; Join links to Detail's join sheet, as F92).
- **Routes:** `/drops?type=` (useSearchParams in the page's Suspense, as F92).

## Screens and states
All in `e2e/desktop-drops.spec.ts`, each ending in `checkScreen()` at its width (full-page PNG), en and am.

| Frame | Width | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| All drops (signed in) | 1440, 1280, 1100, 1024 | board week: the Galaxy live and joined (Back to the live drop, "· you're in"; Your drops outbid by the room's `you`), the TV tonight not joined | F92's week setup + the fake room (snapshot + `you`) | `desk-drops-signed-<w>` |
| All drops (signed in) | 1440 | the live drop not joined (its Join strong), the TV joined | `galaxyJoined: false`, the TV joined | `desk-drops-notjoined-1440` |
| All drops · guest | 1440, 1280, 1100, 1024 | board week as a guest | `bridgeIs(outside)` | `desk-drops-guest-<w>` |
| All drops | 1440 | Kits filter (`?type=kit`) | filter row click | `desk-drops-kits-1440` |
| All drops | 1440 | uneven: no live, 2 tonight | setup | `desk-drops-stacked-1440` |
| All drops | 1440 | days split (> 8 later) | setup | `desk-drops-days-1440` |
| All drops | 1440 | loading | held lists | `desk-drops-loading-1440` |
| All drops | 1440 | error | `drops:FORBIDDEN` | `desk-drops-error-1440` |
| All drops | 1440 | offline | `drops:NETWORK` | `desk-drops-offline-1440` |
| All drops | 1440 | empty filter | `?type=kit` with no kits | `desk-drops-empty-1440` |
| All drops | 1440 | nothing scheduled | no drops | `desk-drops-nothing-1440` |
| phone centred | 768 | Drops signed in | — | `desk-drops-768` |
| phone | 360 | F92's screens | `e2e/drops.spec.ts`, untouched | `drops-*` |
| other page | 1440 | `/winners` signed in: the column, no bar | — | `desk-winners-1440` |

## Files
- `apps/miniapp/src/shell/desktop-pages.ts` (+ `.test.ts`): `DESKTOP_PAGES` and `hasDesktopChrome`.
- `apps/miniapp/src/shell/app-shell.tsx` (+ test): the list instead of `guestHome`; the chrome chunk's mount.
- `apps/miniapp/src/shell/desktop/desktop-chrome-lazy.tsx`: the chunk boundary (holding 76 px; on failure the BottomNav).
- `apps/miniapp/src/shell/desktop/desktop-chrome.tsx`: the bar and the footer with their copy (`WithMessages`).
- `apps/miniapp/src/shell/desktop/top-bar.tsx` (+ `.test.tsx`): moved from `features/home/desktop/`, signed-in variant.
- `apps/miniapp/src/shell/desktop/chrome.module.css`: the bar's and footer's rules, moved from F93's module.
- `apps/miniapp/src/features/home/desktop/{desktop-home.tsx, desktop-home-lazy.tsx, desktop.module.css,
  desktop-home.test.tsx}`: the bar and the footer out (D2); `top-bar.tsx`/`.test.tsx` deleted (moved).
- `apps/miniapp/src/components/lazy-boundary.tsx` (+ test): D19. `apps/miniapp/src/features/home/lazy-part.tsx`: over it.
- `apps/miniapp/src/shell/use-desktop.ts` (+ test): moved from `features/home/` (D21); `features/home/home-screen.tsx`:
  its import. `apps/miniapp/src/shell/use-shell-data.ts`: `useAccountChrome` (D20); `features/drops/drops-header.tsx`:
  uses it.
- `apps/miniapp/src/features/drops/drops-view.ts`: `useDropsView`, `useTodayCaption` (moved out of drops-screen.tsx).
- `apps/miniapp/src/features/drops/drops-screen.tsx`: the phone page from the view; the desktop chunk at `lg`.
- `apps/miniapp/src/features/drops/big-card.tsx`: the `inLine` prop (D10). `end-card.tsx`: the `desktop` prop (D13).
- `apps/miniapp/src/features/drops/desktop/`: `desktop-drops-lazy.tsx`, `desktop-drops.tsx` (head, layout, sections),
  `sidebar.tsx` (filter, trust, Looking is free), `your-drops.tsx`, `your-drop-line.ts` (+ test), `big-rows.ts`
  (+ test), `desktop-ended.tsx`, `desktop.module.css`, `desktop-drops.test.tsx`.
- `packages/i18n/src/messages/drops/{en,am}.json`, `common/{en,am}.json`: D18's keys, and `drops.inMeta` (D10).
- `apps/miniapp/src/features/drops/drops-screen.test.tsx`: the F92 L3 race kept proven after the view moved out.
- `e2e/drops-week.ts`: F92's week setup moved out of `drops.spec.ts` to share it (new helper file, outside `owns`),
  with `noLive` (no live drop) and the Galaxy's room `you` for the signed-in sidebar;
  `e2e/drops.spec.ts`: imports it (screens untouched); `e2e/desktop-drops.spec.ts` (new); `e2e/desktop-home.spec.ts`:
  the bar's locator now the shell's.

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 1 | `e2e/desktop-drops.spec.ts` "desk-drops-<state>-<w>-<locale>" | every state at 1440/1280/1100/1024, en+am, checkScreen (no Amharic clip, cut-off check) |
| 2 | `desktop-drops.spec.ts` "768: the phone Drops centred"; `e2e/drops.spec.ts` unchanged | column 480 centred, BottomNav, F92's header; 360 screens re-run |
| 3 | `desktop-drops.spec.ts` "the sidebar sticks and stops before the footer" | scroll; sidebar top 100 px; at the end its bottom ≤ footer top |
| 4 | `your-drop-line.test.ts` | outbid, leading, in with no bids, upcoming (+ PAUSED, the room's `you` over the row) |
| 5 | `big-rows.test.ts`; `desktop-drops.spec.ts` "side by side; 4 across at 1440, 3 at 1100" | pure rule; boxes measured |
| 6 | `desktop-drops.spec.ts` "one strong button; no bell; no guest clock"; `desktop-drops.test.tsx` | mint buttons counted per view |
| 7 | `app-shell.test.tsx` list tests; `desktop-drops.spec.ts` "the signed-in bar on /drops; /winners keeps the column" | bar's links, bell, wallet, avatar |
| 8 | `pnpm size` | every route under 300 kB |
| 9 | `pnpm verify` | green |

## Risks
- **Bundle (300 kB gate; `/drops` 291.34 on main):** the desktop layout and the chrome are lazy chunks loaded only at
  1024 px and wider; the shell adds only the list, `useDesktop` and a lazy boundary. Turbopack may regroup shared
  chunks (memory: route-gate chunking): measured after each step; a route past 300 stops the task.
- **Live/clock:** no new subscription; the desktop renders the same BigCards (one tree at a time), so a resize swaps
  trees without a second socket subscription left behind (unit test across the breakpoint).
- **Money:** no new amount; prices and spent from the API, `formatEtb` only.
- **Privacy:** handles only (Just ended, the bar's own nickname); no phone number anywhere.
- **Accessibility:** filter rows are buttons with `aria-pressed`, 44 px drawn inside a 48 px target; one `<nav>`
  (the bar's); headings h1 → h2 → h3; Amharic ≥ 13 px / 1.5 (checkScreen).
- **F93 regressions** from moving the bar: F93's unit and e2e tests keep running against the shell's bar.

## Out of scope
The signed-in desktop Home and other desktop boards; the notifications panel (the bell opens today's page); the drop
detail (F95); a desktop design for 600–1023 px.

## Sub-tasks
None: one area (the Drops tab's desktop layout plus the shell's chrome it needs), size L.
