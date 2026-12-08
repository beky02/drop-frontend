# F98 plan — desktop loading states

**Auto-approved** (`/task F98 auto`, chain mode: the task merges itself into local main when green; never pushed).

## Understanding
At 1024 px and wider, the four desktop pages (the guest Home, the signed-in Home, All drops, the drop page) must look
like their desktop selves from the first paint until the content is in. Today the exported HTML is the phone's: the
shell already drops the 480 px column and the BottomNav by CSS (`lg:`, F94), but the page body is the phone skeleton
(Home, the drop page) or a blank area (All drops), the top bar is a blank 76 px, and after hydration the Homes and the
drop page show a blank holding while their desktop chunk loads. F98 draws grey, desktop-shaped skeletons (each the
blocks of its page's desktop board, at the same sizes) in all four moments: the exported HTML (CSS decides: `hidden
lg:block` beside the phone's `lg:hidden`), the session settling (a neutral top bar), the desktop chunk loading (the
lazy boundaries' holding) and the data loading (the desktop pages draw the same shapes in the same places, with the
slow note after `useSlow`'s 3 s). Below 1024 px nothing changes. No read, timing, API or money change.

## Doc conflicts and decisions
No doc conflict and nothing for the owner: no new copy (the slow note is `states.loadingSlow`, as the phone's). The
calls below are design and technical details (the PM's, by the owner's 5 and 7 Dec rule):

- **D1 — one skeleton component per page, used in every moment.** `GuestHomeSkeleton`, `SignedInHomeSkeleton`,
  `DropsSkeleton`, `DetailSkeleton`, and the shell's `BarSkeleton`. The exported HTML, the hydration render and the
  lazy boundary's holding draw the same component. The desktop pages draw the same parts while their reads are out:
  the hero's slides, the greeting, Next up's wide card, a section's card row, All drops' sidebar and main column. So no
  block moves between moments.
- **D2 — CSS decides the first paint** (the spec's Decided section). Before `useDesktop()` is known (the exported HTML,
  the hydration render), each page renders its phone loading with `lg:hidden` and its desktop skeleton with
  `hidden lg:block`. JS then mounts only the desktop path. After a desktop chunk failed on this visit
  (`useDesktopFailed`, F94 D19), the phone at every width with no desktop skeleton, as today.
- **D3 — the skeletons live in the routes' first load, small.** They must be in the exported HTML, so they can't sit in
  the desktop chunks: `features/home/desktop/home-skeletons.tsx`, `features/drops/desktop/drops-skeleton.tsx`,
  `features/drop/desktop/detail-skeleton.tsx` and `shell/desktop/bar-skeleton.tsx`. Each has its own small CSS module
  of sizes, plus the existing `bg-line`/`bg-line-soft`/`motion-safe:animate-pulse` utilities, so no new utility lands in
  every route's stylesheet. No inline style (the CSP). The desktop chunks import the same parts, so the code exists once.
- **D4 — the shapes mirror each board** (the spec's scope 2), with sizes taken from the desktop pages' CSS modules and
  measured on the running pages at 1440 and 1024 px. Same widths, heights, gaps and the `wrap` (1,200 px, 48 px margins
  under 1280). Cards are white (`--e-card` shadow, the card radius) holding grey blocks, as the kit's G1 card. Grey is
  `bg-line` for wells and `bg-line-soft` for bars. They pulse only under `motion-safe` (no shimmer under reduced motion).
- **D5 — the neutral top bar.** `BarSkeleton` is 76 px (the bar's), with the DROP logo, four grey pills where the nav
  goes, and two grey pills on the right. It's hairlined as the bar would be (`lined`). It replaces the shell's blank
  `BAR_HOLD` (in the exported HTML, `hidden lg:block`), the chrome boundary's holding, and the real bar's unsettled state
  (today the guest nav with nothing on the right). The guest's or signed-in bar then replaces it at the same height,
  with the logo in the same place.
- **D6 — while the session settles, Home shows the guest Home's shape.** The exported HTML can't know who visits, and
  the desktop version is mostly visited by guests on the web. A signed-in player's skeleton then becomes theirs
  (greeting, wide card) once the session settles. It is all grey shapes, so no guest copy is shown to a player.
- **D7 — the data-loading moment keeps the real content that's already there.** The guest hero's Sign up block (no
  read) stays real while the slides' reads are out. Its skeleton in the first two moments is drawn at the same place
  and size, so it swaps without moving. All drops keeps its real title, sidebar's third card (Your drops / Looking is
  free) and the LIVE pill.
- **D8 — the slow note moves nothing.** It sits at the right end of the first heading row, where "See all", the date or
  the LIVE pill go:
  - Home: the first card row's head;
  - All drops: the main column's first heading;
  - the drop page: the breadcrumb row.

  It appears after `useSlow`'s 3 s of the loading the page waits on (the lists, the drop's read), or 3 s of a chunk
  holding. It's a desktop-only addition on the drop page, whose phone has none. The phone stays unchanged (AC4).
- **D9 — accessibility as the phone's.** Each loading region has `aria-busy="true"` on its shapes (all `aria-hidden`).
  A `role="status"` line beside them is mounted empty and filled with the slow note, so screen readers announce it
  politely (States G1's pattern). The phone has no "Loading" string. A new one would be new copy, so the polite
  announcement is the phone's, the slow note. Only one copy is visible at a width (the other is `display: none`), so
  only one region is read. The desktop skeleton of All drops keeps the page's h1 ("Drops", static copy). The Homes' and
  the drop page's skeletons keep the existing sr-only h1 (`navHome`, `detail.title`).
- **D10 — Next up's place is held.** `NextUp` gets an optional `placeholder` node, drawn while its reads are out. Only the
  desktop passes `WideCardSkeleton`, so the phone is unchanged. Today it draws nothing, then the 232 px card pushes the
  page down.
- **D11 — backlog rows taken at this gate** (the lead's scope):
  - F94 D7 (Drops' desktop skeletons shorter than the cards, no sidebar skeleton);
  - F97 Q2 (the greeting's hold stays forever after a failed `/me`: the greeting skeleton goes when `/me` failed);
  - F97 Q3 (the unused `"guests"` branch in `desktop-pages.ts`): **not taken** while building (kept lean at the
    owner's "be quick"); it stays in the backlog;
  - F97 Q4 (`phoneSignedIn` extracted in `home-screen.tsx`).
- **D12 — the spec's Notes say M; the lead sizes it L (~3 h).** There's no split: the owner splits screen tasks only
  past ~4 h.
- **Assumptions:**
  - `useSlow` (features/home/use-slow.ts) is the "usual delay";
  - the e2e can hold a lazy chunk by holding every `/_next/static/chunks/*.js` not in the page's HTML;
  - with `holdRequests(page, "")` every fetch is held, so the mock session can't settle: the neutral bar's moment.

## Design
No contract operation, query, MSW handler or fixture changes. No money, no idempotency key, no live field. Per page:

- **Shell** (`app-shell.tsx`): `chrome ? (desktop ? <LazyDesktopBar> : <div hidden lg:block><BarSkeleton/></div>)`. The
  chrome boundary's holding becomes `<BarSkeleton lined/>`, and `DesktopTopBar` returns `<BarSkeleton lined/>` until the
  session settles.
- **Home** (`home-screen.tsx`):
  - session not settled: the phone `<main>` (`lg:hidden`, `Pending`), plus `GuestHomeSkeleton` (`hidden lg:block`),
    unless a desktop chunk failed;
  - desktop guest: the lazy boundary's holding is `GuestHomeSkeleton`;
  - desktop signed in: the holding is `SignedInHomeSkeleton`;
  - in the chunks:
    - the hero's `Waiting` draws `HeroSlidesSkeleton` (blank today) and the real Sign up block;
    - `DesktopGreeting` draws `GreetingSkeleton` while `/me` is out, and nothing once it failed (F97 Q2);
    - `NextUp` draws `WideCardSkeleton` while its reads are out;
    - `DesktopDrops` (pending) draws `CardRowSkeleton`: the head's place, three cards at the HomeCard's height, and the
      slow note in the head row. Today it draws three short G1 cards with no head and the note pushing them.
- **All drops** (`drops-screen.tsx`):
  - `DropsLoading` (the Suspense fallback, the exported HTML) and `Layouts` (`!desktop`) draw `DropsSkeleton`
    (`hidden lg:block`) instead of the blank `DESKTOP_HOLD`;
  - the lazy boundary's holding is `DropsSkeleton`;
  - in the chunk, while `view.ready === null`, `Sidebar` draws `SidebarSkeleton`'s filter and trust cards (then its real
    third card), and `Body` draws `MainSkeleton` (the heading row with the slow note, two big cards, 4 tiles or 3 under
    1200 px), replacing `Loading`.
- **The drop page** (`drop-detail.tsx`):
  - `DetailLoading` (the route's Suspense fallback, the id resolving, the read out) draws the phone page (`lg:hidden`)
    and `DetailSkeleton` (`hidden lg:block`). `DropDetailScreen` passes `useSlow(pending)`;
  - `Detail`'s `!desktop` path and the lazy holding draw `DetailSkeleton` instead of `DESKTOP_HOLD`;
  - `DetailSkeleton`: the breadcrumb bar; the 680 px column with the gallery card (440 px stage, a row of four 88 px
    thumbnails) and the About card (heading bar, three lines, four spec tiles); the panel card (title, "Prize worth"
    and price bars, the when box with four time boxes, three cost tiles, the 62 px button).
- i18n: no new key. `states.loadingSlow` (en/am) for the note. The h1s use existing keys.

## Screens and states
All at 1440 × 900 and 1024 × 800, in en and am, each ending in `checkScreen()` (`e2e/desktop-loading.spec.ts`):

| Page | State (moment) | How the test reaches it | Screenshot |
|---|---|---|---|
| guest Home `/` | settling: neutral bar + guest skeleton | every fetch held (`holdRequests(page, "")`) | `desktop-loading-home-settling-<w>-<l>` |
| guest Home | chunk loading | guest; lazy chunks held | `desktop-loading-home-chunk-<w>-<l>` |
| guest Home | data loading (+ slow note) | guest; the drops reads held; clock past 3 s | `desktop-loading-home-data-<w>-<l>` |
| signed-in Home `/` | chunk loading | signed in; lazy chunks held after settle | `desktop-loading-signed-chunk-<w>-<l>` |
| signed-in Home | data loading (+ slow note) | signed in; `/drops` and `/me` reads held | `desktop-loading-signed-data-<w>-<l>` |
| All drops `/drops/` | settling / first paint | every fetch held | `desktop-loading-drops-settling-<w>-<l>` |
| All drops | chunk loading | lazy chunks held | `desktop-loading-drops-chunk-<w>-<l>` |
| All drops | data loading (+ slow note) | the drops reads held | `desktop-loading-drops-data-<w>-<l>` |
| drop page `/drop/?code=` | settling / first paint | every fetch held | `desktop-loading-drop-settling-<w>-<l>` |
| drop page | data loading (+ slow note) | the drop's read held | `desktop-loading-drop-data-<w>-<l>` |
| drop page | chunk loading | lazy chunks held | `desktop-loading-drop-chunk-<w>-<l>` |
| any | JS held back (AC2) | `javaScriptEnabled: false`, 1440 | `desktop-loading-nojs-<page>-1440-en` |
| any | 768 and 360 unchanged (AC4) | the existing screens untouched (diff of `e2e/screenshots` names; existing specs green) | — |

## Files
- `apps/miniapp/src/shell/desktop/bar-skeleton.tsx` (new): `BarSkeleton`, the neutral 76 px bar.
- `apps/miniapp/src/shell/desktop/skeleton.module.css` (new): the bar skeleton's sizes, the shared `wrap`, shapes and
  the slow note.
- `apps/miniapp/src/shell/desktop/skeleton-parts.tsx` (new): the shared shape classes and `SlowNote`.
- `apps/miniapp/src/shell/use-desktop.ts`: `useDesktopLoading()`: draw the CSS copy only while the width is unknown
  or on desktop, so a phone's DOM keeps one loading view.
- `apps/miniapp/src/shell/app-shell.tsx`: `BAR_HOLD` → `BarSkeleton` from 1024 px before the width is known.
- `apps/miniapp/src/shell/desktop/desktop-chrome-lazy.tsx`: the holding → `BarSkeleton`.
- `apps/miniapp/src/shell/desktop/top-bar.tsx`: unsettled → `BarSkeleton`.
- `apps/miniapp/src/features/home/desktop/home-skeletons.tsx` (new) + `skeleton.module.css` (new): the two Home
  skeletons and their parts.
- `apps/miniapp/src/features/home/home-screen.tsx`: the unsettled branch with both shapes; `phoneSignedIn` (F97 Q4).
- `apps/miniapp/src/features/home/desktop/desktop-home-lazy.tsx`, `desktop-signed-in-lazy.tsx`: the holdings.
- `apps/miniapp/src/features/home/desktop/desktop-hero.tsx`: `Waiting` draws the slides' skeleton.
- `apps/miniapp/src/features/home/desktop/desktop-sections.tsx`: `DesktopDrops` pending → `CardRowSkeleton`.
- `apps/miniapp/src/features/home/desktop/desktop-signed-in.tsx`: the greeting skeleton; nothing after a failed `/me`;
  Next up's pending card.
- `apps/miniapp/src/features/home/desktop/desktop.module.css`: drop `.placeholder` and `.greetHold`.
- `apps/miniapp/src/features/home/next-up/next-up.tsx`: the optional `placeholder` node.
- `apps/miniapp/src/features/drops/desktop/drops-skeleton.tsx` (new) + `skeleton.module.css` (new).
- `apps/miniapp/src/features/drops/drops-screen.tsx`: `DESKTOP_HOLD` → `DropsSkeleton`.
- `apps/miniapp/src/features/drops/desktop/desktop-drops.tsx`, `sidebar.tsx`, `desktop.module.css`: the loading parts.
- `apps/miniapp/src/features/drop/desktop/detail-skeleton.tsx` (new) + `skeleton.module.css` (new).
- `apps/miniapp/src/features/drop/drop-detail.tsx`: `DetailLoading`, `DESKTOP_HOLD` → `DetailSkeleton`; the slow note.
- `apps/miniapp/src/shell/desktop/skeletons.test.tsx` (new): one file for the skeletons, the bar and
  `useDesktopLoading` (instead of a test beside each).
- `e2e/desktop-loading.spec.ts` (new): every screen above, AC2, AC3.
- `docs/tasks/F98/plan.md`, `report.md`.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/desktop-loading.spec.ts` › "<page> <moment> at <w> in <l>" | each moment held, the desktop skeleton visible (and the phone loading hidden), `checkScreen()` at the width |
| 1 | unit: `shell/desktop/skeletons.test.tsx` (16 tests) | per skeleton: region `aria-busy`, shapes hidden, one empty `role=status` outside the busy region filled with the slow note after `SLOW_MS` or by `slow`; motion-safe pulse; the bar skeleton aria-hidden with the logo; `useDesktopLoading` true at 1440, false at 360 and after a failed chunk |
| 1 | `desktop-loading.spec.ts` › "<page> settling …" | the neutral bar visible and the real bar absent while the session can't settle |
| 2 | `desktop-loading.spec.ts` › "JS held back: <page> at 1440 has no BottomNav, no 480 px column, the desktop skeleton" | Home, All drops and the drop page with `javaScriptEnabled: false`: the BottomNav and the phone loading not visible, no visible element 480 px wide at the column's place, the desktop skeleton visible |
| 3 | `desktop-loading.spec.ts` › "no jump: <page> at <w>" | All drops and the drop page: the skeleton's title/crumb, sidebar/gallery, panel and first card boxes, then the content's, within 4 px |
| 4 | existing phone/tablet specs (`drops.spec.ts`, `home*.spec.ts`, `detail.spec.ts`, `desktop-*.spec.ts` 768) unchanged and green; unit tests keep the phone markup | the phone's loading markup is the same, with only `lg:hidden` added |
| 5 | `pnpm size` | every route < 300 kB; figures in report.md |
| 6 | `pnpm verify` | green |

## Risks
- **Bundle (AC5):** the skeleton markup and CSS land in the first load of `/`, `/drops` and `/drop` (and the bar in
  every desktop page's). `/drops` has 5.6 kB left. The markup is kept to a few dozen divs per page, with CSS-module
  classes (short hashed names) and no new global utilities. Measured after the first page; if a route can't fit, stop
  and tell the PM.
- **Chunk regrouping:** a first-load module shared with a lazy chunk can pull code across. The skeleton modules import
  only `useT` and the kit's nothing; check the size after each page.
- **Hydration:** the first client render must match the exported HTML. Both copies come from the same branch
  (`desktop === false`), and `useSlow` starts false.
- **No jump:** shapes from the same numbers as the real CSS; measured and asserted (AC3).
- **a11y:** one visible region per width; shapes `aria-hidden`; `checkScreen()` runs axe on every screen.
- **Money, live, privacy:** untouched (no amounts, no reads, no phone numbers in skeletons).

## Out of scope
- the error and offline states at desktop width;
- pages without a desktop design;
- any timing change (e.g. starting a desktop chunk before the drop's read answers);
- F95 D9 (the gap above the footer); F94 L4 (the Drops dot); F93 P3, F95 Q3 (moving code into lazy chunks), unless a
  route runs out of bytes.

## Sub-tasks
None (D12).
