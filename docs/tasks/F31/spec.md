---
id: F31
title: "Bid log, share sheet, Winners"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F27, F29]
lane: A # moved from B by the PM (28 Nov 2026)
backend: [B19, B21, B23]
owns:
  - apps/miniapp/app/drop/bids/page.tsx
  - apps/miniapp/app/winners/page.tsx
  - apps/miniapp/src/features/bid-log/**
  - apps/miniapp/src/features/share/**
  - apps/miniapp/src/features/winners/**
  - apps/miniapp/src/features/fairness/drop-log.tsx # deleted, with the `?id=` branch of fairness-screen.tsx
  - apps/miniapp/src/features/{drop,join,result}/** # only the `?sheet=share` mount, the Share buttons (C4's Invite a friend too), use-share.ts's link
  - packages/i18n/src/messages/{bidLog,share,winners}/*
  - packages/api/src/queries/{bids,winners}.ts
  - packages/api/src/mocks/areas/{bids,winners}/**
  - e2e/{bid-log,share,winners}.spec.ts
  - apps/miniapp/src/routes.ts # the /drop/bids and /winners rows only
  - apps/miniapp/src/features/join/** # the entry-fee tick only while `Me.entryFeeAcknowledged` is false (0.13.18, the PM)
  - contracts/** # the 0.13.18 sync, its own first commit (pre-approved), with packages/api schema.d.ts, implemented.gen.ts and packages/live ws-types.ts
  - docs/tasks/F31/**
frames: ["A8BidLog", "V2Share", "V2Winners"]
touches_money: true # true → money-reviewer (bid prices, "Won for ETB X", the entry line in the share preview)
touches_live: true # true → live-clock-reviewer (the end note's reset from core-ts; the log while LIVE)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (bids order/beforeSeq, GET /winners, `config.links.shareHost`)
touches_security: true # true → security-reviewer (masks, the share url, the delivery photo url)
---
# F31 — Bid log, share sheet, Winners

**Split** at its plan gate (28 Nov 2026, the lead's scope: L, ~4–5 h): **F31a** the bid log (G5) and Winners (G3),
then **F31b** the share sheet (G6) and the join tick by `entryFeeAcknowledged`. The contract sync to 0.13.18 is F31's
first commit (db9bc20, on F31a's branch). This spec stays the source for both.

**Design frames:** A8BidLog (G5), V2Share (G6), V2Winners (G3)  
**Depends on:** F27 (Detail, where Share opens), F29 (Result, where "See every bid" and Share open)  
**Read first:** CLAUDE.md rules 1, 3, 9; docs/design/design-spec.md §2.7, §2.12, §2.16; docs/v2/routes.md (G3, G5,
G6); docs/handoff/04-screens.md G3, G5, G6; 03-flows.md §10; 02-rules.md §13; joint plan Appendix A6 and A7;
docs/v2/backend-discussion.md "Changes in 0.13.0" (the share url).

## Goal
Anyone can check every bid of a finished drop, newest first; a player can share a drop with a friend through
Telegram, WhatsApp, SMS or a copied link; and the Winners tab shows real winners with the proof behind each win.

## Scope
- **G5 `/drop/bids?code=`** (`features/bid-log/`), replacing `/settings/fairness?id=`'s log:
  - the code → `GET /drops/by-code/{code}`, then `GET /drops/{id}/bids?order=desc&limit=50`; "Load earlier bids" pages
    with `beforeSeq` = the oldest seq shown; header "DR-XXXXX · Ended …" from the result's `endedAt`, "Last N of
    `totalBids` bids" / "Newest first · server time".
  - rows: `acceptedAt` to the second (Addis time), handle (+ "(you)" for the user's own `MyDropState.bids` seqs),
    `phoneMask` or "Verified · number hidden", `#bidNumber`, the price `ladderSantim[bidNumber − 1]` from the drop
    (formatEtb); the row whose seq is `winningBid.seq` carries the yellow "Winner" tag.
  - the end note under the winner row names the handle and the reset of the phase the winning bid was in, from
    `core-ts` over the drop's phases; no note without a winner.
  - finished drops: works without a session. LIVE or PAUSED: 401 (no session) and 403 NOT_REGISTERED show the join
    CTA (→ `/drop?code=&sheet=join`), never a partial log. "How we keep it fair" → `/fairness`.
  - states: loading skeleton, empty (no bids), end of the log (no more button), error with retry, offline, 404.
- **G6 share sheet** (`features/share/`, ShareCard in `features/share/components/`) at `?sheet=share` on `/drop`,
  `/drop/joined` (C4's "Invite a friend") and `/drop/result`; Back closes it; the Share buttons there open it:
  - **the link** is `https://<config.links.shareHost>/d/<code>`, built on the client (`features/share/share-link.ts`),
    for signed-out visitors too. The Share button (Detail, the result, You're in's "Invite a friend") shows only when
    `config.links.shareHost` is set and the drop has a `code`: the `/d/` page comes with backend B23, codes with B19.
    A `shareHost` that isn't a bare host name gives no link and no button, so only an `https:` url is ever offered.
  - preview card: prize art, "Prize worth ETB X" (`referencePriceSantim`), time and entry line, "`Me.handle` shared
    this with you" (in-app only, O25; no such line when signed out), "Opens in telebirr · DROP".
  - editable Message, prefilled from the `share` namespace with the product and start (its entry-fee part from
    money-copy.md), never from the deprecated `text`.
  - targets: Telegram (`https://t.me/share/url`), WhatsApp (`https://wa.me/`), SMS (`sms:` with the body), Copy link
    (clipboard → toast "Link copied"), each carrying the link above.
  - **No share query:** `GET /drops/{id}/share` is deprecated-optional in 0.13.0 and not used, not even as a
    signed-in fallback before B19: before B19 a drop has no code, and a second link source for that window would be
    one more url shape to test and secure, so Share stays hidden in live mode until B19 (mock fixtures have codes
    from F25).
    `use-share.ts` (F27 kept it; F29's Copy link) moves onto `share-link.ts` here, so nothing calls the endpoint;
    V1's `shareQuery` loses its last caller (F36 removes it), and the deprecated operation's mock stays while the
    contract lists it (`contract.test.ts`). This task edits neither `queries/drops.ts` nor `areas/drops/`.
- **G3 `/winners`** (`features/winners/`), tab screen with AppHeader and BottomNav (Winners active):
  - sub-line, SearchField "Search by prize or code" (never phone, O23) → debounced `GET /winners?q=`; no results state.
  - Latest winner hero = the first item: `deliveryPhotoUrl` when present (`https:` only) else `imageMedium`, handle,
    `winnerPhoneMask` or "Verified · number hidden", the bids-and-entry line, **See every bid** → `/drop/bids?code=`.
  - Earlier winners: rows → `/drop/result?code=`, cursor paging; FORFEITED wins are listed like any other.
  - "How we keep it fair" card → `/fairness`. Yellow only here and on won states.
  - states: loading, empty, error, offline; works without a session.
- Queries and MSW: `getBids(id, {order, beforeSeq, limit})` (401/403 while LIVE in the mock) and
  `getWinners({q, cursor})`, with fixtures for each state.

Out (do not build here):
- The share page itself (`https://<shareHost>/d/{code}`, B23) and its link preview; push or OG rendering.
- The fairness page (F34) and the result screen's other parts (F29).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `bid-log.test.tsx`: the first page asks `order=desc`; "Load earlier bids" asks `beforeSeq` = the oldest seq; rows
   never repeat across pages; the winner tag is on `winningBid.seq` only; prices come from the drop's ladder.
2. `bid-log.test.tsx`: LIVE with 401 and with 403 NOT_REGISTERED shows the join CTA and no row; a finished drop
   loads with no session.
3. `bid-log.spec.ts` `checkScreen()` en + am at 360×800: ended with winner, page 2 loaded, no winner, live CTA,
   empty, error, offline.
4. `share.test.tsx` and `share-link.test.ts`: each target's href carries `https://<shareHost>/d/<code>`, encoded;
   no `shareHost`, a `shareHost` that isn't a bare host name, or a drop without a `code` → no link and no Share button;
   signed out, the sheet works without the sharer line; no request goes to `GET /drops/{id}/share`; copy shows the
   toast; the sharer line never enters the link or the message.
5. `share.spec.ts` `checkScreen()` en + am on `/drop?code=&sheet=share` and `/drop/result?code=&sheet=share`, signed
   in and signed out; Back closes the sheet and focus returns to Share.
6. `winners.test.tsx`: search sends `q` after the debounce; a phone-like query is sent as text, never matched to a
   phone; the photo shows only from `deliveryPhotoUrl` with `https:`; a mask only from `winnerPhoneMask`.
7. `winners.spec.ts` `checkScreen()` en + am: list, search results, no results, empty, loading, error, offline.
8. `/settings/fairness?id=` no longer renders a log (`drop-log.tsx` deleted; its test with it).
9. Gate output (plan §4).

## Notes
- `order=desc` and `beforeSeq` are `x-implemented: false` until B19, and F22's gate keeps them out of live mode: no
  ascending fallback, the live-mode check waits for B19.
- The share link is built on the client (drop-backend, 25 Nov 2026: `GET /drops/{id}/share` deprecated, share URLs
  are `https://<config.links.shareHost>/d/<code>`), so sharing before sign-in needs no API call and no owner question.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
