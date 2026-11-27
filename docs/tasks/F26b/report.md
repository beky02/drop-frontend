# F26b — report

## Review brief
- **The Drops tab** (`apps/miniapp/src/features/drops/drops-screen.tsx`, `app/drops/page.tsx`): the sub line "Pay ETB {entry}
  to join…" with `{entry}` the cheapest open drop's fee (F26a's `cheapestOpenFeeSantim`; none open → no line, the
  owner's call), the chips (kit FilterChips) with counts, the count line and the one sort, Live now and Starting soon
  on F26a's `DropListCard`, the end card (`end-card.tsx` → Me), Home's states.
- **The filter** (`drops-filter.ts`, pure): counts over the loaded lists, running first then the soonest start, "Today"
  on Addis Ababa's calendar day by the server's clock (phone time + the offset a followed drop saw), no Joined chip
  signed out, chips only for categories with copy (PHONE, TV: the others asked of the owner). UI memory in
  `drops-ui.ts` (zustand, not persisted).
- **Kit** (owns added): FilterChips' 48 px target is the button's own box (checkScreen measures it).
- **Copy:** `drops` keys added from the board and handoff (en + am); no Amharic drafted.
- **Decisions:** first page enough for phase 1 (no paging; `queries/drops.ts` untouched, plan D1); the empty filter
  reuses the end card's copy; Sort is a label (one order).
- **Risk:** the sub line's money (the cheapest open fee, hidden with none); "Today" by the offset clock; the shared
  live slots on a tab that lists every live drop.
- **Not done:** paging; category chips without copy; the real-backend run (drop-backend down: Gaps).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 7 | PASS | `e2e/drops.spec.ts`: 9 states × en/am (all, live, joined, today, phones, empty-filter, loading, offline, end), each `checkScreen()`; the chips on one line, one height, scrolling sideways, in en and am |
| 8 | PASS | `drops-filter.test.ts` (7): counts and order from fixtures; Today at Addis midnight with a skewed clock (23:59 / 00:01); no Joined chip signed out |
| 9 | PASS | no V1 Home file but F26a's recorded `card-action.ts`; size: see Size |
| D2 | PASS | `drops-screen.test.tsx`: the sub line's fee is the cheapest open drop's; no line with none open |

## Size and gate (lean, before review)
| Check | Result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/drops` **268 kB** (the placeholder's 255.68: the cards and the live client), `/` 276.87, largest `/drop/live` 284.73; none over 290 |
| e2e (mock build) | PASS: drops (20), home, shell, routes, smoke, check-screen, messages — 337 |

## Self-review
- Server is right: counts, Joined and the cards from the server's lists; the filter is UI only.
- Money: the sub line's fee from the cheapest open drop (santim → `formatEtb`, kept on one line); each card from its
  drop (F26a); no literal fee.
- Clock: "Today" by phone now + the offset a followed drop saw (F26a's slots); the cards' clocks as F26a.
- Static export: query params none needed; a client page.
- Copy: every string in `drops`/`dropCard`/`home`/`common`, en + am, from the board/handoff; `drops.sub` existing in
  money-copy.
- Screens: 9 states × 2 locales.

## Gaps
- **Real backend not run:** drop-backend's API doesn't start (its local `.env` lacks the telebirr key path; the owner
  is fixing it). The Drops tab reads the same `GET /drops` Home's smoke flow covers.
- Counts are exact while each list holds ≤ 20 (the first page, plan D1).
- "Today" uses phone time until a live drop on the tab has been followed.

## Copy waiting for the owner
The owner, 27 Nov: chips for PHONE ("Phones" / "ስልኮች") and TV ("TVs" / "ቴሌቪዥን") only, from the board; drops of
other categories show under All, Live now, Joined and Today. Labels still to give, in en and am (no keys added):
- `APPLIANCE`: en —, am —
- `AIRTIME`: en —, am —
- `OTHER`: en —, am —

## Follow-ups
- Page past 20: page the lists (`dropsQuery`, F27's file) once a list can pass 20 per status (plan D1; the owner
  agreed the first page is enough for phase 1, 27 Nov).
- The chip row bleeding to the screen edges as on the board (the kit FilterChips' scroll box sits inside the page
  padding).

## Tests proven
| Test | Broken to see it fail |
|---|---|
| drops filter › 23:59 Addis today, 00:01 tomorrow; a skewed phone corrected by the offset | Today in UTC, not Addis → 2 failed |
| drops filter › signed out: no Joined chip | Joined always → 1 failed |
| drops filter › running first, then the soonest start | no running-first → 1 failed (after adding a late-to-start scheduled drop: with consistent data it stayed green) |
| drops filter › a category without copy gets no chip | APPLIANCE labelled → 2 failed |
| Drops › the sub line prices joining from the cheapest open drop | the first drop's fee (a joined live one) → 2 failed |
| Drops › no open drop loaded: no price line | the line always drawn → 5 failed (formatting a missing fee) |
| Drops › the chips filter the cards; Live now keeps only live ones | the filter ignored → 2 failed |
| Drops › a filter with nothing in it: the end card's copy | no empty-filter copy → 1 failed |

## Found by the first e2e run
- The kit FilterChips' 48 px hit area was a `::before`; checkScreen measures the control's own box (36 px): the button
  is now the 48 px target with the pill drawn inside it (kit test updated).
- The inline "How it works ›" link was a 16 px target: 16 px of inline padding make its box 48 px without moving the
  line.
