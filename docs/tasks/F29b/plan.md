# F29b — plan (the waiting room, C5)

**Auto-approved** (chain mode, lane A, 28 Nov 2026). The second half of F29's split; the owner's answers (28 Nov) are in
the spec. Board notes: `docs/tasks/F29/boards.md` (§1 V2Waiting, §4.1 the kit, §6 money-copy, §7 ambiguities).

**The lead's scope** (28 Nov): ready, L (~3–3.5 h), no split. Backlog rows taken: "F28 or F29: move `get("id")` onto
`useDropId()`"; the `/drop/wait` UUID copy (F07a Q8, F08a Q2: gone with V1); "Lazy-load TopupSheet" (F07b P1, F06c P1);
"a waiting-room test for the anonymous way out" (F07a Q5); F07a D3/D4/D6/Q6 (amber, the kit's states, no top-up in phase
1); F25b's AC 2 half (the postponed countdown e2e; the PM strikes it from F25b). Left: F07a A1/A2 (copy), M4 (safer play
hidden), A4 (no switch); F22b Q2; the ADR-F10 row; the F08a rows (F29a's).

**Files outside the spec's owns:** `e2e/topup.ts` (F07b's top-up states open the sheet from the waiting room's readiness
card; in V2 that is the Get ready list's "Top up ›", shown only while `flags.topup` is on: the helper turns the flag on
for its page and taps the new control; nothing else changes), `e2e/live-demo.spec.ts` (the demo journey's waiting-room lines: Get ready's selector for V1's readiness card, and the
room by code; nothing else), and in `e2e/live-backend.smoke.ts` F29a's result step (it waits for the parsed latest bids:
a race this task's runs caught; review S6).

## Understanding
A player who joined a scheduled drop waits here until it starts: the prize, a countdown on the server's clock, how many
people are in, and a short "get ready" list — the entry paid, how many of their bids the balance covers, what the first
bid costs, the clock rule, and the SMS reminder when it is on. Nothing here charges. When the drop starts, the screen
becomes the live room without a reload; when an admin moves the start (B25), the countdown follows and a banner says the
entry carries over; when the funding gate postpones it (before B25), the screen re-reads and goes to the result, which
shows the refund. The V1 screen's logic (who may wait here, the sticky way out, the resync) stays; its look goes.

## Doc conflicts and decisions
- **D1 The gate stays** (`WaitGate`, F07a/F13 reviewed): REST and the socket together decide registered / not / where to
  go; once leaving, never back; `noSession` → the sign-in error (the socket stays on the session path: 0.13.16 sends
  tickets only with a session and lifecycle only for a SCHEDULED drop, lane B's F30c); `notFound`, `replaced` as V1.
  The drop from `useDropId()` (`?code=` or `?id=`), not `useV1DropId`.
- **D2 Postponed** (the owner's answer 1): `live.moved` (a `postponed` with `startAt`, B25) → the countdown counts to the
  new start (the snapshot's `startAt`) and the approved `waitingRoom.moved` banner sits above it, `{when}` the new
  start's date line; no refund wording. A drop read with `postponedFromStartAt` (B25, not served yet) shows the same
  banner. `live.end` postponed (no `startAt`: the funding gate) or a POSTPONED status → the drop, its `me` and the wallet
  are invalidated and the screen replaces itself with the result (F29a's POSTPONED view: the refund). `waitLeaveFor`:
  postponed → the result (was Detail); `cancelled` → the result. The countdown's start: the socket's snapshot (it holds a
  move; the snapshot always wins, review L1), then `moved.startAt` (lifecycle only: no snapshot), then
  `GET /drops/{id}`'s (a stale read never pulls a move back: the lead). On an end or a move the cached drop is marked
  stale (`refetchType: "none"`) for the next page; its `me` and the wallet are the live provider's to read again, spread
  over 0–2 s (contract 0.6.0; review Q2, C2). The approved `moved` line says the
  entry "isn't refunded": AC 4's "no refund wording" reads as no promise of a refund, the approved line word for word.
  Banner tone **info** (a notice, not a warning: boards §7.1 #1).
- **D2a The way out by code**: every target through `lib/links`' `dropHref` (`?code=` when the drop has one, else
  `?id=`): `/drop/live`, `/drop/result`, `/drop` (Detail).
- **D3 Get ready, a feature component** (`components/get-ready.tsx`, boards.md §1.6): the kit's ChecklistCard strikes done
  rows through ("Entry paid" would read cancelled) and has no "info" state (§4.1), so the list is drawn to the board:
  rows ok / warn / info, 24 px dots, 13/18 text. Rows: `c.0` entry paid (`entryPaidSantim`, MyDropState) · `c.1` covers
  N of M (amber when N < M) · `c.2` first bid and top fee (the ladder's first and last) · `c.3` the clock rule · `c.4`
  only while `Preferences.smsReminders` is on (the owner's answer 2: no item when off). Under the amber row: "Top up ›"
  only while `flags.topup` is on (opens the top-up sheet with what is missing, as V1); with it off and N = 0, the
  approved `money.demoLow` line (the owner's answer 3); N > 0 → the amber `c.1` alone. Before the user's state answers:
  row 2 says the existing `wait.readyChecking`, on failure `wait.readyError` with Try again (V1's, existing copy).
- **D4 N of M** (`readiness.ts`, AC5): M = `maxBids` (snapshot / `you` / MyDropState, required since 0.13.14) else the
  ladder's length, less the bids used; N = how many of those the balance pays for in ladder order (core-ts). `c.1`'s
  `{balance}` is the balance, `{covered}` N, `{maxBids}` M. When N = M the row is ok (green ✓) with the same `c.1` line
  (no new money line: boards §7.1 #4). Under 0.13.16 a SCHEDULED drop's socket sends lifecycle only, so the numbers come
  from REST (`/drops/{id}/me` + `/wallet`, V1's answered-here guards) unless a `you` arrived; the screen never waits for a
  snapshot.
- **D5 The countdown card** (`components/start-boxes.tsx`): boards.md §1.5 — three 56 × 44 boxes (hrs · min · sec), no
  colons, plus a days box only from one day (05 §4); core-ts `remainingMs` + `countdownParts` on the shared `useNow(250)`
  with the socket's `serverOffsetMs`; placeholders until the offset is known. The kit's CountdownBoxes is smaller with
  colons (§4.1). Under it: `waitingRoom.when` = the start's date line (Ethiopian date, with its year: `dateLine` has no
  year-less form) · "N people in" (`registeredCount`, the socket's when it has one).
- **D6 The pinned bar**: the kit's StickyActionBar with the disabled "Starts in {clock}" (same countdown, LockIcon,
  `aria-disabled`) and `waitingRoom.btnNote`; from one day the clock is preceded by the days (`wait.days`, existing).
  Deviation: the kit puts the note under the button (board: above, §7.1 #6) — one pinned bar across screens.
- **D7 App bar**: the board's (boards.md §1.3) built here: back ← `/me/drops/`, the 20/26 title that wraps rather than
  truncates, the kit's WalletChip (phase 1: no "+", named by the kit's copy; `waitingRoom.wallet`'s sample isn't used),
  its room held while the balance loads. The kit's BackBar cut "መጠባበቂያ ክፍል" at 22 px beside a four-digit balance (review
  D1); states without their own gutter get the page's 16 px (D2). The chip is amber when the balance can't pay the next
  fee (the room's rule).
- **D11 The most the drop can cost** (CLAUDE.md rule 7, the owner's O38; reviews M2, S1): Get ready shows it before the
  first bid — the board and money-copy §4 have no row for it, but money-copy's note on the removed live-room sheet says
  "costs are shown in the join sheet and the waiting room". No new copy: the join sheet's approved label
  (`join.sheet.maxL`, "Most this drop can cost") and the server's `maxSpendSantim`. Listed for the owner (report).
- **D12 Get ready under the room's boundary**: `readiness` (core-ts) runs inside it, so numbers outside the contract
  cost the list, never the countdown, the bar or the hand-over (review Q1). No prize line without the server's price
  (review M1).
- **D8 Not here**: V1's SMS switch (the board has none; the setting is in Settings), "Practise once more" (F35), the
  top-up sheet in the first load (lazy, only with `flags.topup`).
- **D9 Copy** (`waitingRoom`): the handoff's keys by script with placeholders; `c.0`–`c.2` as money-copy has them
  (`existing`), `c.4` and `moved` its `approved` lines; `demoLow` copied from `liveRoom.demoLow` (money-copy §10, the
  same approved text); `topup` (`hidden`, shown only with `flags.topup`); plurals for counts. Money lines only `approved`
  or `existing`.
- **D10 V1 goes**: `wait-screen.tsx` rewritten, `wait-room.test.tsx` replaced, V1's e2e states replaced; `openWait`
  stays (topup.ts imports it). V1's `wait` namespace keeps its unused card lines (`readyAll`, `readySome`, `allBids`, …)
  for F36's V1 cleanup: the namespace is outside this task's files, and the screen still uses its `readyChecking`,
  `readyError` and `days` (review Q7).

## Design
- Route: `app/drop/wait/page.tsx` → `WaitRoute` → `useDropId()` in `<Suspense>` → `WaitGate` (D1).
- Reads (unchanged from V1): `dropQuery`, `dropMeQuery`, `walletQuery`, `meQuery` (preferences), `useLiveDrop` (`status`,
  `snapshot`, `you` via `useRoomUser`, `serverOffsetMs`, `end`, `moved`, `stopped`), `useLiveResync`, `useConfig`
  (`flags.topup`). Refetched, never patched; nothing charges.
- Components: `components/start-boxes.tsx`, `components/get-ready.tsx`; the screen's shell, banner and pinned bar in
  `wait-screen.tsx`.
- Amounts: `entryPaidSantim` (MyDropState), the balance (`you`, else the wallet), the ladder's first and last fee; N
  and M from `readiness`; formatted only at render.

## Screens and states
`e2e/wait-room.spec.ts`, en + am, `checkScreen()`: ready (covers all, SMS on) · short (covers some: amber, no link in
phase 1) · none (covers none: amber + demoLow) · sms-off (no reminder item) · postponed (the moved banner, the new
countdown) · days (≥ 1 day) · loading · error · offline. Flows: not registered → Detail; started → the live room (same
page, no reload); a skewed phone clock → the countdown within 1 s; the funding-gate postpone → the result.

## Files
`app/drop/wait/page.tsx` (if needed); `features/wait/wait-screen.tsx` (V2), `leave-for.ts` (+ test: postponed → result),
`readiness.ts` (+ test: `maxBids`), `components/start-boxes.tsx`, `components/get-ready.tsx` (covered by
`wait-room.test.tsx`, V1's suite ported: its gate tests kept, the card's rewritten for Get ready, the SMS switch's gone); `i18n/messages/waitingRoom/*`; `lib/page-messages.ts` (the row);
`routes.ts` (the heading key); `e2e/wait-room.ts`, `e2e/wait-room.spec.ts`; `e2e/live-backend.smoke.ts` (the waiting
room on drop-backend); `e2e/topup.ts` (outside owns, above); `packages/ui/src/v1-files.txt`; `docs/tasks/F29b/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `e2e/wait-room.spec.ts` | the states above (short: N > 0 amber; none: N = 0 + demoLow), en + am, `checkScreen()`; not registered → Detail |
| 2 | `e2e/wait-room.spec.ts` › skewed clock | the phone's clock off by minutes; the boxes read `startAt − serverNow` ± 1 s |
| 3 | `e2e/wait-room.spec.ts` › started | `/drop/live` with a window marker that survives (no reload), replaced, once |
| 4 | `wait-room.test.tsx` › postponed (F29b AC4) and › the funding gate's postpone (the AC names `postponed.test.tsx`: the screen suite's harness) | `startAt` → the new countdown and the moved line (no refund promise); a later stale drop read doesn't pull it back; a drop read with `postponedFromStartAt` → the same banner; none → re-read, the result; `leave-for.test.ts`: postponed and cancelled → the result |
| 5 | `readiness.test.ts` | N of M from a non-default ladder and balance; M from `maxBids`, else the ladder's length |
| 6 | `rg` + `pnpm size` | no V1 wait screen; `/drop/wait` < 290 kB |

## Risks
- Money: N of M from anything but the ladder and the server's balance; a refund line on a V2 postpone; a top-up link in
  phase 1 — readiness and screen tests, the postponed tests.
- Live: the countdown's offset, the started hand-over (no reload, no flash), the gate's sticky way out, the funding-gate
  postpone's re-read — kept V1 logic, its tests ported, the e2e flows.
- Privacy: none shown. Bundle: the top-up sheet lazy; `/drop/wait` under 290 kB.

## Out of scope
Practise once more (F35); the SMS switch (Settings); the contract sync to 0.13.16 (F30c); the lobby for non-players
(they never reach this screen: not registered → Detail).

## Sub-tasks
None.
