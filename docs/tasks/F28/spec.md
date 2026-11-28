---
id: F28
title: "Live room V2"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F27]
lane: A
backend: [B20, B21, B26]
owns:
  - apps/miniapp/app/drop/live/page.tsx
  - apps/miniapp/src/features/live/**
  - apps/miniapp/src/lib/live-demo/* # co-owned with F23 (plan §3)
  - apps/miniapp/src/routes.ts # the `/drop/live` row only
  - packages/i18n/src/messages/liveRoom/*
  - packages/i18n/src/messages/liveRoomEdgeCases/*
  - e2e/live-room.spec.ts
  - e2e/live-room.ts # F23's helper, used by the live-room and live-demo specs (F23 is done by then)
frames: ["V2LiveJoined", "V2Live", "V2LiveLeading", "V2LiveLoading", "V2LiveFinal", "V2LiveLowBal"]
touches_money: true # true → money-reviewer (the fee on the button, one key per bid, "not charged" only on a refusal)
touches_live: true # true → live-clock-reviewer (clock, phases by kind, the bid lock, the decision ceiling, reconnect)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (`POST /drops/{id}/bids`, `you.maxBids`, `Phase.kind`, `phase.soon`)
touches_security: false # true → security-reviewer (masks come from the kit's MaskedPhone, F24)
---
# F28 — Live room V2

**Design frames:** V2LiveJoined, V2Live (outbid), V2LiveLeading, V2LiveLoading (placing), V2LiveFinal, V2LiveLowBal;
reconnecting, paused, too late and Last call have no V2 board (the kit and 04-screens F1's edge states)  
**Depends on:** F27 (the live join lands here with its toast); F24's kit and F23's lobby/no-spectator live client
through it  
**Read first:** CLAUDE.md (rules 2, 3, 4, 5, 11), docs/design/design-spec.md §2 (5, 6, 7, 9, 10, 12, 14),
docs/handoff/04-screens.md F1, 03-flows.md §4 and §6, 06-acceptance.md §4, `../drop-backend/docs/v2-joint-plan.md` A5,
A6; `docs/tasks/F06a/spec.md` and `F06b` for what `room-state` and `use-bid` already prove; contract
`POST /drops/{id}/bids`, WS `snapshot`, `you`, `bid`, `phase.soon`, `paused`, `closed`, `cancelled`

## Goal
A player who paid sees the drop exactly as the server has it — clock, phase by name, who leads, the last bids, what
they have left to spend — and bids with one tap that is never charged twice, even on a slow 3G answer. Nobody who
hasn't paid sees the room.

## Scope
- **Access** (`/drop/live?code=`, the drop through `useDropId()`): only a registered player gets the room. A lobby answer (F23's `mode: "lobby"`, not registered) →
  `/drop?code=…&sheet=join` while `joinOpen`, else Detail; SCHEDULED → `/drop/wait?code=`; over or cancelled → `/drop/result?code=`.
  `room-state`'s interim lobby kind (F23's, once the spectator) goes.
- **F1 on the kit** (no BottomNav; nothing scrolls under the bid bar):
  - app bar: back → `/me/drops`, LIVE pill, "N in this drop" (`registeredCount`), WalletChip;
  - PrizeCard with "code · Details ›" → Detail;
  - LeaderBlock (`components/leader-block.tsx`): Avatar, "Leading now", handle, MaskedPhone (the snapshot's
    `phoneMask`, else "Verified · number hidden"), bid count, and the tone line — joined (info), outbid (amber),
    leading (green), low (amber);
  - latest 3 bids, newest first (`components/bid-feed.tsx`): Avatar, handle + "(you)", MaskedPhone, #seq, "now / N s
    ago" on the server-offset clock; "Full bid log ›" → `/drop/bids?code=`;
  - the toast from the toasts store (the live join's, a placed bid's, too late's);
  - the bid bar (`components/bid-bar.tsx`, `components/bid-button.tsx`): ClockPanel live 60 px; the phase line from
    `kind` + "each bid puts the clock back to m:ss" (`resetS`), red for FINAL and LAST ("Last call"); the spend line
    "N of M bids left · spent ETB X of Y" (`you.maxBids`, else the ladder's length; `you.spentSantim`;
    `maxSpendSantim`); BidButton in the states of 03-flows §6b, its price `nextFeeSantim`, its hint's "then" fee from
    the ladder.
- **The send** (`use-bid.ts` kept): one Idempotency-Key per tap, the button locked until 201 or a 409. "Placing bid…"
  until `config.bid.decisionCeilingMs` + 1 s, then "Still checking your bid…" with a resend on the same key, still
  locked, until the answer or the socket's `you` settles it. "Not charged" only after a definite 409 refusal (too
  late, fee changed, no bids left, insufficient funds); never after a lost answer.
- **`phase.soon`:** the banner one minute before FINAL and before LAST only, its seconds from the next phase's
  `resetS`, read once in the room's live region; a vibration and sound on entering FINAL or LAST and when outbid,
  only while the device prefs' `sound` is on.
- **Edge states:** bid placed, too late (`lateSeconds`), all bids used, max reached, reconnecting (banner "your bids
  are safe", button "Reconnecting…"), paused, ended ("Drop ended · result coming", then the result route).
- **Phase 1:** with `flags.saferPlay` off there is no near-limit line and no daily or monthly button. With
  `flags.topup` off a balance under the next fee shows the owner-approved demo line on a disabled button and in the
  low tone line; the room top-up (`features/topup`) stays lazy-loaded and is never rendered.
- `useRoomUser` keeps its signature (`features/wait` uses it). Changes to `packages/live` (e.g. `kind` or `maxBids`
  on the view if F23 didn't expose them) are asked for in the plan, not made here (plan §3).
- The sim and the demo panel (`lib/live-demo/`, with F23) gain the V2 states: LAST, still checking, phase-1 low.
  No mock area is edited: a slow bid answer comes from Playwright's `page.route` delay and the unit tests' stubs. The banner and clock-pulse reduced-motion checks (F20c) stay on the V2 room.
- **Remove the first-bid sheet (O38):** delete `bid-sheet.tsx`, `bid-prompts.ts` and `bid-prompts.test.ts`. Delete the
  V1 screen and its tests: `live-room-screen.tsx`, `live-room.test.tsx`, `bid.test.tsx`, `room-topup.test.tsx`. Keep
  `room-state.ts`, `bid-answer.ts`, `user-state.ts`, `use-room-user.ts`, `use-bid.ts`, `room-boundary.tsx` and their
  tests, updated.

Out (do not build here):
- The room top-up and the telebirr hand-over (phase 2, F04g); the bid log (F31); the result screen (F29).
- Any lobby view inside the room: a lobby sub is sent away (Access above).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/live-room.spec.ts` drives the fake live server and runs `checkScreen()` at 360×800 in en and am for: just joined
   with the toast, outbid, leading, placing, still checking, bid placed, too late, Final, Last call, the `phase.soon`
   banner (before FINAL, before LAST), phase-1 low, all bids used, max reached, reconnecting, paused, ended, loading.
2. Access: a lobby answer lands on the live join sheet (or Detail when `joinOpen` is false); SCHEDULED → waiting room;
   over → result (`room-access.test.ts`, e2e).
3. `room-state.test.ts`: each §6b button state with its price and hint from the server's `you` and the ladder; the
   spend line with and without `maxBids`; no daily, monthly or near-limit with `flags.saferPlay` off; the demo line
   with `flags.topup` off.
4. `use-bid.test.ts` (money-reviewer, fake timers, the ceiling from a `/config` fixture): "Still checking" exactly at
   ceiling + 1 s; the resend carries the same key; a double tap sends one bid; "not charged" appears on a 409 and never
   after a lost answer; the button stays locked until an answer.
5. `phase-line.test.tsx`: each kind's word and reset; red for FINAL and LAST only; the banner only before FINAL and
   LAST, with the next phase's seconds; one live-region announcement per banner.
6. `leader-block.test.tsx`, `bid-feed.test.tsx`: the mask only when the API gives one; "(you)" on own rows; three rows
   newest first; no full number anywhere (`checkScreen()`).
7. The clock matches `deadlineAt − serverNow` within 250 ms with a skewed phone clock (fake-live offset, e2e).
8. Outbid vibrates and plays the sound only with `sound` on (`room-feedback.test.tsx`).
9. `rg` finds no `bid-sheet`, `bid-prompts` or first-bid sheet key; `features/topup` is not in `/drop/live`'s first
   load; `pnpm size` for `/drop/live` under 290 KB.

## Notes
- 06-acceptance §9's "time out after 10 s with 'Bid not sent. Nothing was charged.'" is replaced by design-spec §2.14
  (O26): no "not charged" without a refusal.
- "Last call in 1:00", "Still checking your bid…" and the paused line are new copy: draft en + am here.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from docs/v2/money-copy.md (pending lines don't ship).
