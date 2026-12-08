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

Final gate (after the review fixes, at `0eb727a7`): **`pnpm verify` PASS**, exit 0, no flaky test.
| part | result |
|---|---|
| check | 30 of 30 tasks; miniapp 156 files, 2,555 tests; golden 431 |
| build + size | the live export; every route under 300 kB: `/` 292.45, `/drops` 291.34, `/drop` 291.18, `/drop/live` 290.23, `/drop/wait` 288.90, the rest lower |
| e2e (static) | 1,128 passed (10.0 min) |
| live project | 106 passed |
| low-end | 2 passed |

**Size (lean gate):** `/` **292.44 kB** (main 289.32, +3.12), `/drops` 291.34 (+1.89), `/drop` 291.17 (+0.50), `/drop/live`
290.23 (+0.51), `/winners` 277.98 (+0.49); the rest from 265.58 (`/login`, `/signup`) up, all under 300.
- The desktop page is a lazy chunk, and neither it nor its CSS module is in any route's first load (checked in `out/`).
- The +0.5 kB on every route is the global stylesheet: the `frame:` and `lg:` utilities (+0.34 kB gzipped) and the
  globals rules.
- `/`'s extra 2.6 kB is chunking. Main loads Home in one 18.6 kB chunk. Here Turbopack splits it into three (the cards;
  the winners and skeletons; the screen and the lazy boundary), because the desktop chunk shares those modules (the
  route-gate chunking lesson). The raw code is +1.9 kB: the lazy boundary, `useDesktop`, the cards' size props. The rest
  is three chunks compressing apart.
- `/drops`' +1.89 kB has the same cause (review P2): its first-load chunk with the shared cards splits in two now that the
  desktop chunk shares them; its own code is unchanged.
- Fitting under 290 again would mean not reusing the phone's parts on desktop. The owner's 7 Dec call ("do not worry
  about the under 290 KB for now", no trims just to fit) leaves it as it is. The gate is size-limit's 300 kB in every
  `pnpm verify` (the owner, 26 Nov); perf-budget was on the panel anyway because `/` grew by more than 3 kB.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 board at 1440, 1280, 1024; three per row at 1024; Amharic doesn't clip; checkScreen | PASS | `desktop-home.spec.ts` "the board's page, whole ({1440,1280,1024}, {en,am})": checkScreen at each width, three cards on one row inside the content box. Screens `desktop-home-{1440,1280,1024}-full-{en,am}`. `desktop-home.test.tsx` "a guest at 1024 px and wider…", "in the board's order…" |
| 2 768 centred at 480; 360 unchanged | PASS | "the phone Home centred at 480 px, its BottomNav in the column ({en,am})": header, main and nav within x 144–624, nav exactly 480 wide. `home.spec.ts`, `home-hero.spec.ts`, `home-vote.spec.ts` and `home-signed-in.spec.ts` untouched and green (108 passed with the desktop spec). `app-shell.test.tsx` "the 480 px column from 600 px" |
| 3 slides' timing, dots, pauses; Sign up block never moves | PASS | `desktop-hero.test.tsx` (10): 6 s a slide through the copy, dots 8/22, 380 px slides with the headline beside the stage; hover, focus and the sign-in modal pause it, each restarting after; off screen and a hidden page pause it and it restarts 3 s after (review S2/L1); ← →; reduced motion; the block outside the track. `desktop-home.test.tsx` "resized across 1024 px and back…" (review L2). e2e "AC3: the slides, and the Sign up block never moves": the same box on all four slides, the dots 22/8 in step, en and am |
| 4 sticky bar, background and hairline on scroll, dot only while live | PASS | e2e "AC4: the top bar sticks…": top 0, 76 px, transparent at rest, white with `inset 0 -1px 0 var(--c-line)` at the kits row. "AC4: no live drop, no dot". `top-bar.test.tsx`: the dot from the cached list (LIVE, PAUSED, not AWARDED, no request), `data-scrolled` from the observer |
| 5 modal ≥1024 with focus trapped and Escape; same place after; sheet below | PASS | e2e "AC5: sign-in is a centred 480 px modal…": 480 wide, centred both ways; 12 Tabs and 6 Shift+Tabs stay inside; Escape → `/` with the same scrollY. "sign-in is still the bottom sheet" at 768 (420 wide, bottom-anchored). `sign-in-dialog.test.tsx` |
| 6 hover on cards, links, buttons; pointer everywhere | PASS | e2e "AC6: cards lift, links underline and buttons darken on hover; everything clickable has the pointer": a scan of every visible `a[href]`, `button` and `[role=button]`; the card's shadow changes and it lifts 2 px (not under reduced motion); See all underlines; Sign up free, a card's soft Join and the top bar's Sign in change fill on hover (review S1), en and am |
| 7 no live clock, no bell; soft buttons; one strong button in view | PASS | e2e "AC7: no clock and no bell…": no digits on the live card, no "Live clock", no "Remind"; the mint fill only on Sign up free (hero, then the final card); every card Join is mint-soft to sign-in. `desktop-home.test.tsx` "a guest's buttons are soft…" |
| 8 every route under 300 KB | PASS | `pnpm size`: the figures under Automated gate (`/` 292.44 kB the largest) |
| 9 `pnpm verify` green | see Automated gate | the final `pnpm verify` |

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
| desktop-hero.test "off screen or a hidden page pause it; each restarts it 3 s after" | the desktop region's `ref={watch}` removed |
| desktop-home.test "resized across 1024 px and back…" | `useDesktop`'s `change` listener not added |
| desktop-hero.test "the catalogue's `image`…, never stretched: capped at its natural size…" | `style={capped}` removed from the photo |
| desktop-home.test "a guest's buttons are soft…" (each card's own Join price) | every drop cell given `drop={all[0]!}` |
| check-screen.spec "cut-off text…": "fits a scaled clip" | the scale ratio fixed at 1 |
| e2e AC6 buttons' hover (en) | the hover rules of Sign up free (`.cta`), the soft Join (`.page a.bg-mint-soft`) and the Sign in pill turned to `:active` in one mock build; the test run with each button alone failed on that button |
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
Panel: spec-verifier (S), quality-reviewer (Q), design-match (D), money-reviewer (M), live-clock-reviewer (L),
perf-budget (P; the route grew > 3 kB). One MAJOR, no BLOCKER. "fix" = `0eb727a7` unless another commit is named.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec-verifier (quality Q5 too) | MAJOR | AC6's buttons: no test proved a button's hover; removing every button hover rule left all green | fixed in fix: AC6 hovers Sign up free, a card's soft Join and the top bar's Sign in and polls each fill off its rest value (en, am); proven by removing their three hover rules (Tests proven) |
| S2 | spec-verifier, live-clock L1 | MINOR | the desktop off-screen and hidden-page pauses untested (the observer stubbed as a no-op); the plan's AC3 row overclaimed | fixed in fix: desktop-hero.test "off screen or a hidden page pause it; each restarts it 3 s after" drives the observer and `visibilityState`; the sheet test now checks the restart too; plan row updated |
| S3 | spec-verifier | MINOR | BACKLOG rows 585 and 605 done in 72a353ec but still `[ ]` | left to the lead's close-out (lane rule: the PM and the lead own BACKLOG.md); named in its brief |
| S4 | spec-verifier | MINOR | AC8/AC9 said "(below)" with nothing below; the perf-budget line pointed at a reviewer the owner replaced with size-limit | fixed in the report: AC8 points at the size figures, AC9 at the final verify; the line reworded |
| S5 | spec-verifier | MINOR | `winners-strip.tsx` changed but missing from the plan's Files | fixed in fix (plan.md) |
| M1 | money-reviewer | MINOR | the desktop cards' Join prices and the kits sub-line's exact amounts unchecked on desktop | fixed in 0079b48a: desktop-home.test checks each card's exact "Join · ETB …" and the kits line's "ETB 10 to join, max ETB 168" from the mock |
| L2 | live-clock-reviewer | MINOR | no test resizes across 1024 px with Home mounted | fixed in fix: desktop-home.test "resized across 1024 px and back…": the pages swap, one hero track at a time, a second round trip adds no timer; proven by dropping `useDesktop`'s change listener |
| L3 | live-clock-reviewer | MINOR | the desktop start counters' text untested against a fixed offset | rejected: it is the phone's `StartCounter`, tested there with the offset; the desktop passes it nothing new |
| L4 | live-clock-reviewer | MINOR (on main) | a guest's live card still follows the drop (live slot, 250 ms ticker) for a clock it never shows | follow-up (pre-existing, phone and desktop): pass `follow: !guest` as F92's Drops card does |
| Q1 | quality-reviewer | MINOR | checkScreen's scale ratio had no fixture | fixed in fix: check-screen.spec "a scaled clip" (must report the cut) and "fits a scaled clip" (must pass); proven by setting the ratio to 1. Rotated or skewed clips read as scaled: none in the app, noted in the code's comment as before |
| Q2 | quality-reviewer | MINOR | the lazy page's `Fallback` copies `lazy-part.tsx`'s boundary, untested; when the chunk fails the shell still applies the desktop classes (no BottomNav at ≥1024) | follow-up: one boundary, and the shell keyed on the page actually shown |
| Q3 | quality-reviewer | MINOR | a 7 s real sleep in the e2e, and its title's 6 s not measured | fixed in fix: the test removed; the timing and every pause are in desktop-hero.test with fake timers |
| Q4 | quality-reviewer | MINOR | sign-in-dialog.test restated `MODAL` | fixed in fix: the restating line removed; the class and Escape checks stay |
| Q5 | quality-reviewer | MINOR | the hover rules select the shared Button by its fill utility; a fill change drops the hover silently | covered by S1's e2e, which now fails if a fill rule stops matching; a `data-fill` hook on the kit Button is a follow-up with Q2 |
| D1 | design-match | MINOR | section heads ~12 px lower than the board (See all's 48 px min-height on a baseline row) | fixed in fix: See all keeps its 48 px target with `margin-block: -5px`, so the row is the h2's height |
| D2 | design-match | MINOR | footer links spaced wider than the board | fixed in fix: the list's gap 0, each link 8 px each side, its 48 px target kept by negative block margins |
| D3 | design-match | MINOR | at 1024 the kit card's players and date wrap and the prize is one size (the phone's) | follow-up: a desktop prize style (13 px ETB, 22/28 figure) and `nowrap` cells in kit-card's `fluid` |
| D4 | design-match | MINOR | raw rgba in the module | fixed in fix: `color-mix()` on `--c-white`, `--c-mint`, `--c-text` |
| D5 | design-match | MINOR (owner's copy) | the final card's "One tap · telebirr or Telegram" contradicts phase 1 | owner's copy call, not F93's (from F89, phone too): raised in the close-out |
| D6 | design-match | MINOR | the am sign-in footer leaves its "·" dangling at a wrap | follow-up (the phone sheet's own content): keep the separator with the second link |
| P1 | perf-budget | MINOR | `/` +3.1 kB on a phone, ~2.1 of it the chunk split | accepted: the owner's 7 Dec call ("do not worry about the under 290 KB"); every route under 300 |
| P2 | perf-budget | MINOR | `/drops` +1.89 kB unexplained | fixed in the report (size note) |
| P3 | perf-budget | MINOR | the desktop hero's layout code in `slides.tsx` ships to phones | follow-up: move the desktop branch of `Parts` and its constants into the lazy chunk |
| P4 | perf-budget | MINOR | the desktop stage downloads the catalogue's original photo | rejected: the spec's Decided (the owner's photo sizes, 8 Dec) gives the stage the catalogue's `image`, capped at its natural size |

Notes:
- design-match's data note: in am the vote options and kit item names show in English; they come from the API's data,
  not from our copy.
- Since the panel: main merged in (88f2023c: the spec's settled photo sizes, the board, the smoke's room-step fix), and
  0079b48a caps the desktop stage's photo at its natural size over the 1.65× scale, centred (the spec's photo sizes, 8
  Dec). The panel saw neither.
- The review fixes (0eb727a7) and 0079b48a were not re-reviewed (one review pass); each new or changed test was proven
  red then green.

## Gaps
- The mock has two drops besides kits and two winners. The e2e adds a third upcoming drop (so the first row is full, as
  the board draws it) and two kits; the 1440 screens show two winner cards.
- The telebirr WebView never reaches 1024 px. The desktop page is for browsers only, so there is no device proof there.

## Contract requests
None.
