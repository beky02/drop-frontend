# F93 plan — Home on desktop (guest)

**Auto-approved** (`/task F93 auto`, chain mode, 8 Dec 2026). Nothing below needs the owner: the copy exists in both
languages, and every conflict is settled by "Decided", CLAUDE.md or a design-detail call the PM may make (memory: the
owner, 5 and 7 Dec, "you should decide the best").

## Understanding
A guest who opens DROP on a laptop (1024 px and wider) gets the owner's desktop Home instead of a stretched phone
screen. The sticky top bar has the navigation. The hero shows the phone's four poster slides side by side: headline left,
the poster stage at 1.65× right. Under it sits the fixed Sign up block. Then come three cards to a row, two kits plus the
vote, three winners, the final card and the footer. It is composed from the phone Home's own reads, parts and copy;
nothing new is read. From 600 to 1023 px every page (and the signed-in Home at any width) is the phone layout in a 480 px
column. Below 600 px nothing changes. At 1024 px and wider, sign-in opens as a centred 480 px modal.

## Doc conflicts and decisions
Settled by "Decided" (the spec), not raised:
- D1 **No guest clock** on the live card ("Live clock 0:47" on the board): the LIVE pill and the count, as the phone.
- D2 **No bell** on upcoming cards and kits.
- D3 **No `GET /v1/home`**: the two public lists (products and kits split on the client), `/winners`, `/config`
  `defaultDrop` and `/polls/current`, the phone Home's own queries.
- D4 **Copy is the phone Home's.** The final card says "Sign up in a minute with your number", not the board's
  "telebirr, Telegram or your number", and its points are the phone's `f1s`–`f3s`.
- D5 **Masks**: `MaskedPhone` with `winnerPhoneMask`, or "Verified · number hidden"; never the board's samples.
- D6 **The hero stage uses `image`**, cards `imageMedium` (request 028 waits on drop-backend's answer).

The lead's scope fixes (no owner needed), applied:
- D7 **Winners' chip: "Delivered" only**, never the board's "Delivery booked" (the owner, 30 Nov, request 022 "B:
  DELIVERED only"; F77 plan D2). Added to the spec's Decided.
- D8 **Owns widened** (spec updated):
  - `features/auth/components/sign-in-dialog.tsx`: the modal variant lives in that file;
  - `apps/miniapp/app/globals.css`: one rule set puts the fixed bars (`[data-shell="nav"] > nav`,
    `[data-sticky-action-bar]`, `[data-action-bar]`) into the 480 px column from 600 px. This rule replaces edits to
    `packages/ui` and `features/drop`. The same file gets the backdrop outside the column and the pointer cursor;
  - `e2e/check-screen.ts`: a `screen` option, so `checkScreen()` runs at 1440, 1280, 1024 and 768 (AC1, AC2); 360 × 800
    stays the default.
- D9 **States the board doesn't draw** are the phone's own, placed in the grid:
  - drops loading: three skeleton cards;
  - a failed list: the G-state, centred, at most 480 px;
  - no drops: the empty state;
  - fewer than three drops or winners: the cards keep their column width;
  - no winners: "Our first winners…" in the first column;
  - no kits but a poll: the vote card alone in the first column, with no "Start a business" heading;
  - a poll (or one still loading): at most two kits; no poll: at most three.

Design-detail calls (the PM's, recorded here):
- D10 **Amharic headline 56/84**, not the board's 56/70: CLAUDE.md rule 8 and `checkScreen()` need line-height ≥ 1.5
  (as F78 D24 did on the phone). Amharic section titles are 30/45.
- D11 **48 px hit areas in the top bar** (rule 10, `checkScreen()`'s target rule). The pills keep the board's 40, 36 and
  42 px inside 48 px links and the button.
- D12 **Stage scale 1.65× from 1200 px wide; 1.35× from 1024 to 1199 px.** At 1024 the content is 928 px wide, and a
  1.65× stage (541 px) would leave the headline column 347 px, too narrow for the Amharic line 1. The left column shrinks
  from 560 px with it.
- D13 **"Strong" means mint.** "Sign in to vote" stays the phone's dark indigo button, as both the board and the phone
  draw it. The top bar's Sign in pill is dark too. Sign up free is the one mint button in view.
- D14 **The 480 px column on every route from 600 px** (the shell wraps every route). The page keeps its own background
  inside the column: paper on the tab routes, white elsewhere, as today. Outside the column the backdrop is `--c-line-soft`
  with a 1 px line at the column's edges. On the desktop guest Home (1024 px and wider) there is no column and no
  BottomNav.
- D15 **Breakpoint tokens** in `packages/ui/styles.css` (the spec allows "a breakpoint token"): `frame` = 37.5rem
  (600 px). Desktop is Tailwind's `lg` (64rem), so the JS switch `useDesktop()` uses `(width >= 64rem)`: CSS and JS
  agree even with a changed browser font size.
- D16 **The desktop page's own CSS is a CSS module** (`desktop.module.css`) loaded with the desktop chunk: the grid,
  sizes, hover and the 1024–1279 rules. The shared stylesheet that every route loads gets only the shell's, the
  dialog's and the base rule's few utilities (AC8). Inline styles stay where Home already uses them (after hydration
  only: the CSP's `style-src-attr 'none'` covers only the exported HTML).
- D17 **The top bar at rest** is transparent on the paper. Once the page scrolls (a sentinel leaves the viewport), it
  gets a white background and the hairline. The board's static frame shows the hairline; the spec's words win.
- D18 **"See all N drops ›"** sits in the section header (the board), with the phone's `allDrops` count rule (every drop
  still to play, kits included). The phone's bottom button isn't drawn on desktop.
- D19 **First paint:** the exported HTML has neither the width nor the session. Until the session settles, every width
  shows the shell and the phone skeleton (in the 480 px column from 600 px); the desktop chunk loads only for a guest at
  1024 px and wider. Two trees are never drawn and hidden by CSS: one hero loop, and one set of images and landmarks.

## Design
Data (no change): `HomeScreen` reads the six list views (`dropsQuery(api, "live" | "upcoming")`, products / kits /
all), `useWinners`, `useDefaultDrop` (ticks, kits sub-line, winner line) and `useCurrentPoll` (vote). The desktop page
receives the same `live`, `upcoming`, `kits` and `deps` props as `GuestHome`. Query keys: unchanged. Error codes:
the list's G-state (`NETWORK` → offline state, else `GenericError`), as the phone.

Switch: `useDesktop()` (new, `features/home/use-desktop.ts`, `useSyncExternalStore` on
`matchMedia("(width >= 64rem)")`, server snapshot `false`). In `HomeScreen`: `guest && desktop` →
`<LazyDesktopHome …/>`. It is the page's whole body in its own chunk (`desktop/desktop-home.tsx`), with a placeholder
(the 76 px bar and a 380 px block) while it loads; a failed chunk falls back to the phone `GuestHome`. Otherwise
everything is as today.

Desktop chunk (`features/home/desktop/`):
- `top-bar.tsx`, `DesktopTopBar`:
  - the DROP mark (the auth `DropLogo`: no sixth inline copy);
  - `<nav aria-label={common.navLabel}>` with Home (`aria-current="page"`) · Drops (red dot from `useLiveDropKnown()`:
    the cache, never a read) · Winners · How it works · Fairness;
  - the language button (`useChangeLocale`, the guest header's `SHORT`);
  - Sign in (`signInHref()`).

  It is sticky. An `IntersectionObserver` on a sentinel sets `data-scrolled`, and the CSS gives the background and the
  hairline.
- `desktop-hero.tsx`:
  - `DesktopHero` uses `useHeroSlides()`, the phone's data and `pickSlides`, moved out of `HeroData` into an exported
    hook in `hero/hero.tsx`;
  - `useCarousel` (dots 8/22, a new `dots` option, default 6/18) and `useOutsidePauses`;
  - slides 380 px tall. `SlideContent` is drawn under `SlideLayout` = desktop: `slides.tsx` gains a context, so each
    slide's three parts sit as headline + line in the left column and the stage in a 328 × 176 box scaled 1.35×/1.65×
    on the right. The phone's DOM is unchanged;
  - the stage picture is `image ?? imageMedium` on desktop;
  - under the region, the fixed row: the Sign up block (Sign up free 58 px, How it works · 1 min, Free practice, the
    ticks from `/config`) left, and the dots right. With no slides, the row stays and the region and dots go.
- `desktop-sections.tsx`:
  - `DesktopDrops`: the merged list's first three as `HomeCard shape="short" size="desktop"` (stage 160 px), in the
    grid. Its states follow D9;
  - `DesktopKits`: `kitsToShow` sliced to 2 or 3 as `KitCard fluid`, plus `VoteSection guest flush` in column 3, and
    "Coming next…" under them. Its sub-line is `KitsRow`'s `SubLine`, now exported;
  - `DesktopWinners`: three `WinnerCard fluid`.
- `desktop-home.tsx`, `DesktopGuestHome`:
  - the top bar, then `<main>` with the sr-only h1, the status line, the offline banner, the hero and the sections;
  - the final card (`FinalCard`, centred, at most 760 px);
  - the footer band (`HomeFooter`, outside `<main>`, so it is the contentinfo landmark).
- `desktop.module.css`: the 1,200 px content width (48 px sides from 1024 to 1279), three equal columns with 24 px gaps,
  titles 30/38 (am 30/45), the headline 76/80 (am 56/84), the sub 20/30, and hover for the shared Home parts:
  - card lift: a stronger shadow and −2 px, motion-safe;
  - text links underline;
  - nav pills tint;
  - the soft Join and the mint CTA darken;
  - the pointer cursor.

Shared parts, each a small prop (phone unchanged when it is left out):
- `HomeCard`/`ShortCard`: `size="desktop"` → stage 160 px;
- `KitCard`: `fluid` → width 100%;
- `WinnerCard`: `fluid` → `w-full` instead of `w-64`;
- `VoteSection`/`VoteCard`: `flush` → no top margin, full height;
- `drop-list.tsx`: `countedToo` exported.

Shell (`app-shell.tsx`), CSS only, no JS width check on every route:
- the root box gets `frame:mx-auto frame:max-w-[480px] frame:min-h-dvh` plus a 1 px edge shadow, with `bg-white` on
  non-tab routes (their white kept) and `bg-paper` on the tab routes;
- when `guestHome`, it adds `lg:max-w-none lg:shadow-none`, the nav box gets `lg:hidden` and the page loses
  `BOTTOM_NAV_SPACE` at `lg`;
- `globals.css`: from 600 px, the backdrop and the fixed bars' `left/right: calc(50% - 240px)`; `button:not(:disabled),
  [role=button]` get the pointer cursor (Tailwind 4's base gives buttons `default`).

Sign-in modal (`sign-in-dialog.tsx`), classes only: at `lg` the `<dialog>` is centred (`lg:top-0 lg:my-auto lg:h-fit`,
480 px), the panel rounded on every corner with its safe-area padding dropped, the grabber hidden, and it opens with a
fade and a 4 px rise instead of sliding up. The steps, focus trap, Escape, `closeSheet()` (back to the same entry) and
the host are unchanged. From 600 to 1023 px it stays the 420 px bottom sheet.

Money (rule 3, rule 7): every amount is the phone's own source, formatted at render. Join · fee comes from the drop
(`useAction`). The Max tick and the kits' sub-line come from `/config` `defaultDrop`, the kits' max chips from each kit,
the spent chips and worth from `/winners`, and the final card's count from the live list. No literal.
Idempotency: none. A guest's Join goes to sign-in (`signInHref(join)`), unchanged.
Live: the live card follows its drop as on the phone (`useLiveCard`, lifecycle only for a guest: no clock). Starts-in
boxes use `useHomeOffset()` and the one ticker.
i18n: no new keys. They come from `home` (`liveUp`, `allDrops`, `kits.*`, `winners`, `seeAll`, `howT`, `fair`, `help`,
`terms`, `privacy`, `foot`, `cta`, `how`, `freePractice`, `tick1–3`, `signIn`, `langL`, `hero.*`) and `common`
(`navHome`, `navDrops`, `navWinners`, `navLabel`).

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Final · Home on desktop | `/` guest, 1440 × 900 | top of the page (top bar, hero slide 1, live row) | MSW defaults, guest | `desktop-home-1440-{en,am}` |
| ″ | ″ 1440 | the whole page (full-page shot) | same, `fullPage` | `desktop-home-1440-full-{en,am}` |
| ″ | ″ 1440 | scrolled: top bar white with the hairline, the kits and vote row | scroll to the kits | `desktop-home-1440-kits-{en,am}` |
| ″ | ″ 1280 | the whole page | same at 1280 × 900 | `desktop-home-1280-full-{en,am}` |
| ″ | ″ 1024 | the whole page: three per row, nothing clipped | same at 1024 × 800 | `desktop-home-1024-full-{en,am}` |
| ″ | ″ 1440 | sign-in modal | Sign in in the top bar | `desktop-home-signin-{en,am}` |
| ″ | ″ 1440 | hero slides 2–4 (live, winner, kit) | → on the focused hero, kits added | `desktop-home-slide-{live,winner,kit}-{en,am}` |
| ″ | ″ 1440 | no live drop: Drops without the dot | the mock db's live drops removed | `desktop-home-nolive-{en,am}` |
| ″ | ″ 1440 | lists failed | `drops:NETWORK` | `desktop-home-error-{en,am}` |
| phone, centred | `/` guest, 768 × 1024 | phone layout in the 480 px column | 768 viewport | `desktop-home-768-{en,am}` |
| phone, centred | `/` guest, 768 | sign-in is still the sheet | Sign in | `desktop-home-768-signin-{en,am}` |
| phone | `/` 360 × 800 | unchanged | existing `e2e/home*.spec.ts` screens, untouched | (theirs) |

## Files
- `docs/tasks/F93/{plan,report}.md`, `spec.md` (status, owns D8, Decided D7).
- `packages/ui/styles.css`: the `frame` breakpoint token (D15).
- `apps/miniapp/app/globals.css`: the column's backdrop, the fixed bars in the column and the pointer cursor (D8, D14).
- `apps/miniapp/src/shell/app-shell.tsx` (+ test): the 480 px column; no column or nav on the desktop guest Home.
- `apps/miniapp/src/features/auth/components/sign-in-dialog.tsx` (+ test): the modal at `lg`.
- `apps/miniapp/src/features/home/use-desktop.ts` (+ test): the width switch.
- `apps/miniapp/src/features/home/home-screen.tsx`: guest + desktop → the desktop chunk (tested in `desktop/desktop-home.test.tsx`).
- `apps/miniapp/src/features/home/desktop/desktop-home-lazy.tsx`: the lazy boundary, placeholder and fallback.
- `apps/miniapp/src/features/home/desktop/desktop-home.tsx` (+ test, on Home's real harness: the switch, the sections and their states): the page.
- `apps/miniapp/src/features/home/desktop/top-bar.tsx` (+ test).
- `apps/miniapp/src/features/home/desktop/desktop-hero.tsx` (+ test).
- `apps/miniapp/src/features/home/desktop/desktop-sections.tsx` (tested in `desktop-home.test.tsx`).
- `apps/miniapp/src/features/home/desktop/icons.tsx`: the board's four small glyphs.
- `apps/miniapp/src/features/home/desktop/desktop.module.css`.
- `apps/miniapp/src/features/home/hero/hero.tsx`: `useHeroSlides()` exported (the phone's `HeroData` uses it).
- `apps/miniapp/src/features/home/hero/slides.tsx`: `SlideLayout` context (desktop sizes and arrangement, `image`).
- `apps/miniapp/src/features/home/hero/use-carousel.ts`: the `dots` option.
- `apps/miniapp/src/features/home/home-card.tsx`: `size="desktop"`.
- `apps/miniapp/src/features/home/kit-card.tsx`: `fluid`.
- `apps/miniapp/src/features/home/winner-card.tsx`: `fluid`.
- `apps/miniapp/src/features/home/vote/vote-section.tsx`: `flush`.
- `apps/miniapp/src/features/home/kits-row.tsx`: `SubLine` exported.
- `apps/miniapp/src/features/home/drop-list.tsx`: `countedToo` exported.
- `apps/miniapp/src/features/home/winners-strip.tsx`: `FirstWinners` exported with a `className`, for D9's "nobody yet" cell (review S5).
- `apps/miniapp/src/features/home/kit-parts.tsx`: the dead `useItemsLine` and `onMint` removed (backlog, From F85).
- `apps/miniapp/src/features/home/guest-home.tsx`: the one-line `mt-s-5` comment (backlog, From F86 Q5).
- `e2e/check-screen.ts`: the `screen` and `fullPage` options (D8); the cut-off check scales a box's client size by its on-screen scale (the hero's stage at 1.65× read as cut off: its rect is scaled, its `clientWidth` isn't).
- `e2e/home-kits.ts`: new, `addKits` for the desktop spec (a copy: the 360 specs keep theirs untouched, AC2; outside `owns`' `e2e/home*.spec.ts` glob only by its name, same area).
- `e2e/desktop-home.spec.ts`: new, the widths and states above, AC3–AC7.

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 | `e2e/desktop-home.spec.ts` "desktop Home at {1440,1280,1024} in {en,am}" | `checkScreen({ screen })` passes at each width (cut-off text, Amharic size and line-height, axe, targets, no sideways scroll). At 1024, three card boxes sit on one row inside the content box. Screens above. |
| 1 | `desktop/desktop-home.test.tsx` "a guest at 1024 px and wider: the desktop page…", "narrower than 1024 px: the phone Home", "signed in, however wide: the phone Home", "in the board's order; See all N drops counts…", "two kits beside the vote card", "no poll: three kits", "no kits: the vote card alone", "winners: one row of three at most…", `kitsBesideVote` | the switch, the order, the count rule and the D9 states, on Home's real harness. |
| 2 | `desktop-home.spec.ts` "768: the phone layout in the 480 px column" | at 768 the header, main and BottomNav lie within x 144–624; no top bar. |
| 2 | `e2e/home.spec.ts`, `home-hero.spec.ts`, `home-vote.spec.ts`, `home-signed-in.spec.ts` (untouched) | the 360 screens still pass. |
| 2 | `app-shell.test.tsx` "the 480 px column from 600 px; none on the guest desktop Home" | the classes per route and session. |
| 3 | `desktop-hero.test.tsx` "the phone's 6 s a slide…; the board's dots, 8 px and the shown one 22", "a mouse over it, keyboard focus or the sign-in modal pause it; ← → move it while focused", "off screen or a hidden page pause it; each restarts it 3 s after", "reduced motion: slide 1, no autoplay, no copy…"; `desktop-home.test.tsx` "resized across 1024 px and back…" | fake timers, as `hero.test.tsx`; the observer and `visibilityState` driven (review S2/L1); the window flipped across 1024 px while mounted (review L2). |
| 3 | `desktop-hero.test.tsx` "the Sign up block is outside the track"; e2e "Sign up free never moves" | its box is the same on every slide at 1440 (en, am). |
| 4 | `top-bar.test.tsx` "the dot only while the cached live list has a live drop"; "data-scrolled once the sentinel leaves" | `useLiveDropKnown` cache states; a mocked IntersectionObserver. |
| 4 | e2e "the top bar sticks and gains its background on scroll" | after a scroll the bar's top is 0, its background white and its hairline drawn; at rest transparent. |
| 5 | e2e "sign-in is a centred 480 px modal at 1440; Tab stays inside; Escape closes; back at `/` at the same scroll" and "768: still the sheet" | the dialog box is 480 wide, centred, and not bottom-anchored. Focus cycles inside. After Escape the URL is `/` with scrollY unchanged. At 768 it is bottom-anchored and 420 wide. |
| 5 | `sign-in-dialog` test "lg classes centre it; the bottom sheet's below" | the class contract. |
| 6 | e2e "hover lifts cards and underlines links; every clickable has the pointer cursor" | the computed box-shadow before and after hover; text-decoration on a hovered See all; a scan of every visible `a[href]`, `button` and `[role=button]` at 1440 shows `cursor: pointer`. |
| 7 | e2e "no clock, no bell; Sign up free is the only mint button in view"; `desktop-home.test.tsx` "a guest's buttons are soft…; no live clock" | no `[data-digits]` on the live card and no "Live clock" anywhere (the upcoming cards' start countdowns are the phone's, not a clock), no "Remind me". Every visible link or button has a mint background only on Sign up free (at the top of the page, and at the final card). |
| 8 | `pnpm size` | every route under 300 KB; `/` and the others compared with main's figures (report). |
| 9 | `pnpm verify` | green. |

## Risks
- **Money:** amounts only from the phone's sources (above), and the desktop never formats a literal. Covered by the
  money reviewer and the sections test (the sub-line's rule reused).
- **Live/clock:** the guest live card has no clock and follows lifecycle only (`useLiveCard` unchanged); the starts-in
  boxes use the server offset. The hero reuses the carousel's own timers, a single loop. Covered by the live-clock
  reviewer and the hero tests.
- **Privacy/security:**
  - masks come from `MaskedPhone`;
  - the modal keeps the dialog's trap and Escape, and the URL entry rules (`closeSheet`);
  - no new `href` built from data (the cards' own helpers);
  - the CSS module is a same-origin stylesheet (`style-src 'self'`).
- **a11y:**
  - one nav landmark at `lg` (the BottomNav is hidden by `display: none`);
  - the footer outside `<main>`;
  - 48 px targets;
  - the region and slides as the phone's;
  - checkScreen at every width.
- **Bundle (AC8):**
  - the desktop body is its own chunk, loaded only for a guest at 1024 px and wider;
  - the first load gains `useDesktop` and the lazy boundary (about 0.3 kB);
  - the shared CSS gains a handful of `frame:`/`lg:` utilities;
  - a lazy chunk that imports modules other routes load can regroup their chunks (memory). Measured against main's
    build before review.
- **First paint:** the phone skeleton until the session settles (D19), then the desktop chunk; on a fast local load
  that is one short step.

## Out of scope
- The signed-in desktop Home and every other page's desktop design (the 480 px column only).
- The bell, the guest clock, `GET /v1/home`, request 028.
- Backlog rows left (the lead's list): `addKits` shared helper (it would edit the 360 specs AC2 keeps untouched),
  `LiveDot` → CSS blink (`hero/loop.ts` is untouched), `ShellAccount`, the Drops dot's staleness, `LazyPart`'s move,
  launch-mode `Display`, ring and radius tokens.
- A smoke step at a desktop width (nothing new is read).

## Sub-tasks
None. One task (the spec; the speed-up rule allows screen tasks up to ~4 h). If it runs past ~4 h, the lead's split
line is F93a (frame: tokens, column, top bar, modal, cursor) and F93b (the desktop body).
