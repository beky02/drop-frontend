---
id: F27b
title: "Detail, bid prices, join sheet, You're in (the screens)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F27a]
lane: B # split from F27 at its plan gate (27 Nov 2026): F27 → F27a → F27b
backend: [B19, B20]
owns:
  - apps/miniapp/app/drop/page.tsx
  - apps/miniapp/src/features/drop/**
  - apps/miniapp/src/features/join/**
  - apps/miniapp/src/routes.ts # the `/drop` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drop` row only
  - packages/api/src/mocks/areas/join/** # only if an e2e refusal state needs a mock case
  - packages/i18n/src/messages/dropDetail/*
  - packages/i18n/src/messages/bidPricesSheet/*
  - packages/i18n/src/messages/join/* # V2 keys beside the V1 keys other screens still read
  - packages/api/src/queries/join.ts
  - packages/api/src/queries/drops.ts # by-code and the drop's own reads, only where a test needs a change
  - packages/api/src/mocks/areas/drops/** # by-code cases, only where a test needs one
  - apps/miniapp/src/lib/links.ts # `dropHref` by `?code=` where the drop has one (see Notes)
  - apps/miniapp/src/lib/acting-as.test.tsx # the join row only, if `useJoin`'s signature changes
  - packages/ui/src/v1-files.txt
  - e2e/detail.ts # rewritten or deleted
  - e2e/detail.spec.ts
  - docs/tasks/F27b/**
frames: ["V2Detail", "V2DetailLow", "V2DetailJoined", "A3cLive", "A3bPrices", "V2Join", "V2JoinLive"]
touches_money: true
touches_live: true # Detail's lobby clock, C4's server-offset countdown, the bar from `joinOpen`
touches_ui: true
touches_api: true
touches_security: false
---
# F27b — Detail, bid prices, join sheet, You're in

**Design frames:** V2Detail, V2DetailLow, V2DetailJoined, A3cLive (live Detail), A3bPrices (C1b), V2Join, V2JoinLive,
V2Joined (C4).  
**Depends on:** F27a (the join's logic, V2's bar function, the mock's tick and order).  
**Read first:** the parent [F27](../F27/spec.md): its Scope (C1, the sticky bar, C1b, C2, live mode, C4, the V1 removal,
the moved Sheet check) is this task's, minus what F27a built. The owner's answers of 27 Nov (the PM's F27 brief):
`join.consent`, `join.doneSub` (only when drop alerts are on), `join.moved` and `money.demoLow` approved; the live sheet
adds the max-spend row (rule 7, O38); `dropCard.moved` / `movedOpen` approved, `dropDetail.noteMoved` is the same text;
`/config`'s `defaultDrop` is never read.

## Scope
The parent's screens, on F27a's logic: C1 Detail with the sticky bar (V2's `detailBar`), C1b Bid prices, C2 the join
sheet (pay, live, the tick, the refusals), the live join's landing with the toast, C4 You're in; the V1 Detail and join
sheet unrouted; `e2e/detail.spec.ts` for every state in en and am; the real-browser Sheet check (focus trap, Escape,
focus return) on C1b and C2, written new (F20f, superseded, never built one).

## Acceptance criteria
The parent's AC 1 (minus C4's two states: F27c), 3, 4 (the screen half), 5 (the views on screen, as the owner answered:
no "not charged" line except `states.closedBody` for JOIN_CLOSED after the end, and only when `joinRefusal`'s
`nothingCharged` holds), 7, 8, 10 and 11 (for `/drop`), as written there.

**Split at this task's plan gate (27 Nov 2026, ~4.5–5 h):** C4 You're in and the real-backend join flow go to
[F27c](../F27c/spec.md).

## Notes (from F27's plan gate, 27 Nov 2026: for the owner before this task starts)
- **"Nothing was charged" on a refusal:** only `states.closedBody` (JOIN_CLOSED after the end) is an approved line.
  FLAG_OFF, EXCLUDED, ENTRY_FEE_ACK_REQUIRED, INSUFFICIENT_FUNDS, JOIN_CLOSED while PAUSED and "drop full or closed"
  have none. The owner approves one line (e.g. "You weren't charged." en + am) plus the paused bar's and FLAG_OFF's, or
  those views go without it (AC 11: pending lines don't ship).
- **The tick before B20:** live mode gets no `entryFeeAcknowledged` until B20, so the tick shows on every join and
  nothing records it (F27a never sends the body there). Show it every time as a disclosure, or hide it while unbuilt?
- **Which preference means "drop alerts are on"** for `join.doneSub` and `dropDetail.noteIn`'s "· we'll remind you":
  `Preferences.smsReminders` (the spec's) or also `remindersEnabled`?
- **V1 Detail as a test host:** `features/topup/kept-order.test.tsx` and `refresh-handover.test.tsx` render V1 Detail
  through `src/test/detail.tsx` (rule 5's top-up-then-join with the original key). Keep `detail-screen.tsx`,
  `detail-content.tsx`, `join-sheets.tsx` unrouted as their host until F04g (F36 deletes them), or delete them with
  that coverage now?
- **Close BACKLOG's F14 "Joining closes at…" row as moot** in V2 (joins stay open until the end; `join.liveWarn`)?
- Links to rooms that can't read `?code=` yet: the V1 live room and waiting room read `useV1DropId()`; a `?code=`
  resolves there (F25), but the live landing and C4's waiting-room link keep `?id=` until F28/F29 if that is simpler.
- `dropHref` (`lib/links.ts`, F21c's) builds `?id=` only; links by `?code=` when the drop has one (the real server
  sends `code` from B19). Lane A's cards (F26) may read it too: the PM checks the overlap.
- The toast's copy (`liveRoom.toastT` / `toastB`, existing lines) goes in `join/` as twins mapped in the key-to-line
  list (`liveRoom/` is F28's); Detail's not-joined "Moved to …" is a `dropDetail` twin of `dropCard.movedOpen`.
- `join/` stays shared: `topup-sheet.tsx`, `wait-screen.tsx` and two stories read V1 keys. Only keys nothing reads go.
- Share before F31: `?sheet=share` opens nothing until F31; keep `use-share.ts`'s native share meanwhile.
- From F27a's review (27 Nov 2026), for this task's screens:
  - The sheet passes `useJoin().mayHaveCharged` as `joinRefusal`'s second argument (else "nothing was charged" can be
    wrong after a remount), and shows the hold from `retryHeld` on every join entry, Try again and the bar's Join; a
    "try again in N s" line reads `msLeft(retryAt)`, never `Date.now()` arithmetic.
  - `detailBar` gets the phone's clock (`nowMs`): pass a server-corrected now (the REST `X-Server-Time` offset) from the
    shared ticker, and drop `joinClosed` (or refetch the drop) once `registrationOpensAt` passes (live-clock L3).
  - **For the owner:** does a free entry (`entryFeeSantim` 0) ask for the "Entry fees aren't refunded" tick? The mock
    and the contract ask for it on any join; design-spec §8.5 shows a free join without entry rows.

