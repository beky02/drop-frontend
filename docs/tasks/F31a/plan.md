# F31a — plan (the bid log, G5; Winners, G3)

**Auto-approved** (chain mode, lane A, 28 Nov 2026). Split from F31 at its plan gate (the lead: L, ~4–5 h → F31a ~3 h,
then F31b). F31's first commit synced the contract to 0.13.18 (db9bc20; contract-keeper: clean, follow-ups below).
Board notes: `docs/tasks/F31/boards.md` (§1 A8BidLog, §2 V2Winners, §3 the kit, §5 ambiguities).

**The owner's answers (28 Nov 2026, via the PM):** `winners.search` "Search by prize or code" (am: the handoff's line
without the phone part, by script, TODO(am-review)); Winners shows "Won with · {bids} bids" (no money) and the existing
approved `result.wonFor` "Won for" · `winnerSpentSantim`; no new money line. Three state lines asked (bidLog.liveGate,
winners.noResults, winners.empty), built with those keys.

**Files outside F31's first owns** (in F31a's spec): `fairness-screen.tsx`, `fairness.test.tsx`, the fairness messages
(the `?id=` branch and its log go), `lib/page-messages.ts` (the two rows), `queries.test.ts` (the key table),
`mocks/areas/public/**` (log.csv 409 while running: the sync's review C3), `e2e/live-backend.smoke.ts`.

## Understanding
Anyone can open every bid of a finished drop, newest first, page back through older ones, and see the winning bid with
a note on why it won; a running drop's log is its players' only. The Winners tab lists real winners — the latest as a
hero with the proof link, earlier ones as rows — searchable by prize or code and paged by cursor. Both screens read
public data without a session; the masks and photos only as the API sends them.

## Doc conflicts and decisions
- **D1 Routes**: `/drop/bids?code=` (or `?id=`) through `useDropId()`, BackBar "Every bid" ← the drop's result (the
  board's back goes to V1 A7Winners; the log opens from the result, Winners and Fairness: the drop's own result is the
  stable parent). `/winners`: a tab screen (the shell's AppHeader and BottomNav).
- **D2 The log's reads**: `GET /drops/by-code` (useDropId) → `dropQuery` (ladder, phases, product, code), `resultQuery`
  (`endedAt`, `winningBid`, `totalBids`), and a new infinite `bidPagesQuery(api, id, signedIn)`: `order=desc&limit=50`,
  then `beforeSeq` = the oldest seq shown; a page shorter than 50 ends it. Its own key root `bidPages`, listed as a
  spectator root with the session in its key (`["bidPages", id, signedIn]`): the signed-in answer (`true`) is
  user-scoped and goes at a sign-out or hand-over, the signed-out one (`false`, no token) is a spectator's (the sync's
  review C1: while LIVE/PAUSED it reads with the session; review S3). The screen waits for all three reads (a finished
  drop never shows its log without its winner) and shows the first one's failure (review Q1, Q2). F31's "x-implemented: false
  until B19" note is out of date (0.13.18 has no mark).
- **D3 The log's refusals**: 401 and 403 `NOT_REGISTERED` → the live gate (`bidLog.liveGate` + the drop's live join,
  money-copy's existing `joinLive` "Join live · {entry}" with the drop's own fee and `liveWarn` under it, as Detail's
  bar → `/drop?code=&sheet=join`; a free drop "Join · Free"; joining closed, `joinOpen` false → no priced button; the
  drop's header card above), never a partial log (F31 AC 2); 403 `FORBIDDEN` → the existing `states.excludedBody` (C8);
  404 / an unknown code → not found; NETWORK → offline; else the generic error. The spec's scope line "401 → sign in"
  (the sync review's C1) yields to AC 2 and F31 AC 2 (401 shows the join): the join sheet asks a signed-out user to sign
  in first, and a session that ended is cleared by the client, so a 401 reader is signed out (review S2, C1).
- **D4 Rows** (boards §1.7): the avatar, the handle (+ "(you)" for the user's own seqs from `MyDropState.bids`:
  `x-implemented: false`, B23b — mock only until then), the API's `phoneMask` else "Verified · number hidden",
  `#bidNumber` (F31's spec; the live feed's `#seq` is another view), the price `ladderSantim[bidNumber − 1]` (formatEtb),
  the time to the second (Addis).
- **D5 The winner row** (boards §1.8): the board's green card with its end note; the tag **yellow** (F31 and 04-screens:
  "the yellow Winner tag", G3: yellow on won states; the board draws it green: §5.1 #1). The end note's seconds = the
  reset of the phase the winning bid was in (core-ts over the drop's phases, F31's spec), not F29's closedAt − acceptedAt.
  No note without a winner, and none when the drop closed sooner after the bid than the reset read (`closedAt −
  acceptedAt`: a pause before the bid or a late start would put it in a later phase; review L1).
- **D6 Header**: the board's card (thumb, product, `bidLog.ended` "{code} · Ended {date}" from the result's `endedAt`; a
  CLOSED drop's result is 409: the code alone). The board's stats strip has no copy (board-only lower-case labels): out.
- **D7 Winners hero** (boards §2.7): photo `deliveryPhotoUrl` only when `https:` (a stricter check than the kit's
  `safePhoto`, which takes `data:`), else `imageMedium ?? image`; the when pill (crown, `closedAt`'s date line); product;
  code chip; stats: "Prize worth" (only when `referencePriceSantim` isn't null) and "Won for" `winnerSpentSantim` with
  "Won with · N bids" under it (the owner); the winner row (avatar, handle, `MaskedPhone` from `winnerPhoneMask`, the
  yellow Winner pill); CTA "See every bid" → `/drop/bids?code=`. The board's Delivered / Delivery booked pills and stats
  strip have no data in `Winner` / `GET /winners`: out.
- **D8 Winners rows** (boards §2.8): → `/drop/result?code=` (F31: rows open the result; the board's "Every bid ›" stays as
  the row's second link to the log); when, product, prize line, "{handle} · {mask}", code chip; "Won for {spent} · Won
  with · N bids" — the owner's answer (28 Nov 2026): "Won with · {bids} bids" plus the existing `result.wonFor`, rows
  as the hero (review S4, M6 rejected on that ground).
- **D9 Search and paging**: SearchField `winners.search`, 300 ms debounce, `q` trimmed, control characters out, at most
  60 code points (review C3); `winnersPagesQuery(api, q)` under its own root `winnersPages` (Home's `winners` key keeps
  its plain answer: the lead's risk); the last answer stays, dimmed, while a new search loads (review Q6); "Show more"
  (existing `fairness.showMore`) by `nextCursor`, a failed one says so (`common.errorTitle`, review Q5).
  **Conflict, decided at review (for the PM to confirm):** F31 AC 6 says "a phone-like query is sent as text"; the
  contract says `q` "never searches a phone number … (don't send one: it finds nothing)". G3 follows the contract: a
  search that reads as a phone (only a phone's characters, with a `+` or 6+ digits; a code has 5 after `DR-`) is
  answered "No winners match" on the screen and never sent, so no number reaches a URL or a server log (review SEC1,
  C4). The user sees what the server would answer; one line reverts it.
- **D10 V1 goes**: `fairness/drop-log.tsx` and the `?id=` branch of `fairness-screen.tsx` with their tests; the
  ascending `bidLogQuery` loses its last caller (removed with its test); the per-drop CSV, terms and day-hash links wait
  for F34's fairness page (F31 AC 8). The public mock's `log.csv` answers 409 while SCHEDULED, LIVE or PAUSED (C3).
- **D11 Copy**: `bidLog` and `winners` from the handoff by script (samples → placeholders); `winners.search` as the owner
  approved; reused: `fairness.noBids`, `fairness.showMore`, `fairness.bids`, `states.excludedBody`, `detail.notFound`,
  `home.join`, `result.wonFor`, `common.prizeWorth`. No new money line.

## Design
- Components: `features/bid-log/` (`bid-log-screen.tsx` with its rows and winner card inside, `end-note.ts` with the
  phase reset and its test), `features/winners/` (`winners-screen.tsx` with the hero and rows inside, `https-photo.ts`)
  — each screen's parts stay in its file, used nowhere else (review S6).
- Amounts: ladder fees, `winnerSpentSantim`, `referencePriceSantim`, the drop's entry fee on the join button; formatEtb.

## Screens and states
`e2e/bid-log.spec.ts` (en + am, `checkScreen()`): ended with winner · page 2 loaded (scrolled to the button) · no
winner · live gate · empty · end of the log (scrolled to the end) · loading · error · offline · not found.
`e2e/winners.spec.ts`: list · more (earlier rows and Show more, scrolled) · search results · no results · empty ·
loading · error · offline.

## Files
`app/drop/bids/page.tsx`, `app/winners/page.tsx`; `features/bid-log/**`, `features/winners/**` (+ tests);
`features/fairness/{drop-log.tsx (deleted), fairness-screen.tsx, fairness.test.tsx}`; `i18n/messages/{bidLog,winners}/*`,
`fairness/*` (the log's keys); `queries/{bids,winners}.ts` (+ tests), `queries.test.ts`; `mocks/areas/{bids,winners,
public}/**`; `lib/page-messages.ts`, `routes.ts`; `e2e/{bid-log,winners}.{ts,spec.ts}`; `e2e/live-backend.smoke.ts`;
`packages/ui/src/v1-files.txt`; `docs/tasks/F31a/**`, `docs/tasks/F31/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `bid-log.test.tsx` | desc&50 first; beforeSeq = the oldest; no repeats; the winner tag on winningBid.seq; ladder prices |
| 2 | `bid-log.test.tsx` | LIVE 401 and 403 NOT_REGISTERED → the gate, no row; finished without a session; LIVE sends the token |
| 3 | `e2e/bid-log.spec.ts` | the 10 states, en + am |
| 4 | `winners.test.tsx` | debounced q; a phone-like q never sent (D9's conflict); https-only photo on the screen; mask only from the API; cursor paging |
| 5 | `e2e/winners.spec.ts` | the 8 states, en + am |
| 6 | `fairness.test.tsx` + `rg` | no log at `/settings/fairness?id=`; drop-log.tsx gone |
| 7 | `pnpm verify` | plan §4 |

## Risks
- Privacy: masks only from the API (MaskedPhone); the delivery photo https only; a player's live log keyed off the
  spectator roots. Money: prices from the ladder, spend from the API. Live: the gate never shows a partial log.
- Bundle: two new routes; under 290 kB.

## Out of scope
The share sheet and the join tick (F31b); the fairness page's per-drop verification (F34); delivery status pills and
stats strips (no data).

## Sub-tasks
None.
