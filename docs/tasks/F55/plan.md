# F55 plan: live room and Help clean-up

auto-approved (chain + lane mode, lane A; the PM, 1 Dec 2026: "Run `/task F55 auto` on `task/F55-live-help-cleanup`,
from local main"). Branch `task/F55-live-help-cleanup` from local main 505f9308.

## Understanding
Four small fixes and missing tests the last reviews named, in files no other open task touches. A 4409 that reaches a
socket the live client already replaced must be ignored (a test pins today's guard). The room must decide "over" in
the render itself, so a reconnect to a deadline that has also passed never commits a render without "ended", while a
reconnect that moved the deadline on never commits one with it (F43's rule). Help's report must quote the receipts
read after Help opened, never a cached `/me` from before the last bid. And the wallet's header comment must stop
describing top-up controls the screen doesn't draw.

## Doc conflicts and decisions
- **D1 Owns (the lead):** `useNow` has no selector form, and its ticker isn't exported. Deciding "over" in the render
  without re-rendering the room every 250 ms (or calling `Date.now()` in the render) needs one: `useNowSelect` in
  `packages/ui/src/hooks/use-now.ts`, its test, and its export line in `packages/ui/src/index.ts`. **Outside the first
  owns; the spec now names them.** No open task owns `packages/ui` (F54 doesn't).
- **D2 Item 3's wording (the lead):** "fetched after mount" (`isFetchedAfterMount`, as result-screen.tsx's balance), not
  "after the sheet opened": the report's hook mounts with Help, and no bid can be made while Help is open; the sheet
  needs no extra read per open. The spec is reworded.
- **D3 Item 1:** `packages/live/src/client.ts` is unchanged (the guard holds); the test drives the replaced socket's
  own `onclose` as the browser would deliver the server's 4409, and the fake is unchanged.
- **D4 0:00 while the socket is not yet stale** still reads "ended" before the server's `closed` (C8, unchanged): F43's
  rule is about a reconnect's moved deadline. The tests reach 0:00 with the room already off ("Reconnecting…").
- **D5 Taken (the lead):** F12g QA1, F43 room 1's feed rows exactly (`e2e/connection-room.spec.ts`, owned). Left: QA2,
  L2, the smoke's rows (F54's files), F12f L2 (only if time is left).
- **D6 Contract drift:** drop-backend serves 0.13.32 (B25); lane B syncs it (F54). F55 calls nothing new (0.13.31's
  `GET /drops/{dropId}/me`, `SupportCaseBody.bidIds`).

## Design
- **Item 1 (`packages/live/src/client.test.ts`):** a silent socket is replaced (two pings unanswered); the replaced
  socket's `onclose` then receives 4409: the view stays live, `stopped` null, two connections, no new ticket.
- **Item 2:** `useNowSelect(intervalMs, select)` in `packages/ui`: `useSyncExternalStore` on the same shared ticker,
  `select(ticker.now)` as the snapshot (a primitive: re-renders only when it changes), `select(null)` in the exported
  HTML. The room's `useClockAtZero(live)` = `useNowSelect(250, now => live.remainingMs(now) <= 0)`, read in Room's render
  for this render's snapshot; `EndWatch` and `endedFor` go. `over` = clock at zero, or a tap found it passed (B9), or
  `tooLate`, or not running. `atZero()` (the tap's fresh `Date.now()`) is unchanged.
- **Item 3 (`features/help/use-report-drop.ts`):** `pending` also while the drop's `/me` hasn't been fetched since mount
  (and hasn't failed); the sheet's Send is off while pending (`report-sheet.tsx`'s `ready`), so cached `bidIds` are never
  sent; the report's key is per body (`use-report.ts`), so the fresh ids get their own key.
- **Item 4:** the wallet's header comment (lines 8–10).
- No new copy, no i18n keys, no ETB amounts, no idempotency change.

## Screens and states
None changed (`touches_ui: false`): the room's states and Help's loading line are the existing ones.

## Files
- `packages/live/src/client.test.ts`: item 1's test.
- `packages/ui/src/hooks/use-now.ts`, `use-now.test.tsx`, `packages/ui/src/index.ts`: `useNowSelect` and its tests (D1).
- `apps/miniapp/src/features/live/room-screen.tsx`: `useClockAtZero` in place of `EndWatch`.
- `apps/miniapp/src/features/live/room.test.tsx`: both directions (a bar-state observer across commits).
- `apps/miniapp/src/features/help/use-report-drop.ts`, `help.test.tsx`: the after-mount read; the cached-`/me` test.
- `apps/miniapp/src/features/wallet/wallet-screen.tsx`: the comment.
- `e2e/connection-room.spec.ts`: room 1's feed rows exactly (D5).

## Acceptance criteria → tests
| AC | test | proof |
|---|---|---|
| 1 | `client.test.ts` "R3: a 4409 on a socket the client already replaced is ignored…" | red with `gen !== generation` removed (`stopped` "replaced") |
| 1 | `room.test.tsx` "a reconnect whose snapshot carries another deadline that has passed too: ended in its first render, never Bid" | red on main's code (one committed "back") |
| 1 | `room.test.tsx` "a reconnect whose snapshot moved the deadline on…: never one render of ended (F43's rule, kept)" | red with "over" latched once true |
| 1 | `use-now.test.tsx` "useNowSelect": flips only; right in the render with new inputs; `select(null)` in the HTML | red: a stale `select` (the new-inputs case), a select re-rendering every tick (the flip count), the ticker's time as the server snapshot (`select(null)`) |
| 1 | `help.test.tsx` "a cached /me is never quoted: Send waits for the read made after Help opened…" | red with the old `pending` (the cached receipt said, Send live) |
| 1 | `e2e/connection-room.spec.ts` room 1: the feed's three rows exactly, newest first | the old loop could never fail (QA1); red with the feed's three rows in reverse order (the old checks pass there) |
| 2 | the lean gate, the panel (live-clock, money, quality, spec), the final `pnpm verify` | — |

## Risks
- Live: room 4a (0:00 while cut off shows "off") and 4e (a moved deadline, never "ended") stay: the bar's off state
  comes first in `roomState`; the unit tests pin both directions; the e2e rooms run in the gate.
- Live: the ticker's `now` can be up to 250 ms old (as before); a tap still checks a fresh `Date.now()`.
- Money: Send never quotes cached `bidIds`; a failed refetch with cached data stays `failed`; a cached open shows the
  existing loading line for one round trip.
- Bundle: one small hook (`packages/ui`).

## Out of scope
The mocks' fidelity rows, Detail's and a card's held-phase test (F12g L2), the smoke's rows (F54); speed work; copy.

## Sub-tasks
None.
