# F102 plan — desktop code off the phone's first load

Mode: auto, lane A (chain). **Approved by the PM on 9 Dec 2026: A + C** (the PM's technical call, recorded in the spec's
Decided section). AC1 is amended to: every route lighter, none grows; `/` and `/drop` by at least 1.7 kB, `/drops` by
at least 4 kB. AC2 stands.

The project-lead scope step was skipped. In lane mode the PM owns the board, and the spec already names the size (S–M)
and the panel: spec-verifier, quality-reviewer and perf-budget.

## Understanding
Since F93 every desktop page has made every route's first load heavier, phones included. `/drops`, `/` and `/drop` sit
at 298.68, 298.43 and 296.99 of the 300 kB gate, and F103 would push them over.

The task: phones stop downloading desktop-only code. Nothing changes on screen at any width. F98's CSS-first desktop
paint stays: at 1024 px and wider the exported HTML draws the neutral bar and each page's skeleton before any JS runs.
The task ends with per-route sizes before and after, unchanged screens, and an e2e proof that a 360 px load fetches no
desktop-only chunk.

## Measurements (9 Dec 2026, live build of main `3ec83970`)
Method: gzip size of each route's HTML plus every script, stylesheet and preloaded font it links. That is what
`pnpm size` reads (`scripts/first-load.mjs`); the figures match size-limit's to 0.01 kB. Builds take about 15 s, so each
idea below was a real build.

**Where the desktop bytes are, on every route:**
- **Shared CSS, about 3.15 kB of desktop CSS on every route.** Turbopack's default `experimental.cssChunking: true`
  merged six desktop CSS modules into the one stylesheet every route loads (`338z…css`, 3.90 kB gz; only about 0.75 kB
  of it is the Inter `@font-face` rules). Each module's share:

  | CSS module | kB |
  |---|---|
  | the shell's bar skeleton | 0.23 |
  | Home's skeleton | 0.53 |
  | All drops' skeleton | 0.39 |
  | the drop page's skeleton | 0.33 |
  | Winners' skeleton | 0.24 |
  | **Winners' lazy desktop page** (F100's report, Gaps) | **0.98** |

  So `/me` downloads all four page skeletons and the Winners desktop page.
- **Shell JS, about 1.2 kB.** Each module's own gzip size:

  | Shell module | kB |
  |---|---|
  | `desktop-pages.ts` (list, failure store) | 0.53 |
  | `BarSkeleton` and its class map | 0.33 + 0.15 |
  | `DropLogo` (used only by the bar skeleton in the first load) | 0.41 |
  | `skeleton-parts.tsx` | 0.43 |

  `skeleton-parts.tsx` is a client module. The bar imports `SHAPE` from it, which also brings `SlowNote`, `useSlow`
  and `useT` into every route.
- **Per route (the page's own first load):** its skeleton component and class map (`/drops` 0.96, `/` 1.14, `/drop`
  about 0.7). Also its skeleton markup in the exported HTML: `/drops` 0.45 and `/` 0.31 for the page, plus 0.26 for the
  bar.
- **Tailwind:** no utility in the global sheet is used only by desktop files (checked class by class). The desktop pages
  style through CSS modules.
- **Copy:** each desktop chunk already brings its own messages. The only desktop-only keys in page payloads are small:
  `drops.your*` about 0.12, and the `desk` subtrees of Winners and of lane B's three help pages.

**Ceiling: every desktop byte removed from first loads** (throwaway stub: no chrome, skeletons or desktop branches):

| Route | kB |
|---|---|
| `/drops` | −8.15 |
| `/` | −7.08 |
| `/drop` | −4.65 |
| every other route | about −4.4 |

That stub also drops F98's first paint. On `/drop`, F98's own first-paint pieces cost about 1.3 kB:
- the bar and page skeleton markup in the HTML: 0.71;
- their CSS: 0.56 as a share of a merged file, or about 1.0 as separate files.

**What can be had with F98 unchanged** (prototype A below, built and measured):

| Route | Before | After | Δ | Ceiling Δ |
|---|---|---|---|---|
| `/drops` | 298.68 | 296.84 | −1.83 | −8.15 |
| `/` | 298.43 | 296.69 | −1.75 | −7.08 |
| `/drop` | 296.99 | 294.97 | −2.02 | −4.65 |
| `/drop/live` | 294.47 | 291.66 | −2.81 | −4.39 |
| `/me` | 291.98 | 289.17 | −2.81 | −4.39 |
| `/winners` | 284.65 | 282.63 | −2.02 | −5.66 |
| every other route | | | −2.48 to −2.81 | |

No route grows. The other ideas tried:
- **cssChunking `graph`:** default tuning gave −1.5, and `/winners` grew +0.15. With `requestCost` 6000 the skeletons
  merged back. 1000 and 3000 gave the same grouping as A.
- **Server-rendered bar skeleton:** estimated −0.15 on desktop routes, because the element's RSC payload replaces its JS.
- **Server-rendered page skeletons:** estimated −0.3 to −0.6 each, for the same reason.
- **Removing the bar skeleton outright** (breaks F98): −0.7 on the targets.

## Doc conflicts and decisions
- **C1 (settled by the PM, 9 Dec: A + C, AC1 amended, not B): AC1 couldn't hold with AC2.** AC1 wants at least 4 kB off each of `/`, `/drops` and
  `/drop`. AC2 wants F98's first paint and loading checks unchanged.
  - Even the ceiling (every desktop byte gone, F98's first paint included) only gives `/drop` −4.65.
  - With F98 kept, the measured best is −1.75 / −1.83 / −2.02. Every other route gets −2.0 to −2.8, none grows, and
    from now on a desktop page's CSS stays on its own route.
  - The options:
    - **A (recommended):** ship the above, and amend AC1 to "every route lighter, the three by ≥ 1.7 kB".
    - **B:** also lighten F98's first paint (a plain 76 px band for the bar; the big skeletons only from the lazy part).
      The spec's Scope allows it, but it changes F98's loading screens and their tests. F98 was the owner's request, so
      this is the owner's call.
    - **C:** also trim `/drops`' payload. It carries Home's whole namespace in both languages (3.75 kB gz) for about 8
      keys. `only(home, …)` would take about 2.5–3 kB more off `/drops` (an estimate, not measured). That's a phone
      trim, outside the spec as written.
- **D0 (the PM, 9 Dec):** `apps/miniapp/next.config.ts`, `apps/miniapp/src/lib/page-messages.ts` and
  `e2e/desktop-off-phone.spec.ts` join `owns` (the spec's frontmatter says so). With next.config in the diff,
  security-reviewer joins the panel.
- **D1:** next.config.ts was outside `owns`. The CSS fix is one key there, `experimental.cssChunking`, a lane-A technical
  call. F101 (lane B) doesn't touch next.config.ts. `scripts/check-static-export.mjs` only refuses rewrites, redirects
  and headers, so `experimental` is allowed.
- **D2:** "desktop-only chunk" (AC3) means two things:
  - a JS chunk only a desktop lazy boundary loads;
  - the CSS of a desktop page's lazy part.

  The skeleton CSS that F98's first paint needs stays in the route's first load: Scope 3, "a small CSS-only skeleton in
  the HTML where F98 needs it". A phone on `/drops` still downloads the bar's and All drops' skeleton CSS (about
  0.6 kB), and no other route's.
- **D3:** no lane B file changes. `features/how`, `features/fairness` and `features/help` import only `InfoSwitch` and
  their `*-lazy.tsx` wrappers, which put nothing desktop in a phone's first load apart from `desktop-pages.ts` (needed).

## Design (option A)
1. **CSS chunking (next.config.ts):** `experimental: { cssChunking: { type: "graph", requestCost: 1000 } }`.
   - Turbopack's cost-based grouping, with a low request cost, gives each route only the CSS it imports. The other
     routes' skeleton CSS and Winners' lazy desktop CSS leave every first load.
   - The Inter font CSS, the global Tailwind sheet and the shell's skeleton parts stay shared. A desktop page's skeleton
     stays on its route.
   - Cost: one or two more stylesheet requests per route (four on a desktop route: font, shell skeleton, global, page
     skeleton), fetched in parallel. The comment in next.config says why, with the figures.
2. **Shell split (`shell/desktop/skeleton-shapes.ts`, new, not a client module):**
   - The shape class strings (`SHAPE`, `WELL`, `CARD`, `WRAP`, `PAGE`) move here from `skeleton-parts.tsx`.
     `skeleton-parts.tsx` keeps `SlowNote`, re-exporting the shapes so the page skeletons' imports don't change.
   - `bar-skeleton.tsx` imports from `skeleton-shapes.ts`, so the shell's first load no longer carries `SlowNote`,
     `useSlow` and `useT` (−0.17 on every route without a page skeleton).
3. **AC3 e2e (`e2e/desktop-off-phone.spec.ts`, new):**
   - At 1440 × 900, load each desktop page and collect what the desktop parts bring:
     - the JS chunks that carry a desktop mark (`data-desktop-bar`, `-home`, `-drops`, `-detail`, `-winners`, and the
       help pages' `data-desktop-info` if present: checked at implementation);
     - the CSS-module class names those chunks map (`e.v({…:"xxxxxx_name"})`), less any class map that a first-load
       chunk carries.
   - At 360 × 800 on the same pages, plus `/me`:
     - no fetched JS chunk carries a desktop mark;
     - no fetched stylesheet contains any of those class names. That also catches a desktop page's CSS merged into a
       shared stylesheet, the F100 case.
   - On the static (mock) build, as the other specs.
4. **C, `/drops`' Home copy (`lib/page-messages.ts`):** `drops: { drops, dropCard, home: only(home, DROPS_HOME) }` instead
   of Home's whole namespace, as `/drop` picks `join` and `detail`.
   - Keys: every Home key a file reachable from `app/drops/page.tsx` reads. That covers static imports and the desktop
     chunk's `import()`, and was traced by a script over the import graph. No dynamic keys were found.
   - The keys: `backLive`, `bidding`, `howT` (the desktop sidebar), `joinFree`, `kits` (`kits.tag`, `kits.item`),
     `liveClock`, `liveNow`, `mEnded`, `mIn`, `seeAll`, `wonFor`, `youreIn`, `yours`.
   - A few are reached only through imports whose component `/drops` never renders (`yours`, `seeAll`). They stay in
     the list: harmless, and safer than a missing line.
   - The strict mounts catch a missing key: `drops-screen.test.tsx` and `desktop-drops.test.tsx` use
     `PAGE_MESSAGES.drops`, and a missing message throws. So does `e2e/messages.spec.ts` (MISSING_MESSAGE on every
     route, en and am).
   - The desktop chunk can't add Home keys later (the merge keeps the page's namespace whole), so `howT` and `wonFor`
     must be in the list. They are.
5. **Unchanged:**
   - every component's markup, the CSS modules' rules, F98's skeletons and the lazy boundaries;
   - `features/*` files, apart from imports if the split needs them (it doesn't: the re-export keeps them).

## Screens and states
No visual change is intended. Proof: the existing screen specs pass unchanged, and their screenshots are compared before
and after.

| Spec | What it covers | Width |
|---|---|---|
| `desktop-loading.spec.ts` | F98: settling, chunk and data moments; JS-off paint; no jump | 1440, 1024 |
| `desktop-home.spec.ts`, `desktop-home-signed-in.spec.ts`, `desktop-drops.spec.ts`, `desktop-detail.spec.ts` | the desktop pages | 1440, 1024 |
| `home.spec.ts`, `drops.spec.ts` and the drop page's phone spec | phone Home, Drops and drop | 360 |

Before/after check: the cascade can change when CSS files are split. For each of these PNGs, a pixel diff of the
`e2e/screenshots/` output before and after (raw RGBA via sharp; ImageMagick isn't installed):
- `desktop-loading-*`;
- `desk-*-1440`;
- the phone Home, Drops and drop at 360, in am and en.

## Files
- `apps/miniapp/next.config.ts`: `experimental.cssChunking` with the reason (D1; added to owns by the PM, 9 Dec).
- `apps/miniapp/src/shell/desktop/skeleton-shapes.ts` (new): the shape class strings.
- `apps/miniapp/src/shell/desktop/skeleton-parts.tsx`: keeps only `SlowNote` (no re-export since review Q6).
- `apps/miniapp/src/shell/desktop/bar-skeleton.tsx`: imports from `skeleton-shapes`.
- `apps/miniapp/src/features/{home,drops,drop,winners}/desktop/*skeleton*.tsx`, `desktop-winners.tsx`: import the shapes from
  `skeleton-shapes`, `SlowNote` from `skeleton-parts` (review Q6: Winners' first load no longer carries the note).
- `apps/miniapp/src/lib/page-messages.ts`: `/drops` gets only the Home keys it reads (C).
- `e2e/desktop-off-phone.spec.ts` (new): AC3.
- `docs/tasks/F102/{plan,report}.md`, `spec.md` (status).

## Acceptance criteria → tests

| AC | Test | How it proves it |
|---|---|---|
| 1 (amended) | `pnpm size` on the live build, plus the per-route table in report.md | Before/after per route; no route grows; `/` and `/drop` ≥ 1.7 kB lighter, `/drops` ≥ 4 kB. |
| 1 (C, copy) | `drops-screen.test.tsx`, `desktop-drops.test.tsx` (strict `PAGE_MESSAGES.drops`), `e2e/messages.spec.ts` › `/drops/` in en and am | A Home key `/drops` reads but the list leaves out fails them. Proven by dropping `howT` from the list: the desktop test must throw. |
| 2 | `desktop-loading.spec.ts`, `desktop-home*.spec.ts`, `desktop-drops.spec.ts`, `desktop-detail.spec.ts`, `home.spec.ts`, `drops.spec.ts`, the drop page's phone spec | Pass unchanged; pixel diff of their screenshots before/after = 0 (or explained). |
| 3 | `desktop-off-phone.spec.ts` › "360 px: <path> fetches no desktop chunk and no desktop CSS" (one per page), "every desktop page is opened here, at 1440 px and at 360 px" (against `DESKTOP_PAGES`), and the no-empty checks in `beforeAll` (each mark from the app's code found in a 1440 px chunk; review Q2, Q4) | Network bodies checked at 360. Proven by running it on main's build, where Winners' CSS sits in the shared file: it must fail there. |
| 4 | `pnpm check-changed`, `pnpm vitest run` on the touched tests (`skeletons.test.tsx`), `pnpm build:mock`, the e2e above, `pnpm size` | The task gate. |

## Risks
- **CSS order:** splitting files can change the cascade between a module and the utilities.
  - The skeleton modules use `:where()` for their base rules, so either order resolves the same.
  - The screen pixel diffs above check it. The phone screens too: the font CSS and the global sheet move to their own
    files.
- **Requests:** about 1–2 more CSS requests per route, in parallel over HTTP/2. On 3G the bytes saved (2–2.8 kB) outweigh
  them.
- **Turbopack regrouping** (memory: route-gate lessons). Every route was measured, not just the targets.
- **Bundle:** perf-budget reviews the figures.
- **Money, live, privacy:** not touched.

## Out of scope
- Raising the gate (the owner's).
- Any visual or copy change, including B.
- Phone payload trims beyond C (e.g. `/`'s whole `drops` namespace): a follow-up with figures.
- Server-rendered skeletons: about −0.15 to −0.6 each for a bigger change to Providers and four screens. Left as a
  follow-up with its figures.
- lane B's help-page `desk` payloads.

## Sub-tasks
None: S, about 5 files.
