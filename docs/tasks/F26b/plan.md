# F26b — plan (the Drops tab)

**Auto-approved** (chain mode, lane A, 27 Nov 2026). Split from F26 with F26a (merged `f15aaf1`). The lead's F26 scope
brief covered F26b (F04 D6's chip half; the FilterChips one-line check moved here). Board notes: `docs/tasks/F26a/boards.md` §4.

## Understanding
The Drops tab lists every live and upcoming drop on F26a's shared cards, under a sub line that prices joining from the
cheapest open drop, a sideways row of filter chips with counts (All, Live now, Joined, Today, one per category), a
count line and the one sort the board has (live first, then soonest start), and an end card pointing to Me's alerts.
States as Home: loading, error, offline, and an empty filter. "Today" is Addis Ababa's calendar day by the
server-offset clock. The filter is this visit's UI memory (zustand, not persisted).

## Doc conflicts and decisions
- **D1 Paging (the PM asked):** the first page is enough for phase 1. `dropsQuery` (F25, F27's file) reads one page,
  20 per status; phase 1's catalogue is a handful a week (the board's "5 drops this week"), so the counts are exact
  while a list holds ≤ 20. F26b doesn't touch `queries/drops.ts`; paging is a follow-up for when a list can pass 20.
- **D2 `drops.sub`'s `{entry}`** (the owner, 27 Nov): the cheapest open drop's fee (`cheapestOpenFeeSantim` over the
  loaded lists, F26a); no open drop loaded → no sub line (never a guess). Priced only once both lists are in (review
  M3), and never "Pay ETB 0": the cheapest free → no line (review M1; a free drop's card says "Join · Free"). The "How it works ›" link carries no money,
  so it shows on its own when the sub line is hidden.
- **D3 Category chips (asked the PM 27 Nov):** only PHONE ("Phones"/"ስልኮች") and TV ("TVs"/"ቴሌቪዥን") have copy (the
  board); APPLIANCE, AIRTIME, OTHER have none in en or am. Until answered: chips only for categories with copy;
  their drops still show under All, Live now, Joined and Today.
- **D4 Counts** over the loaded lists: All = live + upcoming; Live now = the live list; Joined = `isRegistered`
  (signed in only; no Joined chip signed out); Today = `startAt` on today's Addis calendar day by
  core-ts `serverNowMs` with the offset a followed drop's pong gave (F26a's slots, read reactively: a new offset
  re-renders the tab at once, review L2; phone time before any; no tick yet → nothing is today); a category = its
  drops. A drop in both lists (it just started; the cached upcoming list is older) counts once, as running (review
  Q8). Order: running first, then the soonest start (the board's one sort). The chip chosen is kept with the session's
  identity: a hand-over starts on All (review Q7).
- **D5 The count line** "{count} drops this week" (handoff, as written; ICU plural) counts the cards the active filter
  shows. **Sort** is a label, not a button (the board draws no menu; one order), with the board's decorative arrows.
- **D6 Empty filter:** no copy on the board or in the handoff: the end card alone is the empty state (its copy once,
  with its link to Me's alerts; review D1 found the EmptyState and the end card saying it twice), no new lines.
- **D7 "How it works ›"** → `/how-it-works` (the spec; the board's V2Story link is the story route F35 builds).
- **D8 Sections:** "Live now" and "Starting soon" headings without count badges or See all (the board); a filter with
  no live (or no upcoming) drops hides that heading.
- **D9 The end card** (dashed, a 40 px round bell, title + body, chevron) links to `/me/` (the board), built in the
  feature (RowLink can't draw it).

## Design
- Data: F25's `dropsQuery(api, "live"|"upcoming", signedIn)` (enabled once the session settles); `useSettledSession`.
- `features/drops/drops-filter.ts` (pure): `filterCounts(live, upcoming, {signedIn, serverNowMs})`,
  `applyFilter(...)`, `isTodayInAddis(iso, serverNowMs)` (Intl with `TIME_ZONE`), `ordered(...)`.
- `features/drops/drops-ui.ts`: zustand `{filter, setFilter}` (not persisted, ADR-F11).
- `features/drops/drops-screen.tsx`: `LiveSlotsProvider` > main: sub line + link; FilterChips (kit); count + sort row;
  Live now / Starting soon sections of `DropListCard`; end card; states (Skeleton + slow note, GenericError / offline
  G-state with retry and the polite announcement, offline Banner above loaded lists, EmptyState for an empty filter).
- `app/drops/page.tsx` → `PAGE_MESSAGES.drops` = `{ drops, dropCard, home }` (`home.joinFree` on free cards).
- Copy (`drops`, additive): `sub` ("Pay {entry} to join…", `{entry}` = formatEtb, money-copy §12 existing), `howLink`,
  `filterLabel`, `count`, `sort`, `liveNow`, `soon`, `filter.{all, live, joined, today}`, `category.{PHONE, TV}`.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Drops | `/drops` | All | default mock | drops-all |
| V2Drops | `/drops` | Live now | tap the chip | drops-live |
| V2Drops | `/drops` | Joined | db: lgTv joined; tap | drops-joined |
| V2Drops | `/drops` | Today | tap | drops-today |
| V2Drops | `/drops` | a category (Phones) | tap | drops-phones |
| V2Drops | `/drops` | an empty filter | db: no TV drops; a filter with none (Joined, nothing joined) | drops-empty-filter |
| V2Drops | `/drops` | loading | `holdRequests("/drops")` | drops-loading |
| V2Drops | `/drops` | offline | `drops:NETWORK` + offline | drops-offline |
| V2Drops | `/drops` | the end card | scrolled to the bottom | drops-end |
Each en + am at 360 × 800, `checkScreen()`; the chips' one-line check in both languages.

## Files
- `apps/miniapp/app/drops/page.tsx`; `src/lib/page-messages.ts` (the `/drops` row).
- `apps/miniapp/src/features/drops/`: `drops-screen.tsx`, `drops-filter.ts` (+ test), `drops-ui.ts`, `end-card.tsx`,
  `drops-screen.test.tsx`.
- `packages/i18n/src/messages/drops/{en,am}.json` (additive).
- `e2e/drops.spec.ts`.
- `packages/ui/src/kit/filter-chips/*` (added to owns): the chip's 48 px target is the button's own box, the 36 px pill
  inside it (checkScreen measures the box, not the old `::before` hit area); a `className` for placement, so the row's
  bleed to the screen edges sits on the scroll box (review D3).
- `packages/ui/src/kit/drop-card/DropCard.tsx` (added to owns at review, 27 Nov; F26a's, merged, no other lane owns
  it): the CTA's 56 px reserved on the circle's side only (`pr-14 pl-s-5`), so "ወደ ቀጥታ ጨረታው ይግቡ" fits one line
  (review D2). Home shows the same card.
- `apps/miniapp/src/features/drops/live-slots.tsx`, `drop-card.tsx` (F26a's, in owns): the offset emits on change
  (`useServerOffset`); the start line's "Today" by the server's clock (review L2, L4).
- `docs/tasks/F26b/**`.

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 7 | `e2e/drops.spec.ts`: every row above, en + am, `checkScreen()`; the chips on one line (no wrap, scrolls sideways, one height) in en and am | real browser |
| 8 | `drops-filter.test.ts`: counts and order from fixtures; Today at Addis midnight with a skewed clock (23:59 and 00:01 Addis); no Joined chip signed out | unit |
| 9 | `rg` for the V1 Home leftovers (only F26a's recorded `card-action.ts`); `pnpm size` for `/drops` (< 290) | command |
| D2 | `drops-screen.test.tsx`: the sub line's fee is the cheapest open drop's; no line with none open | unit |

## Risks
- Money: the sub line's fee is the cheapest open drop's (F26a's selector), never a default; each card from its drop.
- Live: the shared slots (≤ 10, linger-safe, F26a); Drops can list more live drops than Home (all of them).
- Clock: "Today" on the server-offset clock when known, else phone time (said in Gaps).
- Bundle: `/drops` gains the cards and the live client (Home's ~ +20 kB): under 290.

## Out of scope
Paging (D1); category chips without copy (D3); per-drop reminders (O21); a sort menu.

## Sub-tasks
None.
