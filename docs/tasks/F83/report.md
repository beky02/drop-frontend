# F83 report: the contract sync, kits, launch mode, the receipt split, each card's own max, a guest's offset

## Review brief
- **Sync (its own commit, 194e9bf4):** contract 0.13.38 → 0.13.42. The mocks and fixtures carry `kind`, `items`,
  `maxSpendSantim`, `display` and Winner's `kind`, `registeredCount` and `entryFeeSantim`, and the mock `GET /drops`
  takes `kind=` with cursors tied to it. 0.13.39, 0.13.40 and 0.13.42 are descriptions only. Files: `contracts/`,
  `packages/api` (generated, mocks), `config/fallback.ts`, two test fixtures.
- **Kits:**
  - `kinds.ts` splits kits from products on the client, from Home's same two list reads (plan D1: `kind=` reads would
    add reads and split the list cache Drops shares);
  - `home-screen.tsx` keeps each list query three ways through `select` (products, kits, every drop); the signed-in
    Home (D8, the PM: "do it here") has Starting soon products only, the kits row, and Next up and the greeting on
    every drop (a joined kit's waiting step);
  - `kit-card.tsx`, `kit-parts.tsx` and `kits-row(-lazy).tsx` draw "Start a business" (lazy, below the fold).
- **Launch mode:** `launch-mode.ts` (plan D4; it reads the cached `/config`, no observer), applied in `home-card.tsx`,
  `kit-card.tsx`, `hero/slides.tsx` and `final-card.tsx`.
- **Hero:** `pick-slides.ts` gives the kit slide and the mix's kit strip; `slides.tsx` adds KitSlide, KitStrip, the
  receipt split and players; `loop.ts` adds the kit picture's bob.
- **A guest's offset:** `server-offset.ts` (plan D7). Home puts a sampler on its API client for token-less
  `/drops`/`/winners` answers' `X-Server-Time`, smoothed by the lowest-RTT-of-5 rule; `useHomeOffset()` = pong ??
  lists. The cards, date lines and hero use it.
- **Risk:**
  - the kit max and the receipt (money lines from the drop and the winner);
  - the offset (never `/config`);
  - the route gate: `/drop/live` was over before D7's change, now +0.02.
- **Decisions:** plan D1–D11, auto-approved (chain mode). The PM said yes to D1 (the client split: a spec change, and
  "See all N" counts every drop) and to D4 ("brand-new" = SCHEDULED), 5 Dec 2026.
- **Not done:**
  - a live kit's clock (D3);
  - F77's L7 spread re-read at 0.

## Automated gate
| check | result | command |
|---|---|---|
| sync commit 194e9bf4 | `pnpm check`: every turbo task green except `miniapp#test`. It failed 31 tests in 5 files under load 25.9 (lane B running), and those 5 files pass alone (108/108). The format step didn't run that time; it would flag `drops.test.ts` (formatting only, fixed in d022d5db). Recorded as it is, without rewriting the branch (the PM, 5 Dec 2026) | `pnpm check`; `pnpm vitest run <the 5 files>` |
| unit (Home) | PASS, 194 tests in 19 files after the review fixes | `pnpm vitest run src/features/home` |
| `pnpm check` (95306463 + the PM's yes) | turbo PASS (unit mini-app 2,377, api 1,759+, ui 507, live 268…), golden, keys and contract-generated all PASS. format:check FAIL (script-edited files), fixed by prettier in d022d5db | `pnpm check` |
| build (live) and size | PASS. Before D7's change `/drop/live` was **290.2** (over the gate). After it, and with F80 merged in: `/` **289.16**, `/drop` 289.44, `/drop/live` 289.66, `/me` 286.89, `/drop/wait` 286.72; every route under 290 | `pnpm build && pnpm size` |
| area e2e (home, home-hero, home-signed-in, api-calls, shell) | run 1: 100 passed, 6 failed (checkScreen on the kit card: the name link, cut-off text, axe target-size), all fixed. Run 2: **106 passed** | `playwright test --project=static …` |
| smoke vs local drop-backend (0.13.43 on main: polls added over our 0.13.42) | run 1: step 1 passed, then 500 INTERNAL on every list and `/winners` (drop-backend's dev database was behind its code). Their PM migrated it to 0026 and restarted. Run 2: steps 1–3 passed; step 4 (F26a) still looked for a guest's "Starting soon", "Live & coming up" since F77, and the steps run in order, so every later step was skipped. Fixed in 5c7dde95 (either heading). Run 3 (5c7dde95): **22 passed**, then step 23 (F49: the live cards cut off) failed: one live clock on the signed-in Home kept running with the socket cut ("2:48" → "2:46"), and the 13 steps after it didn't run. **Main's run** (a scratch worktree of main with only the F26a line, same backend): 22 passed, the same step failed the same way ("0:27" → "0:25"). Outside F83, recorded both; follow-up | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke` |
| final `pnpm verify` (2836b7b1 + F77's AC5 fix 082fff75; main merged, unchanged since) | **PASS on run 1**, 23:28–23:41 EAT under final-verify.lock and `caffeinate -i`, battery 73 → 64% with the lid open (the PM's rule: AC, or ≥ 50% lid open). check PASS (unit mini-app 2,388, api 1,760, ui 507, live 268, core-ts 187, practice 137, config 59, i18n 37, telebirr 15; golden 431; keys; contract-generated; format; static export), build PASS, size PASS (`/` **287.89**, `/drop` 289.33, `/drop/live` 289.54, `/me` 286.78, `/drop/wait` 286.62: every route under 290), e2e live **106 passed**, static **1,071 passed**, dev **2 passed**, **0 flaky** | `pnpm verify` |
| F77's AC5 e2e ("a live card's clock matches…") | before: red alone 5/5 here and 3/3 on a scratch build of main (it read the "–:––" placeholder). The fix (082fff75, test only) waits for the lobby's first clock. After: green in the verify and alone 3/3 and 2/2. Proof: with the live clock 5 min off (`live.remainingMs(now + 300000)`, restored) it goes red | `playwright test --project=static e2e/home.spec.ts --grep AC5` |
| after merging main with F84 (the guest Home's bottom nav; 576c31ce) | check **PASS**, build and size **PASS** (`/` 287.89, `/drop` 289.33, `/drop/live` 289.55), e2e home, home-hero, home-signed-in, shell and api-calls **112 passed**, 0 flaky. That's the run for what F84 can touch; the full verify ran just before it | `pnpm check && pnpm build && pnpm size`; `playwright test --project=static …` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | met in substance (see the gate's first row) | commit 194e9bf4 alone: `contracts/`, generated `packages/api`, mocks, fallback, two fixtures; its check red only on load-timeouts (green alone) and one formatting warning |
| 2 kinds | PASS | `kinds.test.ts`; `home-screen.test.tsx` "a kit goes to Start a business…" (two `/drops` reads, both unfiltered), "signed in (plan D8)…", "a joined kit starting within 15 min…", "only kits on sale…" |
| 2 big card | PASS | `kit-card.test.tsx` (14 tests: upcoming, own max, no max, joined, live, guest, 00 at start, free kit, null worth, launch mode, the lists' offset, ended in cache) |
| 2 launch mode | PASS | `launch-mode.test.ts`; `kit-card.test.tsx`; `home-screen.test.tsx` "launch mode (plan D4)…" (live, upcoming and final cards); `hero.test.tsx` launch tests; `next-up.test.tsx` "launch mode (F83 D4): 12 / 0 players…" |
| 2 max | PASS | `kit-card.test.tsx` "the card's own max…"; `hero.test.tsx` "the mix slide's kit strip…", "a kit without maxSpendSantim…" |
| 2 receipt | PASS | `hero.test.tsx` "winner: the receipt adds up…", "winner's receipt without a paid entry…" |
| 2 offset | PASS | `server-offset.test.ts` (5 tests: lists only, never `/config`, `/drops/{id}` or `/me`; not with a token; once per client; min-RTT; ageing); `home-screen.test.tsx` "a guest's clock (F83)"; `kit-card.test.tsx` "the boxes on the shared lists' offset…" |
| 3 | PASS | `home-kits-{en,am}`, `home-hero-kit-{en,am}`, `home-hero-mix-kit-{en,am}` through `checkScreen()` |
| 4 | PASS | `api-calls.spec.ts` unchanged and green (signed out: `/config` 1, `/drops` 2, `/winners` 1; (m) no repeat read); the kits come from the same two reads |
| 5 | verify PASS (above); smoke: 22 steps passed, step 23 red here and on main the same way (outside F83; above) | `pnpm verify`; `pnpm smoke` |

## Tests proven
Each behaviour broken once, its test seen red, then restored.
- `server-offset.test.ts` "the token-less lists' and winners' X-Server-Time set it; /config…never do": `/config` added to the sampled paths → red.
- `server-offset.test.ts` "a GET /drops that carried a token…": the Authorization check dropped → red.
- `home-screen.test.tsx` "the lists' X-Server-Time sets the counter…": `useListClock` not called in HomeScreen → red.
- `kinds.test.ts`: `isKit` as `kind !== "PRODUCT"` (a missing kind read as a kit) → red.
- `launch-mode.test.ts`: `>=` → `>` (the threshold itself hidden) → red; the SCHEDULED rule dropped → red.
- `hero.test.tsx` "winner: the receipt adds up…": `receiptEntry` always null (no entry split) → red (and the launch-mode test's receipt line).
- `hero.test.tsx` "launch mode…" and "before /config answers…": the mix card's count drawn regardless of `shows` → red.
- `hero.test.tsx` "the mix slide's kit strip…" and "a kit without maxSpendSantim…": the strip's max as a literal ETB 168 → red.
- `kit-card.test.tsx` "upcoming…" and "the card's own max…": the chip's max from `entryFeeSantim` → red.
- `kit-card.test.tsx` "upcoming…": the 4 boxes in the wrong order → red.
- `kit-card.test.tsx` "launch mode (plan D4)…" and "launch mode off: a kit not started yet…": the count drawn regardless → red.
- `home-screen.test.tsx` "a kit goes to Start a business, never to Live & coming up…": `onlyProducts` keeping kits → red.
- `home-screen.test.tsx` "the lists' X-Server-Time sets the counter…": `useHomeOffset` without the lists' offset (the phone's clock) → red.
- `home-screen.test.tsx` "launch mode (plan D4): the live card and the final card…": the final card's pill with the count regardless → red; the live card's count regardless → red.
- `server-offset.test.ts` "the lowest round trip of the last 5 wins": the highest round trip picked → red.
- `home-screen.test.tsx` "a kit goes to Start a business…" (See all 3 drops): the kits left out of the count → red.
- `next-up.test.tsx` "launch mode (F83 D4): 12 / 0 players…": the join card's guard removed → red (2).
- `home-screen.test.tsx` "launch mode (plan D4)…": the upcoming card's guard removed → red (S2).
- `server-offset.test.ts` "a reading older than 2 minutes…": the age filter removed → red.
- `kit-card.test.tsx` "the boxes on the shared lists' offset…": the offset replaced by 0 → red.
- `kit-card.test.tsx` "a live kit its own cache says ended…": the ended check removed → red.
- `kit-card.test.tsx` "launch mode (plan D4): a live kit's small count…": the count drawn regardless → red.
- `home-screen.test.tsx` "only kits on sale…": the kits-only check removed → red.
- `kit-card.test.tsx` "no worth (null)…" and `home-screen.test.tsx` "a kit on other terms…": the guard removed → red (M2, M1).
- `home-screen.test.tsx` "a joined kit starting within 15 min…": Next up given the products-only lists → red (D8).
- `home-screen.test.tsx` "signed in (plan D8)…": Starting soon given every drop → red (D8).
- `e2e/home.spec.ts` "AC5: a live card's clock matches…" (F77's, fixed here): with the live clock 5 min off
  (`live.remainingMs(now + 300000)`) → red; restored → green 2/2.
- Found by the suite, not by a break: `home-screen.test.tsx` "no /config answer: no Max tick" (F77) went red when `useShowsCount` used a disabled `/config` observer (the query took the app's default client); green with the cache read.

## Screens
`e2e/screenshots/<name>-{en,am}.png`, 360 × 800, each through `checkScreen()`.

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V3 Guest home | kits (Start a business, two kits, the sub-line) | ✓ | ✓ | yes; the card 288 px at 360 (D11); the prize box wraps its date and players |
| V3 Guest home (hero slides) | kit slide | ✓ | ✓ | yes after design D1–D5 (players left, the time in bold green, shield, white glow, white chips, ተጫዋቾች) |
| same | mix with the kit strip | ✓ | ✓ | yes; items never split (D6) |
| same | winner (receipt split, players) | ✓ | ✓ | yes; "2,960 players" kept together (D7) |
| V3 Home and every F77/F78/F80 state | unchanged states re-shot | ✓ | ✓ | as main |

## Review findings
One pass: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper, live-clock-reviewer (the spec's panel). They ran on 96bf35b2; the quality reviewer also read 8ec96684 and d022d5db. No BLOCKER.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MAJOR | Next up's cards print "0 players", "12 players", "N bidding" with no launch-mode threshold | fixed in 4dded7c3 (the spec's owns: F80's files where launch mode hides counts; the PM told): three guards, `next-up.test.tsx` 12 and 0, proven |
| S2 | spec | MAJOR | the upcoming short/row card's guard untested | fixed in 4dded7c3: asserted in the launch test, proven |
| S3 | spec | MAJOR | signed in: no kits row, kits as plain cards in Starting soon; nobody owns the rest | fixed here (the PM: "do it here in F83"): Starting soon products only, the kits row, Next up and the greeting on every drop; tests "signed in (plan D8)…" and "a joined kit starting within 15 min…", both proven |
| M1 | money | MINOR | the "Same rules" sentence above a kit on other terms | fixed in d022d5db, proven |
| M2 | money | MINOR | "Prize worth" without a figure for a null worth | fixed in d022d5db, proven |
| M3 | money | MINOR | exact-string tests for a free kit and a missing defaultDrop | fixed in d022d5db (guards) |
| D1–D5 | design | MINOR | kit slide: the players/time row, shield, white glow, white chips, the slide's own Amharic word | fixed in 4dded7c3 (re-shot) |
| D6, D7 | design | MINOR | "2 × PS5" and "2,960 players" split across lines | fixed in 4dded7c3: no-break spaces (re-shot) |
| D8 | design | MINOR | "ETB" smaller than the amount in the prize box | follow-up (the shared `Prize`, every card) |
| D9 | design | MINOR | the kits shot doesn't show "Coming next" | rejected: the line is asserted by `home-screen.test.tsx`; the shot shows the row from its heading |
| D10 | design | MINOR | `#bdefe0` inline | rejected: a token loads on every route (F78's D26); FRONTEND §1's kit line |
| L1 | live-clock | MINOR | readings never age out | fixed in 4dded7c3: older than 2 min dropped, proven |
| L2 | live-clock | MINOR | an X-Server-Time over MAX_SAFE_INTEGER | fixed in 4dded7c3 (`Number.isSafeInteger`) |
| L3 | live-clock | MINOR | the sampler starts when Home first renders; lists read before on Drops give nothing | accepted (plan D7): Home's first render, before its reads; costing other routes' first load is what D7 avoids |
| L4 | live-clock, quality, spec | MINOR | the min-RTT rule in two places | follow-up: a pure `bestOffset` in core-ts used by both (outside F83's owns; check its chunk effect) |
| L5 | live-clock | MINOR | a live kit ended in the cache stays LIVE | fixed in 4dded7c3, proven |
| L6 / Q3 | live-clock, quality | MINOR | the kit counter's offset untested | fixed in 4dded7c3, proven |
| Q1 | quality | MINOR | an inline subscribe re-subscribed every render | fixed in 4dded7c3 (`useCallback`) |
| Q2 | quality, contract | MINOR | two "before /config" defaults | kept on purpose, said in `launch-mode.ts` (plan D4) |
| Q4 | quality | MINOR | launch tests couldn't tell display was read | fixed in 4dded7c3 (a LIVE kit with launch mode on), proven |
| Q5 | quality | MINOR | the empty state above a row of kits | fixed in 4dded7c3, proven |
| Q6 | quality | MINOR | `api.use` during render | kept (idempotent, before the reads; commented) |
| Q7 | quality | MINOR | a test title claimed the `/config` exclusion | fixed: retitled (the exclusion is `server-offset.test.ts`'s) |
| C1 | contract | MINOR | D4's SCHEDULED rule beyond the contract's display text | rejected: the PM's yes, 5 Dec; the contract leaves showing counts to the app |
| C2 | contract | MINOR | launch mode only on Home | follow-up: Drops, Detail, waiting room, live room (`useShowsCount`) |
| C3 | contract | MINOR | drop-backend at 0.13.43 after the sync | not F83: F81's sync |
| C4 | contract | MINOR | `Winner.kind` read by nothing | follow-up if the design wants a kit badge on winner cards |
| S4 | spec | MINOR | README row says todo | rejected: lane mode, the PM owns the README table |
| S5 | spec | MINOR | report sections empty | filled here |
| S6 | spec | MINOR | the sync commit's check | recorded as it is (the PM: no rewrite); the gate's first row |

Not re-reviewed: every fix above (one pass, the owner's "less testing"); each has a test proven red then green.

## What changed
- Contract 0.13.42 synced as its own commit. The mocks and fixtures carry kits, `maxSpendSantim`, `display` and the
  winner's receipt fields, and the mock lists take `kind`.
- "Start a business" on the guest Home: big kit cards (4-box counter on the server's clock, the card's own max, item
  chips) in a lazy sideways row. Kits are split from products on the client from the same two list reads.
- Launch mode on Home's cards, Next up, the hero and the final card.
- The hero: a kit slide, the mix slide's kit strip, and the winner's receipt split with players.
- A guest's countdowns on the server's clock, from the token-less lists' `X-Server-Time` (never `/config`).

## Deviations from the design
- The big card is 288 px at 360 px (300 from 372 px up), so the next card's button is never a sliver under 24 px (D11).
- The prize box wraps its players and date (no nowrap at 288 px); "ETB" isn't drawn smaller than the amount (follow-up).
- A live kit's big card has no clock and isn't followed on the socket (D3).
- Item chips read "2 × Smart TV" (the contract's one-language names), not the board's pluralised "2 Smart TVs" (D3).
- The kit strip reads "Win a whole {name}" with the kit's own name (the board's "game zone kit" is a sample).

## Contract requests
None. Plan D1 replaces the spec's `kind=` reads (the PM's yes). D4's SCHEDULED rule is the app's display choice (the
PM's yes); a wording note in `Config.display` is the PM's to raise if wanted.

## Gaps
- The smoke's steps after step 23 (F49's live cards offline) haven't run: that step is red on main too (one clock on the
  signed-in Home keeps running with the socket cut), and the smoke runs in order.
- No real kit on any backend (no kit seed). The kits row and slides are proven on the mock only.
- `/` is 287.89 kB in the final verify (F80 merged in): lane B's F84 should still watch the 290 gate.

## Follow-ups
- **The smoke's step 23, red on main** (sent to the PM for BACKLOG §4):
  - The step is `e2e/live-backend.smoke.ts:1692`, "F49: Home's and Drops' live cards on drop-backend — cut off, every
    live clock frozen and dimmed under the offline banner; back online, running again". It failed on its first path,
    `/`, signed in.
  - The error is at `:1710`, `expect(await clocks.allTextContents()).toEqual(frozen)`. 2 s after the cut-off the first
    clock had moved: here `["2:48", "2:28", "4:22"]` → `"2:46"`; on main `["0:27", "0:08", "2:02", "4:08"]` →
    `"0:25"`.
  - Reproduced on main **576c31ce** (F84 merged; a scratch worktree with only the F26a line from 5c7dde95, the same
    drop-backend at 0.13.43, 23:46 EAT). The same failure shows on F83 at 5c7dde95.
  - The likely cause: the step's selector, `[data-digits]:not([data-unit] > [data-digits])`, also takes F80's Next up
    `StartClock` (a waiting card's countdown to the start, which rightly keeps running offline). Otherwise it's a live
    card that doesn't freeze.
  - The fix belongs to whoever owns the smoke or Next up (F80's files): the step's selector, or a marker on
    `StartClock`. The 13 steps after it don't run until then.
- When kits are many: a kit beyond the unfiltered list's 10 pages of 20 doesn't reach the row (the PM: fine today; a
  `kind=kit` read or drop-backend's Home view then).
- Launch mode on the other count screens: Drops, Detail, the waiting room, the live room (contract C2; `useShowsCount`).
- A pure `bestOffset` in core-ts shared by `packages/live` time-sync and Home's sampler (L4), checking the chunk effect.
- The prize's "ETB" smaller than the amount (design D8; the shared `Prize`).
- A kit badge on winner cards (`Winner.kind`), if the design wants one (C4).
- A live kit's clock on its big card (D3).
- F77's L7 (a spread re-read when a guest's card reaches 0) stays open.

## Self-review
- Server is right: nothing here writes; every count, max and receipt number is the API's.
- Money: integer santim to `formatEtb` at render:
  - the kit's max is `maxSpendSantim`;
  - the receipt's entry is `Winner.entryFeeSantim`, its total `winnerSpentSantim`;
  - the sub-line's fee and max are `/config` `defaultDrop`'s;
  - no literal, `/ 100` or `toFixed`.
- Clock: the kit counter goes through core-ts `remainingMs` on the one ticker (`useNow`) with `useHomeOffset`. No
  `setInterval`. `Date.now()` appears only in the app's sampler (not core-ts).
- Idempotency: none (no write).
- New values:
  - `maxSpendSantim` is shown on the kit chip, the kit slide's row and the kit strip, each the kit's own;
  - `registeredCount` (Winner) only on the winner slide;
  - `entryFeeSantim` (Winner) only in the receipt.
- Async tests: Home tests advance the fake clock past the reads; e2e waits for the regions and cards by role.
- Static export: no route, no dynamic segment; the kits row is a `React.lazy` chunk behind `LazyPart`.
- Boundaries and privacy: no phone numbers; no package boundary crossed.
- Copy: every new string is in `messages/home` (`kits`, `launch`, `hero.wMath`, `hero.wWhenN`), made from the handoff's
  strings by script, am + en; the key check is green.
- Docs: the plan's Files and AC table match the code after D7's change.
