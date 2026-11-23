# F06f — Live-room polish — plan

Plan gate (23 Nov 2026): **approved** by the user as written — G1: SEC1 proven by breaking each guard once; G2:
"Ended · 1,284 joined" (grey dot, no badge); G3: the 0.10.2 sync later, its own PR.

Contract: 0.10.0 here; drop-backend is on 0.10.2 (B09c/B09d: wording only, the telebirr webhook and the bid's 503
wait; its changelog says "Frontend: nothing to change"). Nothing in F06f reads either change.

## Understanding
Four loose ends in the live room, before F08 reuses it for practice. (1) **L2:** a 4409 (this connection replaced)
or the socket's NOT_FOUND while a bid is in flight swaps the room for the stopped screen at once, so the bid's
201/409 toast is never seen. The gate already holds the way out (`leaveFor`) for the bid's `hold` (F06b B8); the
stopped screens must wait for it too. (2) **SEC1:** a test that a hand-over mid-bid keeps the bid with the tap's
identity: the next person's room isn't locked by it, never shows its answer or buzzes, and the mutation's resend
never goes out for them; a hand-over back to the same person keeps the lock and the answer. (3) **C1's label:** C1
must never relabel its button under the user's finger ("Got it, use a free bid" → "Got it, bid ETB 2" when a `you`
takes the tokens away), and the second tap of a double tap on the bar's "Bid · ETB 2" must not confirm the C1 that
the first tap opened. (4) **Amharic layout at 360 px:** the feed handle cut to "Sela…", the app bar's subtitle
wrapping to two lines, and the ended room's header still saying "Live".

## Doc conflicts and decisions
**For the gate:**
- **G1 — SEC1 can't fail "on the code before".** AC 1 asks each of scope 1–3 for a test that fails before this
  task. SEC1 is a test of behaviour that F06b already built (the `Acting` guard, the owner filter); nothing is wrong
  there to fix. Proposal: prove it the skill's way, by breaking each guard it covers once (drop the owner filter,
  drop `as.middleware` from the bid's request, drop `as.current()` before the haptic) and seeing it fail. L2 and
  C1 are real bugs: their tests fail on main.
- **G2 — The ended header's words (new copy).** No frame shows the ended room's app bar, and design-spec §5 gives
  only "Live · 1,284 joined". Proposal: once the drop is over (the clock at 0:00 on the shared tick, or the status
  not LIVE/PAUSED), the subtitle reads **"Ended · 1,284 joined"** with a grey dot (`bg-offline`), and the phase
  badge goes (a reset to 1:00 means nothing after the end). New key `live.endedSub`: en "Ended · {count} joined",
  am "አልቋል · {count} ተቀላቅለዋል" (both words from approved strings: `home.endedOn`, `live.liveSub`), listed for the
  copywriter. Not copy about money.
- **G3 — The contract sync (0.10.2).** Proposal: don't sync in this task. It's wording only and touches nothing
  here; it goes in a `contracts: sync 0.10.2` PR on its own (`contracts/SYNC.md`).

**Decided (no product rule involved):**
- D1 **L2: the room stays up while the bid holds**, only when it has something to show (a snapshot and the server
  offset). The stopped screens wait for `hold` exactly as `leaveFor` does: the bid in flight (at most the tap's 15 s),
  then its toast (4 s, or 8 s for "couldn't confirm"/"not charged"). Without a snapshot (a new mount whose first
  `sub` is NOT_FOUND) the stopped screen shows at once. During the hold the room shows as not live
  (`shownConnection`: stale once `stopped`, added after review L1): the bar locked ("Reconnecting…" on the button),
  the feed dimmed, no "you're leading", and no C10 banner (nothing reconnects, review A1). The stopped screen follows
  the toast, and its title takes focus as today.
- D2 **C1 closes when the bid it named changes.** C1 keeps what its button named when it opened (a free bid or the
  fee). If the room's button stops matching (a `you` takes the tokens away or brings one, or the fee differs —
  review M2), C1 closes in the same render, sends nothing and opens again only on a tap, like every other change
  under it (F06b Q3): its label never changes on screen. The ask needs no change: its Yes on a later bid sends what the bar named, and on a first
  bid it leads to C1.
- D3 **The double tap onto C1.** A tap on the bar that opens a sheet (C1 or the ask) hushes the sheet's answers for
  the tap latch (`TAP_LATCH_MS`, 500 ms), as F06d did for the ask (L4): "Got it" does nothing in that time. Three
  existing tests tap "Got it" 10 ms after opening C1 from the bar; they now wait out the latch first (the rule they
  test is unchanged). Playwright's C1 steps are checked for the same.
- D4 **The app bar on one line of subtitle.** The bar becomes a grid: back (both rows), the title and the phase
  badge on the first row, the subtitle across the full width under them. It stays 52 px and no text is cut; at
  360 px in Amharic the subtitle has ~270 px instead of ~160 px. The badge sits beside the title, not centred on
  both lines (Deviations).
- D5 **The feed row: the age moves, not the handle.** The handle's line wraps: when the handle, "(you)", `#seq` and
  the age don't fit on one line, the age goes under them (right-aligned) and the handle shows whole. The handle is
  cut only when it alone is wider than the row. English at 360 px is unchanged (one line); an Amharic row that
  wraps is ~18 px taller.
- D6 **The ended header knows "over" from the bar** (its clock's rule: 0:00 on the shared tick or at a tap, or the
  server's TOO_LATE), reported up to `Room`, plus the status (not LIVE/PAUSED) or no deadline. Changed while
  implementing: the first version watched the tick itself, and the `c8-too-late` screenshot showed "Live" and the
  badge over a 0:00 clock after TOO_LATE (the phone's clock behind the server's). Test: "TOO_LATE before the
  phone's clock reaches 0:00: the header says Ended too".

## Design
No new API call, query, MSW handler, fixture or idempotency key. Changes, by scope:
- **L2** — `RoomGate`: `const shown = live.snapshot !== null && live.serverOffsetMs !== null`; the two `stopped`
  returns run only when `!(hold && shown)`. `hold` is `useBidRoom`'s (pending, or its toast showing).
- **SEC1** — tests only, plus a harness helper: `renderLiveRoom(…).handOver({ userId? })` refuses the next `/me`
  once (401) and the refresh after it, so the session signs in again through the mock telebirr (a new identity);
  `userId` makes `/me` answer as someone else (`mock.db.me.userId`). The old access token keeps working, so a bid
  already on its way still lands (as `revocableSession` in `test/app.ts`). `sent` lists each request that left
  (path, bearer, idempotency key).
- **C1** — `RoomBar`: `c1Named` ("free" or `fee:<santim>`, what C1's button named when it opened), set on the first
  render that shows C1 and cleared when it closes; `sheetFits` for C1 adds `c1Named === named`. `onBid` hushes on
  any step but `send`; `onConfirm` does nothing while `quiet`.
- **Header** — `RoomBar` reports its `over` (`onOver`) to `Room`, which passes it to `RoomHeader`:
  `over = barOver || !RUNNING.has(status) || deadlineAt === null`; subtitle `live.endedSub` + grey dot, no
  `PhaseBadge`, when over. Grid layout (D4).
- **FeedRow** (`packages/ui`) — the top line `flex-wrap justify-end`; the handle's group `flex-auto min-w-0`, so its
  width is its content's and the age wraps first.

ETB amounts: none added or moved. C1's "Got it, bid ETB 2" still comes from the room's button (`feeSantim` from the
user state); D2 only closes C1 when it changes.

Error codes: none added. 4409 → `RoomReplaced`, NOT_FOUND → `RoomNotFound` as before, after the hold.

i18n: `live.endedSub` (en, am). Amharic drafted from approved words; listed in `packages/i18n/README.md` for the
copywriter.

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
| --- | --- | --- | --- | --- |
| C5 | `/drop/live?id=` | the feed (the user's rows with "(you)") and the app bar | `e2e/live-room.ts` `c5-outbid` (fake WS) | `live-c5-outbid-{am,en}` |
| C8 | `/drop/live?id=` | ended: the header "Ended · 1,284 joined", no badge | `c8-ended` (deadline passed) | `live-c8-ended-{am,en}` |
| C8 | `/drop/live?id=` | too late: the header after a TOO_LATE answer | `c8-too-late` | `live-c8-too-late-{am,en}` |
| C1 | sheet | C1 over the bar (unchanged; checked after D3) | `c1-sheet` | `live-c1-sheet-{am,en}` |
| C4, C6, C7, C9a–c, C10, C11 | `/drop/live?id=` | the new app bar and feed in every room state | existing states | `live-*-{am,en}` (re-taken, looked at) |

L2 adds no screen: the room it keeps up is an existing state (C2 sending, then C3/C8's toast), and the screens
after it are `live-replaced` and `live-not-found-socket`.

## Files
- `apps/miniapp/src/features/live/live-room-screen.tsx` — L2 (gate), C1 (`c1Free`, hush, quiet confirm), the
  header (ended, grid).
- `apps/miniapp/src/features/live/bid.test.tsx` — L2, SEC1 and C1 tests; three C1 tests wait out the latch (D3).
- `apps/miniapp/src/features/live/live-room.test.tsx` — the ended header.
- `apps/miniapp/src/test/live-room.tsx` — `handOver()` and `sent` for SEC1.
- `packages/ui/src/feed-row/FeedRow.tsx` — the age wraps before the handle is cut.
- `packages/i18n/src/messages/en.json`, `am.json` — `live.endedSub`.
- `packages/i18n/README.md` — the drafted Amharic string for the copywriter.
- `e2e/live-room.spec.ts`, `e2e/live-demo.spec.ts` — each taps C1's "Got it" right after the bar opened it: wait
  out the latch first (D3), as `live-room.spec.ts` already does before its second tap.
- `docs/tasks/F06f/{spec,plan,report}.md`, `docs/tasks/README.md`, `docs/tasks/BACKLOG.md` — status, the four rows
  ticked.

## Acceptance criteria → tests
| AC | test file + test name | how it proves it |
| --- | --- | --- |
| 1 (L2) | `bid.test.tsx` › "L2: close 4409 while a bid is in flight: its answer first, then the generic error" | held bid, 4409: the room stays `sending`; release → "Bid #5 placed." shows; after the toast, "Something went wrong" with focus. Fails on main (the error replaces the room at once). |
| 1 (L2) | `bid.test.tsx` › "L2: the socket's NOT_FOUND while a bid is in flight: its answer first, then not found" | the same with a pushed `error` NOT_FOUND → "This drop isn't available". Fails on main. |
| 1 (SEC1) | `bid.test.tsx` › "SEC1: a hand-over to someone else mid-bid: their room isn't locked, and the answer isn't theirs" | held bid, hand-over to another `userId`: the bar isn't `sending`; release → no toast, no haptic; their tap is a new key with their token. Proven by removing the owner filter / `as.current()` (G1). |
| 1 (SEC1) | `bid.test.tsx` › "SEC1: the resend never goes out for the next identity" | first send held then `bid:NETWORK`, hand-over before it answers: one bid request left, with the tapper's token; no resend. Proven by removing `as.middleware` (G1). |
| 1 (SEC1) | `bid.test.tsx` › "SEC1: a hand-over back to the same person keeps the lock and the answer" | same `userId`: after `/me` answers the bar is `sending` again; release → "Bid #5 placed.". Proven by removing the owner filter. |
| 1 (C1) | `bid.test.tsx` › "C1 closes when the free bid it named stops being free under it (F06d M2/L3)" | Yes → C1 "Got it, use a free bid"; a `you` with 0 tokens → C1 closed, nothing sent, never "Got it, bid ETB 2" on it. Fails on main. |
| 1 (C1) | `bid.test.tsx` › "a double tap on the bar's first bid doesn't confirm the C1 it opened" | tap the bar, "Got it" 10 ms later → nothing sent, C1 still open; after the latch "Got it" sends one bid. Fails on main. |
| 2 | `live-room.test.tsx` › "C8: the ended room's header says Ended, without the phase badge (F06b D4)", "Amharic: the ended header is translated"; `bid.test.tsx` › "TOO_LATE before the phone's clock reaches 0:00: the header says Ended too (F06b D4)"; screens `live-c5-outbid`, `live-c8-ended`, `live-c8-too-late` (am, en) | the header text and no badge after 0:00 or TOO_LATE (fail on main); the screenshots for the layout. |
| 3 | `pnpm verify` | exit 0 (report). |

## Risks
- **Money:** C1 is the only chargeable surface touched. D2 closes C1 rather than changing what its tap sends;
  D3 only drops taps. Tests: the double tap sends nothing; the relabel closes C1. No amount added.
- **Live/clock:** the gate keeps a room whose socket is gone for ≤ 15 s + 8 s. Its clock is the snapshot's
  (`clockOf` with a non-`live` connection: the offline look), the bar `sending`/C10: nothing biddable is offered on
  a stopped socket that isn't already locked. The header takes the bar's "over" (D6; the bar's one `EndWatch` on the
  shared ticker, no new interval): the room re-renders only when it flips.
- **Privacy/security:** the hand-over tests are the point of SEC1; no new storage, no phone numbers.
- **Accessibility:** the stopped screens still take focus when they show (existing tests). The ended header is
  text. The feed row's wrap keeps the reading order (handle, you, #seq, age).
- **Bundle:** a few lines; no dependency.

## Out of scope
The other "Live room polish" rows in `BACKLOG.md` (G6 before a tap, `resync`, the unknown-drop G1, focus after an
error boundary, `/me` for the month line, the paused + stale look, `useUntil`'s one render, the other tests and
clean-ups). C9a and F7 (F06c). The contract sync (G3). The window right after a same-person hand-over, before `/me`
answers, when the owner isn't known and the lock lifts (F06d D2's gap): tested for after `/me`, noted under Gaps.

## Sub-tasks
None: about 300 changed lines in one area.
