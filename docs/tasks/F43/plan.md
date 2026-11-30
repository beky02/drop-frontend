# F43 — plan (auto-approved, lane A, chain mode; split at the plan: scenarios 9–12 → F43b)

## Understanding
Every way the live connection can be lost in the room gets an end-to-end test (scenarios 1–8; the other screens are F43b's) on the fake live server, so no screen shows a wrong state while cut off and each one catches up from the server's next answer:
- **The room:** a dropped socket; the device offline and back; offline before the first snapshot; the drop ending or pausing during the outage; a bid in flight; hidden over and under 30 s; 4409; the session expiring.
- **Other screens:** F43b's (scenarios 9–12).

The one fix known before starting is that the room's offline Retry does nothing while still offline. Any bug a scenario finds is fixed in the screen that owns it, red then green, and listed below.

## Doc conflicts and decisions
- **Split at the plan** (the PM's rule, told 30 Nov). The lead sized scenarios 1–12 at ~5–6 h. F43 keeps scenarios 1–8 (the room) and the Retry fix; F43b (`docs/tasks/F43b/spec.md`, the PM's, on main) takes 9–12. The other screens below are F43b's.
- **Scenario 1's "the clock frozen" vs scenario 4's "the clock reaching 0:00 while cut off":** the room's clock goes on, dimmed and marked stale (`data-stale`, `opacity-60`), toward the last deadline it knew, on the server's offset. Scenario 4 needs exactly that, and the docs only ask for "Reconnecting… your bids are safe", bidding off and a resync (06-acceptance). Home's cards freeze instead (`live-clock.tsx`, F43b's). F43 pins the room as it is, dimmed and counting, and changes no clock rule (the PM's word first). Raised with the PM: **decided 30 Nov, keep it counting, dimmed** (the spec's wording was the PM's); scenario 1 and AC 3 reworded, room 1 pins it.
- **The Retry fix covers both screens.** `RoomReplaced` (4409) has the same do-nothing-while-offline check as `RoomOffline`: BACKLOG §4 "Offline Try again after 4409 gives no feedback (F05g A3)". One hook, `useRetryWhenOnline`, serves both.
- **Mocks for scenarios 5 and 8:** if a bid or a session must fail once (MSW answers inside the browser, so `setOffline` alone doesn't fail them), the existing `drop.mocks` scenarios go first. A new mock switch would add `packages/api/src/mocks/**` and contract-keeper; I'd tell the PM first.
- **The Retry feedback** reuses `States`' offline `retryBusy`, so no new copy. A tap while `navigator.onLine` is false turns the button busy ("Please wait…" to screen readers) until the device is back online. Online, the live client reconnects by itself (`online` → `retryNow`) and the room replaces the offline screen. A tap while online still reloads, as today.
- **One spec file**, `e2e/connection-room.spec.ts`, with one `describe` per screen. Each scenario is one test in en; scenarios that show a new state also run `checkScreen()` in en and am.
- **Offline is Playwright's `context.setOffline()`.** It fires `offline`/`online`, sets `navigator.onLine` and cuts the socket. The mock REST answers in the browser (MSW), so it keeps answering: only the socket is the outage. That matches the room's own rule (REST errors have their own states, already proven).
- **Hidden is the page's visibility,** through CDP `Emulation.setFocusEmulationEnabled` plus `Page.setWebLifecycleState`, or a dispatched `visibilitychange` with `document.visibilityState` overridden. The plan picks whichever the client's `pageHidden()` reads (`document.visibilityState`), so the override plus the event. The hidden timer is the client's 30 s, so the test waits it out (no client timing change).
- **`client.ts`'s timings and rules:** no change without the PM's word. A scenario that proves a client bug stops and asks.
- **Assumptions:**
  - "within 15 s" (scenario 5) is the room's own resend rule (`use-bid`), read from the code, not a new number.
  - "more than 20 bids" is the snapshot's `recentBids` cap (the contract's), with the full log through REST.

## Design
- **The fake live server:** existing controls first: `drop(code)` (1006 or 4409), `refuse`, `hang`, `silence`, `reply` (each `sub`'s answer, set during the outage so the reconnect's snapshot carries what changed) and `push`. A new control only if a scenario needs one (listed under Files when added).
- **Helpers:** `openRoom`, `alignMock` and the room's constants (`AT`, `FINAL_AT`, `LEADING_YOU`) from e2e/live-room.ts; `fakeLive` (e2e/live.ts).
- **What each test asserts:** only what the screen shows and the requests the app sends (the request log: one key per bid tap). Never "You're leading", "ended" or a running clock without the server's word (AC 3). The clock's `data-stale` and the button's `data-state` show the cut-off state.
- **The fix:** `useRetryWhenOnline` in `features/live/room-screen.tsx`, for RoomOffline and RoomReplaced.
  - Tap offline → busy (`retryBusy` / `GenericError busy`).
  - Back online (the `online` event, or `navigator.onLine` checked each second for a WebView that never fires it) → not busy. RoomReplaced then reloads, the tap the user made (review Q7); RoomOffline needs nothing, since the live client reconnects by itself.
  - Covered by room.test.tsx (both screens, red on main) and the e2e rooms 3 and 7.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| States G3 (V2Live) | /drop/live | offline, Retry tapped while offline (busy) | `setOffline(true)` before the first snapshot, tap Try again | connection-room-offline-retrying-{en,am} |
| V2Live | /drop/live | reconnecting (banner, clock dimmed, Bid off) | `live.drop()` / `setOffline(true)` with the room shown | (exists: live-reconnecting) |
| V2Live | /drop/live | paused during the outage | `reply` a paused snapshot, reconnect | (exists: live-paused) |
| V2Live | /drop/live | replaced (4409) | `live.drop(4409)` | (exists: live-replaced) |
| G1 (V2Live) | /drop/live | replaced (4409), Retry tapped while offline (busy) | `live.drop(4409)`, `setOffline(true)`, tap Try again | connection-room-replaced-retrying-{en,am} |

## Files
- `e2e/connection-room.spec.ts` (new): scenarios 1–8.
- `e2e/live-room.ts`: helpers only (`alignMock` and the room's constants exported).
- `e2e/fake-live-server.ts`, `packages/live/src/testing/**`: a new control only if needed.
- `apps/miniapp/src/features/live/room-screen.tsx` and `room.test.tsx`: the Retry feedback (RoomOffline and RoomReplaced).

- `docs/tasks/F43/**`.

## Acceptance criteria → tests
| AC | test (e2e/connection-room.spec.ts unless named) | proves |
|---|---|---|
| 1 | "room 1: a dropped socket…" through "room 8: the session expires during a reconnect…" | one test per scenario 1–8; each red when its rule is broken (a note per test in report.md) |
| 2 | room.test.tsx "offline before the first snapshot: Try again while still offline turns busy…" and "4409 (replaced): Try again while offline turns busy…", plus the e2e "room 3" and "room 7" | red on main (the tap did nothing), green with the fix |
| 3 | every scenario's assertions (no leading, ended or running clock without the server's word) | the stale clock, the off button, the off-not-ended at 0:00 |
| 4 | `pnpm verify` | the gate |

## Risks
- **Money (scenario 5):** a bid in flight when the socket drops. The request log must show one key per tap, a resend with the same key, and no second charge.
- **Live and clock:** the tests wait on the client's own timers (stale 3 s, backoff, hidden 30 s), never a fixed sleep where a condition can be polled. Hidden over 30 s costs about 35 s of test time.
- **Flake:** each test uses its own fake-server scope. Timings use the existing tests' slack.
- **Bundle:** the one app change is small.

## Out of scope
- An outbid alert on every screen: the owner said "Bell and room only" (30 Nov).
- The real-backend version: after B27c.
- Speed work.
- `client.ts`'s timings and rules (the PM's word first).
- `packages/core-ts`, contract syncs, `apps/admin`.

## Sub-tasks
Done at the plan: scenarios 9–12 are F43b (the PM's spec on main).
