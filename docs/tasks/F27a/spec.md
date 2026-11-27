---
id: F27a
title: "The join's money logic: the tick, the 409 order, Retry-After, monotonic deadlines, V2's bar"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F24, F25]
lane: B # split from F27 at its plan gate (27 Nov 2026): F27 → F27a → F27b
backend: [B20]
owns:
  - apps/miniapp/src/features/drop/cta.ts
  - apps/miniapp/src/features/drop/cta.test.ts
  - apps/miniapp/src/features/join/** # use-join, join-view, join-key and their tests; no screen
  - apps/miniapp/src/lib/answer-by.ts
  - apps/miniapp/src/lib/answer-by.test.ts
  - packages/api/src/mocks/areas/join/** # the tick and the check order (F25a's join half, moved here 27 Nov)
  - "the monotonic deadline's callers, one line each: apps/miniapp/src/lib/owner.ts, features/topup/use-topup.ts, features/topup/use-topup-flow.ts, features/live/use-bid.ts, features/drop/detail-screen.tsx"
  - packages/ui/src/v1-files.txt # the lines of files rewritten in place
  - docs/tasks/F27a/**
frames: [] # no screen: F27b builds them
touches_money: true # the entry fee's tick and body, one key per tap, the Retry-After hold, the check order
touches_live: true # the monotonic deadline (the bid's resend window too), timers held for Retry-After
touches_ui: false
touches_api: true # the join body and its x-implemented gate, the mock's 409 order, Me.entryFeeAcknowledged
touches_security: false
---
# F27a — The join's money logic

**Design frames:** none (F27b builds the screens).  
**Depends on:** F24, F25.  
**Read first:** the parent [F27](../F27/spec.md) (Scope: the tick, one key per tap, Try again after `Retry-After`,
the 409s, the sticky bar, monotonic deadlines), CLAUDE.md rules 2, 5, 7; contracts `POST /drops/{dropId}/registrations`
(the body, the 409 order, ALREADY_JOINED, the busy 503), `Me.entryFeeAcknowledged`, `implemented.gen.ts` (the body is
B20); F04f's spec (A4, the `Retry-After` row).

## Goal
Everything a join decides is right before any V2 screen shows it: the mock asks for the one-time tick and answers the
409s in drop-backend's order, the join sends the tick's body only where the server takes it, never resends a busy
answer before it may and never lets "Try again" go early, every deadline is measured on a clock the phone can't move
back, and V2's sticky bar is a pure function of the server's drop, the wallet and `/config`.

## Scope
- **The join mock** (`mocks/areas/join`), drop-backend's order (0.13.5): an existing registration (200
  ALREADY_JOINED) and replays first; FLAG_OFF (a paid entry while `flags.paidBidding` is off) → JOIN_CLOSED → ON_BREAK
  (`me.breakUntil`, only while `flags.saferPlay` is on) / EXCLUDED (`me.excludedUntil`) → ENTRY_FEE_ACK_REQUIRED (the
  account hasn't acknowledged and the body doesn't) → INSUFFICIENT_FUNDS → LIMIT_REACHED_DAILY / _MONTHLY (only while
  safer play is on). The optional body `{acknowledgeNonRefundable: true}`; a 201 with it sets `Me.entryFeeAcknowledged`.
- **The body** goes only when the caller says the user ticked it, and only where the server takes it: always in mock
  mode, in live mode once `isImplemented("requestBodies", "POST /drops/{dropId}/registrations body")` (B20).
- **`use-join.ts`**: a busy 503 (`INTERNAL` with `Retry-After` ≤ 10 s) is resent once with the same key, as a short 429
  is; after a final 429 or busy 503, "Try again" (`retry()`) sends nothing until its `Retry-After` has passed, then
  resends with the same key; the hook says when it may (`retryAt`, re-rendering when the hold ends).
- **`join-view.ts`**: every 409 code to its view: FLAG_OFF and EXCLUDED → refused (an error banner), JOIN_CLOSED →
  closed (the result or the paused bar), ON_BREAK → on a break, ENTRY_FEE_ACK_REQUIRED → the tick (and `/me`
  refetched), INSUFFICIENT_FUNDS → low, LIMIT_* → the limit lines; whether "nothing was charged" holds for the code.
- **`answer-by.ts`** on `performance.now()` (F04f A4): a branded `Deadline` from `deadlineIn(ms)`; its callers changed.
- **`cta.ts`**: V2's sticky bar, a pure function beside V1's (V1 Detail still calls the old one until F27b): from
  `status`, `joinOpen` (else the 0.13 rule from `registrationOpensAt` and `deadlineAt`), `isRegistered`, the balance and
  `/config`: join · fee, low (demo, no button, while `flags.topup` is off), joined, join live · fee, enter live,
  paused, ended.

Out (do not build here): every screen, sheet and string (F27b); safer-play hiding in Settings and the live room
(F25a); top-ups (F04g).

## Acceptance criteria
1. `cta.test.ts` (parent AC 2): each V2 bar variant from its inputs; the fee on every priced variant is the drop's
   `entryFeeSantim`, never a literal.
2. `areas/join` tests (F25a's AC 2, moved): one test per step of the check order (each code wins over the next),
   ALREADY_JOINED first, the tick's 409 then 201 with the body, `entryFeeAcknowledged` after; ON_BREAK and LIMIT_*
   never while safer play is off.
3. `join-errors.test.ts` (parent AC 5, the logic): each 409 code → its view and whether "nothing was charged" holds;
   an unacknowledged user with a low balance gets the tick first, then the low state (against MSW's order).
4. `use-join.test.tsx` (parent AC 6, and AC 4's body half): a double tap sends one request; a lost answer and a busy 503
   with `Retry-After` resend the same key; the next tap after an answer gets a new key; no "joined" before the answer;
   after a 429 or a busy 503 with a long `Retry-After`, Try again sends nothing before that time and then resends with
   the same key (fake timers); the body is sent once ticked, never unticked, never when the gate marks it unbuilt.
5. `answer-by.test.ts` (parent AC 9): moving `Date.now()` back doesn't stretch a deadline.
6. `pnpm verify` passes.

## Notes
- Split at F27's plan gate (27 Nov 2026, past ~4 h): F27a here, [F27b](../F27b/spec.md) the screens.
- The join half of [F25a](../F25a/spec.md) (its AC 2) moved here; F25a keeps safer-play hiding.
