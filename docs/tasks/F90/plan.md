# F90 plan — the MIX drop page and business-kit page (upcoming, signed in)

**Auto-approved** (chain mode, `/task F90 auto`, 7 Dec 2026). Lane A, worktree `f80-signed-in-home-top-8299c0`, branch
`task/F90-drop-kit-mix` from local main 4815213f. Scope brief from the project lead: ready to plan, L (~4 h), no split.

## Understanding
The owner's two MIX boards replace today's V2 Detail drawing of `/drop`: a 300 px photo stage with Back, Share and an
indigo countdown chip floating on it, thumbnails, the name block, a "when" card with four ticking boxes, a cost card
with three tiles and a balance line, the kit's item list, About the prize, How to win, Fair play, Share, Coming up next,
help, and a floating bar that keeps the countdown beside the one mint button. Everything is drawn from 0.13.44's
`DropDetail`, `/wallet`, `/config` and the cached drops list. The blocks 0.13.44 has no data for (description, key
facts, highlights, the kit rows' note and value, business ideas, joined in the last hour) are left out until F90b
(request 027, B36, 0.13.45). The page's logic — the join, its key, the sheets, Back, the socket, the re-reads — stays as
it is; only the presentation changes, and every state today's page has (live, paused, a guest, joined, closed, low,
ended, moved) keeps its words and actions inside the new layout. `/drop` must stay under the 290 KB gate.

## Doc conflicts and decisions
Settled by the sources (no question needed):
- **The spec's Contract section is stale:** request 027 is accepted (B36, 0.13.45). It drops the avatars (no joiners'
  initials), so F90b shows only the count. F90 hides the whole row either way. Spec note updated.
- **Fair play's cancel line** ("Cancelled drop? Everyone gets every birr back.") agrees with the contract (a cancelled
  drop refunds every entry and bid fee, `openapi.yaml` DropStatus) and the approved `howItWorks.refund` and
  `bidPricesSheet.sheetNote`. Not a conflict, new copy from the owner's board.
- **The bell** stays hidden (no per-drop reminder in the contract).
- **The board's money lines** (cost card, balance line, the bar's "then bids from ETB 2", how to win's steps, fair play)
  are the owner's own copy (their board, 7 Dec 2026); the spec takes en and am from it. They go into
  `docs/v2/money-copy.md` as "the owner's board (F90)", am copied by script.
- **Before the first pong** (backlog F12d): the chip, the boxes and the bar count on `serverNowMs` with the pong's
  offset, and on the phone's clock (offset 0) until the first pong, exactly as today's stage does; a signed-out visitor
  has no socket, so always the phone's clock (today's behaviour). The exported HTML (no now yet) shows the boxes'
  dashes and no chip time.

PM decisions (design and technical details, mine to make; recorded for the owner):
- **D1 · The balance line** shows only signed in, not joined, scheduled and joinable (the bar's `join` kind), the wallet read in, and
  N ≥ 1, where N = the bids the balance pays after the entry on the drop's own ladder, in order, capped at the ladder's
  length. N comes from `features/wait/readiness.ts` (core-ts `cumulativeSpend`), the waiting room's "covers N of M":
  no third copy. At N = 0 there is no line: the board only draws "+ N bids", and "+ 0 bids" under a green tick reads as
  good news. N = every bid shows the number (true). en plural "# bid / # bids"; am the board's form for every count.
- **D2 · The bar** is the board's floating card on every state. Left: "Starts in" and the countdown on every scheduled
  state (join, low, joined, opens at, closed, signed out); a running drop keeps today's left (the balance, none on
  Enter live); an ended drop none. Right: the one mint button with its price, "then bids from ETB 2" under Join and Join
  live (the ladder's cheapest fee); a state with no button shows today's line there (demo low in amber, closed, opens
  at, paused). Under the row: today's notes (joined's "Entry paid · starts …", Join live's warning, ended's "nothing
  was charged"). The board drops today's "The entry fee is non-refundable" from under Join: the join sheet says it before
  Pay (and the free entry's "Joining is free" goes with it). Rule 7 holds: the price is on the button, the most it can
  cost is in the cost card and the sheet.
- **D3 · Live, paused and ended in the new layout** (until the live board's task): the photo stage shows today's status
  pill where the chip sits (none when paused, as today); the "when" card holds today's lobby clock (`ClockPanel`, the
  socket's figure and phase, held and dimmed while cut off) instead of the boxes, then the date line; an ended drop's
  card has the players and the date line only.
- **D4 · Condition:** no condition labels exist anywhere (the spec's "today's labels" is wrong). NEW shows the board's
  "New" / its Amharic (copied by script from the board's "New, sealed box" line's first word). USED and REFURBISHED
  have no copy in any source: their card is left out, as a null warranty is, until the owner gives the words
  (follow-up). Today's page doesn't show the condition at all, so nothing is lost.
- **D5 · Help:** the Telegram card opens `config.support.chatUrl` only when it is `https:` (`help/support-links.ts`'s
  `chatHref`, the Help page's rule). With no chat link (null today, in mocks and staging), today's "Problem with this
  drop?" row (`SupportRow`, Help with the code) stays in its place: the board's own `UI` block keeps its copy
  (`probT`, `probSub`), and hiding both would leave the page with no help at all (the lead's suggestion).
- **D6 · Share row:** Telegram and WhatsApp open their share links with the approved `share.msg` and the link
  (`shareTargets`), Facebook its sharer with the link only (`https://www.facebook.com/sharer/sharer.php?u=`; it takes
  no text), Copy link copies with the share sheet's own "Link copied" line. The row, like the top Share pill, shows only
  when today's Share does (`shareLinkFor`: a scheduled, paid drop with the server's share host). Facebook is a new target
  in `features/share/share-link.ts` (outside `owns`; security-reviewer joins for the outbound URL). Names, not copy, as
  the sheet's.
- **D7 · Coming up next** reads `dropsQuery(api, "upcoming")` (lifetime `DROPS_STALE_MS`): no read within it, one on a
  cold open, sent only after the drop's own read has settled (it renders in the lazy below-the-fold chunk, which mounts
  after the drop). It shows the first two scheduled drops other than this one, in the list's order, each linking by code;
  none → no block. Prize line only when `referencePriceSantim` is set; the when line is the date line.
- **D8 · Pictures:** with no https photo, the stage and the thumbnails show nothing on the mint glow (no category art
  exists in the app; new art would cost bytes on a route with 0.05 kB left). The kit rows show a small line icon per
  `category` (in the lazy chunk). Thumbnails only for 2+ photos; `imageMedium` for the first big photo, `images[i]` for
  the rest and every thumbnail (`imageSmall` exists only for the main image).
- **D9 · Countdown words:** the chip reads days-hours from a day ("6d 5h"), hours-minutes under a day ("5h 14m") and the
  clock under an hour ("14:30"); the bar reads "6d 5h 14m" from a day, else the clock ("5:14:30"). From core-ts
  `countdownParts` (rounded up to the second like every clock). am forms by script from the board's samples.
- **D10 · How to win's numbers:** step 1 `{entry}` from `entryFeeSantim` ("Joining is free" for a free entry, today's
  line); step 2 the ladder's first three fees, "ETB 2, 3, 5…" (am with `፣`), fewer when the ladder is shorter.
- **D11 · Bundle:** first the trims, then the lazy chunk: `PAGE_MESSAGES.drop` loads only the four `detail` keys `/drop`
  reads (`only()`), unused `dropDetail` keys go, the old stage parts leave the route; everything under the cost card is
  one lazy chunk (`detail-more.tsx`) that imports nothing another route loads first (route-gate lessons).
- **D12 · Backlog rows taken:** "/drop headroom" and "Watch the bundle" (AC 4, ticked with F90's number); Q2 (`if
  (closing) return;` guarded alone) only if it fits in a test; the V1 `detail` keys `/drop` stops loading (D11). Left:
  F04g (deleting V1 Detail saves no bytes on `/drop`), useJoinFlow, lazy TopupSheet (a lever only).

## Design
- **Data:** `dropQuery(api, id)` (unchanged), `walletQuery` and `meQuery` (unchanged, cached), `useConfig` (support,
  links, flags), `dropsQuery(api, "upcoming")` (new on this page, in the lazy chunk), `useLiveDrop` (unchanged:
  `serverOffsetMs`, `lobby.registeredCount`, `remainingMs`, `connection`, the phase). No new endpoint, no new fixture
  field; MSW unchanged. The e2e puts a 4-photo TV and a 3-item kit in the mock's db (contract fields only).
- **Route:** `/drop?code=` unchanged (`useSearchParams` in `<Suspense>`).
- **Feature files** (`apps/miniapp/src/features/drop/`):
  - `drop-detail.tsx`: the logic as it is; the render becomes stage → head → when card → cost card → lazy more → bar.
  - `detail-stage.tsx`: the photo stage (300 px, glow, photo, Back, Share pill, chip or pill, `1/N`) and thumbnails.
  - `detail-facts.tsx`: the head (kit tag, h1, prize worth, code chip with the copy toast), the when card, the cost card.
  - `detail-bar.tsx`: the floating bar (D2).
  - `covers.ts`: N from `readiness` (D1). `countdown-words.ts`: the chip and bar strings (D9).
  - `detail-more.tsx` (lazy) + `detail-more-lazy.tsx` (`LazyPart`): kit, about, how to win, fair play, share row,
    coming up next, help.
  - `detail-icons.tsx`: the page's first-load icons (`lineIcon`, feature-local: never the kit's icon module).
- **Clock:** one ticker (`useNow`, 250 ms) in the stage/when card/bar via the screen's `serverNow` and core-ts
  `remainingMs`/`countdownParts`; no `setInterval` of their own.
- **Money shown:** entry `entryFeeSantim`; each bid `min`–`max` of `ladderSantim`; max spend `maxSpendSantim`; the balance
  line `wallet.balanceSantim` and N (D1); prize worth and kit total `referencePriceSantim`; the bar's button
  `entryFeeSantim` (`detailBar`'s `feeSantim`) and "bids from" `min(ladderSantim)`; how to win's fees from the ladder;
  coming up next's prizes `referencePriceSantim`. All through `useFormatEtb`. No literal fee anywhere.
- **Idempotency:** untouched (`useJoin` owns the key; the bar only opens the sheet).
- **Errors:** unchanged (not found, error, offline, the join's refusals and JOIN_CLOSED).
- **i18n (`dropDetail`, en + am):** new keys for the stage (photos, photo n, share), the head (kit tag, code, copy
  label), the when card, the cost card (title, three tiles, the range, covers), the kit (title, count, item, total), about
  (specs, condition, new, warranty, delivery), how to win (title, three steps, the list separator, practice), fair play (3
  × title and line), share (title, sub, copy link), coming up next (title, see all), help (title, sub), the bar (starts in,
  bids from) and the countdown words. am scripted from the board's `UI` block, compared by codepoint. Unused V2 keys
  removed (`costLine` and the like). `PAGE_MESSAGES.drop` takes `only(detail, [title, notFound, copied, shareFailed])`.

## Screens and states
| Frame | Route / sheet | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Mix · drop, upcoming (signed in) | `/drop?code=` | product, 4 photos, specs, warranty, delivery, balance line | `e2e/detail-mix.spec.ts`: LG TV given 4 images in the mock db | `mix-product-{en,am}` + full page |
| Mix · drop | same | a photo thumbnail tapped | same, click photo 3 | `mix-product-photo3-{en,am}` |
| Mix · business kit, upcoming (signed in) | `/drop?code=` | kit, 3 items 2/2/4, no specs | `e2e/detail-mix.spec.ts`: a KIT copy of the LG TV in the mock db | `mix-kit-{en,am}` + full page |
| Mix · drop | same | lower blocks with a chat link (help card) | same, config `support.chatUrl` set in the mock db | `mix-lower-{en,am}` |
| (today's states, new layout) | `/drop?code=` | enough, low, joined, live, live-joined, live-final, paused, ended, moved, moved-joined, loading, notfound, error, offline, prices, prices-error, free | `e2e/detail.spec.ts` DETAIL_STATES (unchanged helpers) | `detail-<state>-{en,am}` |
| (sheets over it) | `?sheet=join` | tick, pay, live, closed, ack, failed, free, moved | `e2e/detail.spec.ts` JOIN_STATES | `join-<state>-{en,am}` |
| signed out | `/drop?code=` | guest bar (Log in or sign up) | `e2e/detail-mix.spec.ts` signed out | `mix-guest-{en,am}` |

## Files
- `apps/miniapp/src/features/drop/drop-detail.tsx` — new layout around the unchanged logic.
- `apps/miniapp/src/features/drop/detail-stage.tsx` — photo stage, thumbnails, chip.
- `apps/miniapp/src/features/drop/detail-facts.tsx` — head, when card, cost card (new).
- `apps/miniapp/src/features/drop/detail-bar.tsx` — the floating bar.
- `apps/miniapp/src/features/drop/detail-more.tsx`, `detail-more-lazy.tsx` — below-the-fold blocks, lazy (new).
- `apps/miniapp/src/features/drop/detail-icons.tsx` — first-load icons (new).
- `apps/miniapp/src/features/drop/covers.ts` (+ test), `countdown-words.ts` (+ test) — new.
- `apps/miniapp/src/features/drop/detail-mix.test.tsx` — the blocks' unit tests (new).
- `apps/miniapp/src/features/drop/drop-detail.test.tsx`, `detail-sheet-back.test.tsx` — selectors moved where the layout
  moved them.
- `packages/i18n/src/messages/dropDetail/{en,am}.json` — new keys, unused ones removed.
- `apps/miniapp/src/lib/page-messages.ts` — `only(detail, …)` for `/drop` (outside `owns`: the lead's trim (a)).
- `apps/miniapp/src/features/share/share-link.ts` (+ test) — the Facebook target (outside `owns`, D6).
- `docs/v2/money-copy.md` — the board's money rows (outside `owns`).
- `e2e/detail-mix.spec.ts` (new), `e2e/detail.spec.ts`, `e2e/detail.ts` (helper, outside `owns` if touched),
  `e2e/api-calls.spec.ts` (outside `owns`: Detail's budgets gain the cold `GET /drops`), `e2e/live-build.spec.ts` (only if
  needed).
- `docs/tasks/F90/{spec,plan,report}.md`, `docs/tasks/README.md` (status).

Added while fitting the 290 kB gate (D11; /drop was 293.53 kB with only the lower blocks lazy):
- `apps/miniapp/src/features/drop/detail-cost.tsx` — the cost card and the balance line, moved out of `detail-facts.tsx`
  into the lower blocks' chunk (below the first screen at 360 × 800, behind the floating bar).
- `apps/miniapp/src/features/drop/detail-sheets.tsx`, `detail-sheets-lazy.tsx` — C1b and the share sheet with their
  copy in a chunk mounted with the page (the join sheet stays in the first load).
- `packages/i18n/src/messages/dropMore/{en,am}.json`, `index.ts` (new namespace) and `packages/i18n/src/app-config.ts`,
  `all-messages.ts` (its registration; outside `owns`) — the lower blocks' and cost card's copy, carried by their chunk.
- `apps/miniapp/src/lib/page-messages.ts` — `/drop` also drops `bidPricesSheet` and `share` (their chunks bring them)
  and trims `join` to C2's `sheet`, `errorBody`, `failed`, `limitFallback` (C4's `joined` and V1's A4 lines unused here).
- `apps/miniapp/src/features/share/share.test.tsx` (outside `owns`) — preloads the lazy chunks like the other Detail
  tests (a first import is real time, which the fake clock can't wait for).
- `e2e/back.spec.ts` (outside `owns`) — `seePrices` moved to `dropMore`.
- After the review (all outside `owns`, the other lane idle):
  - `packages/ui/tokens.css`, `styles.css`, `src/tokens.test.ts`, `src/contrast.test.ts` — the board's six colours as
    tokens (`mint-ink`, `telegram`, `telegram-soft`, `telegram-ink`, `whatsapp`, `facebook`), not raw hex (review D1).
  - `packages/api/src/mocks/areas/config/fixtures.ts` and `apps/miniapp/src/features/help/help.test.tsx` — the owner's
    placeholder support link `https://t.me/drop_support_placeholder` in the mock `/config` (request 027, review S1).
  - `apps/miniapp/src/features/drop/detail-sheets-lazy.test.tsx` — Share and See prices only once the sheets' chunk is
    in (review Q1).
  - `e2e/connection-screens.spec.ts` — scenario 10 reads the lobby's clock in the when card (it moved from the stage).
  - `e2e/back.spec.ts` — Detail → Help clears the mock's Telegram link first (with one, the help card replaces the
    support row's Help link, plan D5).

## Acceptance criteria → tests
Test names as written (updated after implementation; `detail-mix.test.tsx` unless named).
| AC | Test | Proves |
|---|---|---|
| 1 | `e2e/detail-mix.spec.ts` `detail-mix-drop-{en,am}`, `detail-mix-kit-{en,am}` (checkScreen on the first screen and on the page's end, plus a full-page picture) | both boards at 360 px, hidden blocks out |
| 2 balance | `covers.test.ts` "the board's ETB 85: the entry and 7 bids …", "in order, on this drop's ladder, not a default one", "an exact fit …", "capped at the ladder's bids …", "the entry alone: 0 bids", "under the entry: none (no line)", "a free entry …"; "someone who can join sees what their balance covers …", "one bid reads singular, from the server's balance", "none under the entry, none when the entry alone fits, none once joined, none for a guest" | D1 |
| 2 hidden | "every item as qty × name, their count, the kit's worth; no specifications" (rows hold the item only, no Start your business); "a condition without words yet, no warranty and no delivery terms: their cards stay out" | hidden blocks |
| 2 photos | "thumbnails with two photos or more; a tap shows that one, its count and its pressed state", "only https photos: an http one is left out, and one photo has no thumbnails" | stage |
| 2 kit | "every item as qty × name, their count, the kit's worth; no specifications", "a product has no kit block" | kit block |
| 2 numbers | "on the drop's own numbers: its entry and the first three different fees of its ladder"; "the drop's entry, its fee range and the most it can cost"; "the price on the button, the next fee under it, the start counting down beside it"; `countdown-words.test.ts` (all) and "the stage's chip counts to the start in hours and minutes" | D9, D10 |
| 2 next | "the list's other scheduled drops, two at most, each linked by its code", "never this drop, and no block when nothing else is coming" | D7 |
| 2 help | "the support chat's card with an https link from /config, naming the drop's code", "today's support row when the chat link is null / http / javascript:" | D5 |
| 2 share | `share-link.test.ts` (the Facebook target); "the share row's Facebook link carries the drop's share page only" | D6 |
| 3 | `drop-detail.test.tsx` (all, moved where needed), `detail-sheet-back.test.tsx`, `share.test.tsx`, `cta.test.ts`, `e2e/detail.spec.ts`, `e2e/back.spec.ts`, `e2e/share.spec.ts`; "the code chip is named by what it shows …" | today's states |
| 4 | `pnpm size` `/drop` < 290 KB | gate |
| 5 | `pnpm verify` | gate |

## Risks
- **Money:** every amount from the API or core-ts; the balance line is a server figure (the wallet) and a core-ts count;
  money-reviewer. No join logic changes (the diff of `pay`/`useJoin` wiring stays empty).
- **Live/clock:** the chip, boxes and bar read the one ticker and the pong offset; the running clock is today's
  component unchanged; live-clock-reviewer.
- **Privacy/security:** no phone numbers; outbound links (Telegram, WhatsApp, Facebook, chat) only `https:` and
  encoded; text from the API rendered as text; security-reviewer for the Facebook target.
- **Accessibility:** 48 px targets (thumbnails 56, buttons 48+), the photo stage named by the product, thumbnails as
  buttons with `aria-pressed`, one h1; `checkScreen()` (axe, overflow, Amharic sizes).
- **Bundle:** 0.05 kB left (289.95 measured on main). Trims first (D11), lazy chunk after; measure each step; never
  raise the limit.
- **API:** one cold `GET /drops?status=upcoming` after the drop's read; `e2e/api-calls.spec.ts` budgets updated.

## Out of scope
The live board and the guest kit board; the bell; F90b's fields; admin; any change to the join, top-up, key or sheet
logic; deleting V1 Detail (F04g); USED/REFURBISHED condition copy (owner follow-up); category art for the stage.

## Sub-tasks
None (L, ~4 h; the owner's speed-up). Fallback if it runs long: F90c takes how to win, fair play, share, coming up next
and help.
