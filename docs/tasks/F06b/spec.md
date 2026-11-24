---
id: F06b
title: "Split from F06: the bid — one tap, one key, the server's answer"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06a]
frames: ["C1", "C2", "C3", "C8"] # LiveRoom.dc.html views: the C1 sheet, sending, accepted, the too-late toast
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer (sessionStorage, identity on resends)
---
# F06b — The bid: one tap, one key, the server's answer

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** C1 sheet, C2, C3, C8 toast  
**Depends on:** F06a  
**Read first:** CLAUDE.md, design-spec §5, §6, `docs/tasks/F06/spec.md` notes (F04c, F03b), `docs/tasks/F06/plan.md`,
contract `POST /drops/{dropId}/bids`

## Goal
The user taps "Bid · ETB 10" and the button locks until the server answers: a `201` shows the placed toast and a
haptic, a `409` shows what design-spec §6 says, and no tap, retry, remount or hand-over can bid twice or show a state
the server hasn't sent.

## Scope
- Tap → `sending` (`mutation.isPending`, within the 500 ms latch) → `POST /drops/{id}/bids {expectedBidNumber,
  useFreeToken}` with a new key per tap; the same key on a NETWORK/503/429 retry; `useActingAs` on every send.
- The lock and the key survive a remount of the room (Back, hand-over); the outcome is unknown after a lost answer.
- Tap at 0:00: a fresh `remainingMs(Date.now())` ≤ 0 sends nothing and shows `ended`.
- `201`: toast "Bid #n placed. ETB x · you're leading", `haptic("placed")`; status from `you`.
- `409`: TOO_LATE toast with `lateByMs` seconds, ALREADY_LEADING, NO_BIDS_LEFT, FEE_CHANGED toast + refetch,
  INSUFFICIENT_FUNDS → C9a, LIMIT_REACHED_DAILY/MONTHLY → C9c, ON_BREAK/EXCLUDED → G6, NOT_LIVE, NOT_REGISTERED,
  FLAG_OFF.
- C1 sheet before the first bid in a drop, once (sessionStorage, per user and drop); "Use free bids first?" once per
  drop when `freeTokens > 0` (default yes) → `useFreeToken`; a typed free-bid label.
- Navigation to the result held while a bid's answer or its toast is pending.

## Acceptance criteria
1. The client never shows "You're leading" before the server confirms (test with a delayed 201).
2. A late 409 TOO_LATE shows the toast with the right seconds from `lateByMs`.
3. One key per tap, the same key on every retry of it, asserted in MSW; a remount mid-bid can't send a second bid.
4. Every 409 code of the contract maps to design-spec §6's state; screens C1 sheet, C2, C3, C8 toast in am and en.

## Notes
Split from F06 at its plan gate (23 Nov 2026).

From F06a's review (23 Nov 2026):
- **Hold above the gate (Q9):** the room's gate unmounts the bar as soon as it navigates; the bid mutation, the hold
  and the C8 toast must live above it, or the toast is lost.
- **Free bids (M2):** add the typed free-bid button state before the tap is wired. The REST fallback reads
  `wallet.freeTokens`, which the contract doesn't call "usable" (only `you.freeTokens`).
- **D3 order (M5):** C9c is shown before C9a on purpose; an INSUFFICIENT_FUNDS answer must not switch a user at a
  limit to C9a.
- **Breaks (money note):** `you.breakUntil` / `me.excludedUntil` aren't read in F06a; ON_BREAK / EXCLUDED → G6 here.
- **One owner for the user's state (Q5):** `useRoomUser` runs in the feed and the bar, each with its own last `you`.
- **0:00 (Q7):** `EndWatch` sets `ended` one commit after the tick; the tap must check a fresh `remainingMs`.
