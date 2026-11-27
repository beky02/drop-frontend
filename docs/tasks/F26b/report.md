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
| 7 | PASS | `e2e/drops.spec.ts`: 11 states × en/am (all, live, joined, today, phones, empty-filter, loading, error, offline, offline-banner, end), each `checkScreen()`; the chip pills on one line, one height, the row overflowing and scrolling sideways edge to edge, the last chip reachable, in en and am; the cards' actions on one line in en and am |
| 8 | PASS | `drops-filter.test.ts` (9): counts and order from fixtures; Today at Addis midnight (23:59 / 00:01); no time yet → nothing today; a drop in both lists once; no Joined chip signed out. `drops-screen.test.tsx` › Today by the server's clock: a phone 2 h fast past Addis midnight, corrected by the followed card's pong at once (`Today · 2`) |
| 9 | PASS | no V1 Home file but F26a's recorded `card-action.ts`; size: see Size |
| D2 | PASS | `drops-screen.test.tsx`: the cheapest open drop's fee, live or upcoming (ETB 5 live under ETB 20; ETB 20 under a live ETB 30); no line with none open; no line and no "ETB 0" when the cheapest is free |

## Size and gate (lean, before review)
| Check | Result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/drops` **268 kB** (the placeholder's 255.68: the cards and the live client), `/` 276.87, largest `/drop/live` 284.73; none over 290 |
| e2e (mock build) | PASS: drops (20), home, shell, routes, smoke, check-screen, messages — 337 |

## Final gate (after the review fixes)
`pnpm verify` at `e7e0a7a` (main `5dc4545` merged in), under the shared lock, 18:28–18:32 on 27 Nov: **PASS** (exit 0).
- check: typecheck, lint, unit, golden, i18n keys (47 namespaces), contract types, Prettier, static-export source: PASS
- build (live) + size-limit: PASS: `/drops` **268.21 kB**, `/` 277.33, largest `/drop/live` 284.73; none over 290
- Playwright live 37 passed; mock build, static **707 passed** (drops 26: 11 states × en/am + the chips and the card
  actions, each language); dev 2 passed
- The lock was taken at 15:50 and held idle until 18:28: the session hit the usage limit right after taking it.

## Self-review
- Server is right: counts, Joined and the cards from the server's lists; the filter is UI only.
- Money: the sub line's fee from the cheapest open drop (santim → `formatEtb`, kept on one line); each card from its
  drop (F26a); no literal fee.
- Clock: "Today" by phone now + the offset a followed drop saw (F26a's slots); the cards' clocks as F26a.
- Static export: query params none needed; a client page.
- Copy: every string in `drops`/`dropCard`/`home`/`common`, en + am, from the board/handoff; `drops.sub` existing in
  money-copy.
- Screens: 9 states × 2 locales.

## Screens
`e2e/screenshots/drops-<state>-<en|am>.png` at 360 × 800 (not committed; `pnpm screens --grep drops`), each through
`checkScreen()`. Frame V2Drops.

| state | en | am | matches the frame? |
|---|---|---|---|
| all | drops-all-en | drops-all-am | yes (after D2–D5) |
| live | drops-live-en | drops-live-am | yes |
| joined | drops-joined-en | drops-joined-am | yes; the sub line hidden (every loaded drop joined: none open) |
| today | drops-today-en | drops-today-am | yes |
| phones | drops-phones-en | drops-phones-am | yes |
| empty-filter | drops-empty-filter-en | drops-empty-filter-am | the end card alone (plan D6; no board frame) |
| loading | drops-loading-en | drops-loading-am | Home's skeleton (G-state) |
| error | drops-error-en | drops-error-am | G-state, as Home |
| offline | drops-offline-en | drops-offline-am | G-state with retry, as Home |
| offline-banner | drops-offline-banner-en | drops-offline-banner-am | the banner over the loaded list, as Home |
| end | drops-end-en | drops-end-am | yes |

## Review findings
Panel: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer, design-match (27 Nov). Fixes in the
"F26b: review fixes" commit, each proven by a break (Tests proven, below); not re-reviewed.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | MAJOR | a free cheapest open drop read "Pay ETB 0 to join" | fixed: a free cheapest → no line (the card says "Join · Free"); test: no line, no "ETB 0" on the page |
| D1 | design (+ quality Q6) | MAJOR | an empty filter (and an empty catalogue) showed the end card's copy twice: EmptyState + end card | fixed: the end card alone is the empty state (plan D6); tests: the copy once, the empty catalogue at 0 |
| D2 | design | MAJOR | the kit DropCard CTA's `px-14` wrapped "ወደ ቀጥታ ጨረታው ይግቡ" to two lines (64 px) | fixed: `pr-14 pl-s-5` (kit drop-card added to owns; Home too); e2e: every card action at its min height, en + am |
| L1 | live-clock (+ quality Q2, spec S1) | MAJOR | "Today"'s server now added up by hand, `now ?? 0` counted from 1970 | fixed: core-ts `serverNowMs`; no tick yet → nothing is today; screen test with a skewed phone and the fake server's offset |
| Q1 | quality | MAJOR | the chips' "one height" check measured the 48 px buttons (always equal); the scroll check read only `overflow-x` | fixed: measures the pills; asserts the row overflows, spans the screen and the last chip lands whole on screen |
| M2 | money (+ quality Q3) | MINOR | the cheapest wiring tested with one open drop | fixed: live ETB 5 under upcoming ETB 20, and ETB 20 under live ETB 30 |
| M3 | money | MINOR | a price from one list while the other was loading | fixed: no price until both lists are in |
| L2 | live-clock | MINOR | the offset wasn't subscribed: Today lagged ≤ 60 s behind the first pong | fixed: `rememberOffset` emits on change, `useServerOffset` reads it (the screen test fails without it) |
| L3 | live-clock | MINOR | no screen test of Today by the offset | fixed with L1 |
| L4 | live-clock | MINOR | the start line's "Today, 8:00 PM" by phone time | fixed in `drop-card.tsx` (server offset); Home's Your drops (`your-drops.tsx`, outside owns) → follow-up |
| L5 | live-clock | MINOR | an upcoming drop's card doesn't refetch at its start | follow-up |
| D3 | design | MINOR | the chip row cut at the page padding, not the screen edges | fixed: FilterChips `className` on the scroll box (`-mx-page-x px-page-x`); e2e: row from 0 to 360 |
| D4 | design | MINOR | 19 px from pill to count row (board 14) | fixed: `mt-s-3` (6 + 8) |
| D5 | design | MINOR | the board's sort arrows missing | fixed: decorative 15 px icon |
| Q4 | quality | MINOR | counts checked with `toContain` | fixed: exact accessible names ("All · 2", "Live now · 1") and the cards by name |
| Q5 | quality | MINOR | the minute tick re-rendered every card | fixed: the cards memoised |
| Q7 | quality | MINOR | the chosen chip survived a hand-over to another identity | fixed: kept with the identity; test. The "jump back when a category returns" half stays (display-only fallback; follow-up) |
| Q8 | quality | MINOR | a drop in both lists counted twice | fixed: `merged` keeps the live copy; unit test |
| Q9 | quality | MINOR | `useOnline` and the list states copied from Home; `isRunning` three times | `isRunning` shared from `drops-filter.ts`; the Home/Drops list-states component → follow-up (Home is outside owns) |
| Q10 | quality | MINOR | a hand-written no-break space | fixed: `noBreak()` |
| Q11 | quality | MINOR | the polite error announced on a failed background refetch | fixed: only when the G-state shows |
| S2 | spec | MINOR | error G-state and the offline banner over a list untested | fixed: `drops-error`, `drops-offline-banner` in en + am |
| S3 | spec | MINOR | README row says todo | rejected: lane mode, the PM owns the README table |
| S4 | spec | MINOR | no Screens section; paging pointed at F27 | fixed: Screens below; paging → F25b |
| S5 | spec | MINOR | "# drops this week" counts every loaded drop, any week | owner's copy call (asked below) |

Notes: `PAGE_MESSAGES.drops` loads the whole `home` namespace for `home.joinFree` (perf, small); the shell's
AppHeader gives the page its h1 "Drops"; "open" excludes drops the user joined (F26a's rule, so the joined state shows
the link alone).

## Gaps
- **Real backend not run:** drop-backend's API doesn't start (its local `.env` lacks the telebirr key path; the owner
  is fixing it). The Drops tab reads the same `GET /drops` Home's smoke flow covers.
- Counts are exact while each list holds ≤ 20 (the first page, plan D1).
- "Today" uses phone time until a live drop on the tab has been followed (no live drop: phone time; contract 0.13.1's
  `X-Server-Time` on REST answers is read nowhere yet: follow-up).

## Copy waiting for the owner
The owner, 27 Nov: chips for PHONE ("Phones" / "ስልኮች") and TV ("TVs" / "ቴሌቪዥን") only, from the board; drops of
other categories show under All, Live now, Joined and Today. Labels still to give, in en and am (no keys added):
- `APPLIANCE`: en —, am —
- `AIRTIME`: en —, am —
- `OTHER`: en —, am —

## Follow-ups
- Page past 20: page the lists (`GET /drops` paging, F25b) once a list can pass 20 per status (plan D1; the owner
  agreed the first page is enough for phase 1, 27 Nov).
- Read `X-Server-Time` (contract 0.13.1, every REST answer) in `packages/api` so "Today" and the start lines use the
  server's clock without a followed live drop (spec S1, live-clock L4).
- Home's Your drops start line by the server's clock (`features/home/your-drops.tsx`, live-clock L4).
- One list-states component for Home and Drops (`useOnline`, loading/error/offline; quality Q9).
- Refetch an upcoming card's drop at its start (live-clock L5).
- A chosen category chip that disappears and returns re-applies itself (quality Q7's display-only half).

## Owner asks
- **"# drops this week"** (handoff, as written) counts every loaded drop, whatever the week: drop "this week", or count
  only this week's drops? (spec S5)
- **Amharic count, one drop:** "በዚህ ሳምንት 1 ጨረታዎች" uses the plural noun; the board gives only the "5" form.
- **Category labels** for APPLIANCE, AIRTIME, OTHER (Copy waiting for the owner, above).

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
| drops filter › no time yet: nothing is today | null counted as today → 1 failed |
| drops filter › a drop in both lists counts once, as running (Q8) | no dedupe → 1 failed |
| Drops › the cheapest open drop free: no line, never "ETB 0" (M1) | a 0 fee priced → 1 failed |
| Drops › the cheapest, live or upcoming (M2) | only the upcoming list → 1 failed |
| Drops › an empty filter / nothing on sale: the end card once (D1, Q6) | the copy drawn again above the end card → 2 failed |
| Drops › Today by the server's clock (L1–L3) | the offset dropped → 1 failed; `rememberOffset` not emitting → 1 failed |
| Drops › a chip chosen by another identity doesn't carry over (Q7) | the identity ignored → 1 failed |
| e2e › the chips stay on one line, one height (Q1) | the pill without `h-chip-h` → en and am failed (pill 18 / 20 px, token 36) |
| e2e › the cards' actions stay on one line (D2) | the CTA back to `px-14` → am failed (the label on two lines), en passed |
| e2e › the chips … scrolling sideways, edge to edge (D3) | the row without its bleed → en and am failed (row at 16, not 0) |

## Found by the first e2e run
- The kit FilterChips' 48 px hit area was a `::before`; checkScreen measures the control's own box (36 px): the button
  is now the 48 px target with the pill drawn inside it (kit test updated).
- The inline "How it works ›" link was a 16 px target: 16 px of inline padding make its box 48 px without moving the
  line.
