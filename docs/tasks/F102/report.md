# F102 report — desktop code off the phone's first load

## Review brief
- **What:** phones stop downloading desktop CSS they don't draw, and `/drops` stops carrying Home's whole copy. No
  markup, rule or copy changes.
  - **CSS** (`apps/miniapp/next.config.ts`): `experimental.cssChunking: { type: "graph", requestCost: 1000 }`. The
    default merged every desktop skeleton and Winners' lazy desktop stylesheet into the file every route loads (about
    3.15 kB gz). Now each route loads only the CSS it imports.
  - **Shell** (`shell/desktop/skeleton-shapes.ts`, new; `skeleton-parts.tsx`, `bar-skeleton.tsx`, and each page
    skeleton's import): the shape class strings move into a plain module. The bar skeleton, which is in every route's
    first load, and Winners' skeleton no longer pull in `SlowNote`, `useSlow` and `useT`.
  - **Copy** (`lib/page-messages.ts`): `/drops` gets `only(home, …)` with the 13 Home keys its phone and desktop code
    read, found by a script over the import graph.
  - **AC3** (`e2e/desktop-off-phone.spec.ts`, new): at 360 px each desktop page and `/me` fetch no desktop part's
    script and no stylesheet with desktop CSS the page doesn't draw. It fails on main, where Winners' desktop CSS and
    every page skeleton sit in the shared file.
- **Risk:** the CSS cascade after the split. Answered by the area e2e and a pixel diff of every screenshot before and
  after. A Home key missing on `/drops`: answered by the strict test mounts and `messages.spec`, both proven red.
- **Decisions:** the PM's, 9 Dec. A + C; AC1 amended to "every route lighter; `/` and `/drop` ≥ 1.7 kB, `/drops`
  ≥ 4 kB"; not B (F98's first paint stays).
- **Not done:** server-rendered skeletons (small gain, bigger change); `/`'s whole `drops` namespace (follow-up).

## Automated gate
The task gate is the owner's small one (9 Dec 2026). The figures were measured against main `3ec83970`. Since then, main has gained only `38fa3d4b` (contract request 029, one docs line). It is merged into the branch, and no code changed.

| Check | Result | Command / detail |
|---|---|---|
| Lint + typecheck on changed files | PASS | `pnpm check-changed`: 0 errors (10 warnings, all in files F102 doesn't touch). ESLint on `e2e/desktop-off-phone.spec.ts` is clean, and Prettier passes on every touched file. |
| Touched Vitest files | PASS | `pnpm vitest run src/shell/desktop/skeletons.test.tsx src/shell/app-shell.test.tsx src/features/drops/drops-screen.test.tsx src/features/drops/desktop/desktop-drops.test.tsx`: 4 files, 104 tests. After the review fixes, with the Home, drop and Winners desktop tests too: 9 files, 179 tests. |
| Build | PASS | `pnpm build:mock` for the e2e. `pnpm build` (live) for size: static export OK, api mode (live) OK. |
| e2e, area plus the copy check | PASS | `pnpm exec playwright test <the files below> --project=static --workers=6`: **447 passed, 0 failed, 0 flaky** (2.9 min). After the review fixes, the same files on a fresh mock build: **446 passed, 1 flaky** (3.2 min; the flake is under Gaps). |
| `pnpm size` (live build) | PASS | All 33 routes under 300 kB, re-run after the review fixes. Largest: `/` at 296.66. |

The e2e files, by group:
- AC3: `desktop-off-phone` (10).
- The desktop pages: `desktop-loading`, `desktop-home`, `desktop-home-signed-in`, `desktop-drops`, `desktop-detail`,
  `desktop-winners`.
- The phone pages: `home`, `drops`, `detail-mix`, `detail`.
- `messages`: every route's copy in en and am. It catches a Home key missing on `/drops`.

Before the change, on main's mock build, the same files minus the two new ones: 369 passed.

**Per-route first load, kB gzipped** (`pnpm size`'s method, `scripts/first-load.mjs`). Main `3ec83970` against F102,
both live builds:

| Route | Main | F102 | Δ |
|---|---|---|---|
| `/drops` | 298.68 | 293.89 | -4.79 |
| `/` | 298.43 | 296.66 | -1.77 |
| `/drop` | 296.99 | 294.95 | -2.05 |
| `/drop/live` | 294.47 | 291.70 | -2.77 |
| `/drop/wait` | 293.17 | 290.42 | -2.76 |
| `/me` | 291.98 | 289.22 | -2.77 |
| `/drop/result` | 290.52 | 287.77 | -2.74 |
| `/practice/live` | 288.80 | 286.03 | -2.77 |
| `/drop/joined` | 288.40 | 285.64 | -2.76 |
| `/drop/bids` | 287.20 | 284.44 | -2.77 |
| `/me/drops` | 286.99 | 284.22 | -2.77 |
| `/winners` | 284.65 | 282.48 | -2.17 |
| `/legal/terms` | 284.59 | 282.07 | -2.52 |
| `/claim` | 283.47 | 280.70 | -2.77 |
| `/claim/status` | 282.36 | 279.60 | -2.77 |
| `/help` | 282.11 | 279.34 | -2.76 |
| `/legal/privacy` | 281.86 | 279.42 | -2.44 |
| `/me/notifications` | 280.70 | 277.93 | -2.77 |
| `/claim/called` | 280.63 | 277.86 | -2.77 |
| `/me/transactions` | 280.36 | 277.59 | -2.77 |
| `/how-it-works` | 279.78 | 277.01 | -2.77 |
| `/me/wallet` | 279.60 | 276.84 | -2.76 |
| `/me/limits` | 279.30 | 276.53 | -2.77 |
| `/practice` | 278.24 | 275.47 | -2.77 |
| `/practice/quiz` | 278.22 | 275.45 | -2.77 |
| `/practice/done` | 277.91 | 275.14 | -2.77 |
| `/fairness` | 276.29 | 273.53 | -2.76 |
| `/story` | 276.17 | 273.40 | -2.77 |
| `/welcome` | 275.43 | 272.67 | -2.77 |
| `/drop/joining` | 272.52 | 269.76 | -2.77 |
| `/login/code` | 269.84 | 267.07 | -2.77 |
| `/signup` | 269.82 | 267.06 | -2.77 |
| `/login` | 269.82 | 267.05 | -2.77 |

Every route is lighter: from −1.77 to −4.79, and none grows. Next to F100's report figures:
- `/drops` 298.68 → **293.89**;
- `/` 298.43 → **296.66**;
- `/drop` 296.99 → **294.95**;
- `/winners` 284.65 → 282.48 (0.14 of it from review Q6: Winners' skeleton no longer imports the slow note).

The CSS each route now loads:
- Inter's `@font-face` (0.75 kB);
- the global Tailwind sheet (10.82 kB, unchanged);
- the shell's skeleton parts (0.47 kB: the bar and the shapes);
- on a desktop page, that page's own skeleton: Home 0.86, All drops 0.74, the drop page 0.55, Winners 0.56.

That's one or two more stylesheet requests than before, all fetched in parallel.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 (amended by the PM, 9 Dec): every route lighter, none grows; `/` and `/drop` ≥ 1.7 kB, `/drops` ≥ 4 kB | PASS | Table above: `/` −1.77, `/drop` −2.05, `/drops` −4.79; every route from −1.77 to −4.79; none grows. |
| 2: desktop pages at 1440 px and phone screens at 360 px unchanged, F98's first-paint and no-jump checks included | PASS | `desktop-loading.spec.ts` passed unchanged (F98 AC1–AC3: settling, chunk and data moments; the JS-off exported HTML at 1440; no jump), with the other desktop and phone specs: 447/447, and 446 plus 1 flaky after the review fixes. Pixel diff of all 339 screenshots before and after: see Screens. |
| 3: a 360 px load fetches no desktop-only chunk, checked on the network | PASS | `desktop-off-phone.spec.ts`: 10/10 on F102's build (9 page loads at 360 with `/me`, and the check that every `DESKTOP_PAGES` entry is opened; the 1440 collection and its no-empty checks run in `beforeAll`). On main's build, all 9 page loads fail (Tests proven). |
| 4: the task gate is green | PASS | Automated gate above. |

## Tests proven
- `desktop-off-phone.spec.ts`, all ten tests: run against main's mock build (the code before F102). Nine 360 px tests
  failed, each listing the leaked classes:
  - Winners' desktop page `J8XkVW_*`;
  - on `/me` also the skeletons of Home (`Tw30zW_*`), All drops (`bS-OpW_*`), the drop page (`_86NuOa_*`) and Winners
    (`DRxoNG_*`).

  The 1440 px sanity test passed there. On F102's build, all pass (below).
- The strict copy mounts with `/drops`' picked Home keys:
  - `howT` dropped from the list: `desktop-drops.test.tsx` throws `MISSING_MESSAGE: Could not resolve home.howT`;
  - `wonFor` dropped: 38 tests in `drops-screen.test.tsx` fail.

  Both were restored.
- After the review fixes (Q2, Q4), two more, both restored:
  - `"/me": "everyone"` added to `DESKTOP_PAGES`: "every desktop page is opened here" fails and names `/me`.
  - A `data-desktop-proof` mark added to the app's code: `beforeAll` fails with "a chunk loaded at 1440 px carries
    data-desktop-proof", and the file's other 9 tests don't run.

## Screens
No frame and no visual change. The proof is a pixel comparison: the 339 PNGs `e2e/screenshots/` held after the area run
on main's build, against the same run on F102's build. The comparison uses raw RGBA via sharp, every pixel.
- **148 are identical.**
- **191 differ, each only in clock text.** The mock fixtures are relative to the time of the run, and the two runs were
  about 15 minutes apart. Examples:
  - "Ended 10:08 PM" against "10:14 PM";
  - "Tomorrow, 4:02 AM" against "4:08 AM";
  - a countdown's 56 s against 58 s.

How I checked it: a script listed every differing region in all 191 files.
- Each region is one line of text or a countdown digit (≤ 45 px tall) in 166 of them.
- The 25 taller regions sit at six positions, repeated across files:
  - the desktop hero's slide label (in nine files, plus one larger region in `desktop-home-1440-full-en`);
  - the drop page's countdown digits;
  - the live clock with its date line;
  - the phone hero's label;
  - the offline Home's digits.
- I looked at one crop of each position side by side, and at two of the short regions. Each is the same time text.
- Not one region is a layout, colour or position change.
- The JS-off exported-HTML shots (`desktop-loading-nojs-*`) are test attachments, not compared, but their assertions
  passed: the skeleton, the bar, no BottomNav, no 480 px column, `main` 1200 px at x=120.

## Deviations
None from the amended spec. The spec's first AC1 (each phone route lighter by every desktop byte) was out of reach with
F98's first paint kept. The PM amended it on 9 Dec (plan.md C1, spec Decided).

`design-match` isn't on the panel: there's no frame and no visual change, and the pixel diff (Screens) is the proof.

## Self-review
- **Server is right, money, clock, idempotency:** N/A. No data, money, clock or chargeable action is touched.
- **New values:** the 13 picked Home keys. Each was checked against its readers: a script listed every `t("…")` that
  `/drops`' import graph reads from `home`, and the two strict mounts throw on a missing one (Tests proven).
- **Async tests:** the AC3 spec waits for `main`, then network idle, then 1 s more, so lazy chunks have a chance to load
  before it checks. The 1440 test waits for each page's mark, the bar and the footer before collecting.
- **Static export:** `cssChunking` is a build option, not a rewrite, redirect, header, middleware or server feature. The
  build writes one HTML per route (33).
- **Boundaries and privacy:** no imports across apps or packages changed; no phone numbers or storage touched.
- **Copy:** none added or changed. `/drops` reads the same keys from a smaller payload; `messages.spec` passes in en and
  am.
- **Screens:** no visual change. The pixel diff covers every screenshot in the area run (Screens).
- **Docs:** plan.md's Files list and AC→tests table match the code and the spec names.

## Review findings
Panel: spec-verifier, quality-reviewer, perf-budget and security-reviewer, launched in parallel on `git diff main...HEAD`.
Every verdict is PASS, and none raised a BLOCKER or MAJOR.

| ID | Reviewer | Severity | Finding | Resolution |
|---|---|---|---|---|
| S1 | spec-verifier | MINOR | The plan's Files list still called `next.config.ts` outside owns, and its AC3 test name didn't match the spec's. | Fixed (`4e963c3b`). |
| S2 | spec-verifier | NIT | The report named `3ec83970` as main's tip; it's `38fa3d4b` (docs only). | Fixed: the gate section says both. |
| S3 | spec-verifier | NIT | `touches_security: false`, though the PM added security-reviewer for `next.config.ts`. | Fixed: `true`. |
| Q1 | quality-reviewer | MINOR | `/drops`' 13 Home keys are a hand list. A Home key read later by a shared card part (`home-card.tsx`, `card-parts.tsx`, `kit-parts.tsx`, `day-word.ts`) shows as a raw key on `/drops` unless a strict test renders that state. | Follow-up: a Vitest test that ties every `only()` list in `page-messages.ts` to the keys its route's import graph reads. `/drop`'s lists have the same risk since F57. |
| Q2 / P2 | quality, perf-budget | MINOR | The AC3 spec's marks and pages were a hand copy of `desktop-pages.ts`. F103's page would go unchecked. | Fixed: the marks come from the app's code (every `data-desktop-*` but the skeletons'). A new test fails when a `DESKTOP_PAGES` entry isn't opened at 1440 and 360 px. |
| Q3 | quality-reviewer | MINOR | Phone code importing a desktop module directly (no root mark) would pass the AC3 spec. | Follow-up: a boundaries rule (outside `features/*/desktop/**`, import it only through `*-lazy.tsx` and the skeletons). It's an ESLint config change, outside F102's files. |
| Q4 | quality-reviewer | MINOR | The no-empty checks were a separate test, so a filtered run or a changed `.v({…})` format could pass every phone test. `beforeAll` ran once per worker. | Fixed: the checks run in `beforeAll`, and the file runs in one worker (`mode: "default"`). |
| Q5 | quality-reviewer | MINOR | `main` is in the exported HTML, so the wait doesn't mean hydration; the 1 s wait wasn't explained. | Fixed: the comment now says what the wait covers and why a never-fetched check has no element to wait for. |
| Q6 | quality-reviewer | MINOR | Winners' skeleton and page imported the shapes through `skeleton-parts`, so `/winners` still carried the slow note's code. | Fixed: every skeleton imports the shapes from `skeleton-shapes`, and `skeleton-parts` keeps only `SlowNote` (no re-export). |
| Q7 | quality-reviewer | NIT | An unused type import; desktop contexts not closed on a failure; the config comment said "only the CSS it imports". | Fixed: the import is gone, `try`/`finally`, and the comment names the 1 kB merge threshold and the guard. |
| P1 | perf-budget | MINOR | Gaps said `pnpm size` would catch a Next upgrade regrouping CSS. It wouldn't: about +2.7 kB a route, `/` near 299.4, still green. | Fixed: Gaps and the config comment name the AC3 spec as the only guard. |
| P3 | perf-budget | NIT | `skeleton.module.css` in every route still carries `.slow`, `.card`, `.page` (about 0.1 kB). | Follow-up, only if room gets tight. |
| P4 | perf-budget | NIT | A phone's client navigation into a desktop page fetches its skeleton CSS; no cost today (`prefetch={false}`). | Noted: watch it if those routes get prefetched. |
| P5 | perf-budget | NIT | At 1024 px Winners' lazy chunk fetches its own stylesheet. | No action: desktop only, loaded with the chunk. |
| SEC1 | security-reviewer | NIT | The CSP boot checks run at 360 px only; Winners' desktop CSS is now loaded by the runtime at 1440. | Follow-up: one 1440 px `/winners` boot under the deploy's CSP in `live-build.spec.ts`. |
| SEC2 | security-reviewer | NIT | `check-static-export.mjs` doesn't read `experimental`, so a future `inlineCss` would pass `pnpm check`. | Follow-up: an allow-list for `experimental` keys. |

The security reviewer also ran `e2e/live-build.spec.ts --project=live` on F102's live build: 106/106, every route under the
deploy's CSP. The perf reviewer measured all 33 routes and matched the report's F102 column to 0.01 kB.

The fixes weren't re-reviewed (one review pass). They were proven instead: the two new guards red then green (Tests
proven), and the area e2e, the touched Vitest files and `pnpm size` re-run green.

## Gaps
- **Flaky, outside F102:** `desktop-drops.spec.ts` › `desk-drops-guest-1440-am` failed once and passed on retry, in the
  run after the review fixes (6 workers). First error: a strict-mode violation on `[data-desktop-drops] > div`, because
  the offline banner (`data-tone="offline"`) was briefly on screen beside the page. The browser reported offline for a
  moment under load. F102 doesn't touch the banner or `useOnline`.
- The screenshot comparison couldn't pin the clock: the mock data is relative to now. The time text was checked by
  region and by eye (Screens), not by an exact match.
- The extra stylesheet requests weren't timed on a real 3G device. They go out in parallel with the HTML's other
  assets.
- `experimental.cssChunking` is marked experimental in Next 16.4: a Next upgrade could change its grouping. Only
  `desktop-off-phone.spec.ts` catches that: it fails when a desktop part's CSS lands in a phone's first load again.
  `pnpm size` wouldn't (about +2.7 kB a route, `/` near 299.4, still under 300). Keep the spec in the pre-push run.
- `/`'s payload still carries the whole `drops` namespace, and `/drop/wait`, `/drop/result` and `/drop/bids` still
  carry Home's whole namespace. These are follow-ups below; they're outside A + C.

## Contract requests
None.

## Follow-ups
For the PM's backlog, none blocking:
- **`/`'s payload:** it carries the whole `drops` namespace. Picking the keys Home reads, as C did for `/drops`, would
  free room on the heaviest route (296.66). S.
- **`/drop/wait`, `/drop/result`, `/drop/bids`:** they carry Home's whole namespace. The same pick applies. S.
- **Server-rendered skeletons:** the desktop skeletons' JS (about 0.15–0.6 kB a route) could leave the client bundle
  if they rendered without client code. That changes how F98's first paint is built, so it's a larger change. M.
- **The help pages' `desk` copy:** `/how-it-works`, `/fairness` and `/help` carry their desktop subtrees in the
  payload. That's lane B's area, F101 is in it now. S.
- **`sideEffects: false` for the app:** Turbopack keeps modules behind imports that are no longer used. The flag would
  let it drop them, but every CSS import and global setup must be checked first. M.
- **`experimental.cssChunking`:** check the option on each Next upgrade. Only the AC3 spec catches a change in grouping
  (`pnpm size` wouldn't), so keep it in the pre-push run.
- **Page messages tied to their reads (review Q1):** a Vitest test that walks each route's import graph and fails when a
  key it reads is missing from that route's `only()` list (`/drops`' Home keys, and `/drop`'s lists). M.
- **Desktop modules only through their boundaries (review Q3):** an ESLint boundaries rule. Outside
  `features/*/desktop/**`, import it only through `*-lazy.tsx` and the skeletons. S.
- **CSP at desktop width (review SEC1):** one 1440 px `/winners` boot under the deploy's CSP in `live-build.spec.ts`. S.
- **`experimental` keys allow-listed (review SEC2):** `scripts/check-static-export.mjs` accepts only `cssChunking`, so a
  future `inlineCss` fails `pnpm check`. S.
- **The bar's own CSS module (review P3):** about 0.1 kB a route, only if room gets tight. S.
