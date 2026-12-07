# F88 report — the bottom nav as D · Flat bar

## Review brief
- **The nav** (`packages/ui/src/kit/bottom-nav/BottomNav.tsx`): board D, the Flat bar — full width, flush with the
  bottom (64 px of tabs + 12 px + the safe area), the line and soft shadow as one arbitrary shadow; current tab indigo at
  700 under a 34 × 3 px mint line (design-spec §2.3); others muted-strong at 600 (plan D1: the board's #8C8BA8 fails 4.5:1); labels
  `text-micro` (en 12/16, am 13/20, plan D2); a new `live` prop draws the 8 px red dot on Drops' icon.
- **The blink** (`packages/ui/styles.css`, outside `owns`): `--animate-live-blink`, used only behind `motion-safe:`.
- **The dot's data** (`apps/miniapp/src/shell/use-shell-data.ts`, `app-shell.tsx`): `useLiveDropKnown()` reads
  `queryKeys.drops("live")` from the cache with `useSyncExternalStore` (no observer, no request); LIVE or PAUSED rows
  count. A small `ShellNav` re-renders alone when it changes. `BOTTOM_NAV_SPACE` keeps its value (bar + 12 px gap).
- **Tests**: BottomNav.test.tsx rewritten for board D; app-shell.test.tsx's live-dot block; e2e/shell.spec.ts measures the
  bar, colours, dot (blink in en, still in am), guest Home and a long list's end.
- **Risk**: the 290 kB gate (the nav ships on every route; `/drop` was 0.43 kB under) — figures below; a stale dot
  within the cached list's lifetime (accepted by the spec).
- **Not done**: the other nav styles, the header, page content, the kit's icon paths (plan D12). No decisions were the
  owner's beyond the spec (auto plan gate).

## Automated gate
| check | result | command |
|---|---|---|
| `pnpm check` on main before any change | PASS | `pnpm check` |
| unit (kit + shell) | PASS: BottomNav 14/14, app-shell 29/29, tokens 20/20 | `pnpm vitest run …` |
| area e2e (mock build) | PASS: 185/185, no retry (shell 20, home, api-calls, drops, winners, me, socket-lifetime) | `playwright test --project=static e2e/{shell,home,api-calls,drops,winners,me,socket-lifetime}.spec.ts` |
| `pnpm check` | PASS | `pnpm check` |
| `pnpm build` (live) | PASS | `pnpm build` |
| `pnpm size` (before main's merge) | PASS, all under 290: `/` 288.9 (main 288.48), `/drop` **289.95** (289.57), `/drop/live` 288.98 (288.61), `/drop/wait` 287.62 (287.25), `/me` 287.44 (287.02) | `pnpm size` |
| **final `pnpm verify`** (`dd63ef9c`: main `7a059e8c` merged, S1 fixed; under `final-verify.lock`, AC power) | **PASS** in about 15 min, run 1, no retry, no flake: check 30/30 tasks; build; size all under 290 (`/` 288.72, `/drop` **289.93**, `/drop/live` 288.96, `/drop/wait` 287.66, `/me` 287.42); live 106/106; static 1088/1088 (11.2 min); dev 2/2 | `pnpm verify` |

(A first final verify, on `15bffeb3`, was stopped in its build when S1 came in: its check had passed.)

Size: every route +388 B gzip (the shared shell chunk +258 B: the dot, the cache read, the bar's classes; the stylesheet
+130 B: the shadow, the padding, the blink, the line's and dot's sizes), `/` +605 B; no chunk split (the same chunk set
as main's build, measured in a throwaway worktree). `/drop` keeps **0.05 kB** under the gate. Tried and dropped: inline
styles (the nav is in the exported HTML, and the CSP's `style-src-attr 'none'` blocks a style attribute); a disabled
observer for the dot (−50 B, but it would keep the cached list alive past its lifetime: a staler dot for guests); the
dot's ring as an outline (−25 B).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 active line + weight; others' colour | met | BottomNav.test "active=…" ×4 (green; red with the line on every tab); e2e `expectFlatBar` (computed 700/indigo, 600/muted-strong, 34×3 line at the tab's top) |
| 1 dot only with a cached live drop, never with no list | met | app-shell.test "no list cached: no dot; it follows the cached list…" and "a guest on Home sees it too…" (green; red when PAUSED is dropped or any row counts) |
| 1 no new request | met | same tests assert no `/drops` sent (red with a real read); e2e cold Winners: no dot |
| 1 reduced motion: no blink | met | BottomNav.test "the dot blinks only under motion-safe…"; e2e "the live dot (am)": `animation-name: none`, en `live-blink` 1.2 s |
| 1 the page's bottom space | met | BottomNav.test "a white bar flush…" (`BOTTOM_NAV_SPACE` = bar + 12 px); app-shell.test F84 padding tests |
| 2 screens en + am, `checkScreen()` green | met | shell.spec `shell-{home,drops,winners,me}`, `shell-home-guest`, `shell-winners-end` (12 screens) |
| 2 one with the dot, one without | met | `shell-home` (dot) / `shell-winners` (none, asserted after checkScreen) |
| 2 last row of a long list clear of the bar | met | `shell-winners-end-{en,am}` (25 winners, ≥ 12 px over the bar; red with `pb-s-5`); "Home's last row clears the bar" |
| 3 request count ≤ main | met | api-calls.spec (a) cold Home signed in/out and (b) the tab journey, unchanged budgets, green |
| 4 `pnpm verify` green | met | the final verify on `dd63ef9c`: green, no flake (above) |

## Tests proven
Each new test, green, then the behaviour it guards broken once (red), then restored (green).

| test | what was broken | result |
|---|---|---|
| app-shell "no list cached: no dot; it follows the cached list…" | `hasLiveDrop` counts LIVE only (PAUSED dropped) | red at the PAUSED step |
| app-shell "no list cached: no dot; it follows the cached list…" | `hasLiveDrop` counts any row (`some(() => true)`) | red at the AWARDED step |
| app-shell both live-dot tests | the dot read through `useQuery(dropsQuery(appApi, "live"))` instead of the cache | red: `/drops` sent |
| BottomNav "the dot blinks only under motion-safe…" | `animate-live-blink` without `motion-safe:` | red |
| BottomNav "the live dot: on Drops only, and only when `live`…" | the dot on Drops whatever `live` says | red |
| BottomNav "active=…: … the mint line at its top…" (×4) | the line on every tab | red (4) |
| BottomNav "a white bar flush with the bottom…" | the old floating offset (`inset-x-s-5 bottom-[calc(…)]`) | red |
| e2e `shell-winners-end-{en,am}`, "Home's last row clears the bar" (en, am) | `BOTTOM_NAV_SPACE` = `pb-s-5` (mock build) | red (4): 788 > 712, 612 > 564 |
| BottomNav "active=…" ×4 (S1, `a68c5ed5`) | still `font-extrabold` while the test expects `font-bold` (700) | red (4), then green 14/14 |
| e2e "the live dot (am)…" and the am tab screens | the blink without `motion-safe:` (same build) | red: `animation-name` not `none`; `checkScreen()`'s reduced-motion rule too |

## Self-review
- Server is right: nothing new is shown from the client's own guess; the dot reads only the server's live list as cached
  (no list, no dot).
- Money, clock, idempotency: not touched (no amount, no countdown; the blink is a CSS animation, not a clock).
- New values: `live` is read only for Drops' dot; `hasLiveDrop` counts LIVE and PAUSED, never an ended row the live
  store wrote (tested).
- Async tests: each cache change in app-shell.test waits for the dot to change (`waitFor`), in an order where every step
  changes what is on screen; the e2e dot waits for visibility, and Winners' "no dot" is asserted after `checkScreen()`.
- Static export: no change. Boundaries: the kit gets a boolean prop; the cache read lives in the shell.
- No API call: a cache read with `useSyncExternalStore`, no observer (F83), no request (unit test and cold Winners).
- Copy: no string added or changed; the dot is `aria-hidden` (plan D5).
- Screens: the six states in en and am (below).
- Docs: plan's Files and AC→tests match the code; `packages/ui/styles.css` is outside `owns` (plan D8, lane B doesn't
  touch it).

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| D · signed in | Home current, dot | `shell-home-am` | `shell-home-en` | yes (D1, D2, D12) |
| D · signed in | Drops current, dot | `shell-drops-am` | `shell-drops-en` | yes |
| D · signed in | Winners current, no dot | `shell-winners-am` | `shell-winners-en` | yes |
| D · signed in | Me current, dot | `shell-me-am` | `shell-me-en` | yes |
| D · guest | Home current, dot | `shell-home-guest-am` | `shell-home-guest-en` | yes |
| D | a long list's end | `shell-winners-end-am` | `shell-winners-end-en` | yes: 37 px over the bar |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec-verifier | MAJOR | the current tab at weight 800 (board, spec) breaks design-spec §2 item 3 (800 only for clock digits, prizes, V3 headlines; §2 wins), a conflict the plan didn't name | fixed in `a68c5ed5`: `font-bold` (700), plan D3 rewritten (red: BottomNav.test expecting `font-bold`, 4 failed against `font-extrabold`; green 14/14); e2e asserts 700. The owner, 7 Dec 2026: "Keep 700" |
| S2 | spec-verifier | MINOR | the size figures predate main's merge (F87 on `/`) | fixed: the final verify's figures are in the gate table |
| S3 | spec-verifier | MINOR | plan says toasts/sheets were "checked in the screens"; none shows one | fixed: plan says checked in code (ToastHost top-anchored, z-30; sheets top layer) |
| S4 | spec-verifier | MINOR | README's F88 row says in_progress | left to the PM (lane mode: the PM owns README) |
| Q1 | quality | MINOR | `LiveList.status` typed `string`: a contract rename of PAUSED wouldn't fail typecheck | fixed in `f580e17b`: `Schemas["DropStatus"]`, `hasLiveDrop` private (red: `"PAUSD"` → TS2367; green) |
| Q2 | quality | MINOR | the negative "upcoming list" step waited a real 20 ms (relies on notifyManager's 0 ms timer) | fixed in `f580e17b`: notices run at once for that step (red: the dot reading the upcoming list fails it; green) |
| Q3 | quality | MINOR | e2e colour probes pass vacuously if a utility isn't generated | fixed in `f580e17b`: probes must be non-transparent, indigo ≠ muted-strong (red: a `bg-mintx` probe; green, shell.spec 20/20) |
| Q4 | quality | MINOR | the `BOTTOM_NAV_SPACE` literal restates the constant; a test named for 64 px checks classes | partly fixed in `f580e17b`: renamed for what it checks; the literal stays (AC 1 asks for a unit check of the bottom space; e2e measures it) |
| Q5 | quality | MINOR | the hero's WAAPI `blink` now duplicates `--animate-live-blink`; loop.ts's reason is stale | follow-up (outside F88's `owns`, lane B's Home; likely saves bytes on `/`) |

Notes:
- design-match: PASS, no findings; D1, D2 and D12's reasons checked (3.29:1 vs 5.11:1). D1 also darkens the icons (graphics only need 3:1), as the board keeps one grey for both.
- quality (note for live-clock): a card can hide as ended from its own drop read while its list row still says LIVE; then the dot stays until the list's next read. Accepted (the spec takes the dot from the cache); a follow-up below.
- design-match: no screenshot shows the blink (screenshots disable animations); the e2e's `animation-name` check covers it.

## Gaps
- **The 290 kB gate:** `/drop` is 289.93 at the final verify, 0.07 kB under (every route about +0.38 kB). The next change to the shell, the kit or a
  shared chunk will likely cross it; see the follow-ups.
- **A stale dot:** the dot follows the cached live list's rows. A drop whose own read says it ended while its list row
  still says LIVE keeps the dot until the list is read again (Home or Drops, on their next mount after the list goes
  stale) or garbage-collected (5 min without an observer). Accepted by the spec ("from its cache").
- **The blink isn't in any screenshot** (screenshots disable animations); the e2e checks `animation-name` (en
  `live-blink` 1.2 s, am `none`).
- **The spec-verifier's verdict:** stopped before reporting in the first pass (waiting on a permission prompt); resumed
  read-only: FAIL on S1 (MAJOR), fixed and proven red then green; not re-reviewed (the owner's rule: no re-review for a
  MAJOR).
- No real device: the safe-area padding is checked only as a class (the test browser has no safe area).

## What changed
- The bottom nav is board D, the Flat bar (the owner's pick, 6 Dec 2026), for guests and signed in: full width, flush
  with the bottom, the line and soft shadow on top, the current tab indigo at 700 under a 34 × 3 px mint line, the
  others muted-strong at 600, labels 12 px (en) / 13 px (am).
- A blinking red dot on Drops while the live list the app already holds has a live (or paused) drop: read from the
  query cache only (no read, poll or socket), still under reduced motion, hidden from screen readers.
- `BOTTOM_NAV_SPACE` keeps its value (the bar plus a 12 px gap); toasts (top) and sheets (top layer) unchanged.
- Tests: the kit's and shell's unit tests, and e2e/shell.spec.ts measuring the bar, colours, dot, guest Home and a long
  list's end, with 12 screens (en + am).

## Deviations from the design
- **The other tabs' grey:** `--c-muted-strong` #6C6B8A, not the board's #8C8BA8 (3.3:1 on white, under the 4.5:1 a
  12–13 px label needs; `checkScreen()`'s axe pass fails it). The owner's F24a token for meaning-carrying grey (plan D1).
- **Label size:** English 12/16 (`--t-micro`, the design system's floor) for the board's 11/13; Amharic 13/20 (CLAUDE.md
  rule 8) (plan D2).
- **The current tab's weight:** 700 (design-spec §2 item 3) for the board's 800 (plan D3); the owner, 7 Dec 2026:
  "Keep 700".
- **Icons:** the kit's (the V2 boards' glyphs) at the board's 22 px; the board's Home and Trophy differ by a stroke
  (plan D12).

## Contract requests
None.

## Follow-ups
- **Size headroom on `/drop` (0.05 kB):** before the next shell or kit change, find room on the shared chunks (e.g. the
  hero's duplicate blink below, or a `shadow-nav` token instead of the arbitrary shadow class).
- **Q5 (lane B's Home):** the hero's `LiveDot` could use `motion-safe:animate-live-blink` and drop loop.ts's `blink`
  loop (its stated reason, "keyframes would load on every route", no longer holds), unless the dots need `useLoop`'s
  pauses. Likely saves bytes on `/`.
- **The stale-dot edge (quality's note for live-clock):** count a row only when the drop's own cached read doesn't say
  it ended (`endedInCache`), if the bytes allow.
- **Winners has no `<main>` landmark** (found while measuring its end; outside F88).
