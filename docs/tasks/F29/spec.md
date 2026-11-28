---
id: F29
title: "Waiting room and result"
status: in_progress # split into F29a (the result) and F29b (the waiting room) at the plan gate, 28 Nov 2026
depends_on: [F24, F25, F27] # F27: its use-share.ts; same lane, runs after it
lane: A # the PM moved it from lane B (28 Nov 2026)
backend: [B19, B21, B25]
owns:
  - apps/miniapp/app/drop/wait/page.tsx
  - apps/miniapp/app/drop/result/page.tsx
  - apps/miniapp/src/features/wait/**
  - apps/miniapp/src/features/result/**
  - apps/miniapp/src/routes.ts # the `/drop/wait` and `/drop/result` rows only
  - packages/i18n/src/messages/waitingRoom/*
  - packages/i18n/src/messages/result/*
  - packages/i18n/src/messages/resultStates/*
  - packages/api/src/queries/bids.ts # the bid log's `order=desc&limit=` read only (F25 built its mock)
  - e2e/wait-room.ts # V1 helpers deleted; `openWait` stays while e2e/topup.ts imports it
  - e2e/result.ts # deleted
  - e2e/wait-room.spec.ts
  - e2e/result.spec.ts
frames: ["V2Waiting", "V2Result", "D1Won", "D3Cancelled", "D4NoWinner"]
touches_money: true # true → money-reviewer (balance covers N of M bids, refunds, "Extra to pay ETB 0", no refund on no winner)
touches_live: true # true → live-clock-reviewer (the start countdown, `started` and `postponed` on the socket)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (DropResult 0.13.0 fields, bid log `order=desc`, WS `postponed`)
touches_security: false # true → security-reviewer (the winner's mask comes from the kit's MaskedPhone, F24)
---
# F29 — Waiting room and result

**Split (28 Nov 2026, at the plan gate; the lead's L, ~5–6 h):** F29a Result (G4) first, then F29b Waiting room (C5).
The owner's answers that day are in both specs. This spec stays the source.

**Design frames:** V2Waiting (C5), V2Result (G4 lost), D1Won, D3Cancelled, D4NoWinner (G4's other variants)  
**Depends on:** F24 (kit, PrizeCard, SupportRow, ChecklistCard, `dateLine` with the Ethiopian date), F25 (`/config`,
result fixtures with winner stats, Me), F27 (its `features/drop/use-share.ts` for Copy link; same lane, runs after it)  
**Read first:** CLAUDE.md (rules 2, 3, 4, 9), docs/design/design-spec.md §2 (5, 9, 12, 13), docs/handoff/04-screens.md
C5 and G4, 03-flows.md §5 and §7, 06-acceptance.md §4–§5, `../drop-backend/docs/v2-joint-plan.md` A3, A5, A7; contract
`GET /drops/by-code/{code}`, `GET /drops/{id}/me`, `GET /drops/{id}/result`, `GET /drops/{id}/bids`, `GET /wallet`,
WS `started`, `postponed`, `cancelled`

## Goal
A player who joined waits with a countdown they can trust and a short list that says whether they are ready; the
room opens by itself at the start, and a moved start says so without touching their entry. After the drop, every
player sees one honest result: who won, how, what it cost them, and what happens to their money.

## Scope
- **C5 Waiting room** (`/drop/wait?code=` through `useDropId()`, registered players only; not registered → Detail, over → result):
  - BackBar "Waiting room" (← `/me/drops`) + WalletChip; PrizeCard; "Starts in" CountdownBoxes on the server-offset
    clock; the date line with the Ethiopian date + "N people in" (`registeredCount`).
  - **Get ready** (`components/get-ready.tsx` on the kit's ChecklistCard, F24) from `readiness.ts`: entry
    paid (`entryPaidSantim`); "your balance covers N of M bids" (balance against the ladder's running total, M =
    `maxBids` else the ladder's length), amber when N < M, with "Top up ›" only while `flags.topup` is on; first bid
    `ladderSantim[0]` up to the ladder's top; the clock rule; the reminder line from `Preferences.smsReminders` (one
    SMS 15 min before, O21).
  - Pinned: the disabled "Starts in m:ss" button + its note. "Practise once more" waits for F35.
  - **Auto-switch:** on `started` (or a LIVE status) the screen moves to `/drop/live?code=` without a reload.
  - **`postponed`:** the countdown moves to the message's `startAt`; a Banner "Moved to …" + "your entry carries
    over"; nothing about a refund (O6). A drop loaded with `postponedFromStartAt` shows the same banner.
  - Loading, error, offline (kit G-states); `cancelled` → the result.
- **G4 Result** (`/drop/result?code=`), from `result-view.ts` (updated):
  - BackBar "Result" + Share (`?sheet=share`, F31's sheet); ENDED pill + "Ended …" from `endedAt` with the Ethiopian
    date.
  - **Lost:** the share card (`components/share-card.tsx`, plan §3): winner handle, prize, `referencePriceSantim`,
    "Won for" `winnerSpentSantim`, "N bids + entry · `totalBids` bids from `bidderCount` people", Copy link
    (`use-share.ts`) and Share; **How it was won** from `winningBid` and the last bids (`GET /drops/{id}/bids?
    order=desc&limit=3`; before B19 the gate sends no `order` and only the winning beat shows), the sentence's seconds
    = `closedAt − winningBid.acceptedAt`, "See every bid" → `/drop/bids?code=`; **Your result** (`mine.bidsUsed`,
    `mine.spentSantim`, the last bid's time from `MyDropState.bids` when present), "Not this time", "See next drops".
  - **Won** (`mine.won` only, never a handle comparison): headline with the product, the rows entry · your bids · you
    spent · "Extra to pay ETB 0", "Claim my prize" → `/claim?code=` while unclaimed, else the claim status
    `/claim/status?code=`; "See full bid log".
  - **Cancelled:** `cancelReason`, `refundedSantim` back to the DROP balance, "Balance now" (wallet query).
  - **No winner:** headline and body, no refund line (O7), "See next drops"; no "Tell me when it drops again" (O22).
  - **FORFEITED:** the won or lost view with the line that the prize wasn't claimed in time.
  - **Pending:** "Drop ended · result coming", refetched until decided; PAUSED copy when the drop is paused. No
    POSTPONED variant: it leaves `result-view.ts`.
  - The winner's MaskedPhone only from `winnerPhoneMask` (opted in), else "Verified · number hidden".
  - SupportRow "Problem with this drop?" copies the drop's code, then opens `/help`.
- Delete V1: `wait-screen.tsx`, `wait-room.test.tsx`, `result-screen.tsx`, `result.test.tsx`, `e2e/wait-room.ts`
  (all but `openWait`, which `e2e/topup.ts` imports), `e2e/result.ts`. Keep `readiness.ts`, `leave-for.ts`,
  `result-view.ts` and their tests, updated.

Out (do not build here):
- The share sheet and the bid log (F31); claim screens (F32); the practice result (F35); reality check (P5).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/wait-room.spec.ts` runs `checkScreen()` at 360×800 in en and am for: ready, short balance (no top-up link in phase
   1), SMS reminder off, postponed, loading, error, offline; not registered lands on Detail.
2. The countdown matches `startAt − serverNow` within 1 s with a skewed phone clock (fake-live offset, e2e).
3. A `started` message moves to `/drop/live?code=` with no document reload (e2e checks the same page instance).
4. `postponed.test.tsx`: the message's `startAt` resets the countdown and shows "Moved to …" with the carry-over line;
   no refund wording anywhere on the screen.
5. `readiness.test.ts`: N of M from a non-default ladder and balance; M from `maxBids`, else the ladder's length.
6. `e2e/result.spec.ts` runs `checkScreen()` at 360×800 in en and am for: lost, lost with the winner's mask, won to
   claim, won claimed, won FORFEITED, lost FORFEITED, cancelled, no winner, pending, paused, loading, error, offline.
7. `result-view.test.ts`: no postponed kind; won only from `mine.won`; NO_WINNER carries no refund; FORFEITED.
8. `how-it-was-won.test.tsx`: the beats and the seconds from `closedAt − winningBid.acceptedAt`; only the winning beat
   when the gate marks `order` unbuilt.
9. "Problem with this drop?" puts the drop's code on the clipboard, then opens `/help` (`result-support.test.tsx`).
10. `rg` finds no V1 wait or result screen; `pnpm size` for `/drop/wait` and `/drop/result` under 290 KB.

## Notes
- The Ethiopian calendar didn't exist in `packages/i18n` format; F24 adds it with `dateLine`.
- The FORFEITED line, the paused line and the reminder line are new copy: draft en + am here.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from docs/v2/money-copy.md (pending lines don't ship).
