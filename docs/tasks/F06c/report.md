# F06c — report

## Review brief

- **C9a in the room** (`features/live/room-state.ts`, `live-room-screen.tsx`): quick chips ETB 50/100/200 within
  `GET /wallet`'s `topupRoomSantim`; the button names the smallest chip covering `you.nextFeeSantim − balanceSantim`;
  a room under the shortfall → locked "Top up to bid" + `topup.full`; phase 4 → locked, no chips, paused line. Chips and
  button open F07b's `TopupSheet` (always mounted, memoised) with that amount; `onPaid` = `useLiveResync`; focus back to
  the bar's button.
- **The sheet** (`features/topup/topup-sheet.tsx`): `finalPhase` hides the offer unless a top-up runs or an order waits.
- **Live client** (`packages/live/src/client.ts`): a `resync()` asked while a `sub` awaits sends one more after its
  snapshot (F07b review L2); F07a's resync test updated to the new rule.
- **Demo sim** (`lib/live-demo/sim.ts`): pushes the user's `you` when the mock's balance moves without a bid.
- **Risk:** money shown before the server (it isn't: the bar reads `you`; B4 only on PAID); the re-sub race; the
  sim's 100 ms watch pushing duplicates; the sheet staying open into phase 4.
- **User's gate answers:** F7/AC 3 → F06i (blocked on request 015); B2 and B3 taken; no contract sync.
- **Not done yet:** `pnpm verify` and the C9a screenshots — `next build` fails in this session (Google Fonts, then a
  Turbopack worker panic), not from the diff; the gate runs once builds work. Out of scope: F7, A4b's move onto B2.

## Self-review

- **Server is right:** the bar reads only `you` (or the REST fallback); C9a stays until the re-sub's `you` (room test:
  the bar unchanged after telebirr took the payment, before PAID); B4 only on PAID with `balanceAfterSantim`; the
  wallet is invalidated by F07b's flow, never patched.
- **Money:** santim end to end; `formatEtb` only at render; no `/ 100`, `toFixed`, `parseFloat` in the diff; the chips
  are A4b's presets (not fees), capped at the server's `topupRoomSantim`; the shortfall is `you`'s fee − balance.
- **Clock:** the final phase is `live.phase` (the store's server-offset clock); no `Date.now()`, timer or interval added
  outside the demo sim's existing 100 ms watch.
- **Idempotency:** F07b's flow makes the key at the sheet's Pay tap; the room test asserts one create with one key.
- **New values:** `topupRoomSantim` feeds only the chips and `full`; `neededSantim` is the tapped chip or the button's
  amount, and the sheet selects that chip within its own room (never above it).
- **Async tests:** the room tests run the fake timers until the re-sub's `you` before asserting "Bid back".
- **Static export:** nothing new (no Next APIs); the route still reads `?id=` in `<Suspense>`.
- **Boundaries and privacy:** `features/live` imports `features/topup` (app-internal); `packages/live` unchanged in its
  imports; no phone numbers.
- **Copy:** no new strings; `live.quickTopup`, `topup.full`, `live.finalTopupPaused` exist in am and en.
- **Screens:** not taken yet — the build can't fetch Inter from Google Fonts (no outbound network from this session).
- **Docs:** plan's Files list matches the diff plus `e2e/live-room.ts`'s opener option (`wallet`).

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `room-state.test.ts` › "the chips within the wallet's room (F06c D3)…" (and "a room under the shortfall…") | chips from the contract's maximum instead of `topupLimit(topupRoomSantim)`: 2 failures |
| `room-state.test.ts` › "a room under the shortfall or under the smallest chip…" | the `limit < shortfall` guard removed: green at first (no case with a shortfall over ETB 50); the ETB 150-fee case added, then 1 failure |
| `topup-sheet.test.tsx` › "the phase starts while B2 is open: nothing is offered…" | `finalPhase` not wired (the test written first): 1 failure |
| `topup-sheet.test.tsx` › "an order telebirr may still pay can still be checked…" | `paused` without `!action`: green at first ("Check again" stays either way); strengthened to assert the pending line stays, then 1 failure |
| `room-topup.test.tsx` › "the button opens B2 with ETB 50; the server's PAID asks the socket again…" | `onPaid` not wired (no re-sub): 1 failure; `returnFocus` removed: 1 failure |
| `room-topup.test.tsx` › "a chip opens B2 with that amount" | a chip opening the sheet with the button's amount: 1 failure |
| `room-topup.test.tsx` › "the chips within the wallet's room…" | `topupRoomSantim` always null in the bar: 1 failure |
| `room-topup.test.tsx` › "the final phase starting while B2 is open…" | `finalPhase={false}` on the room's sheet: 1 failure |
| `room-topup.test.tsx` › "phase 4: no chips, the button locked…" (and the one above) | `room-state.ts` without its final-phase check: 2 failures |
| `client.test.ts` › "a resync asked while a sub awaits: one more sub once its snapshot is in…" | the re-ask on the snapshot removed: 1 failure (1 sub); the flag not cleared by the next `sub`: 1 failure (201 subs, a loop) |
| `sim.test.ts` › "a top-up the mock credits reaches the room…" | the balance check not called from `watch`: 1 failure; `you()` not recording the balance: 2 failures (also "the user's 201 reaches the room as bid then you": a duplicate `you`) |
| `sim.test.ts` › "a join through the mock is pushed as registered…" (F06h, kept) | the join not recording the balance: 1 failure (an extra `you` after `registered`) |
