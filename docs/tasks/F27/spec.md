---
id: F27
title: "Detail, bid prices, join, You're in"
status: in_progress # split into F27a, F27b at the plan gate (27 Nov 2026); todo → in_progress → planned → verifying → done | blocked
depends_on: [F24, F25]
lane: B
backend: [B19, B20]
owns:
  - apps/miniapp/app/drop/page.tsx
  - apps/miniapp/app/drop/joined/page.tsx
  - apps/miniapp/src/features/drop/**
  - apps/miniapp/src/features/join/**
  - apps/miniapp/src/lib/answer-by.ts
  - apps/miniapp/src/lib/answer-by.test.ts
  - apps/miniapp/src/routes.ts # the `/drop` and `/drop/joined` rows only
  - packages/i18n/src/messages/dropDetail/*
  - packages/i18n/src/messages/bidPricesSheet/*
  - packages/i18n/src/messages/join/*
  - packages/api/src/queries/join.ts
  - packages/api/src/queries/drops.ts # by-code and the drop's own reads, only where a test needs a change
  - packages/api/src/mocks/areas/join/** # the tick and the 409 order: F27a builds them (F25a's join half, moved 27 Nov)
  - packages/api/src/mocks/areas/drops/** # by-code cases, only where a test needs one
  - e2e/detail.ts # deleted
  - e2e/detail.spec.ts
frames: ["V2Detail", "V2DetailLow", "V2DetailJoined", "A3cLive", "A3bPrices", "V2Join", "V2JoinLive", "V2Joined"]
touches_money: true # true → money-reviewer (the entry fee, the one-time tick, one key per tap, price on the button)
touches_live: true # the monotonic deadline, the Retry-After hold, C4's server-offset countdown, the lobby clock
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (the join body and its 409 order, Me.entryFeeAcknowledged, by-code links)
touches_security: false # true → security-reviewer
---
# F27 — Detail, bid prices, join, You're in

**Design frames:** V2Detail, V2DetailLow, V2DetailJoined, A3cLive (live Detail), A3bPrices (C1b), V2Join, V2JoinLive,
V2Joined (C4). Not built: V2JoinLow, V2Joining (phase 2).  
**Depends on:** F24 (kit, Sheet, toasts, `dateLine`), F25 (`/config`, fixtures with `code`, `joinOpen`,
`postponedFromStartAt`, `phases[].kind`, `Me.entryFeeAcknowledged`). Takes over F14.  
**Read first:** CLAUDE.md (rules 2, 3, 5, 7, 11), docs/design/design-spec.md §2 (6, 7, 8, 9, 10, 13, 18),
docs/handoff/04-screens.md C1–C4, 03-flows.md §3–§4, 06-acceptance.md §3, `../drop-backend/docs/v2-joint-plan.md` A3,
A4; contract ops `GET /drops/by-code/{code}`, `GET /drops/{id}`, `GET /drops/{id}/me`, `POST /drops/{id}/registrations`,
`GET /me`, `GET /wallet`, `GET /config`

## Goal
A player opens any drop by its code, sees what it can cost them before anything else, and joins with one tap — before
it starts or while it is live — paying exactly the entry fee once, with the server's answer deciding every step. A
live join lands them in the room, ready to bid.

## Scope
- **C1 Detail** (`/drop?code=`; the drop through `useDropId()`, which F25 taught `?code=`; links with `dropHref`):
  BackBar + Share (`?sheet=share`, F31's sheet); stage with StatusPill and the clock (upcoming: CountdownBoxes; live: the lobby
  clock, phase `kind` and counts, never the room); name, "Prize worth", code chip, players; the date line with the
  Ethiopian date; the postponed line when `postponedFromStartAt` is set ("Moved to …", plus "your entry carries over"
  when joined); the cost card (entry · bids min–max of `ladderSantim` · max `maxSpendSantim`) + "See every bid
  price ›"; About the prize from `product`; "Problem with this drop?" (the kit's SupportRow).
- **The sticky bar** (`cta.ts` rewritten for V2, from `status`, `joinOpen`, `isRegistered`, the wallet and `/config`):
  enough → mint "Join · fee" + non-refundable note; low (balance < `entryFeeSantim`) with `flags.topup` off → the
  owner-approved demo line and no button; joined → "Open waiting room" + entry-paid note; live not joined → "Join
  live · fee" + the live warning; live joined → "Enter live drop"; paused → no button, paused line; ended or
  cancelled → "See the result".
- **C1b Bid prices** (`?sheet=prices`, `components/bid-prices-sheet.tsx` on the kit Sheet): one row per
  `ladderSantim` entry — bid #, price, running total from `entryFeeSantim` — ending at `maxSpendSantim`; the note;
  "Got it". Numbers that don't add up to `maxSpendSantim` show the error state, never a total of our own.
- **C2 Join sheet** (`?sheet=join`): header with thumbnail, title, date line, close ×.
  - `pay`: rows entry fee · from your balance before → after · bids during the drop min–max · max; foot line.
  - `live`: rows entry fee · from your balance · your first bid `ladderSantim[0]` · max `maxSpendSantim` (the only
    place a live joiner sees the worst case, design-spec §2.6); the red-tinted live warning.
  - **The one-time tick** while `Me.entryFeeAcknowledged` is not true (absent counts as not): checkbox card "Entry
    fees aren't refunded, even if you don't bid" (O27, no amount) + "asked only once"; the button disabled until
    ticked; the body `{acknowledgeNonRefundable: true}` sent only when ticked and only where the `x-implemented` gate
    allows it.
  - **One Idempotency-Key per tap** through `join-key.ts` and `use-join.ts`: the button locked until 201, 200
    `ALREADY_JOINED` or a 4xx; a lost answer or a 503 + `Retry-After` resends with the same key.
  - **"Try again" waits for `Retry-After`** (F04f's BACKLOG row, `F04b C3`, `F04 C7`): after a 429 or a 503 with a
    long `Retry-After`, Try again stays locked until that time has passed, then resends with the same key.
  - **The 409s** in the agreed order (FLAG_OFF → JOIN_CLOSED → ON_BREAK/EXCLUDED → ENTRY_FEE_ACK_REQUIRED →
    INSUFFICIENT_FUNDS → LIMIT_*), each to its view in `join-view.ts`: JOIN_CLOSED → the result or the paused bar;
    ENTRY_FEE_ACK_REQUIRED → the tick, `/me` refetched; INSUFFICIENT_FUNDS → the phase-1 low state; FLAG_OFF and
    EXCLUDED → an error banner; every one says nothing was charged.
  - The limit meter (V1 LimitBar) only while `flags.saferPlay` is on; never in phase 1.
- **Pay mode** → C4. **Live mode** → `/drop/live?code=` with the toast "You're in. Entry … paid. Tap Bid when you are
  ready." pushed to the toasts store; no extra sheet.
- **C4 You're in** (`/drop/joined?code=`): close × → Home; title and sub; product card with the date line; Starts-in
  CountdownBoxes (server-offset clock); entry paid (`entryPaidSantim`) and balance now (the wallet query, refetched
  after the join); the reminder line from `Preferences.smsReminders` (one SMS 15 min before; no chips, O21); "Go to
  waiting room" → `/drop/wait?code=`, "See other drops" → `/drops`, "Invite a friend" → `?sheet=share`. Not joined →
  back to Detail.
- **Monotonic deadlines** (F04f A4): `lib/answer-by.ts` measures with `performance.now()`.
- The join mock (F25's, in the agreed order) gets only the cases these tests still need.
- Delete V1: `detail-screen.tsx`, `detail-content.tsx`, `join-sheets.tsx` and their tests (`detail.test.tsx`,
  `join.test.tsx`, `money-actions.test.tsx`), `e2e/detail.ts`. Keep `cta.ts`, `join-key.ts`, `use-join.ts`,
  `join-view.ts`, `preset.ts`, `use-share.ts`, `use-sms-reminders.ts` (the waiting room still uses it).
- **Moved check (plan §5):** the Sheet focus trap, Escape and focus return, in a real browser on C1b and C2
  (`detail.spec.ts`, where F20c put it on the V1 join sheet).

Out (do not build here):
- The `low` mode with chips and telebirr (V2JoinLow) and C3 Joining: phase 2 (F04g), behind `flags.topup`.
- The live room itself (F28), the share sheet (F31), the waiting room (F29), the starter sheet (parked, O2).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/detail.spec.ts` runs `checkScreen()` at 360×800 in en and am for Detail: enough, low (demo line), joined, live
   not joined, live joined, paused, ended, postponed (joined and not), loading, not found, error, offline; C1b; C2:
   pay with the tick, pay acknowledged, live, refused (JOIN_CLOSED, ENTRY_FEE_ACK_REQUIRED, failed); C4: SMS on, off.
2. `cta.test.ts`: each bar variant from its inputs; the fee on every priced button is the drop's `entryFeeSantim`.
3. `bid-prices-sheet.test.tsx`: a non-default ladder gives its own rows and totals ending at `maxSpendSantim`; a
   mismatching drop shows the error state.
4. `join-tick.test.tsx`: the tick shows only while not acknowledged; the button is disabled until ticked; the body is
   sent once ticked and never when the gate marks it unbuilt; a 409 ENTRY_FEE_ACK_REQUIRED shows it and refetches `/me`.
5. `join-errors.test.ts`: each 409 code → its view and "nothing was charged"; an unacknowledged user with a low balance
   sees the tick first, then the low state (MSW order).
6. `use-join.test.tsx` (money-reviewer): a double tap sends one request; a lost answer and a 503 with `Retry-After`
   resend the same key; the next tap after an answer gets a new key; no balance or "joined" shown before the answer;
   after a 429 or a 503 with a long `Retry-After`, Try again sends nothing before that time and then resends with the
   same key (fake timers).
7. A live join lands on `/drop/live?code=` with the toast and no sheet (e2e); the toast's amount is the 201's.
8. `join-sheet.test.tsx`: no limit meter while `flags.saferPlay` is off; the meter with it on.
9. `answer-by.test.ts`: moving `Date.now()` back doesn't stretch a deadline.
10. The real-browser Sheet check passes on C1b and C2 in en and am (e2e).
11. Every money line in `dropDetail`, `bidPricesSheet` and `join` is an approved line of docs/v2/money-copy.md (the
    key-to-line list in `report.md`); `pnpm size` for `/drop` and `/drop/joined` under 290 KB.

## Notes
- The live sheet's max row isn't on V2JoinLive; it is added because the live room has no first-bid sheet (O38) and
  rule 7 asks for the worst case before paying. Confirm with the owner at the plan gate.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from docs/v2/money-copy.md (pending lines don't ship).
- **Split at the plan gate (27 Nov 2026, ~5–6 h, past the owner's ~4 h line):** [F27a](../F27a/spec.md) the join's
  money logic (AC 2, 5's logic, 6, 9, 4's body half), no screen; [F27b](../F27b/spec.md) the screens (AC 1, 3, 4's
  screen half, 5's views, 7, 8, 10, 11) and the V1 removal, with the owner's questions in its Notes. F25a's join half
  (its AC 2) moved to F27a.

