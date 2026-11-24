---
id: F06
title: "Live room — every state"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F03a, F03b, F05, F05e, F05f]
frames: ["C1–C11", "F7"] # LiveRoom.dc.html views
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F06 — Live room — every state

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

> **Changed (24 Nov 2026):** joining stays open while a drop is live ([ADR-F10](../../decisions/ADR-F10-join-while-live.md)); [F14](../F14/spec.md) replaces the "joining closed → watch only" behaviour below once contract request 019 lands. Kept as history.

> **Done on 23 Nov 2026** through its splits F06a, F06b, F06d and F06e. F06c (C9a's top-up and F7) left this parent
> for the deferred money path, after F07b; the live room's polish is [F06f](../F06f/spec.md).

**Design frames:** C1–C11, F7 (LiveRoom.dc.html views)  
**Depends on:** F03a F03b F05 (narrowed from F03 at the F03 plan gate) F05e (added at its plan gate) F05f (what F05e left open)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `/drop/live?id=` per design-spec §5: app bar, scroll area, pinned bottom bar; states C1–C11 driven only by `useLiveDrop` + bid responses.
- Bid flow: tap → `sending` lock → `POST /drops/{id}/bids {expectedBidNumber, useFreeToken}` with a fresh idempotency key → 201: toast + haptic; 409: map via design-spec §6. First bid in a drop shows the C1 sheet once (per drop, remembered in sessionStorage).
- Free tokens: if `you.freeTokens > 0`, ask once per drop "Use free bids first?" (default yes) and send `useFreeToken`.
- C9a quick top-up chips open the top-up sheet (F07); hidden in phase 4 (design-spec §8.6).
- Spectator mode (`isRegistered=false`): no bid bar.
- F7 reality check sheet when the server flags it (field TBD — add a "Contract request" if missing).
- Navigate to `/drop/result?id=` on `closed`/`cancelled`.

## Acceptance criteria
1. Playwright drives the fake server through C1→C2→C3→C4→C5→C6→C7→C8 and C9a/b/c, C10, C11; screenshot each in am/en and compare with the frames.
2. The client never shows "You're leading" before the server confirms (test with a delayed 201).
3. A late 409 TOO_LATE shows the toast with the right seconds from `lateByMs`.
4. Countdown matches `deadlineAt − serverNow` within 250 ms.

## Notes
From F04c (22 Nov 2026), before copying the join's retry into bids:
- A bid is its tap's identity's: `useActingAs(session)` at render, `as` in the variables, `as.middleware` on every
  send. A resend never crosses a hand-over.
- Mutations outlive the room: Back or a hand-over remounts it while a bid runs. Keep the key and the lock where a
  remount finds them (the join: `join-key.ts`; the top-up doesn't yet, see F04d), or a second tap bids again with a new key.
- A retry pauses while the page is hidden and is sent when it shows: decide in the plan whether a bid that late may go.
- A 401/403 on a resend doesn't say the first attempt didn't bid: keep the key, and "may have charged" with it across
  taps and reloads (the join: `markSent`), and show the outcome as unknown.

From F05e and F05f (22 Nov 2026), what the room inherits (the user accepted L3):
- A refresh without an answer costs a hand-over about 1 s later (the query's retry): the socket closes and the room
  has no clock until telebirr signs in, up to 80 s (L3). The fourth automatic sign-in in 15 minutes is the sign-in error.
- A slow token no longer shows a false `offline` (F05f).
- Don't keep the identity current during a sign-in to soften this: it allowed a second payable top-up (F05e report).

From F03a's review (20 Nov 2026):
- `Banner variant="reconnecting"` has no live region of its own (one added with its text isn't read): render it
  inside the room's always-mounted region (like `ToastSlot`) so "Reconnecting…" is announced (a11y A3).
- The phase banner's 3 s run from mount: give `<Banner variant="phase">` a `key` per `phase.soon`, and test two phase
  changes inside 3 s (live-clock L4). Any countdown in its text comes from `useNow` + core-ts `nextPhaseAt`.

From F03b's plan and review (21 Nov 2026) — the live-room kit in `packages/ui` (README › Components):
- **Tap at 0:00:** `onBid` decides "send or show 0:00" from a fresh `remainingMs({ deadlineMs, clientNowMs: Date.now(),
  serverOffsetMs })`, not the last tick (up to 250 ms old); at ≤ 0 don't send, show `ended`. A bid sent just before
  may still come back `TOO_LATE` (C8 toast).
- **Props from `useLiveDrop`:** `snapshot.deadlineAt` / `serverOffsetMs` → `ClockCapsule` (`live`, `offline` when stale,
  `ended`); `paused.serverTime` → `mode="paused" pausedAt`, and a PAUSED snapshot (no pause time yet, contract request
  005) → `pausedAt={null}` (no digits) until 005 lands; `phases.length`, `phaseIndex`, `resetS` → `PhaseBar` /
  `PhaseBadge`; `you.nextFeeSantim` → `BidButton feeSantim` (`null` → `allused`); `ladderSantim.length` → `maxBids` and
  bids left; `you.spentSantim` + `snapshot.maxSpendSantim` + `today={{ spentSantim: you.todaySpentSantim, limitSantim:
  you.dailyLimitSantim }}` → `SpendBar`; `recentBids` → `FeedRow kind="bidder"` in a `<ul>`, **keyed by `seq`** (rows
  are memoised); `leaderHandle`, `bidCount` → `LeaderRow` (omit it while nobody has bid; it has no phone line — the
  leader's bid is the newest feed row, with its own mask).
- **`serverOffsetMs` is whole ms:** `useLiveDrop` rounds the estimate (`serverTime − (t0 + rtt/2)` is `.5` on an odd
  RTT, and core-ts throws `RangeError` on it).
- **Keep `BidButton` in one place** in the tree for every state (its tap latch lives in the component), and set
  `sending` on the tap (`mutation.isPending`) — within the 500 ms latch; F06's tests prove it.
- **`sending` wins** over `off`, `ended`, `leading` and every other state until the `201`, a `409` or a network error;
  after a network error the retry reuses the key (rule 5). Otherwise stale → `off` → reconnect → `ready` mid-POST lets
  a second tap send a second bid with a new key.
- **After a snapshot, before `you` answers** (contract request 005's stopgap): the kit has no "syncing" bid state —
  `sending` says "Placing bid…" when nothing is in flight; reuse `off` or settle a label in F06's plan.
- **C9a in phase 4:** `BidButton state="topup" paused` (lock icon, not tappable) and `live.finalTopupPaused` (still
  `TODO(am)`) instead of the chips (§8.6). The C9a tap opens the top-up sheet (F07), whose pay button locks while the
  order is pending (`Sheet primary.busy`): `topup` has no busy look of its own; if the tap ever starts a payment
  directly, add one. Its amount: the shortfall rounded up to the next preset chip, not a fixed 100.
- **Haptics:** `haptic("placed")` on the `201`, `haptic("outbid")` when a `you` event turns `isLeader` false.
- **Audible results:** TalkBack doesn't speak `aria-busy` or a focused button's new label: the `201` "bid placed" and
  the `409` toasts in the always-mounted toast region are what a screen-reader user hears. `StatusLine` announces only
  becoming outbid. Don't make the feed `<ul>` a live region (ages tick every second). While the C1 sheet is open the
  room is inert: decide whether the sheet says an outbid.
- **Free bid tokens:** the button reads the fee it is given; a bid that uses a free token has no designed label yet
  ("Bid · ETB 0" must not show) — add a typed free-bid state when the copy is settled. `SpendBar` turns amber with no
  bids left even under the max; `live.hintAll` ("the ETB 168 max") is wrong once a token was used — settle both.
- **Error boundary** around the bar and the feed: the kit throws `RangeError` on bad input (a malformed `deadlineAt` or
  `at`, a non-integer amount, a phase count other than 1–4 — the contract doesn't bound `phases`), and one bad row
  must not take the clock and the button down.
- **`LIMIT_REACHED_MONTHLY`** has no `StatusLine` variant (design-spec §6 → the limits sheet).
- **Final ring:** the approved pink (`--c-danger-bg` `#FDECEC`) barely shows on the white bar; check it against
  the LiveRoom frame once exported.

From F05a's review (21 Nov 2026) — `useLiveDrop` (packages/live README):
- **Leading:** `you.isLeader` turns `false` as soon as a newer bid is known (a leader can't bid again) and `true` only
  from a `you`. drop-backend 0.4.0 says the outbid `you` is best effort: also compare `snapshot.leaderHandle` with the
  user's handle from `GET /me` for "You've been outbid by …" and `haptic("outbid")`.
- **`you` is `null` after every resubscribe** (gaps, reconnects) until the next `you`: under coalescing (005 #3) that
  can be several times a second in the final phase — the button's "syncing" look must not flicker; consider showing
  the last state with the button locked rather than a new label.
- **During a gap resync** the clock, leader and count still move; the feed rows wait for the snapshot (up to 5 s), and
  `phase.soon` / `paused` / `closed` that arrive meanwhile are left to it: the C6 banner can be missed, a PAUSED drop
  shows no frozen digits (`pause` null) and `end` stays null on a CLOSED snapshot — navigate on `status`, take the
  winner from `GET /drops/{id}/result`.
- **The user's state (F05b):** the app's live store already invalidates `queryKeys.dropMe(id)` and `wallet` after a
  snapshot with no `you` (at most once per 2.5 s) and at once when the drop is cancelled or postponed. Read `you` when
  present, else `dropMeQuery(api, id)`, enabled only when signed in (it answers 401 otherwise). Follow drops in
  Playwright with `e2e/live.ts` (`useLiveScope`, `fakeLive(request, scope)`).
- **Render cost:** every frame notifies `useLiveDrop` consumers — F05b doesn't batch (its plan D6 leaves it to F06: measure the room on a low-end phone and batch per animation frame if needed): keep it out of
  the room root, read it in the bar and the feed; `phase` and `remainingMs` keep their identity while unchanged, so a
  memoised `PhaseBar` / `ClockCapsule` doesn't re-render per bid.
