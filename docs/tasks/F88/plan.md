# F88 plan — the bottom nav as D · Flat bar

**auto-approved** (lane A, chain mode, started by the PM on 6 Dec 2026). The lead's scope pass is skipped: the PM wrote
the spec today with its size (M), its review panel and its lane, and in lane mode the PM owns README and BACKLOG.

## Understanding
The owner picked board D, the Flat bar, for the bottom nav (6 Dec 2026: "I choose flat one"). Today's floating white
pill with the indigo active tile becomes a full-width white bar stuck to the bottom: 64 px of tabs plus 12 px plus the
safe area, a 1 px line and a soft shadow on top, four equal tabs (icon over label), the active one in indigo at weight
700 (design-spec §2.3; the board draws 800) with a 34 × 3 px mint line at its top. A blinking red dot on Drops says a drop is live, taken only from the live list
the app already holds in its query cache (no read, poll or socket for it). Guests and signed-in users get the same bar,
on the four tab routes, as F84 left it.

## Doc conflicts and decisions
- **D1 — the grey of the other tabs: `--c-muted-strong` (#6C6B8A), not the board's #8C8BA8.** #8C8BA8 is 3.3:1 on
  white; the labels are 12–13 px text, so WCAG AA needs 4.5:1, and `checkScreen()`'s axe pass (the gate, the owner,
  26 Nov 2026) fails it. The owner's F24a token for this case is `--c-muted-strong` (5.1:1, the nearest token to the
  board's grey). Icon and label share it, as the board has them share one grey. Settled by CLAUDE.md's gate and the
  owner's F24a call; listed under Deviations, not asked.
- **D2 — the label size: `text-micro`, so English 12/16 and Amharic 13/20.** The board draws 11/13. 12 px is the design
  system's floor (`--t-micro`, "minimum size anywhere"), so English takes it, the nearest to the board. `text-micro`
  already gives Amharic 13 px at line-height 20 (tokens.css `[lang|="am"]`, CLAUDE.md rule 8, which `checkScreen()`
  enforces). Height: 22 (icon) + 4 + 20 = 46 px in the 64 px tab.
- **D3 — weight 700 for the active label** (`font-bold`), not the board's and the spec's 800. design-spec §2 item 3
  allows 800 only for clock digits, the boards' prize amounts and V3's headlines (the owner, 7 Dec 2026), and §2 wins
  over everything (design-spec §1). The first version took the spec's 800 without naming §2 item 3 (spec-verifier S1,
  MAJOR); fixed. If the owner wants the board's 800, it's a §2 item 3 addition and one class.
- **D4 — the dot when Drops is the active tab too**: the board only draws Home active; the dot means "a drop is live",
  which doesn't change with the tab. Its white ring sits on the white bar either way.
- **D5 — a screen reader hears no "live"**: the dot is `aria-hidden` decoration. Drops' label already leads to the live
  drops, whose screen says which are live; adding "live" to the link would change its name on every tab and needs new
  copy. No copy added.
- **D6 — "live" means a row of the cached live list (`queryKeys.drops("live")`) whose status is LIVE or PAUSED.** The
  live tab is LIVE and PAUSED (contract 0.5.0, `dropsQuery`), and the live store writes an event's ended status into
  cached rows (F75, `lib/user-numbers.ts`), so a row that says AWARDED doesn't count. No list in the cache (not read yet,
  or garbage-collected): no dot. Home, Drops and Me read that list; Winners alone doesn't, so a cold Winners has no dot.
- **D7 — read the cache with `useSyncExternalStore`, never a disabled `useQuery`** (the F83 lesson: a second observer
  takes over the query's `queryFn`). Subscribed with `notifyManager.batchCalls`, as `ended-drop.ts` does, so a cache
  event during another component's render never updates the shell mid-render.
- **D8 — the blink is CSS behind `motion-safe:`**, `--animate-live-blink` (opacity 1 → 0.25 → 1, 1.2 s ease-in-out, the
  hero's `blink`) in `packages/ui/styles.css`'s `@theme`, beside the other three animations. Reduced motion: no
  animation, the dot stays. The hero's WAAPI loop lives in `features/home` (the kit can't import it) and exists because
  its keyframes would load on every route; the nav is on every tab route, so the shared stylesheet is the right place.
- **D9 — the bar's line and shadow as one arbitrary shadow** (`0 -1px 0 var(--c-line), 0 -8px 24px rgba(27,26,58,.05)`),
  as the segmented tabs already write theirs, so tokens.css and tokens.test.ts stay untouched.
- **D10 — the page's bottom space keeps its value**: `BOTTOM_NAV_SPACE` = 64 (tabs) + 12 (under them) + 12 (a gap over
  the bar, as before) + the safe area, the same calc as today's 64 + 12 float + 12 gap. Its comment and test now derive
  it from the bar. No CSS change for it.
- **D11 — the tab row is capped at 420 px and centred** (05-design-system §3's widest frame, as the ToastHost); the white
  bar itself is full width. At 360 the tabs fill it (8 px side padding, as the board).
- **D12 — the kit's icons stay** (the V2 boards' glyphs, used on many screens): the board's Home and Trophy paths differ
  by a stroke or two; changing them would change other screens. Sized 22 px (`size-5.5`) as the board.
- Toasts are top-anchored (`ToastHost`, `fixed top-0 z-30`) and sheets are `<dialog>`s in the top layer: neither moves
  for the bar. Checked in the code (no screen shows a toast or a sheet over the bar), nothing to change.

## Design
- No contract operation, no new query, no MSW change. The dot reads `queryKeys.drops("live")` from the app's
  `QueryClient` (public key, kept across a hand-over).
- `packages/ui/src/kit/bottom-nav/BottomNav.tsx`: the flat bar. New optional prop `live?: boolean` (the red dot on
  Drops). `BOTTOM_NAV_SPACE` unchanged in value.
- `packages/ui/styles.css`: `--animate-live-blink` and `@keyframes live-blink` in `@theme` (D8).
- `apps/miniapp/src/shell/use-shell-data.ts`: `hasLiveDrop(list)` (pure) and `useLiveDropKnown()` — the cache read (D6,
  D7).
- `apps/miniapp/src/shell/app-shell.tsx`: a `ShellNav` component reads it and renders `BottomNav`, so a dot change
  re-renders the nav alone, not the page.
- i18n: no key added or changed.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| D · Flat bar · signed in | `/` | Home current, live dot (mock live drops) | shell.spec, mock user | `shell-home-{en,am}` |
| D · Flat bar · signed in | `/drops/` | Drops current, live dot | shell.spec | `shell-drops-{en,am}` |
| D · Flat bar · signed in | `/winners/` | Winners current, no dot (no live list read) | shell.spec | `shell-winners-{en,am}` |
| D · Flat bar · signed in | `/me/` | Me current, live dot (Me reads the live list) | shell.spec | `shell-me-{en,am}` |
| D · Flat bar · guest | `/` signed out | guest Home, Home current, live dot | shell.spec, `bridgeIs(page, "outside")` | `shell-home-guest-{en,am}` |
| D · Flat bar | `/winners/` scrolled to the end | the last row clear of the bar | shell.spec | `shell-winners-end-{en,am}` |
| — | `/drop/?code=…` | no bar | shell.spec (unchanged) | — |

en runs with motion, am with reduced motion (`screenUse`), so the blink and the still dot are both covered.

## Files
- `packages/ui/src/kit/bottom-nav/BottomNav.tsx` — the flat bar, the mint line, the live dot.
- `packages/ui/src/kit/bottom-nav/BottomNav.test.tsx` — its unit tests, rewritten for board D.
- `packages/ui/styles.css` — **outside owns**: the blink animation in `@theme` (D8). Lane B (F87) doesn't touch it.
- `apps/miniapp/src/shell/use-shell-data.ts` — `hasLiveDrop`, `useLiveDropKnown`.
- `apps/miniapp/src/shell/app-shell.tsx` — `ShellNav`, comments.
- `apps/miniapp/src/shell/app-shell.test.tsx` — the dot from the cache, no request, the bottom space.
- `e2e/shell.spec.ts` — the bar's geometry and colours, the dot, the guest Home, the long list's end, the screens.
- `docs/tasks/F88/{plan,report}.md`, `spec.md` (status).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 active line + weight | `BottomNav.test.tsx` "active=…: the mint line at its top, indigo at 700" | the line only on the current tab, `font-bold text-indigo` |
| 1 others' colour | same test | `font-semibold text-muted-strong`, no line |
| 1 dot only with a live drop | `app-shell.test.tsx` "the live dot on Drops only while the cached live list has a live drop" | dot with a LIVE/PAUSED row; none with no list, an empty list, or an ended row; follows the cache |
| 1 no new request | same test | `sent` has no `/drops` |
| 1 reduced motion | `BottomNav.test.tsx` "the dot blinks only under motion-safe" + `shell.spec` dot test (am: `animation-name` none) | the only animation class is `motion-safe:`; computed in a browser |
| 1 bottom space | `BottomNav.test.tsx` "a white bar flush with the bottom…; the page's space is the bar plus a gap" + `app-shell.test.tsx` (existing F84 test) | `BOTTOM_NAV_SPACE` = bar (64 + 12 + safe) + 12 |
| 2 screens | `shell.spec.ts` `shell-{home,drops,winners,me}`, `shell-home-guest`, `shell-winners-end`, en + am | `checkScreen()` green |
| 2 dot / no dot | `shell.spec.ts` per tab (Winners none) + the dot test | dot on Home/Drops/Me, none on a cold Winners |
| 2 last row clear | `shell.spec.ts` "the last row of Home/Winners clears the bar" | bottom of the last row ≤ the bar's top |
| 3 request count | `e2e/api-calls.spec.ts` (a) and (b), unchanged | per-journey budgets as on main |
| 4 verify | `pnpm verify` | green |

## Risks
- **Bundle (the 290 kB gate):** the nav ships on every route; `/drop` is 0.43 kB under. Kept to: no new dependency, the
  cache read in the shell (no new query module), CSS from existing utilities where they exist, the old nav's own
  utilities removed. Measured against main's figures with `pnpm size`.
- **API calls:** no read added (cache only); the cold Winners test asserts no `/drops` request; api-calls.spec budgets.
- **A stale dot:** the cached list can be up to its lifetime old (as Home's own live badge); rows the live store marks
  ended stop counting. Accepted by the spec ("from its cache").
- **Accessibility:** contrast (D1), Amharic size (D2), 64 px tabs ≥ 48, reduced motion (D8), the dot hidden (D5).
- Money, live/clock, privacy, security: not touched.

## Out of scope
The other nav styles (A, B, C, E); the desktop Home; the header; any page's content; the kit's icon paths (D12);
`e2e/home.spec.ts` (lane B's; its guest screens show the new bar as they are).

## Sub-tasks
None (≈ 300 changed lines).
