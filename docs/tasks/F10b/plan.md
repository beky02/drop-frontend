# F10b — plan

Split from F10 (24 Nov 2026). **Plan gate (24 Nov 2026), the user's answers:** Q1 plan approved with the split (D1):
F10b keeps How it works (F3) and Fairness (F4); Help (F6) and "Report a problem" move to **F10d** · Q2 no recompute
on the phone, membership only (D3) · Q3 the drafted English copy as written (Amharic drafted, listed for the
copywriter) · Q4 contract request 017 for the caller's receipts and a cancelled drop's end (D2, D6); F10d sends the
drop without receipts until it is answered. **At review (24 Nov 2026), the user's answers:** How it works says the entry
fee comes back if a drop is cancelled *or postponed* (TDD §0, spec S1) and "up to 10 bids" (ladders are 1–10, S4);
three new F4 strings ("Bids", "See recent drops", "The commands appear once that day's hash is published.") and "save
these files" (not "the three files": some drops have two) — see Copy.

## Understanding
F10b gives the player two read-only pages under Settings. **How it works** (F3) explains the rules in plain words:
joining, bids that cost a bit more each time, the clock that resets and gets shorter, the last bidder taking the
product, and every birr back when a drop is cancelled. It shows no amounts, since each drop's own page already shows
its fees from the API. **Fairness** (F4) states the pledge (no house bidding, no bots, one person one account), how
the winner is decided, and how anyone can check the record. For one drop (`?id=`) it shows the drop's final hash, its
public bid log, links to the log CSV, the drop's terms and that day's hash, all built from the API's own values, and
the two verifier commands with `--final`. The result screen gets a "See the bid log" link to that page.

## Doc conflicts and decisions
- **D1 — split (gate Q1).** F3 + F4 + F6 is about 2,000 changed lines across two unrelated areas: public reads
  (F3/F4) and a consent-gated write with an idempotency key (F6). **Recommended:** F10b = F3 + F4 (spec AC 2, AC 3 for
  F3/F4; this plan, about 1,200 lines, roughly 1.5 h with the review). **F10d** = F6, the FAQ and `POST /support/cases`
  (spec AC 1, AC 3 for F6), drafted in `docs/tasks/F10d/spec.md`. Alternative: all three here (one review panel, a
  longer task).
- **D2 — the user's own bid receipts (gate Q4; F10d's, asked now because drop-backend needs lead time).**
  `POST /support/cases` takes `bidIds` = `BidAccepted.bidId`, but no read returns the caller's bid ids:
  `GET /drops/{dropId}/me` has counts only, `PublicBid` has no `bidId`, and the app keeps no receipts. So "prefills
  the user's bid receipts" (spec AC 1, PRD S9) has no source. **Recommended:** contract request 017 (the caller's
  receipts in `GET /drops/{dropId}/me`: `bids: [{bidId, seq, bidNumber, acceptedAt}]`; plus `endedAt` on
  `DropResult`, D6), and F10d sends the drop without receipts until it is answered. Alternative: also keep the
  receipts of bids placed in this tab (from the bid's `201`) in `sessionStorage`. That touches the bid path (live and
  money review) and covers only this phone and this tab.
- **D3 — checking a root on the phone (gate Q2).** The spec says to reproduce `golden/daily_root_cases.csv` "before
  the fairness page checks a root". A recompute would need SHA-256 in `core-ts` (pure TS, no `crypto`) and only
  proves the server's sums to itself: the same server sends the root and its list. **Recommended:** no recompute. The
  page checks that this drop's `finalHash` from its result is in that day's published list (string equality, same
  `dropId`), and points to the verifiers for the real check. `daily_root_cases.csv` stays backend-only, like
  `hash_chain_cases.csv`, noted in `packages/core-ts/README.md`. Alternative: SHA-256 in `core-ts`, every golden row,
  and "the day's hash matches its N drops" on the page (+~1 kB on the fairness route, about +30 min).
- **D4 — the drafted copy (gate Q3).** No design source for F3/F4 copy (spec). The English is under **Copy** below.
  Amharic is drafted for every key and listed for the native copywriter (design-spec §7). How it works has no amounts,
  phase times or fees: "each drop's page shows its fees and phase times" (design-spec §8.5; PRD §4.1's "Join for free"
  and "ETB 158" are v1 figures that the API replaces).
- **D5 — "from the API, never a URL from the phone" (AC 2).** Every link is the app's configured API base URL (the
  same `baseUrl` the API client uses) plus the contract's path, filled with values from API answers: the `dropId` of
  `GET /drops/{dropId}/result`'s body (checked as a UUID) and the day of its `closedAt` in Africa/Addis_Ababa (checked as
  `YYYY-MM-DD`). The page's `?id=` only chooses what to read: it never reaches an `href`, and an id that isn't a UUID
  reads nothing. No `window.location`, no user input, nothing from storage.
- **D6 — the day of a cancelled drop (conflict, contract gap).** A drop cancelled after its start is in the root of
  the day it was cancelled, but `DropResult.closedAt` is null for CANCELLED and no field gives the cancel time. The
  page shows its final hash, log and CSV, and says that its day's hash can't be shown. Asked in request 017 (with D2)
  if the gate agrees.
- **D7 — the verifier scripts have no public address (B11 follow-up 9, a product decision).** The page shows both
  commands with the drop's own values filled in and "always pass `--final`" (0.12.0 changelog), and names the scripts
  (`verify_hash_chain.py`, `verify_daily_root.py`) without a link. A link waits for drop-backend's decision.
- **D8 — Fairness's "winners" and "bid logs" without a drop.** design-spec F4 lists winners; PRD §7.1.5 wants a winners
  page with delivery photos (request 011, open). Without a drop, the page lists the first page of
  `GET /drops?status=results` (as Home's Results tab and Recent winners strip): product, winner or outcome, each opening
  its bid log. No delivery photos (request 011).
- **D9 — the result screen's bid-log link (F08a gate Q2, backlog S1).** design-spec D2 and PRD S5 ask for "See the
  full bid log". F10b adds "See the bid log" on D1–D4 whenever the result has a `finalHash` (TDD §8.1, PRD §7.1.4: every
  drop's log is public), linking `/settings/fairness/?id=<dropId>`. The final hash itself is shown on the fairness page,
  not on the result screen (F08a C6).
- **D10 — the mock's D3 fixture breaks the contract.** It has `closedAt` set and `finalHash: null` with 41 bids;
  0.12.0 says `closedAt` is null for CANCELLED and a drop cancelled after its start has a chain. Fixed in the mock
  (`closedAt: null`, a final hash). D1 and D2 get a generated log whose last hash is their `finalHash` and whose length
  is their `totalBids`, and `log.csv` writes the genesis row for a started drop with no bids (D4). The hashes stay
  placeholders (`chain.ts`).
- **D11 — links in a WebView.** Whether telebirr's WebView opens or saves a CSV is unknown. The links are plain
  `<a href>` (`rel="noopener noreferrer"`); the bid log is also readable on the page. A gap, not a blocker.
- **Assumptions.** A1: the fairness and how pages need no session (public reads, no token: spectator query keys).
  A2: times in the bid log are absolute, in Addis (`useFormatDate`), never "6 s ago" (no server clock off the live
  room). A3: `?id=` is the drop id, as every other drop route. A4: the bid log reads 100 rows a page with "Show more"
  (`afterSeq` = the last row's `seq`, exclusive). A5: a result that answers 409 `INVALID_STATE` (drop not over) shows
  the log so far, without a final hash or day. A6: backlog "a shared `isDropId()`" (F09 Q8) is folded in for the files
  this task touches; F10a SEC1 (Terms/Privacy links) waits for request 009's URLs.

## Design
- **Contract → client → queries.** All through the generated client and `unwrap()`:
  - `GET /drops?status=results` → existing `dropsQuery(api, "results", false)` (general page list).
  - `GET /drops/{dropId}` → existing `dropQuery(api, id, false)` (product name; `startAt` for the terms link label).
  - `GET /drops/{dropId}/result` → existing `resultQuery(api, id, false)`.
  - `GET /drops/{dropId}/bids` → new `bidLogQuery(api, id)` in `packages/api/src/queries.ts`: an infinite query,
    spectator (`asSpectator`), key `["bidLog", id, false]`, `limit: 100`, `getNextPageParam` = last `seq` when a page
    is full, else none.
  - `GET /public/hash/daily/{date}` → new `dailyRootQuery(api, date)`, spectator, key `["dailyRoot", date, false]`,
    no retry on 404.
  - `GET /public/drops/{dropId}/log.csv` and `GET /drops/{dropId}` are linked, not fetched.
  - Both new keys are spectators' (`isUserScopedKey` false) with a row each in `queries.test.ts`.
- **MSW.** The existing handlers; fixture changes only (D10). Errors through `mock.use("result:INVALID_STATE")`,
  `dailyHash:NOT_FOUND`, `bidLog:INTERNAL`, `<alias>:NETWORK`.
- **Feature modules.** `apps/miniapp/src/features/how/how-screen.tsx` (static, i18n only).
  `apps/miniapp/src/features/fairness/`: `fairness-screen.tsx` (route: `useSearchParams` in `<Suspense>`; no id →
  general page; an id → the drop's log), `drop-log.tsx` (final hash, day hash, links, verifier commands, bid rows),
  `fairness-view.ts` (pure: `addisDay(iso)`, `dayOf(result)`, `rootState(root, result)` → `found | missing`).
  `apps/miniapp/src/lib/public-links.ts`: `publicLinks(baseUrl)` → `logCsv(dropId)`, `dropTerms(dropId)`,
  `dailyRoot(date)`; throws on an id that isn't a UUID or a date that isn't `YYYY-MM-DD`. `apps/miniapp/src/lib/api.ts`
  exports the `baseUrl` it already builds the client with (`API_BASE_URL`).
- **UI.** From `@drop/ui`: `States` (G1 loading, G3 offline), `Button` (Show more, Try again), `SettingsRow` (recent
  drops), `ChevronLeftIcon`; `GenericError`. A local `BackHeader` (back link + `h1`, the limits screen's bar) in
  `apps/miniapp/src/components/`. Bid rows are a plain `<ol>` of `#seq · handle · Bid n · time`, with the API's
  `phoneMask` or "number hidden" (`FeedRow` is built for the live feed's relative age, so it isn't reused). Hashes in a
  monospace block that breaks anywhere (`break-all`), so nothing overflows at 360 px.
- **States** (h1 "Fairness" in every state, the exported HTML's included):
  - general: pledge, winner, log sections always; the list: loading, offline (G3 inline, retry), error, empty, rows.
  - drop: loading (G1); not available (bad id, 404, 422); offline (G3); error; not over (409: the log so far);
    never started (`finalHash` null: "no bid log"); ended with a chain → final hash, bids, links, verifier, and the
    day hash: found / missing / not published yet (404) / day unknown (D6) / failed (retry).
- **Error codes handled:** `NOT_FOUND`, `VALIDATION` → not available; `INVALID_STATE` (result) → not over; `NETWORK`
  → G3; `INTERNAL` 503 and anything else → the generic error with Try again (queries retry `NETWORK`/5xx already).
  `dailyHash:NOT_FOUND` → "not published yet".
- **Idempotency keys:** none (no writes in F10b).
- **ETB amounts shown:** none. How it works says "each drop shows its entry fee … the most you can spend" without a
  number.
- **i18n keys (am + en):** `how.*` (title, intro, 5 section titles, 15 lines, 2 links), `fair.*` (title, intro,
  pledge ×3, winner ×2, log ×3, recent list, drop page: final hash, bids, day hash states ×5, links ×3, verifier ×4,
  bid row, show more, never started, not over), `result.bidLog`. `placeholder.how/fairness` stay for the route table.

## Screens and states
No exported frames: design-spec §4 F3/F4 and the copy below are the reference.

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| F3 | `/settings/how` | default | plain load | `how-default-{am,en}` |
| F4 | `/settings/fairness` | general, recent drops | plain load (fixture results D1–D4) | `fairness-general-{am,en}` |
| F4 | `/settings/fairness` | general, scrolled to recent drops | plain load, scroll | `fairness-recent-{am,en}` |
| F4 | `/settings/fairness` | general, list offline | `drops:NETWORK` | `fairness-listOffline-{am,en}` |
| F4 | `/settings/fairness` | general, no ended drops | `mock.db` results tab emptied | `fairness-listEmpty-{am,en}` |
| F4 | `?id=<D2 lost>` | drop ended, day hash found | fixture D2 | `fairness-drop-{am,en}` |
| F4 | `?id=<D2>` scrolled | bid rows, Show more | fixture D2 (412 bids), scroll | `fairness-dropLog-{am,en}` |
| F4 | `?id=<D1>` | day hash not published | `dailyHash:NOT_FOUND` | `fairness-dayPending-{am,en}` |
| F4 | `?id=<D3 cancelled>` | day unknown | fixture D3 (D10) | `fairness-dayUnknown-{am,en}` |
| F4 | `?id=<D4 no winner>` | no bids, genesis hash | fixture D4 | `fairness-noBids-{am,en}` |
| F4 | `?id=<live Galaxy>` | not over, log so far | `result:INVALID_STATE` on the live drop | `fairness-notOver-{am,en}` |
| F4 | `?id=<upcoming TV>` | hasn't started (409, SCHEDULED) | upcoming fixture | `fairness-upcoming-{am,en}` |
| F4 | `?id=<TV made POSTPONED>` | never started (`finalHash` null) | `mock.db` while `/result` is held | `fairness-neverStarted-{am,en}` |
| F4 | `?id=not-a-uuid` | not available | bad id | `fairness-notFound-{am,en}` |
| F4 | `?id=<D2>` | offline | `result:NETWORK` | `fairness-offline-{am,en}` |
| D1–D4 | `/drop/result` | "See the bid log" link | existing result states | existing `result-*` re-shot |

"Day hash missing" (this drop not in its day's list) can't be reached on the mock, whose root is built from the same
results: a unit test of `rootState` and a component test ("a published day that doesn't list this drop") cover it; no
screenshot (Gaps).

## Files
- `apps/miniapp/app/settings/how/page.tsx` — the How it works screen instead of the placeholder.
- `apps/miniapp/app/settings/fairness/page.tsx` — the fairness route instead of the placeholder.
- `apps/miniapp/src/features/how/how-screen.tsx`, `how.test.tsx` — F3 and its test.
- `apps/miniapp/src/features/fairness/fairness-screen.tsx` — the route, the general page and the recent drops.
- `apps/miniapp/src/features/fairness/drop-log.tsx` — one drop's final hash, day hash, links, verifier, bid rows.
- `apps/miniapp/src/features/fairness/fairness-view.ts`, `fairness-view.test.ts` — Addis day, root state.
- `apps/miniapp/src/features/fairness/fairness.test.tsx` — the screen against the shared mock.
- `apps/miniapp/src/lib/public-links.ts`, `public-links.test.ts` — links from the API base and API values only.
- `apps/miniapp/src/lib/api.ts` — export `API_BASE_URL` (the client's own base).
- `apps/miniapp/src/lib/drop-id.ts` — the shared `isDropId()` (backlog F09 Q8), used by fairness and the result screen.
- `apps/miniapp/src/components/back-header.tsx` — back link + title bar for How and Fairness.
- `apps/miniapp/src/features/result/result-screen.tsx`, `result.test.tsx` — "See the bid log" (D9); `isDropId`.
- `apps/miniapp/src/routes.ts` — `headingKey` and task F10b for `/settings/how` and `/settings/fairness`.
- `packages/api/src/queries.ts`, `queries.test.ts`, `index.ts` — `bidLogQuery`, `dailyRootQuery`, their keys, the
  `DailyRoot` type (the contract has it inline).
- `packages/api/src/mocks/fixtures.ts`, `handlers.ts`, `store.test.ts` — D10 (logs for D1/D2, D3 per contract, the
  genesis row for D4); `index.ts` also exports `DROPS_STALE_MS` (review P1).
- `packages/i18n/src/messages/en.json`, `am.json` — `how.*`, `fairness.*`, `result.bidLog`.
- `packages/i18n/src/format.ts` — a `time` format ("8:41:02 PM") for the bid rows (added while building).
- `packages/core-ts/README.md` — `daily_root_cases.csv` backend-only until a screen recomputes a root (D3).
- `e2e/screens.spec.ts`, `e2e/fairness.ts`, `e2e/a11y.spec.ts` — every row of the table above, in screenshots and
  axe (review A7).
- `docs/tasks/F10b/*`, `docs/tasks/F10d/spec.md`, `docs/tasks/F10b/spec.md` (AC 1 → F10d), `docs/tasks/README.md`,
  `docs/tasks/BACKLOG.md`; `docs/contract-requests/017-*.md` if the gate agrees (D2, D6).

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | → F10d (D1) | Report a problem moves with F6. |
| 2 | `fairness.test.tsx` › "links the log CSV, the terms and the day hash to the API with the result's dropId and its Addis day" | hrefs equal `${MOCK_BASE_URL}/public/drops/<D2>/log.csv`, `/drops/<D2>`, `/public/hash/daily/<day of closedAt>` |
| 2 | `fairness.test.tsx` › "an id that isn't a UUID reads nothing and links nothing" | no request in `mock.log`, no `<a>` to the API |
| 2 | `public-links.test.ts` › "refuses an id or a date the contract wouldn't take" | `../x`, `%2e%2e`, `2026-1-1` throw; no link is built |
| 2 | `fairness-view.test.ts` › "the Addis day of a time: 20:59:59.999Z and 21:00:00.000Z" | B11's midnight boundary |
| 2 | `fairness-view.test.ts` › "rootState: found only for the same dropId and finalHash" | missing when the hash or the id differs |
| 2 | `fairness.test.tsx` › "day hash: found, not published (404), unknown for a cancelled drop" | each state's copy after its read lands |
| 3 | `e2e/screens.spec.ts` F10b block, `pnpm screens --grep "how\|fairness\|result"` | every Screens row in am and en |
| 3 | `how.test.tsx` › "How it works shows every section with no amount" | headings present, no `ETB` in the page |
| 3 | `fairness.test.tsx` › "the bid log pages on from the last seq" | second request has `afterSeq=<last seq>`; rows appended; Show more gone on a short page |
| 3 | `fairness.test.tsx` › "a drop that isn't over shows the log so far, without a final hash" | `result:INVALID_STATE` |
| 3 | `fairness.test.tsx` › "phone numbers: the API's mask or number hidden" | rule 9 |
| 3 | `result.test.tsx` › "See the bid log links the drop's fairness page when the result has a final hash" | D1/D2/D4 link; never-started none |
| — | `queries.test.ts` rows for `bidLog` and `dailyRoot` | spectator keys, never removed on a hand-over |

## Risks
- **Money:** none charged. How it works carries no amount or fee literal; a test asserts no "ETB" on F3.
- **Live/clock:** no countdown; the log's times are absolute dates in Addis. No timers.
- **Privacy:** other bidders' numbers only as the API's `phoneMask`, else "number hidden" (rule 9). Handles are
  public by contract.
- **Security:** hrefs built from data (D5): base from config, ids and dates checked, `encodeURIComponent`, no
  `javascript:`; `rel="noopener noreferrer"`; hashes and handles rendered as text, never HTML. security-reviewer runs.
- **Accessibility:** one `h1` per page; sections with `h2`; the bid log an `<ol>` with each row readable as one
  sentence; each hash has a visible label and is marked `lang="en"` `translate="no"` (the full value is the point,
  so it isn't shortened); 48 px targets for links and Show more.
- **Bundle:** both locales ship on every route (F10a P1), so ~70 new keys add ~2–3 kB to every first load (largest
  271.3 kB of 300 kB). Fairness code only on its route.

## Out of scope
F6 Help and Report a problem (F10d), recomputing hashes on the phone (D3), delivery photos and a winners page
(request 011), hosting the verifiers (D7), Terms/Privacy links (request 009), the wallet (F10c), the copywriter's
Amharic review.

## Sub-tasks
F10d — Help and Report a problem (F6), drafted at `docs/tasks/F10d/spec.md`, added to the README table if the gate
approves D1.

## Copy (English drafts, gate Q3)
**F3 How it works** — intro "A drop is a live sale of one product. When the clock reaches zero, the last bidder takes
it home, free."
- *Before the drop:* "Join before the drop starts." · "Each drop shows its entry fee on its page and on the Join
  button." · "The entry fee isn't refunded, unless the drop is cancelled or postponed." *(review S1)*
- *Bidding:* "Each bid restarts the clock." · "Each bid costs a bit more than your last one. The price is always on
  the bid button." · "You have up to 10 bids in a drop. Each drop's page shows every bid's price and the most you can
  spend." *(S4)* · "You can't bid while you're leading." · "Free bids work like paid bids: the same clock reset and the
  same bid limit." *(S4)* · "Bid fees aren't refunded, unless the drop is cancelled."
- *The clock:* "After each bid the clock resets. The reset gets shorter as the drop goes on: Warm-up, Heating, Hot,
  Final. Each drop's page shows its times." · "A new phase never cuts a running clock short: the shorter reset starts
  with the next bid." · "The server's clock decides. A bid that arrives after zero isn't charged, and we show you how
  late it was."
- *When the clock reaches zero:* "The last bid before zero takes the product, free. Nothing is random." · "If nobody
  bids, there's no winner and the product goes to a later drop." · "We call the winner to arrange delivery. Have an ID
  ready that matches your telebirr name."
- *If a drop is cancelled:* "Everything you paid in that drop comes back to your DROP balance, and your free bids come
  back too."
- Links, under "More" *(added while building)*: "Fairness: how we keep drops fair" · "My limits: spend limits and
  breaks".

**F4 Fairness** — intro "Every drop runs on the same rules for everyone, and anyone can check what happened."
- *Our pledge:* "No house bidding. DROP's staff, contractors, suppliers and their households can't join or bid. We
  check IDs and devices, and audit this every month." · "No bots. Real drops have no simulated bidders, and automated
  bidding tools are banned." · "One person, one account, tied to your telebirr identity."
- *How the winner is decided:* "The server records every bid in order, with its own time." · "The last valid bid
  before the clock reaches zero wins. There are no ties and nothing is random."
- *The public bid log:* "Every drop has a public log: each bid's number in the drop, the bidder's name and the
  server's time. A phone number shows only if that bidder chose to show it, and only masked." · "Each bid's hash
  covers the one before it, so changing any bid would change every hash after it." · "After midnight we publish one
  hash for all the drops that ended that day. Once published, it never changes."
- *Recent drops:* "Recent drops" · row sub-lines "Winner: {handle}" · "No winner" · "Cancelled" · "Postponed" ·
  "Ended" *(added while building, for CLOSED)* · "No ended drops yet."
- *A drop's log:* h2 "Bid log · {product}" (or "Bid log" before the name arrives, *added*) · "{count, plural, one {# bid} other {# bids}}" · "Final hash" · "The
  hash of {date}" · found "This drop is in that day's hash." · missing "This drop isn't in that day's hash." ·
  pending "That day's hash is published after midnight, Addis time." · unknown "This drop was cancelled. Its day's
  hash can't be shown here yet." · failed "We couldn't load that day's hash." · never started "This drop never
  started, so it has no bid log." · not over "This drop hasn't ended. Here is the log so far." · no bids "Nobody bid
  in this drop." · h3 "Bids" *(review A4)* · row "#{seq} · {handle} · Bid {n} · {time}" · "Show more" · "We couldn't
  load more of the log." *(added)* · links "Bid log (CSV)" · "Drop terms (JSON)" · "Day's hash (JSON)" · not available:
  "See recent drops" *(review D5/A8)*.
- *Check it yourself:* "On a computer, save these files and run DROP's open-source verifiers:" *(review: some drops
  have two files)* · the two commands, only once the day is published and lists this drop, `--final` from that line ·
  "Always pass --final. Without it, an OK isn't tied to the published hash." · otherwise "The commands appear once that
  day's hash is published." *(review D3/C2)*
- Result screen: "See the bid log".
