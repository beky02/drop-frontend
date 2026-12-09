# F103 plan: the Winner detail page

**Auto-approved** (`/task F103 auto`, lane A, started by the PM's session). The lead's scope (9 Dec 2026): READY TO PLAN
yes, L (~4 h), one task. Main merged at 0970e067 (F101 in: `lib/result-href.ts` exists).

## Understanding
One public page for a finished drop, `/winner/?code=DR-…`, for guests and signed-in people, on the phone (the column, the
Flat bottom nav with Winners current) and on desktop from 1024 px (the shell's top bar and footer). It says who won
(handle, mask only when sent), what they spent (the server's `winnerSpentSantim`, with the entry + bids line from the
ladder when it adds up), how it ended (the silence before 0:00 from `closedAt − winningBid.acceptedAt`), and every bid
newest first with the yellow end row on top, 6 rows then "Show all". No Clock column until request 029 syncs (F103b).
Every public result or bid-log link (Winners, Home, All drops' Just ended, the winner notification, Fairness) opens it,
through `lib/result-href.ts`; a participant's own result screen stays.

## Doc conflicts and decisions
Settled by the spec's "Decided", design-spec §2 and the contract (no stop needed):
- **D1 Delivery source.** Public `deliveryStatus` exists only on `Winner`; the contract defines it as DELIVERED iff the
  drop is FULFILLED. The page reads `DropResult.status`: FULFILLED → the "Delivered" chip and Delivered ✓; AWARDED → "On
  its way"; FORFEITED (a prize not claimed in time, public `deliveryStatus` null) → Won ✓ only, no second step and no
  chip (saying "On its way" would be false). No dates, no "We called" (request 022, spec).
- **D2 Silence.** N = ⌊(`closedAt` − `winningBid.acceptedAt`) / 1 s⌋ (spec: rounded down), never negative; the line and
  the end row only with a winner and both times. Not G5's phase-reset note (`end-note.ts`) nor `quietSeconds`
  (rounds).
- **D3 Copy.** New strings from the boards (en and am literally) in a new `winner` namespace, with these exceptions:
  - the how-it-was-won line reuses the approved `result.howText` (en identical to the board; its am is neutral);
  - **Amharic gender:** the boards' am uses feminine verbs for Hana_08 (አሸነፈች, ያወጣችው). Copied literally every winner
    would be female, so the am lines keep the board's words with the generic (masculine) ending, as the app's other am
    lines (አሸነፈ, ያወጣው). To the native review; an owner ask in the report;
  - "This result isn't public yet" (handover, not on a board, no am): the existing `result.pendingTitle` "The result
    isn't in yet" and `pendingLive` / `pendingScheduled`;
  - "On its way" (spec, no am): am "በመንገድ ላይ ነው" from the approved `notifications.claim.OUT_FOR_DELIVERY` line;
    "Delivered" from `winners.delivered` (ደርሷል);
  - **Money: "Cancelled · everyone refunded"** (spec, handover; not on a board, nothing approved by that wording): the
    approved `fairness.logCancelled` ("cancelled · all refunded" / "ተሰርዟል · ሁሉም ተመልሷል", the owner's board 9 Dec)
    with a capital C as the card's title. Recorded in money-copy §17; an ask for the PM if "everyone" is wanted (needs am);
  - a NO_WINNER drop (no board; reachable from Just ended and old links): the prize card, the existing
    `resultStates.noTitle` "No bids were placed" in the winner card's place, no log, the checks;
  - the Ethiopian date as the app writes it (`common.dateEthiopian`: "ኅዳር 29 ቀን 2019 ዓ.ም."), the board's "ኅዳር 29፣ 2019
    ዓ.ም." aside; times in the app's formats (am "ከሰዓት", not the board's "PM").
- **D4 Players** is `registeredCount` under Home's launch-mode rule (`useShowsCount`, finished drop: shown from
  `minPlayersToShow`, or always when launch mode is off). Hidden → the tile goes and the grid closes up; "Prize worth"
  goes too when `referencePriceSantim` is null. No "0".
- **D5 The entry + bids line** = `entryFeeSantim` + the first `winnerBidsUsed` ladder fees (a player's bid numbers run
  1…K) — shown only when that sum equals the server's `winnerSpentSantim` and the entry is paid; else no line (never a
  breakdown that contradicts the server's figure; no approved free-entry wording). The gold tile is always the
  server's figure.
- **D6 Share** = G4's Copy link: the drop's share page (`dropShareUrl(config.links.shareHost, code)`) to the clipboard,
  the existing "Link copied" / "Couldn't share" toasts. Phone: the header's share icon; desktop: Share beside Find your
  next drop. No share button when the share host gives no link.
- **D7 Download CSV** (desktop): a tap reads `GET /public/drops/{dropId}/log.csv` through the API client (new
  `readLogCsv` in `packages/api/src/queries/public.ts`, token-less) and saves it as `<code>-bid-log.csv` from a Blob URL:
  works in mock and live builds and keeps the href free of data. A failure: the "Couldn't load" toast (`common.errorTitle`).
- **D8 Shell.** `/winner` is not a tab: no AppHeader, but the BottomNav with Winners current, on paper (new
  `NAV_ONLY` map in `app-shell.tsx`); the top bar marks Winners current (`"true"`) on `/winner` (`top-bar.tsx`). Guests:
  the nav's Home is the guest Home and Me opens sign-in, as today.
- **D9 Reads** (4 per open, each with its lifetime; all token-less, so no wait for the session): the by-code lookup
  (seeds the drop), `resultQuery(api, id, false)`, `bidPagesQuery(api, id, false, final)` only once the result is in
  and has bids, `winnersQuery(api)` (Home's first page, shared key) once the drop is known. No polling while settling
  (10k players): the result's own 30 s lifetime and a remount ask again.
- **D10 Show all.** 6 rows from the first page (50); "Show all N bids" shows the rows already read (no read); then the
  existing "Load earlier bids" (`bidLog.more`) reads one earlier page per tap while fewer than `totalBids` rows are read
  (no empty read after a last page of exactly 50, review Q7). The end row stays first. Rows memoised by `seq` (backlog
  F10b P3, new log only).
- **D11 Masks** (rule 9): the winner card's line shows `winnerPhoneMask` or "Verified · number hidden" (`MaskedPhone`);
  a bidder's mask shows only when its row sends one, with no "hidden" line per row (the boards draw none).
- **D12 Links** through `resultHref`: Winners phone (result and "See every bid"), desktop card, Home's winner card and
  hero winner slide, All drops' Just ended (phone, desktop), WINNER_ANNOUNCED, Fairness (already). Unchanged (the
  participant's paths, spec item 9): result screen, live room, waiting room, My drops, the drop page's ended redirect.

Assumptions: the hashed `PublicBid.handle` equals `DropResult.winnerHandle` for the winner's rows (both "as hashed with
the bid"); weight 800 only where §2.3 allows (amounts, the nickname as a V3 headline).

## Design
- **Contract → api:** `GET /drops/by-code/{code}` (`useDropId`), `GET /drops/{id}` (`dropQuery`), `GET /drops/{id}/result`
  (`resultQuery`, spectator), `GET /drops/{id}/bids?order=desc&limit=50&beforeSeq` (`bidPagesQuery`, spectator, final),
  `GET /winners` (`winnersQuery`), `GET /public/drops/{id}/log.csv` (new `readLogCsv`, spectator, `parseAs: "text"`).
  No new query keys. MSW: existing handlers and fixtures (D1 won, D2 lost 412 bids, D3 cancelled 41 bids, D4 no
  winner); FULFILLED, masks and pending set on the mock db in e2e.
- **Errors:** by-code 404 / bad code → not found (`detail.notFound`, See next drops); result 409 → pending; NETWORK →
  G offline with retry; anything else → `GenericError` with retry; a failed log page → the existing `fairness.moreFailed`
  line over the button.
- **Feature** `features/winner/`: `winner-screen.tsx` (route, URL, reads above the layout switch, phone page),
  `winner-view.ts` (pure: view kind, silence, spend line, delivery, locked-at, more winners), `parts.tsx` (rows, end
  row, checks, tiles shared by both layouts), `desktop/` (lazy chunk + CSS module + skeleton).
- **Money shown:** prize worth `product.referencePriceSantim`; spent `winnerSpentSantim`; entry `entryFeeSantim`; fees
  `ladderSantim[i]` (row prices by `bidNumber`), all `formatEtb` at render (fee list without "ETB" by the How page's
  bare rule). No idempotency keys (no writes).
- **i18n:** new `packages/i18n/src/messages/winner/{en,am,index}` (+ `app-config.ts`, `all-messages.ts`);
  `PAGE_MESSAGES.winner` = winner + `only()` slices of result, resultStates, fairness, bidLog, detail, winners, home.

## Screens and states
| frame | route | state | how the test reaches it | screenshot |
|---|---|---|---|---|
| Final · Winner detail · signed in | /winner?code=D2 | won (AWARDED, "On its way") | mock D2, signed in | winner-won-{en,am} |
| Final · Winner detail · guest | same | won, guest | D2, signed out | winner-guest-{en,am} |
| — | same | delivered (FULFILLED, chip) | db: D2 FULFILLED | winner-delivered-{en,am} |
| — | same | shown all (page 1 + 2) | tap Show all, Load earlier | winner-all-{en,am} |
| — | same | Getting the prize in view (won, delivered) | scrolled to the steps | winner-{won,delivered}-steps-{en,am} |
| — | /winner?code=D3 | cancelled | D3 | winner-cancelled-{en,am} |
| — | /winner?code=D4 | no winner | D4 | winner-nowinner-{en,am} |
| — | /winner?code=galaxy | pending (live) | LIVE drop, result 409 | winner-pending-{en,am} |
| — | held result | loading | holdRequests result | winner-loading-{en,am} |
| — | result:FORBIDDEN / NETWORK | error / offline | mock scenarios | winner-error-{en,am} / winner-offline-{en,am} |
| — | ?code=DR-ZZZZZ | not found | by-code 404 | winner-notfound-{en,am} |
| Desktop · Winner detail (+ guest) | 1440 / 1280 / 1024 | won signed in, guest; at 1440 also delivered, cancelled, pending, loading | desktopAt(width) | desk-winner-{state}-{width}-{en,am} |

Masks: the winner's mask shows in `winner-won` / `desk-winner-won` (sent) and "Verified · number hidden" in the guest shots (not sent); a bidder's mask is a unit test (AC5).

## Files
- `app/winner/page.tsx` (new): the static route.
- `src/features/winner/winner-screen.tsx`, `winner-view.ts`, `parts.tsx`, `winner.module.css` (new) + tests
  (`winner-view.test.ts`, `winner.test.tsx`; Share lives in `parts.tsx`, no `share.ts`).
- `src/features/winner/desktop/{desktop-winner.tsx, desktop-winner-lazy.tsx, winner-skeleton.tsx, desktop.module.css,
  skeleton.module.css}` (new) + test.
- `packages/i18n/src/messages/winner/*` (new); `packages/i18n/src/{app-config,all-messages}.ts` (registration).
- `src/lib/page-messages.ts`: `winner` entry. `src/lib/result-href.ts` + test: → `/winner/`.
- `src/routes.ts`, `src/route-paths.ts`, `docs/v2/routes.md`: the `/winner` row (checked by `routes.test.ts`).
- `src/shell/desktop-pages.ts` + test: `/winner`.
- Outside `owns`, with reasons (for the PM's lane check):
  - `src/shell/app-shell.tsx` + test (D8: the nav without a tab header); `src/shell/desktop/top-bar.tsx` + test (Winners
    current on `/winner`);
  - `packages/api/src/queries/public.ts` + test (D7 `readLogCsv`);
  - link call sites (D12): `features/winners/winners-screen.tsx`, `features/winners/desktop/desk-winner-card.tsx` (the
    href only, as agreed with lane B), `features/home/winner-card.tsx`, `features/home/hero/slides.tsx`,
    `features/drops/just-ended.tsx`, `features/drops/desktop/desktop-ended.tsx`,
    `features/notifications/components/notification-row.tsx`, and their tests' expected hrefs;
  - `docs/v2/money-copy.md` §17 (the page's money lines);
  - e2e: `e2e/winner.spec.ts`, `e2e/desktop-winner.spec.ts` (new), `e2e/winner-states.ts` (new helper),
    `e2e/desktop-off-phone.spec.ts` (the visit its coverage test requires), and the linked specs whose expected href
    changed: `desktop-winners`, `how-fairness`, `desktop-info`, `back` (Winners → Winner), `live-demo` (Home's winner
    card), `live-backend.smoke.ts` (Fairness's hrefs);
  - found while implementing: `packages/i18n/src/messages/placeholder/{en,am}.json` (the route row's `titleKey`,
    "Winner" / the board's "አሸናፊ"); `src/routes.test.ts` (task ids have three digits from F100).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | e2e/winner.spec.ts `winner-<state>-<locale>` (won, guest, delivered, cancelled, pending, loading, notfound) and `winner-all-<locale>`; e2e/desktop-winner.spec.ts `desk-winner-<won\|guest>-<1440\|1280\|1024>-<locale>` and `desk-winner-<state>-1440-<locale>` (checkScreen) | every state at 360 and 1440/1280/1024, en + am, guest + signed in |
| 2 | winner-view.test.ts "whole seconds, rounded down", "never negative; null when a time is missing…"; winner.test.tsx "AC2: the how-won line and the end row use closedAt − winningBid.acceptedAt, rounded down"; desktop "the table: … the wide end row on top" | N from the result's times |
| 3 | e2e/winner.spec.ts "AC3: Show all pages the log newest first, the end row always on top"; winner.test.tsx "AC3: 6 rows newest first, the end row on top; Show all, then earlier pages…" | paging + order + each row's fee |
| 4 | winner-view.test.ts "delivery: …", "cancelled (and an old POSTPONED result): …"; winner.test.tsx "AC4: Getting the prize is Won ✓ and On its way, no dates and no We called…", "a forfeited prize: Won ✓ only…", "AC4: a cancelled drop: Cancelled · all refunded…" | steps and cancelled |
| 5 | winner.test.tsx "AC5: the winner's mask only when sent, else Verified · number hidden", "AC5: a bidder's mask only when sent…" | rule 9 |
| 6 | e2e/winner.spec.ts "AC6: Winners' hero and rows open the Winner page", "AC6: Home's They tapped last opens the Winner page"; e2e/how-fairness.spec.ts (Fairness' 3 latest results open `/winner/?code=`); e2e/desktop-winners.spec.ts AC4; result-href.test.ts | every link |
| 7 | `pnpm size` (live build) | < 300 kB every route |
| 8 | the task gate commands in report.md | green |

## Risks
- **Money:** a breakdown that disagrees with the server — D5 hides it; tests for a match and a mismatch. Amounts only
  via `formatEtb`; no literals.
- **Privacy:** masks only from the API (D11); the share link carries only the code; the CSV comes from the API client,
  no href built from data; result read without a token (no `mine`, no `refundedSantim` on a public page).
- **Bundle:** `/winner` is a new route (its own first load); the desktop part is a lazy chunk; the link sites import a
  9-line module already in Fairness. `/` (296.7) must not grow: no feature import from Home but `result-href`.
- **API calls at 10k:** final data read once (lifetimes Infinity, gc 1 h); log pages on tap only; no polling.
- **a11y:** one h1 (phone BackBar "Winner"; desktop sr-only "Winner"), the log as a list / table with headers, 48 px
  targets, Amharic ≥ 13 px.

## Out of scope
The Clock column (F103b); delivery dates (request 022); removing `/drop/bids` and `/drop/result` (they stay for
participants and old links); the "last minute" chart and the fingerprint (handover: gone); a staff check (spec).

## Sub-tasks
None (the lead: L, one task, under the ~4 h split line).
