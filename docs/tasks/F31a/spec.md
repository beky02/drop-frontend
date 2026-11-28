---
id: F31a
title: "Bid log (G5) and Winners (G3)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F27, F29]
lane: A # split from F31 at its plan gate (28 Nov 2026); the PM moved F31 to lane A
backend: [B19, B21, B23]
owns:
  - apps/miniapp/app/drop/bids/page.tsx
  - apps/miniapp/app/winners/page.tsx
  - apps/miniapp/src/features/bid-log/**
  - apps/miniapp/src/features/winners/**
  - apps/miniapp/src/features/fairness/drop-log.tsx # deleted, with the `?id=` branch of fairness-screen.tsx
  - apps/miniapp/src/features/fairness/fairness-screen.tsx # the `?id=` branch only
  - apps/miniapp/src/features/fairness/fairness.test.tsx # the log's tests only
  - packages/i18n/src/messages/fairness/* # the log's keys only
  - packages/i18n/src/messages/{bidLog,winners}/*
  - packages/api/src/queries/{bids,winners}.ts
  - packages/api/src/queries.test.ts # the key table's rows for the new keys
  - packages/api/src/mocks/areas/{bids,winners}/**
  - packages/api/src/mocks/areas/public/** # log.csv answers 409 while the drop runs (0.13.17; the sync's review C3)
  - apps/miniapp/src/lib/page-messages.ts # the /drop/bids and /winners rows only
  - apps/miniapp/src/routes.ts # the /drop/bids and /winners rows only
  - e2e/{bid-log,winners}.spec.ts
  - e2e/{bid-log,winners}.ts
  - e2e/live-backend.smoke.ts # the bid log and Winners steps on drop-backend
  - contracts/** # the 0.13.18 sync, F31's first commit (pre-approved), with schema.d.ts, implemented.gen.ts, ws-types.ts
  - packages/ui/src/v1-files.txt # the deleted V1 files' lines only
  - docs/tasks/F31a/**
  - docs/tasks/F31/**
frames: ["A8BidLog", "V2Winners"]
touches_money: true # bid prices from the ladder, "Won for ETB X" (winnerSpentSantim)
touches_live: true # the end note's reset from core-ts; the log while LIVE or PAUSED (players only)
touches_ui: true
touches_api: true # bids order/beforeSeq and 401/403 NOT_REGISTERED; GET /winners cursor and q
touches_security: true # masks only from the API; the session-keyed log; the https-only delivery photo
---
# F31a — Bid log (G5) and Winners (G3)

**Split from F31** (28 Nov 2026, the lead's scope: L, ~4–5 h). F31's spec is the source for G5 and G3; this one takes
those two screens; F31b takes the share sheet (G6) and the join tick's test.

**Design frames:** A8BidLog (G5), V2Winners (G3)  
**Read first:** F31's spec (G5, G3, ACs 1–3, 6–9); CLAUDE.md rules 1, 3, 9; contract 0.13.18 `GET /drops/{id}/bids`
(players-only while LIVE or PAUSED: 401, 403 NOT_REGISTERED), `GET /winners` (cursor, `q`), `GET /drops/by-code/{code}`.

## Scope
F31's **G5** and **G3**, all of it, with the lead's spec fixes:
- The bid log reads with the session while LIVE or PAUSED (a player's log is never a spectator's cached answer: its
  own key, not a spectator root); a finished drop reads without one. `order=desc` / `beforeSeq` carry no mark in
  0.13.18 (F31's note is out of date).
- "(you)" comes from `MyDropState.bids` (`x-implemented: false`, B23b): mock-only until B23b, said in the code.
- Winners' spend line from `winnerBidsUsed` and `winnerSpentSantim` (`Winner` has no entry fee); no "Prize worth" when
  `referencePriceSantim` is null. Its search never mentions a phone (O23).
- Winners' infinite query under its own key root (Home's `winnersQuery` keeps its own).
- The ascending `bidLogQuery` loses its last caller with `drop-log.tsx`: removed with its test.
- Page size 50 (F31's spec; `BID_LOG_PAGE` was V1's 100).
- From the sync's contract review (db9bc20): the log's 401 → sign in, 403 `NOT_REGISTERED` → join, 403 `FORBIDDEN` → the
  account's state (C1, C8: the bids mock gains a FORBIDDEN scenario); the CSV link (if the board has one) only once the
  drop ended (C2); the public mock's `log.csv` 409 while SCHEDULED, LIVE or PAUSED (C3).
- Deleting `drop-log.tsx` takes the per-drop CSV, terms and day-hash links with it until F34's fairness page (F31 AC8).

Out: the share sheet and the join tick (F31b); the fairness page (F34).

## Acceptance criteria
F31's 1, 2, 3, 6, 7, 8 and 9, with:
1. `bid-log.test.tsx`: the first page asks `order=desc&limit=50`; "Load earlier bids" asks `beforeSeq` = the oldest seq;
   rows never repeat across pages; the winner tag on `winningBid.seq` only; prices from the drop's ladder.
2. `bid-log.test.tsx`: LIVE with 401 and with 403 NOT_REGISTERED shows the join CTA and no row; a finished drop loads
   with no session; a LIVE read sends the session.
3. `bid-log.spec.ts` `checkScreen()` en + am at 360×800: ended with winner, page 2 loaded, no winner, live CTA, empty,
   end of the log, loading, error, offline, not found.
4. `winners.test.tsx`: search sends `q` after the debounce; a phone-like query is never sent (amended at review: the
   contract's "don't send one", plan D9 — for the PM to confirm); the photo only from
   `deliveryPhotoUrl` with `https:`; a mask only from `winnerPhoneMask`; paging by `cursor`.
5. `winners.spec.ts` `checkScreen()` en + am: list, more (scrolled), search results, no results, empty, loading, error,
   offline.
6. `/settings/fairness?id=` no longer renders a log (`drop-log.tsx` deleted; its tests with it).
7. The gate (docs/v2/plan.md §4).
