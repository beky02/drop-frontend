# F83 plan: the contract sync, kits, launch mode, the receipt split, each card's own max, a guest's offset

Auto-approved (chain mode, lane A; the PM's brief of 5 Dec 2026). The lead's scope pass was skipped: the PM wrote this
spec and its review panel today and asked for lean usage (the owner's "less testing").

## Understanding
Step 1 synced the contract, 0.13.38 → 0.13.42, as its own commit (194e9bf4). It brought the mocks to the new required
fields. 0.13.39, 0.13.40 and 0.13.42 are descriptions only.

Now Home uses B33's additions:
- business kits get their own "Start a business" row of big cards, a hero slide and a strip on the mix slide. They leave
  the product lists;
- each kit card shows its own max (`DropSummary.maxSpendSantim`);
- launch mode (`/config` `display`) hides small player counts on the cards, the hero and the final card;
- the winner slide gets its receipt split ("ETB 10 entry + 5 bids … ETB 38") and "980 players";
- a guest's countdowns run on the server's clock, taken from the token-less `/drops` and `/winners` answers'
  `X-Server-Time` (lowest round trip, through the live client's time sync). Never from `/config`.

All of this uses no new reads.

## Doc conflicts and decisions
Each one is settled by `docs/v3/plan.md`, the contract, or a technical call (the PM decides those: the owner, 5 Dec).
D1 and D4 went to the PM, who said yes to both (5 Dec 2026, "F83: yes to both"). **D1 is a spec change:** it replaces
the spec's `kind=product` / `kind=kit` reads.

- **D1, kits split on the client, not by `kind=` reads (spec scope 2 vs AC4).** Asking `kind=product` for the lists and
  `kind=kit` for the row adds 1–2 `/drops` reads to Home, which breaks AC4 ("Home's request count isn't higher than on
  main"). It also splits the list cache that Home shares with Drops, My drops, Me and Wallet: `api-calls.spec.ts` (m),
  "Home → Drops → Home: no repeat read", would fail. 0.13.41 also says to filter on `product.kind` anyway, because a
  0.13.40 server ignores `kind`.

  So Home keeps today's two unfiltered reads (`status=live`, `status=upcoming`, the same query keys), and TanStack
  `select`s split them by `product.kind`:
  - KIT goes to the kits row and the hero's kit slide and strip;
  - anything else (a missing `kind` reads PRODUCT) goes to "Live & coming up", Starting soon and the rest of the hero.

  Live kits stay (in the row). All drops (V2) is unchanged. The mock still serves `kind=` per the contract (tested in
  the sync commit).
  - **The PM's yes (5 Dec 2026):** a spec change, replacing the `kind=` reads.
  - The limit: a kit sits in the unfiltered list, which reads at most 10 pages of 20 (`MAX_DROP_PAGES`). A kit past
    that cap wouldn't reach the row. That's fine at today's numbers; a follow-up is due for when kits are many (a
    `kind=kit` read then, or drop-backend's Home view).
  - "See all N drops" counts every drop still to play, kits included, since Drops lists them all (the PM).
- **D2, the kits row** (FRONTEND §2 item 7, §5.3; the board's markup in `docs/tasks/F78/V3Slides.dc.html`):
  - the heading "Start a business" with "See all ›" (→ `/drops/`);
  - the sub-line "Win a whole kit to open a small business." plus "Same rules: {fee} to join, max {max}." from
    `/config` `defaultDrop` (the owner's "default terms" call). No answer, or a free default drop, shows the first
    sentence only;
  - big cards 300 px wide in a sideways scroll (gap 12, the page padding, the last card peeking);
  - "Coming next: coffee stand, juice bar and tailoring kits." under the row;
  - no kits: no section (FRONTEND §9);
  - kits by `startAt`, live first (the lists' order, merged), up to 6 (BACKEND §3).
- **D3, the big card:**
  - the stage (196 px) with the UPCOMING or LIVE pill, or "✓ You're in";
  - the Business kit tag, the name (the card's stretched link to the drop detail), and the item chips "{qty} × {name}"
    (the contract's own "2 × PS5 console" form: an item name has no plural in one language);
  - the prize box: "Prize worth ETB 230,000" | players (bold) and the date;
  - the "Max spend {max}" chip from the card's own `maxSpendSantim` (hidden when a 0.13.40 answer lacks it);
  - "Starts in" with 4 boxes (days · hrs · min · sec) on the shared ticker and the server offset;
  - the button (Join · fee, You're in · waiting room, a guest's soft Join → sign-in).

  No bell (the owner). A live kit gets the LIVE pill, "{n} bidding · Live now" and its button (Join live · fee / Back to
  the live drop), with no clock and no socket follow: the live big card isn't drawn, and following kits would cost
  live slots (follow-up). An upcoming kit at 0 shows 00 boxes until its row says LIVE (as a guest's card does).
  Amounts come from the drop (rule 7).
- **D4, launch mode** (`/config` `display`; FRONTEND §7, BACKEND §6):
  - a count is shown when it is above 0 and at or over `minPlayersToShow`;
  - with `launchMode` on, a lower one is hidden;
  - with launch mode off, a lower one is hidden only on a SCHEDULED drop (BACKEND §6's "brand-new drops": not started
    yet; the PM's yes, 5 Dec 2026). An upcoming card under the threshold hides its count; a live one shows it.
  - "0 players" is never shown.
  - Until `/config` answers, or when its answer has no `display` (a 0.13.40 server), counts are judged as in launch mode
    with 50: a flash of "3 players" is what launch mode exists to prevent.

  It applies everywhere Home shows a count:
  - the short, row and big cards' players or bidding line (the line keeps its "when");
  - the hero's mix card "N bidding", the live slide's eyebrow (→ "Live now"), the kit slide's players and the winner's
    "980 players";
  - the final card's pill (→ "1 drop live now", without "· N bidding").

  With no winners the first-winners card already shows (F77), and the hero's winner slide and strip drop out (F78).
- **D5, the winner receipt (Q2 answered):**
  - the slide reads "Won on {date} · {n} players";
  - the receipt row reads "{entry} entry + {n} bids … {total}": `entryFeeSantim`, `winnerBidsUsed`,
    `winnerSpentSantim`, formatted at render;
  - F78's "{n} bids" row stays for a free entry (no "ETB 0 entry"), for an answer without `entryFeeSantim` (a 0.13.40
    server), and for numbers that can't add up (entry over the total);
  - players follow D4.
- **D6, the hero's kit slide and strip** (FRONTEND §3.1 slide 4, BACKEND §4):
  - the next kit by start time (live first);
  - the order is mix, winner, poster, kit, live; nothing live gives winner, poster, kit; max 5.
  - The kit slide has the tag, "Start a business. / Win the whole kit.", and a mint card with the picture, name · worth,
    item chips, players and day/time, and the receipt row "Max spend per player … {its max}" (the kit's own).
  - The mix slide's strip reads "Win a whole {name}" over "{when} · {first two items} · max {its max}". It is left out
    with no kit.
  - Both link to the kit's drop detail. The kit picture floats with motion on (3.6 s, reduced motion off).
- **D7, a guest's offset (scope 6; 0.13.41's server time rule):**
  - Home puts a sampler on its API client (`api.use`, once per client, `useListClock` first thing in HomeScreen). It
    takes the send and receive times and the `X-Server-Time` (epoch ms) of each token-less `GET /drops` and
    `GET /winners` answer;
  - `/config`, every other read and any request that carried a token never count;
  - the readings are smoothed by the live socket's pong rule (TDD §6.3: the lowest round trip of the last 5,
    offset = server − (sent + rtt/2), whole ms);
  - `useHomeOffset()` = the socket's pong offset (`useServerOffset`) ?? the lists' offset ?? none;
  - the cards' counters, the turn at 0, the date lines and the hero's minute use it. A signed-in player gets the same
    offset before a followed drop's pong (the same reads, the better clock).
  - *Changed during the gate:* the sampler first sat in `@drop/api` (on `dropsQuery` and `winnersQuery`), smoothed by
    `@drop/live`'s exported `createTimeSync`. That cost every route and pushed `/drop/live` to 290.2 kB, over the gate.
    `@drop/live`'s module alone, imported into Home's first load, regrouped the chunks Home shares with the Detail and
    the room (+0.3 kB on both, measured three ways). So the sampler and the same rule (the window, the min-RTT pick,
    the rounding) now live in `features/home/server-offset.ts`, with tests that pin them. No `packages/api` or
    `packages/live` change remains beyond the sync.
- **D8, the signed-in Home (built here: the PM, 5 Dec 2026, "do it here in F83"; F80 merged, lane B's F84 touches only
  app-shell):** Starting soon is products only; "Start a business" (`LazyKitsRow`, the strong Join) sits under it, from
  HomeScreen's kits; Next up and the greeting read every drop, kits included, so a joined kit's waiting step stays.
  HomeScreen keeps each of its two queries three ways (products, kits, every drop) through `select`: no extra read.
- **D11, the big card's width** is `min(300px, 100vw − 72px)`: 300 px from a 372 px screen up, 288 px at 360 px. The
  next card then peeks 32 px, and its button is never a sliver narrower than axe's 24 px target (checkScreen).
- **D9, copy:** from `docs/drop-handoff-v3/strings/*.json` by script (Amharic never retyped). Amounts, names and dates
  become ICU placeholders (`ETB 10` → `{fee}`, `ETB 168` → `{max}`, "game zone kit" → `{name}`). New keys sit in their
  own `kits` and `launch` blocks in `messages/home`, plus `hero.wMath` and `hero.wWhenN`.
- **D10, outside `owns`:** `e2e/live-backend.smoke.ts`, one line: F26a's step looked for a guest's "Starting soon",
  which has been "Live & coming up" since F77. The smoke runs in order, so that stale step stopped every later step;
  it now accepts either heading. The `config/` fallback stays as the sync left it (D4's rule lives in `features/home`).
- **0.13.39 / 0.13.40 / 0.13.42:** nothing to build (their "Frontend" notes). 0.13.40's ws-events note (nothing newer
  than a sub's answer comes before it) needs no change.

## Design
- **Reads:**
  - `GET /drops?status=live|upcoming` through `dropsQuery` (the same keys, `asSpectator` + `sharedServerTime`);
  - `GET /winners` through `winnersQuery` (+ `sharedServerTime`);
  - `GET /config` through `useConfig` (`display`) and `useDefaultDrop` (the sub-line).

  No new operation and no new key. Error codes as today: a failed list read is the G-state; a failed `/winners` takes
  only its slides.
- **Kinds:** `features/home/kinds.ts` holds `isKit`, `onlyProducts` and `onlyKits`. `home-screen.tsx`'s
  `useList(tab, kind, select, deps)` adds the kind (product, kit, or all for the signed-in Home, D8) to the memoised
  `select`. The kits use two more observers on the same two queries (no fetch).
- **Launch mode:** `features/home/launch-mode.ts` holds `showsCount(count, status, display)` and `useShowsCount()`. The
  hook reads `/config` as the query cache holds it (the boot's read), with no observer of its own.
- **Offset:** `features/home/server-offset.ts` (the sampler middleware, the min-RTT rule, `useHomeOffset`).
- **UI:**
  - `features/home/kit-card.tsx` (the big card, `FourBoxes`);
  - `features/home/kits-row.tsx` (the section), loaded lazily by `kits-row-lazy.tsx` behind `LazyPart`, below the fold
    (the 290 kB gate);
  - hero: `pick-slides.ts` (kit and strip), `slides.tsx` (KitSlide, KitStrip, the receipt, players), `hero.tsx` (kits,
    the offset minute);
  - `final-card.tsx` (the pill).
- **Money shown:**
  - the card's max (`maxSpendSantim`), prize (`referencePriceSantim`) and button fee (`entryFeeSantim`);
  - the receipt's entry (`Winner.entryFeeSantim`) and total (`winnerSpentSantim`);
  - the sub-line's fee and max (`defaultDrop`).

  All santim, `formatEtb` at render, no literal.
- **No idempotency key:** nothing here writes.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Guest home | `/` guest | the kits row (two kits), its sub-line, Coming next | e2e: two KIT drops added to the mock db while `/drops` is held | `home-kits-{en,am}` |
| V3 Guest home (hero slides) | `/` guest | kit slide | e2e: a KIT drop added, the hero brought to its slide | `home-hero-kit-{en,am}` |
| same | `/` guest | mix with the kit strip | e2e: a KIT drop added, slide 1 | `home-hero-mix-kit-{en,am}` |
| same | `/` guest | winner with the receipt split | existing `home-hero-winner` (now with the split and players) | `home-hero-winner-{en,am}` |

Launch-mode states and the big card's live and joined states are unit-tested (no new screens: the owner's "less
testing").

## Files
- `apps/miniapp/src/features/home/kinds.ts` (+ test), `launch-mode.ts` (+ test), `server-offset.ts` (+ test: the
  shared answers' clock, D7).
- `apps/miniapp/src/features/home/kit-card.tsx` (+ test), `kit-parts.tsx`, `kits-row.tsx`, `kits-row-lazy.tsx`.
- `apps/miniapp/src/features/home/home-screen.tsx`: product lists, kits and every drop by `select`.
- `apps/miniapp/src/features/home/signed-in-home.tsx`: Starting soon products only, the kits row, Next up and the
  greeting on every drop (D8, the PM's "do it here").
- `apps/miniapp/src/features/home/guest-home.tsx`: the kits row, the hero's kits.
- `apps/miniapp/src/features/home/home-card.tsx`, `card-parts.tsx`: launch-mode counts, `useHomeOffset`.
- `apps/miniapp/src/features/home/final-card.tsx`: the pill under launch mode.
- `apps/miniapp/src/features/home/drop-list.tsx`: "See all N" counts the guest's kits too (the PM); no empty state
  when only kits are on sale (review Q5).
- `apps/miniapp/src/features/home/next-up/next-up-card.tsx` (+ test): its three counts under launch mode (review S1;
  the spec's owns allows F80's files where launch mode hides counts).
- `apps/miniapp/src/features/home/hero/loop.ts`: the kit picture's bob.
- `apps/miniapp/src/features/home/hero/{pick-slides,hero,slides}.tsx` (+ tests, `test-data.ts`).
- (The briefcase, shield and calendar icons sit in `kit-parts.tsx`: only the lazy chunks load them.)
- `packages/i18n/src/messages/home/{en,am}.json`: the `kits` and `launch` blocks, `hero.wMath`, `hero.wWhenN`.
- `e2e/home.spec.ts`, `e2e/home-hero.spec.ts`: the screens above.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | commit 194e9bf4 `contracts: sync 0.13.42` | the sync alone; `pnpm check` recorded in its message (load failures re-run alone) |
| 2 kinds | `kinds.test.ts`; `home-screen.test.tsx` "kits leave the lists for their row; no extra read" | KIT to the row, PRODUCT/missing to the lists, 2 `/drops` reads |
| 2 big card | `kit-card.test.tsx` | upcoming (4 boxes, max, chips, prize, players), joined, live, guest soft Join, no max without the field |
| 2 launch mode | `launch-mode.test.ts`; `home-card` / `kit-card` / `hero.test.tsx` / final card cases | the threshold on cards, hero and final card; never "0 players" |
| 2 max | `kit-card.test.tsx` "the card's own max" | `maxSpendSantim`, not the detail, not `defaultDrop` |
| 2 receipt | `hero.test.tsx` "winner: the receipt adds up" | entry + n bids … total, players; the fallbacks |
| 2 offset | `server-offset.test.ts`; `home-screen.test.tsx` "a guest's clock (F83)" | readings from token-less `/drops` and `/winners` only; the min-RTT rule; a guest's counter on the server's clock; `/config`'s header ignored |
| 3 | `e2e/home.spec.ts` `home-kits-*`, `e2e/home-hero.spec.ts` `home-hero-kit-*`, `home-hero-mix-kit-*` | checkScreen() green, en + am |
| 4 | `e2e/api-calls.spec.ts` unchanged (signed out: `/drops` 2) and (m) | no higher request count |
| 5 | final `pnpm verify`; the smoke against local drop-backend 0.13.42 | at the end |

## Risks
- **Money:** every amount from the drop, the winner or `defaultDrop`; tests assert exact strings.
- **Live/clock:** the offset is a fallback under the pong offset, min-RTT smoothed; `/config` excluded (tested). Kits
  aren't followed (no slot cost).
- **Bundle:** the kits row is lazy; the hero's kit slide sits in the hero's chunk; `/` must stay under 290 kB.
- **Old server (staging 0.13.40):** missing `kind`, `items`, `maxSpendSantim`, `display`, `entryFeeSantim` and
  `registeredCount` each fall back (D1, D3, D4, D5).
- **Privacy:** no phone numbers added.

## Out of scope
- A live kit's clock on its big card (D3).
- F77's L7, a spread re-read when a guest's card reaches 0. It would add a read at a shared moment and needs its own
  design (follow-up).
- The vote (F81), Telegram (F82), admin, analytics.
- Kit items on the drop detail (V2 page; the handoff's API note).

## Sub-tasks
None (one reviewable PR, about 1,200 lines with tests).
