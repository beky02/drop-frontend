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
| full verify | VERIFY_RESULT | `pnpm verify` |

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
| 6 | VERIFY_RESULT | |

## Tests proven
| Test | What was broken |
|---|---|
| unit `useDesktopLoading` › "a phone, once the width is known, draws its own loading alone" | `useDesktopLoading` returned `!failed` (ignoring the width) |
| unit "<page>: the slow note after G1's 3 s" (×4) and "the slow note follows the loading the page waits on" | `SlowNote` never filled its text |
| unit "All drops: a busy region of shapes hidden …" | All drops' skeleton lost `aria-busy` |
| e2e `desktop-loading-home-settling-1440-en` and "JS held back › home" | `lg:hidden` taken off the phone Home's loading `main` |
| e2e "JS held back › drops" | the CSS copy of All drops' skeleton (`DesktopShape`) returned null (the settling-with-JS test stays green there by design: once the width is known the chunk's holding draws it) |
| e2e "no jump › the drop page … (1440, 1024)" | the drop skeleton's crumb row 44 → 64 px |

All restored; the unit file 16/16 and the area e2e green after.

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
REVIEW_FINDINGS

## Gaps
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
