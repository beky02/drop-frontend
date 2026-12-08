# F93 — report

## Review brief
- **What:** the guest Home at 1024 px and wider as the owner's board, from the phone Home's own reads (nothing new is read).
  From 600 px every page is the phone layout in a 480 px column, and sign-in is a 480 px modal from 1024 px.
- **Desktop page** (`features/home/desktop/`): a lazy chunk HomeScreen loads only for a settled guest when
  `(width >= 64rem)` matches (`use-desktop.ts`). It has `top-bar.tsx`; `desktop-hero.tsx`, the phone's carousel with
  slides laid out by `hero/slides.tsx`'s `DesktopSlides` context; `desktop-sections.tsx`, the phone's cards with `size`,
  `fluid` and `flush` props; and `desktop.module.css`.
- **Column and modal:** `packages/ui/styles.css` (the `frame` token), `app/globals.css` (the backdrop, the fixed bars,
  the pointer), `shell/app-shell.tsx`, `auth/components/sign-in-dialog.tsx` (`lg:` classes).
- **Risk:** the phone at 360 must stay exactly as it was. The phone's DOM is unchanged, and the 360 specs pass untouched.
  The route gate, because a lazy chunk can regroup shared chunks (figures below). `e2e/check-screen.ts` is shared: its
  cut-off check now reads scaled boxes at their on-screen size.
- **Decisions:** auto-approved plan (D1–D19). The spec's Decided list wins over the board: no guest clock, no bell,
  phase-1 copy, "Delivered" only (D7), phoneMask under rule 9.
- **Not done:** signed-in pages on desktop (the phone layout centred at 480 px until their boards come); no new copy.

## Self-review
- Server is right: no chargeable action changed; a guest's Join goes to sign-in and back (the phone's `useAction`).
- Money: every amount comes through the phone's parts (`formatEtb` at render). The hero's Max tick reads `/config`
  `defaultDrop` with no literal; with no answer there is no tick (unit test). No `/ 100`, `toFixed` or `parseFloat` in
  the new files.
- Clock: no new countdown. The cards' start counters are the phone's (shared ticker, server offset), and a guest has no
  live clock.
- Idempotency: not touched (no join or bid here).
- New values: "See all N drops" counts `all + countedToo(kits)`, as the phone's button (test "See all 4 drops"). The dot
  reads `useLiveDropKnown`, the BottomNav's source.
- Async tests: the unit tests wait on the harness's `run()` after the reads; the e2e waits for Sign in, the pictures shown
  and the bar's state by polling.
- Static export: no Server Actions, cookies, middleware or dynamic segments. The CSS module is a same-origin stylesheet in
  the lazy chunk, and the exported HTML has no inline style (CSP).
- Boundaries and privacy: winners through `WinnerCard` (MaskedPhone, "Verified · number hidden" without a mask).
  `packages/practice` is untouched.
- Copy: every string from `packages/i18n` (home, common). The language button's "አማ" and "EN" are the guest header's
  short names, not copy.
- Screens: every row of the plan's table has en and am (below).
- Docs: plan.md's Files list and AC→tests names updated to the code (the sections are tested in
  `desktop-home.test.tsx`; `icons.tsx` and `e2e/home-kits.ts` added).

## Automated gate
Lean gate (before review):
| check | result | command |
|---|---|---|
| check | PASS (typecheck, lint, the unit tests: miniapp 156 files, ui 50, api 39, live 12, core-ts 8 and the rest; golden 431; i18n, contract types, Prettier, static export) | `pnpm check` |
| build | PASS (live static export) | `pnpm build` |
| size | PASS, every route under 300 kB | `pnpm size` |
| area e2e | PASS, 108 (the desktop spec's 27, and the untouched 360 Home specs) | `playwright test --project=static e2e/desktop-home.spec.ts e2e/home*.spec.ts` (mock build) |
| desktop spec twice | PASS, 54 of 54 | `--repeat-each=2` |
| live project | PASS, 106 (the live build: no new read, so no new stub) | `playwright test --project=live` |

**Size:** `/` **292.44 kB** (main 289.32, +3.12), `/drops` 291.34 (+1.89), `/drop` 291.17 (+0.50), `/drop/live`
290.23 (+0.51), `/winners` 277.98 (+0.49); the rest from 265.58 (`/login`, `/signup`) up, all under 300.
- The desktop page is a lazy chunk, and neither it nor its CSS module is in any route's first load (checked in `out/`).
- The +0.5 kB on every route is the global stylesheet: the `frame:` and `lg:` utilities (+0.34 kB gzipped) and the
  globals rules.
- `/`'s extra 2.6 kB is chunking. Main loads Home in one 18.6 kB chunk. Here Turbopack splits it into three (the cards;
  the winners and skeletons; the screen and the lazy boundary), because the desktop chunk shares those modules (the
  route-gate chunking lesson). The raw code is +1.9 kB: the lazy boundary, `useDesktop`, the cards' size props. The rest
  is three chunks compressing apart.
- Fitting under 290 again would mean not reusing the phone's parts on desktop. The owner's 7 Dec call ("do not worry
  about the under 290 KB for now", no trims just to fit) leaves it as it is. `perf-budget` reviews it (> 3 kB).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 board at 1440, 1280, 1024; three per row at 1024; Amharic doesn't clip; checkScreen | PASS | `desktop-home.spec.ts` "the board's page, whole ({1440,1280,1024}, {en,am})": checkScreen at each width, three cards on one row inside the content box. Screens `desktop-home-{1440,1280,1024}-full-{en,am}`. `desktop-home.test.tsx` "a guest at 1024 px and wider…", "in the board's order…" |
| 2 768 centred at 480; 360 unchanged | PASS | "the phone Home centred at 480 px, its BottomNav in the column ({en,am})": header, main and nav within x 144–624, nav exactly 480 wide. `home.spec.ts`, `home-hero.spec.ts`, `home-vote.spec.ts` and `home-signed-in.spec.ts` untouched and green (108 passed with the desktop spec). `app-shell.test.tsx` "the 480 px column from 600 px" |
| 3 slides' timing, dots, pauses; Sign up block never moves | PASS | `desktop-hero.test.tsx` (8): 6 s a slide through the copy, dots 8/22, 380 px slides with the headline beside the stage; hover, focus and the sign-in modal pause it; ← →; reduced motion; the block outside the track. e2e "AC3: the slides, and the Sign up block never moves": the same box on all four slides, the dots 22/8 in step, en and am. e2e "6 s a slide with the mouse away; none while it rests on the hero" |
| 4 sticky bar, background and hairline on scroll, dot only while live | PASS | e2e "AC4: the top bar sticks…": top 0, 76 px, transparent at rest, white with `inset 0 -1px 0 var(--c-line)` at the kits row. "AC4: no live drop, no dot". `top-bar.test.tsx`: the dot from the cached list (LIVE, PAUSED, not AWARDED, no request), `data-scrolled` from the observer |
| 5 modal ≥1024 with focus trapped and Escape; same place after; sheet below | PASS | e2e "AC5: sign-in is a centred 480 px modal…": 480 wide, centred both ways; 12 Tabs and 6 Shift+Tabs stay inside; Escape → `/` with the same scrollY. "sign-in is still the bottom sheet" at 768 (420 wide, bottom-anchored). `sign-in-dialog.test.tsx` |
| 6 hover on cards, links, buttons; pointer everywhere | PASS | e2e "AC6: cards lift and links underline on hover; everything clickable has the pointer": a scan of every visible `a[href]`, `button` and `[role=button]`; the card's shadow changes and it lifts 2 px (not under reduced motion); See all underlines |
| 7 no live clock, no bell; soft buttons; one strong button in view | PASS | e2e "AC7: no clock and no bell…": no digits on the live card, no "Live clock", no "Remind"; the mint fill only on Sign up free (hero, then the final card); every card Join is mint-soft to sign-in. `desktop-home.test.tsx` "a guest's buttons are soft…" |
| 8 every route under 300 KB | (below) | `pnpm size` |
| 9 `pnpm verify` green | (below) | final verify |

## Tests proven
Each was broken once, seen red, and restored.
| test | what was broken |
|---|---|
| desktop-home.test "signed in, however wide: the phone Home" | `if (guest && desktop)` → `if (desktop)` |
| desktop-home.test "narrower than 1024 px: the phone Home" | `if (guest && desktop)` → `if (guest)` |
| desktop-home.test "two kits beside the vote", "no poll: three kits", `kitsBesideVote` | `vote ? 2 : 3` → `vote ? 3 : 2` |
| desktop-home.test "in the board's order…", "two kits beside the vote", "no kits: the vote card alone" | the vote cell's `VoteSection` removed |
| desktop-home.test "winners: one row of three at most…" | `items.slice(0, DESKTOP_WINNERS)` → `slice(0, 4)` (five winners in the mock; the first version only checked the constant, rewritten) |
| desktop-home.test "in the board's order; See all N drops counts… kits too" | the count without `countedToo(kits)` |
| top-bar.test "Drops' dot follows the cached live list" | `dot: live` → `dot: true` |
| top-bar.test "`data-scrolled` once the page has scrolled" | `data-scrolled={undefined}` |
| desktop-hero.test "the board's dots, 8 px and the shown one 22" | `DESKTOP_DOTS` → `{ size: 6, active: 18 }` |
| desktop-hero.test "no `/config` answer: no max tick" | the tick with `max ?? 16_800` |
| e2e AC5 modal (en, am) | `lg:max-w-[480px]` removed from `MODAL` (one mock build with the four breaks below) |
| e2e 768 column (en, am) | the globals rule holding the fixed bars in the column removed |
| e2e AC4 bar on scroll (en, am) | `.topbar[data-scrolled]`'s white removed |
| e2e AC3 slides (en, am) | the slides' 380 px height removed |
| e2e AC6 lift and underline (en, am) | the hover `translate` and `.seeAll:hover` underline removed (a second build) |
| e2e AC6 pointer scan (en, am) | the globals base rule's `cursor: pointer` removed (a third build; the scan moved first in the test). The module's own cursor rule turned out redundant (links have the pointer from the browser, buttons from the base rule) and was removed |

## Screens
All at their width (1440 × 900, 1280 × 900, 1024 × 800, 768 × 1024), in `e2e/screenshots/`, each passing checkScreen.
| frame | state | en | am | matches the board? |
|---|---|---|---|---|
| Home on desktop | 1440 first screen | `desktop-home-1440-en` | `-am` | yes |
| ″ | 1440 / 1280 / 1024 whole page | `desktop-home-{1440,1280,1024}-full-en` | `-am` | yes (deviations below) |
| ″ | slides 2–4 (live, winner, kit) | `desktop-home-slide-{live,winner,kit}-en` | `-am` | yes |
| ″ | scrolled to the kits: white bar with its hairline | `desktop-home-1440-kits-en` | `-am` | yes |
| ″ | no live drop: Drops without the dot | `desktop-home-nolive-en` | `-am` | yes |
| ″ | sign-in modal | `desktop-home-signin-en` | `-am` | the phone's sheet content, centred (D-list) |
| ″ | lists offline: the G-state in the page | `desktop-home-error-en` | `-am` | the phone's G-state (D9) |
| phone, centred | 768 | `desktop-home-768-en` | `-am` | the phone layout in the column |
| phone, centred | 768 sign-in sheet | `desktop-home-768-signin-en` | `-am` | the phone's sheet |
| phone | 360 | the existing Home specs' screens, untouched | | unchanged |

## Deviations from the board
- The upcoming cards have no bell, and the live card shows no clock to a guest (Decided).
- The winners' chip is "Delivered" only (D7), shown only when the result is delivered (the mock's two aren't).
- The final card says "Sign up in a minute with your number" (phase 1, Decided).
- The top bar is transparent at rest and white with its hairline once scrolled (D17); the board draws the line at rest.
- Phone masks: "Verified · number hidden" without the API's `phoneMask` (rule 9).

## Review findings
(after the panel)

## Gaps
- The mock has two drops besides kits and two winners. The e2e adds a third upcoming drop (so the first row is full, as
  the board draws it) and two kits; the 1440 screens show two winner cards.
- The telebirr WebView never reaches 1024 px. The desktop page is for browsers only, so there is no device proof there.

## Contract requests
None.
