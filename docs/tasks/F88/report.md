# F88 report — the bottom nav as D · Flat bar

## Review brief
- **The nav** (`packages/ui/src/kit/bottom-nav/BottomNav.tsx`): board D, the Flat bar — full width, flush with the
  bottom (64 px of tabs + 12 px + the safe area), the line and soft shadow as one arbitrary shadow; current tab indigo at
  800 under a 34 × 3 px mint line; others muted-strong at 600 (plan D1: the board's #8C8BA8 fails 4.5:1); labels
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
| `pnpm size` | PASS, all under 290: `/` 288.9 (main 288.48), `/drop` **289.95** (289.57), `/drop/live` 288.98 (288.61), `/drop/wait` 287.62 (287.25), `/me` 287.44 (287.02) | `pnpm size` |

Size: every route +388 B gzip (the shared shell chunk +258 B: the dot, the cache read, the bar's classes; the stylesheet
+130 B: the shadow, the padding, the blink, the line's and dot's sizes), `/` +605 B; no chunk split (the same chunk set
as main's build, measured in a throwaway worktree). `/drop` keeps **0.05 kB** under the gate. Tried and dropped: inline
styles (the nav is in the exported HTML, and the CSP's `style-src-attr 'none'` blocks a style attribute); a disabled
observer for the dot (−50 B, but it would keep the cached list alive past its lifetime: a staler dot for guests); the
dot's ring as an outline (−25 B).

## Acceptance criteria
_(pending)_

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
_(pending)_

## Review findings
_(pending)_

## Gaps
_(pending)_

## What changed
_(pending)_

## Deviations from the design
- **The other tabs' grey:** `--c-muted-strong` #6C6B8A, not the board's #8C8BA8 (3.3:1 on white, under the 4.5:1 a
  12–13 px label needs; `checkScreen()`'s axe pass fails it). The owner's F24a token for meaning-carrying grey (plan D1).
- **Label size:** English 12/16 (`--t-micro`, the design system's floor) for the board's 11/13; Amharic 13/20 (CLAUDE.md
  rule 8) (plan D2).
- **Icons:** the kit's (the V2 boards' glyphs) at the board's 22 px; the board's Home and Trophy differ by a stroke
  (plan D12).

## Contract requests
None.

## Follow-ups
_(pending)_
