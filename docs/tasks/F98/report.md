# F98 report — desktop loading states

## Review brief
- **What:** at ≥1024 px the four desktop pages load in their desktop shape from the first paint: grey shapes laid out
  like each board, a neutral top bar while the session settles, the slow note after `useSlow`'s delay.
- **First paint by CSS** (`hidden lg:block` / `lg:hidden`): `home-screen.tsx`, `drops-screen.tsx`, `drop-detail.tsx`
  render the phone loading and the desktop skeleton side by side only while `useDesktopLoading()` (new,
  `shell/use-desktop.ts`) is true, i.e. before the width is known or on desktop, so a phone's DOM keeps one view.
- **Skeletons:** `shell/desktop/{skeleton-parts,bar-skeleton}.tsx`, `features/home/desktop/home-skeletons.tsx`,
  `features/drops/desktop/drops-skeleton.tsx`, `features/drop/desktop/detail-skeleton.tsx`, each with a CSS module of
  the board's sizes. They replace `HOLDING`, `BAR_HOLD`, `DESKTOP_HOLD` and the in-chunk loadings (desktop sections,
  desktop drops, sidebar, hero `Waiting`, the greeting hold, Next up's empty place).
- **Risk:** the hydration render must equal the exported HTML (both copies are drawn until the width is known); a phone
  must not keep a hidden second `main`/`aria-busy` (covered by the drop-detail and phone unit tests, still green); the
  route gate (now max 297.15 kB).
- **Decisions:** the PM's (no board; plan D1–D12, auto-approved). Backlog taken: F94 D7, F97 Q2, F97 Q4. F97 Q3 left in
  the backlog (speed). No new copy: the slow note is the existing `states.loadingSlow`.
- **Not done:** error/offline states at desktop width; any timing change (e.g. starting the drop page's chunk before
  its read).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (431 unit tests, i18n, contract types, prettier, static export) | `pnpm check` |
| live build | PASS | `pnpm build` |
| size | PASS, every route < 300 kB | `pnpm size` |
| live project | PASS 106/106 | `playwright test --project=live` |
| area e2e (mock) | PASS 400/400 (3.4 min) | `pnpm build:mock && playwright test --project=static <desktop-*, home*, drops, detail*, shell, connection-screens>` |
| full verify | PASS (third run, after merging main d217f3be): check 2684/2684 unit + golden + i18n + prettier; size every route < 300 kB (`/drops` 297.14, `/` 296.86, `/drop` 295.42); live 106/106; static 1296 passed, 1 flaky (`wait-room.spec` › wait-went-offline-am, passed on retry, outside F98); dev 2/2 | `pnpm verify` |

Size-limit (gzipped, before F98 → after): `/` 293.15 → 296.87, `/drops` 294.38 → 297.15, `/drop` 290.81 → 295.42,
`/drop/live` 292.95, `/drop/wait` 291.65, `/me` 290.46, `/drop/result` 289.00; every other route ≤ 287.28.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/desktop-loading.spec.ts`: 11 moments (home settling/chunk/data, signed chunk/data, drops settling/chunk/data, drop settling/chunk/data) × 1440/1024 × en/am, each held (chunk via `context().route`, reads via `holdRequests`), desktop skeleton visible, BottomNav and phone loading hidden, `checkScreen()` green; unit `shell/desktop/skeletons.test.tsx` (16) |
| 2 | PASS | `desktop-loading.spec.ts` › "JS held back: home/drops/drop at 1440 …" (`javaScriptEnabled: false`): skeleton and neutral bar visible, BottomNav hidden, no 480/448 px element outside the skeleton, the wrap 1200 px at x 120 |
| 3 | PASS | `desktop-loading.spec.ts` › "no jump: drops/drop at 1440/1024": the h1, sidebar, filter card, heading and first big card (All drops), the gallery and panel (drop page) within 4 px of the content |
| 4 | PASS | phone and tablet specs unchanged and green (area e2e above); the phone markup only gains `lg:hidden` while the width is unknown |
| 5 | PASS | size table above |
| 6 | PASS | `pnpm verify` green (third run; see the gate table and Gaps) |

## Tests proven
| Test | What was broken |
|---|---|
| unit `useDesktopLoading` › "a phone, once the width is known, draws its own loading alone" | `useDesktopLoading` returned `!failed` (ignoring the width) |
| unit "<page>: the slow note after G1's 3 s" (×4) and "the slow note follows the loading the page waits on" | `SlowNote` never filled its text |
| unit "All drops: a busy region of shapes hidden …" | All drops' skeleton lost `aria-busy` |
| e2e `desktop-loading-home-settling-1440-en` and "JS held back › home" | `lg:hidden` taken off the phone Home's loading `main` |
| e2e "JS held back › drops" | the CSS copy of All drops' skeleton (`DesktopShape`) returned null (the settling-with-JS test stays green there by design: once the width is known the chunk's holding draws it) |
| e2e "no jump › the drop page … (1440, 1024)" | the drop skeleton's crumb row 44 → 64 px |
| e2e "no jump › All drops … (1440, 1024)" (rewritten, review Q1) | All drops skeleton's `.layout` margin-top 28 → 48 px |
| unit "the greeting › the line's place while a count is still on its way" (review D1) | red before `subPending` existed |
| unit "the desktop top bar while the session settles" (review Q2) | `DesktopTopBar`'s unsettled early return skipped |

All restored; the mock rebuilt from the committed source, then the unit files and `desktop-loading.spec.ts` (which re-takes every screenshot) green on it.

## Screens
No board for loading (the PM's call, spec "Decided"): each skeleton mirrors its page's desktop board. Screenshots in
`e2e/screenshots/desktop-loading-<page>-<moment>-<1440|1024>-<en|am>.png` (44 files) and the no-JS shots attached to
the test results.

| Page | Moment | en | am | Matches the board's blocks? |
|---|---|---|---|---|
| Guest Home | settling (neutral bar) | ✓ | ✓ | yes: hero lines, CTA row, poster stage, 3-card row |
| Guest Home | chunk | ✓ | ✓ | yes |
| Guest Home | data (real Sign up block kept) | ✓ | ✓ | yes, slow note at the row's end |
| Signed-in Home | chunk | ✓ | ✓ | yes: greeting, wide Next up card, 3-card row |
| Signed-in Home | data | ✓ | ✓ | yes |
| All drops | settling / chunk / data | ✓ | ✓ | yes: title, 280 px sidebar (filters, trust), 2 big cards, 4 tiles (3 under 1200 px) |
| Drop page | settling / chunk / data | ✓ | ✓ | yes: crumb, gallery + thumbs, About, panel (title, prize, when box, 3 costs, button) |

## Review findings
| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| D1 | design-match | MAJOR | Signed-in Home: once `/me` answers, the greeting drew its title only while the lists were out, so Next up and the cards moved up 32 px, then back down when the sub line arrived | fixed in 8e9f7119: `useGreeting` reports `subPending` (a count still on its way; a failed read counts as answered), and the desktop greeting holds the line with `GreetingSubSkeleton`; unit "the line's place while a count is still on its way" and "a failed live list: no line and nothing held" (red before, green after) |
| D2 | design-match (spec-verifier S1) | MAJOR | The 12 drop-page screenshots (and the spec-verifier's run) came from the mutation build left in `out/` (crumb 64 px) | fixed: mock rebuilt from the committed source, `desktop-loading.spec.ts` re-run, every screenshot re-taken; "Tests proven" now ends on that clean run |
| Q1 | quality-reviewer | MAJOR | All drops' no-jump test measured the chunk's own page, never `DropsSkeleton` (first paint, the chunk's holding); its title and sidebar compared a node with itself; the heading checked x only (also spec-verifier S2) | fixed in 8e9f7119: the chunk and the lists held, the skeleton's blocks measured, then the chunk's loading, then the content; heading left and top; proven red with the skeleton's `.layout` 28 → 48 px (`skeleton [120, 208, 280] vs content [120, 188, 280]`) |
| Q2 | quality-reviewer | MINOR | The settling e2e's "no real bar" check races the bar's chunk; `DesktopTopBar` unsettled had no test | fixed in 8e9f7119: `top-bar.test.tsx` › "the desktop top bar while the session settles": a session still signing in draws `[data-bar-skeleton]`, no nav, no Sign in, no account (proven red by skipping the early return) |
| Q3 | quality-reviewer | MINOR | `PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS` toggle is dead code with a wrong comment (Playwright 1.65 routes worker requests through the context anyway) | fixed in 8e9f7119: toggle removed; the comment says the context route is what sees the worker's fetches |
| Q4 | quality-reviewer | MINOR | No test for F97 Q2 (no greeting skeleton after a failed `/me`) or NextUp's `placeholder` | follow-up (desktop-signed-in.test.tsx is outside this diff; the live-room harness needs its own `/me` 500 and held `/me/drops` cases) |
| Q5 | quality-reviewer | MINOR | Leftovers: `data-hero-placeholder`, a no-op `.filterRow + .filterRow`; the shell imports `features/home/use-slow` | the two leftovers removed in 8e9f7119; moving `useSlow` to `src/lib/` is a follow-up (8 importers, 4 outside the diff; route-gate regrouping risk) |
| D3 | design-match | MINOR | Home skeleton cards 290 px against the HomeCard's ~302 | fixed in 8e9f7119: measured on the mock build, 304 px (en) and 308 px (am) |
| D4 | design-match | MINOR | Signed-in data moment: no placeholder for "Start a business", so ~600 px lands above "They tapped last" when the lists answer (at the fold at 900 px) | follow-up |
| D5 | design-match | MINOR | The drop page's panel skeleton is shorter than the panel (no covers line, bid-price link, Remind/Share row, refund note); only its bottom edge grows | follow-up |
| D6 | design-match (spec-verifier note) | MINOR | The drop page's slow note says "Drops will appear in a moment" on one drop's page | for the owner: copy (CLAUDE.md: no new copy here); follow-up |
| D7 | design-match | MINOR | All drops at 1024 am: the filter and trust skeleton cards a few px shorter than the Amharic content's | follow-up (`:lang(am)` heights) |
| D8 | design-match | MINOR | The neutral bar has 4 nav pills and 2 controls where the guest bar has 5 links and the signed-in 3 controls | rejected: neutral by design (plan D5): it can't know which bar comes, and the 76 px bar with the logo in place doesn't move |
| S3 | spec-verifier | MINOR | The drop page no-jump test's title promised the crumb and the stage | fixed in 8e9f7119: renamed "the gallery (under the crumb row) and the panel stay" |
| S4 | spec-verifier | MINOR | README says "takes F97 Q2–Q4" | fixed in 8e9f7119: "F97 Q2, Q4 and F94 D7 (Q3 left in the backlog)" |
| S5 | spec-verifier | MINOR | Plan D10 says `pending`, the code `placeholder` | fixed in 8e9f7119 |
| S6 | spec-verifier | MINOR | the verify placeholders | filled after the final verify |

Notes:
- quality-reviewer: hydration render equals the export, a phone keeps one loading view, the lazy holdings are the same components, `:where()` and data flow fine.
- quality-reviewer (a11y): in the exported HTML two `<main>`s and two sr-only h1s sit in the DOM until the width is known, one `display:none` (so not exposed); after that only one.
- design-match: guest Home and All drops at 1440 match their boards' blocks; the slow note pushes nothing; no phone traces.
- Each moment remounts the skeleton (CSS copy → holding → the chunk's parts), so the pulse restarts and the slow-note timer resets: accepted (the data moment passes `slow` from the page's own `useSlow`).

## Gaps
- **The final verify ran three times.** Runs 1 and 2 failed only in unit tests outside F98, under a load average of
  ~27 (lane B's F99 and a drop-backend task running alongside): run 1 had 5 tests in topup-sheet, handle-sheet, join,
  sign-in-sheet and money-actions (timeouts; 174/174 alone); run 2 had a 5 s timeout in `detail-mix.test.tsx` and
  `kept-order.test.tsx` that cascaded through each file (135/135 alone, and green in run 1 on the same code). Run 3
  green. Risk: none from F98 that I can see; the slow-machine flakiness of those files is the known load pattern.
- The verify's one flaky e2e (`wait-room.spec` › wait-went-offline-am) is outside F98 and passed on retry.
- Review fixes (8e9f7119) were not re-reviewed by the panel; design-match re-checked the re-taken screens and closed
  D1, D2 and D3.
- The signed-in Home has no "settling" screen of its own: while the session settles nobody is known to be signed in,
  so it shows the guest shape (plan D6).
- The no-JS tests take a screenshot but don't run axe (axe hangs with JS off); the same markup passes `checkScreen()`
  in the settling moment with JS on.

## What changed
See the brief. Files: `git diff --stat main...HEAD` (31 files, +1939 −153; most of it the four CSS modules and the e2e).

## Deviations
- The spec says "the kit's `Skeleton` look": the shapes use the same tokens (`bg-line-soft`/`bg-line`,
  `motion-safe:animate-pulse`) in small CSS modules instead of the kit component, because the sizes come from each
  board and the kit's inline sizes would break the CSP (no inline styles in exported HTML).

## Contract requests
None.

## Follow-ups
- F97 Q3 (the unused `"guests"` branch in `desktop-pages.ts`) stays in the backlog. F98 doesn't touch
  `desktop-pages.ts`, so lane B's F99 (which appends to `DESKTOP_PAGES`) merges cleanly.
- The drop page's desktop chunk only starts after the by-code read answers; starting it earlier is a timing change
  (out of scope here).
- Error and offline states at desktop width.
