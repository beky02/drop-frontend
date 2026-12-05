# F80 report: V3 Home, part 3 — the signed-in Home's top

## Review brief
- **Next up (features/home/next-up/):**
  - `pick.ts`: the pure pick, in this order: outbid, claim, leading, waiting, join, or none. There's no starter.
  - `next-up.tsx`: the section. It follows each running drop the player is in through the card slots and reads Home's
    existing reads. It's lazy, in its own chunk.
  - `next-up-card.tsx`: the card. It has one layout and five bodies.
  - Outbid and leading come from `rowState()`. Your drops kept that rule and My drops uses it, so all three agree.
- **Greeting** (`greeting.tsx`): the device's time of day, the handle from `/me`, and the counts from the live list and
  `/me/drops`. A first visit shows its own line instead of the counts.
- **Get started** (`get-started.tsx`): V3's card. It has 2 steps and a progress bar, and no fold. "Don't show on Home"
  stays.
- **Your drops** (`your-drops.tsx`, `small-card.tsx`): F77's small cards. A running drop shows "Live now". The cards
  follow nothing now.
- **Copy:** `home` messages. The handoff's lines are pasted with placeholders. V2 lines are copied where the same words
  exist. The four new lines (plan D10) were approved by the owner as drafted.
- **Where the risk is:**
  - live: `you` over the row, plus the follower's done flag (overdue, ended, a list's ended row);
  - money: Bid back's fee and the spend line, all from the server;
  - the size gate.
- **Decisions:** plan D1–D17 (auto-approved, chain and lane mode). D10's new copy: the owner's "Approve as drafted"
  (via the PM, 5 Dec 2026).
- **Not done:** the hero (F78), the starter, kits (F83), the vote (F81), analytics.
- **After review:** Your drops shows only the joined drops still to come (the board); the greeting's "more" counts
  those; the follower keeps the room's last `you` through gaps.
- **Files outside `owns`:** `small-card.tsx`, `e2e/home.spec.ts`, `home-screen.test.tsx`.

## Automated gate
| check | result | command |
|---|---|---|
| unit (home, my-drops, me) | PASS: 19 files, 222 tests | `pnpm vitest run src/features/home src/features/my-drops src/features/me` |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS, all routes under 290 kB. `/` **285.61** (main 285.73; first try with Next up in the first load: 290.17, so Next up moved into its own chunk); `/drop` 289.39 (+0.02); `/drop/live` 289.61 (+0.02); `/drop/wait` 285.36 (+0.39, the `home` keys); `/drops` 278.57; `/me` 286.84; `/me/drops` 280.39 | `pnpm size` |
| area e2e | PASS: `home-signed-in.spec.ts` 10/10, `home.spec.ts` 40/40 after the fixes below | `playwright test --project=static e2e/home-signed-in.spec.ts e2e/home.spec.ts` |
| `pnpm check` (lean gate) | run 1 FAIL in the i18n key check: am `home.greetMine` was `{mine, number}`, en a plural. Fixed (am a plural with only `other`, the approved words unchanged, as F77's `livePill`); key check OK, its test 23/23, greeting 6/6. Every unit suite passed in run 1 (mini-app 136 files) | `pnpm check`; `node scripts/check-i18n.mjs` |
| more e2e | PASS: 147 (`api-calls`, `acceptance`, `back`, `me`, `my-drops`) | `playwright test --project=static …` |
| final `pnpm verify`, run 1 (5fc8edeb, main merged in; under the lock) | FAIL in `pnpm check`: one unit test outside F80, `features/me/components/handle-sheet.test.tsx` "says what the rule rules out without a request…" timed out at 5 s under the full suite (mini-app 2,305 of 2,306 passed; every other package green). Alone: **27/27 passed**. F80 changes nothing in `features/me` | `pnpm verify`; `pnpm vitest run src/features/me/components/handle-sheet.test.tsx` |
| the rest of verify (5fc8edeb + docs; after lane A's lock, 700 s) | PASS: build, size (all under 290: `/` 285.60, `/drop` 289.39, `/drop/live` 289.61, `/me/drops` 280.35), e2e live **106 passed**, static **1,049 passed**, dev **2 passed** | the verify chain after `check` |
| combined with F78 (main b4e40c77 merged in, 8874ff10; the `home` JSON merged key by key, no key changed on both sides) | PASS: `pnpm check` (mini-app 138 files, every package green, key check OK); build; size: `/` **286.45** (main with F78: 286.65), `/drop` 289.42, `/drop/live` 289.63, `/me` 286.87, `/drop/wait` 286.18; e2e static **158 passed** (`home`, `home-signed-in`, `home-hero`, `api-calls`, `acceptance`, `messages`) | `pnpm check`; `pnpm build && pnpm size && pnpm build:mock && playwright test --project=static …` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `pick.test.ts` (13): each type, the order, none, `you` over the row, the window, joined unknown. `next-up.test.tsx` (5): outbid from the room with Bid back · `you.nextFeeSantim` and the spend line from `you`; outbid ⇄ leading on `you` messages with `mock.log` unchanged; claim above leading; overdue is no live step; one `sub`. `get-started.test.tsx`: 2 steps, 1 of 2 done. `greeting.test.tsx` (6) |
| 2 | PASS | `e2e/home-signed-in.spec.ts` `home-signed-in-{outbid,leading,claim,waiting,first}-{en,am}`, each through `checkScreen()` |
| 3 | PASS | `next-up.test.tsx` "follows only what Home followed before": the only `sub` is Galaxy's, once. `e2e/api-calls.spec.ts`: F75's per-endpoint budgets |
| 4 | PASS | `pnpm verify` run 1: everything green except one Me unit test that timed out under the full suite (27/27 alone; outside F80); the rest of the chain green (live 106, static 1,049, dev 2); combined with F78: check, build, size and 158 e2e green; every route under 290 kB (`/` 286.45) |

## Tests proven
Each was broken once (the test failed), then restored.
- "outbid first…": the outbid step disabled.
- "claim comes before leading…": the claim step removed.
- "outbid's fee is the room's you.nextFeeSantim…" and "outbid ⇄ leading follows the room's you…": `rowState` given no
  `you` (2 failed).
- "is 15 minutes on the server's clock…": `<=` changed to `<`.
- "no waiting and no join while 'joined' is still unknown": the guard removed.
- "outbid ⇄ leading on the room's you messages, with no request":
  - the follower reporting no `you`;
  - the spend line read from the row;
  - Bid back priced from the row's fee.
- "a drop past its deadline is no live step…": overdue left out of `done`.
- Get started "2 steps…": the total changed to 3.
- greeting "morning 05:00–11:59…": morning moved to start at 06:00.
- greeting "no live drop: only what the player is in": that part dropped.
- Your drops "a live drop: Live now…": the `live` flag not passed.

## Screens
`e2e/screenshots/home-signed-in-<state>-{en,am}.png`, 360 × 800.

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V3 Home (Next up outbid) | outbid | ✓ | ✓ | yes: greeting, NEXT UP · LIVE · 1,284 bidding, name, 0:51, phase line, picture, "Outbid by Meron_19", Bid back · ETB 10, "6 of 10 bids left · spent ETB 28 of 168", Your drops' small cards |
| V3 Home | leading | ✓ | ✓ | the drawn layout, green strip and Back to the live drop (FRONTEND §4.3) |
| V3 Home | claim | ✓ | ✓ | the drawn layout: yellow strip "You won!", Claim your prize, the trophy on the stage (D5) |
| V3 Home | waiting | ✓ | ✓ | the drawn layout: ✓ You're in, Starts in 9:59, Go to waiting room |
| V3 Home · first visit (no starter) | first | ✓ | ✓ | "Welcome to DROP…", Next up join (Join live · ETB 10), Get started 1 of 2 with its bar; "Don't show on Home" is extra (D12) |
| V3 Home (F77's) | returning, returning-leading, first, … | ✓ | ✓ | re-shot with F80's top |

## Review findings
One pass: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 / D1 | spec, design | MAJOR | "you're in N more" counted the live drop the player is in (the board: live + 2 others → "2 more") | fixed in 72a47a5b: "more" counts the joined drops still to come; tests "'more' leaves out the live drop…", "in only the live drop…" (red, then green) |
| L1 | live-clock | MAJOR | after a seq gap, reconnect or hidden page, `you` is null and Next up fell back to the older row (a stale "You're leading") | fixed in 72a47a5b + 1682a06f: the follower keeps the room's last `you` (demoted once a later snapshot shows a bid; the row only when read after it), the card reads it through the pick; tests "a seq gap clears the room's you…" (red before), "a kept you that led stops leading…" (proven by removing the demotion) |
| M1 | money | MAJOR | no test read Next up's Join labels | fixed: "join: the price on the button…" (Join live · ETB 10, Join · ETB 20, Join · Free, no ETB 0); proven by swapping the labels and dropping the free branch |
| Q1 | quality | MAJOR | three of four "done" paths untested | fixed: "an ended drop is no live step…" × 3 (the drop's own read, the room's closed, a list's row); the own read and list row proven one by one; the close reaches Next up five ways (the socket's end, the cache facts, the list rows, the clock at 0, My drops' re-read without the drop), so that test proves the outcome, not one path |
| Q2 / L4 | quality, live-clock | MAJOR / MINOR | a pause skipped the live join for good | fixed: only an end skips; while join is closed the card stays without its button; test "a live join paused…" (red before) |
| M2 / Q4 | money, quality | MINOR | Bid back's price came from the pick (a commit late) while the foot came from the card's own `you` | fixed: strip, fee and foot from one `you` in the card; test "Bid back's price is the card's own you…" (red before) |
| S2 / D2 | spec, design | MINOR | Your drops showed the live drop again ("Live now"); the board shows only the drops to come | fixed: running rows left out (the small card's `live` flag reverted); tests "a running drop is no small card…", "only running drops: no section" (red before) |
| Q3 | quality | MINOR | cards not keyed by drop | fixed: keyed by drop id |
| Q5 | quality | MINOR | the lazy chunk shares `use-overdue` with `/me/drops` | comment corrected; `/me/drops` measured below in the final size run |
| Q6, Q7 | quality | MINOR | greeting tests on the real clock; "no line" asserted before `/me/drops` answered | fixed: Date pinned per hour (9, 14, 20), literal greetings; waits for the query |
| Q8 | quality | MINOR | the overdue test asserted only "not outbid" | fixed: asserts `next-join` exactly |
| Q9, S3 | quality, spec | MINOR | the window tested against its constant; no leading-vs-waiting case | fixed: literal 15 × 60,000 (proven with 20 min) and the server's clock; "leading comes before waiting" (proven) |
| L5 | live-clock | MINOR | the follower never kept the server offset; the window by hand | fixed: the follower remembers the offset in the slots; `startsWithin` through core-ts `remainingMs` |
| D5, D6, D8, D9 | design | MINOR | phase line weight; the claim card hollow; Get started's markers, weights, dividers, "Go ›"; the hide link's spacing | fixed |
| D7 | design | MINOR | the claim shot named the live Galaxy; F77's returning-leading showed the claim | fixed: the claim on its own prize; returning states clear the claim (leading holds `/me`) |
| L2 | live-clock | MINOR | at the phone's 0:00 the step leaves before a last-second reset | follow-up: `use-overdue.ts` is the shared rule My drops uses (reviewed in F12d); the hold belongs there for both |
| L3 | live-clock | MINOR | a row overdue at its read paints one frame of Bid back | follow-up (one commit; the button is a link) |
| L6 | live-clock | MINOR | the strip stays bright while the clock is stale; no paused pill | follow-up |
| D3, D4, D10, D11 | design | MINOR | card padding 12 vs 16 px, the picture tile vs a free picture, the small card's size, the clock's size | follow-up: CardBox, Stage and SmallCard are F77's shared parts (outside `owns`) |
| Q10 | quality | MINOR | `checklistFolded` and the kit's `MiniDropCard` unused | follow-up (both outside `owns`) |
| S4 | spec | MINOR | plan and report out of date | fixed (plan: D11, AC3, test names, lazy) |

Not re-reviewed: the fixes above (one pass, the owner's "less testing"); each has its own test, red before or proven by a break.

## Self-review
- Server is right: outbid and leading only from `you`, or the row until `you` comes. Bid back is a link with no bid,
  and nothing is patched.
- Money:
  - integer santim throughout, `formatEtb` at render;
  - the only arithmetic is bids left, an integer count;
  - no literal fees.
- Clock: the live clock goes through `useCardClock` (server offset, one ticker). Waiting's countdown uses core-ts
  `remainingMs` with the slots' offset. The greeting reads the device's hour, which is the spec's rule and not a
  countdown.
- Idempotency: no new write. The hide keeps F26a's key.
- New values: Bid back's fee comes from `pick.feeSantim` (`you` else the row), the spent amount from `you` else the
  row, and the maximum from the snapshot else the row. Each is shown in one place.
- Async tests: each waits on its data. The fake-live tests advance the timers after each push.
- Static export: no route or config change.
- Boundaries and privacy: handles only, never a mask.
- Copy: in both languages through `home`. D10's four lines were approved as drafted; the stored Amharic was compared
  with the sent lines character by character (all four equal).
- Screens: every state in am and en.
- Docs: the plan's file list matches, plus `home-screen.test.tsx` (one assertion scoped to Starting soon).

## Gaps
- A `you` that comes before any snapshot has no leader handle, so the strip says "Outbid" alone (`home.mOutbid`).
- The probe's IntersectionObserver path is not unit-tested (jsdom has none: every mounted probe counts as near); the
  e2e runs exercise it in Chromium.

## What changed
- The signed-in Home's top, in V3's order: the greeting (time of day, what's live, what you're in), Next up (outbid,
  claim, leading, waiting, join; no starter), Get started (2 steps), Your drops (small cards for the drops to come), then
  F77's Starting soon and the winners.
- Next up is picked on the phone from Home's existing reads and the room's `you` (kept through gaps), changes in place
  with no request, shows only the server's numbers, and is its own chunk (`/` 286.45 kB with F78).
- Bid back is a priced link to the live room; Join and Claim go to their own pages.
- Copy: the handoff's lines, V2's where the words exist, and four lines the owner approved as drafted.

## Deviations from the design
- "Don't show on Home" is under Get started (D12).
- The claim card shows a trophy in place of the prize's picture (D5).

## Owner decisions
- D10, the four new copy lines (`greetMorning`, `greetAfternoon`, `greetSub`/`greetLive` plurals, `greetMine`), en and
  am: **"Approve as drafted"** (the owner, via the PM, 5 Dec 2026).

## Contract requests
None. There are no new reads.

## Follow-ups
- L2: hold the live step at 0:00 while the socket speaks, until its end, in `my-drops/use-overdue.ts` (My drops too).
- L3: the row's overdue-at-read worked out during render (no one-frame Bid back).
- L6: dim the strip and foot while the clock is stale; a paused pill.
- D3, D4, D10, D11: Next up's 16 px padding, a free-standing picture, the small card's size, the clock size (F77's
  shared CardBox, Stage, SmallCard).
- `home-ui.ts`'s `checklistFolded` is unused since V3's card has no fold. The store can go with its test lines.
- The kit's `MiniDropCard` is no longer used by Home (My drops doesn't use it either). Remove it if nothing else does.
