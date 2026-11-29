# F12d — report (the MINORs: real bugs and test gaps fixed, the rest closed)

## Review brief
- **Bugs fixed** (each test red before):
  - `features/live/room-state.ts`, `features/my-drops/use-overdue.ts`: a silent socket's held deadline isn't the
    drop's clock (F12c L1).
  - `features/live/room-screen.tsx`: RoomBar and PrizeCard fail alone (F12c Q1); a drop read that failed for good
    offers Try again (F12a L2).
  - `lib/use-drop-id.ts`, `components/drop-lookup-error.tsx` and five pages: an offline `?code=` lookup shows G3
    (F12a Q2).
  - Amharic lines kept whole: the inbox's time, the waiting room's count, "max" / "ቢበዛ" (F12c D1, D2, the design note).
  - `features/join/join-sheet.tsx`: the sheet's cost rows' padding.
  - Mocks: `/winners?q=` normalised (F12c C1); the sign-up's demo money only with `money.demo` (C5).
  - `scripts/api-mode.mjs`: the live-build check refuses `ws://localhost` and `ws://[::1]` (SEC2).
- **Test gaps filled:** the new account's contract check (C7), and the test-gap batch (below).
- **Cleanups:** the fairness helpers only tests read (Q3), the live-demo fence's message (Q4).
- **Closed with a reason:** the plan's table, and below. **Risk:** the room's state order; the shared lookup error.

## Fixed
| id | test | red before |
|---|---|---|
| F12c L1 (room) | `room-state.test.ts` "the connection lost: off before anything else…" (stale, offline past the held deadline) | `{ state: "ended" }` |
| F12c L1 (My drops) | `my-drops.test.tsx` "followed, then the socket goes silent and its held deadline passes: Bid back stays" | "result coming"; red again with the old rule |
| F12c Q1 | `room.test.tsx` "a prize price the kit refuses takes down the prize card only…" | the room threw (RangeError, 1.5 santim) |
| F12a L2 | `room.test.tsx` "the lobby, and the drop's read fails for good: Try again…" | no Try again (loading) |
| F12a Q2 | `use-drop-id.test.ts` (offline flag; a refused lookup isn't offline), `result.test.tsx` "opened by its code while offline: G3" | no `offline`; with the branch broken, no "You're offline" |
| F12c D1 | `notification-row.test.tsx` "the time never splits from its day part (en, am)" | a plain space |
| F12c D2 | `wait-room.test.tsx` "the people line keeps the count with its noun (am)" | a plain space |
| design note | `drop-detail.test.tsx` "the worst case never splits from its word (en, am)" | 0 no-break; red again with the old templates |
| design note | the sheet's row padding | a spacing fix: seen in the `join-*` screenshots |
| F12c C1 | `winners/handlers.test.ts` "q: a code typed without its dash or with O for 0…" | `q=DR0006H` → `[]` |
| F12c C5 | `auth/handlers.test.ts` "with money.demo off (production) the new account starts at 0…" | balance 100000 |
| F12c C7 | `contract.test.ts` "after a sign-up (the mock's own new account): GET /me and GET /me/drops validate" | a gap: red on a break (an invented field on the new account's Me) |
| F12c SEC2 | `api-mode.test.mjs` "a loopback ws: URL by name or IPv6 fails a live build too" | no problems for `ws://localhost`, `ws://[::1]` |
| F12c Q3, Q4 | the fairness tests, lint | cleanups (no behaviour) |
| F12a Q4 | `use-drop-id.test.ts` "a ?code= the live gate refuses (NOT_AVAILABLE_YET) is not available…" | a gap: red with the compared code changed (`error`, not `unavailable`) |
| F12a Q7 | `wait-room.test.tsx` "a postpone with a new start (B25)…" (no extra drop read; `isInvalidated`) | red with `refetchType: "none"` removed (2 reads), and with `changed = live.end` only |
| F12a M2 | `drop-detail.test.tsx` "the limit meter says 'plenty left', with the max spend…" | red with `>=` flipped, and with the entry fee in the max's place |
| F12a L3 | `drop-detail.test.tsx` "the start countdown turns on the 250 ms ticker, not a 1 s one…" | red with `useNow(1000)` (still "59 sec" at 2.75 s); the old test stayed green with it, as L3 said |
| F12c money M1 | `wallet.test.tsx` "Log out from a loaded wallet: the balance card and the own number go…" | red with the session gate's redirect guard removed ("ETB 85" shown) |
| F26a D5 (weak guard) | `your-drops.test.tsx` "outbid in a live drop…" now requires the no-break | red with the no-break removed |
| F27b D4 (weak guard) | `drop-detail.test.tsx` "a drop that isn't there has a way back" checks `/drops/` | red with the href changed |
| F26a D2 (weak guard) | e2e `home-first-*`, `home-first-folded-*` (en, am): no "Your drops" | red with an empty Your drops drawn; **it found a setup bug**: `reach()` held only `/me`, so `/me/drops` answered from the sample before the joined drops were removed, and the first-visit screenshots showed a joined drop. The hold now covers every request (as `claim.ts`, `info.spec.ts`); test code only |

## Closed
| id | reason |
|---|---|
| F12a Q6 | F25b's review decided no fees answer without its numbers, pinned by `help.test.tsx` "the opened drop's read failed: no entry-fee answer at all"; showing the question with an error would reverse that — a UX call for the owner if wanted |
| free-entry M3 | unreachable: a not-joined read leaves the waiting room through its gate before Get ready renders |
| F12a Q3 | F04g deletes the unrouted V1 Detail and `useV1DropId` |
| F12a Q5 | correct today (the re-render comes from `useRoomUser`'s subscription) |
| F12a M3 | both sums match golden rows; a mock can't import core-ts by the boundaries |
| F12a L4 | the server decides on the tap; kept as a backlog row (F27b L6) |
| F12a C2 | mock-only (the server ignores Authorization on `security: []` operations); the app refreshes and goes on |
| F12a C3; F12c C2, C3, C4 | phase 2 or flags off in phase 1 (top-ups F04g; safer play hidden): no screen reaches them |
| F12a C4; F12c C6 | only staged or simulated data reaches them |
| F12a D5 latch | a LIVE drop goes to the room, whose resync F12a fixed |
| F12c SEC1 | needs `removeQueries` to throw; the next identity change clears it |
| F12c L2, L3 | banner only; never decides "ended" |
| F12c Q2 | route tests mount their page's strict set; component tests are lenient on purpose |
| free-entry M2 | `/config`'s default drop is set by operations; a free one would need the owner's lines |
| free-entry design | the four free variants without a screenshot have en and am unit tests |
| notes | Help's "today" and the inbox's first-frame "now" are day words only; stale screenshots and wait-replaced's copy are the PM's; the G-states' size is F39's |
