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
| F12a Q3 | `useV1DropId` serves only the unrouted V1 Detail, kept until the V1 Detail goes (the README's F36 row: "V1 Detail stays unrouted until F04g"; F04g's spec doesn't list it yet: a backlog row for the PM) |
| F12a S3 | RoomStuck (the room's generic error with Try again; F12a L1 and now L2 lead to it) has no `checkScreen()` state: it is the G-state component, screenshot-checked elsewhere in both languages, and staging it needs a fake-server script answering the lobby to a joined user: a backlog row |
| F12c note: snapshot ordering | the room relies on the gateway's order after a gap (drop-backend's hub buffers from the attach and reads the snapshot after it); no client guard needed while that holds |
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

## Automated gate (lean, HEAD 2e860e8)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build`, `pnpm size` | PASS: largest route 284.12 kB (limit 290) |
| area e2e (`build:mock`; live-room, detail, wait-room, result, notifications, home, my-drops, bid-log, claim, winners) | PASS, 316, no flaky |

The join sheet's padding fix seen in `join-pay-am`: the last row clears the card's edge, and "ቢበዛ ETB 168" keeps together.

## Review findings (one pass: spec, quality, live-clock, contract; fixes proven, not re-reviewed)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | MINOR (a regression of this task's own fix) | once a live socket's clock reached 0:00, going silent brought back a priced "Bid back" in My drops | fixed (439bb59): the verdict kept, keyed by the deadline; test red before, red again without the fix |
| Q1, Q2 | quality | MINOR | the RoomBar boundary hid Back too; only the prize card's wrap was tested | fixed (439bb59): the boundary on the wallet chip alone; test red before (no Back), red again without the chip's boundary |
| L2 | live-clock | MINOR | the stuck room's Try again showed no busy while the drop was read again | fixed (439bb59): `busy={drop.isFetching}` |
| Q4, L3 | quality, live-clock | MINOR | the failed-read test passed with any number of reads; its comment said a refused read is retried | fixed (439bb59): one more read, then Try again again |
| Q3 | quality | MINOR | Detail and You're in showed G3 for any lookup failure (the reverse of F12a Q2) | fixed (89f4c57): DropLookupError there too; test red before |
| Q6 | quality | MINOR | `fairness-view.ts` was left as a one-line re-export | fixed (89f4c57): deleted, its test moved to `lib/addis-date.test.ts` |
| Q5 | quality | MINOR | the date line's no-break is in the inbox row only; the shared `useDateLine` feeds winners and the waiting room | closed: changing the shared formatter changes every date line's text across many tests; the inbox is where the split was seen; a backlog row |
| S1–S6 | spec | MINOR | two missing closed rows (F12a S3, the snapshot-ordering note); Q3's reason unsourced; the i18n files outside `owns`; plan drift; the status | fixed in the docs (this commit) |
| C1 | contract | MINOR | the new contract check runs only with `money.demo` on | closed: the wallet answer is built from the same fields either way; asserted by value in `auth/handlers.test.ts` |
| C2 | contract | MINOR | the NOT_AVAILABLE_YET branch can't fire under 0.13.25 (by-code is built) | closed: kept for a contract that marks it again; its test pins it |

Notes: after lane B's 0.13.26 sync, the C7 check validates the new account's `Me`, which 0.13.26 changes (re-run then).

## Final verify (under the lock, 29 Nov 23:06, HEAD d3a2013 with main 320d419 merged)
`pnpm verify`: **PASS** (exit 0): miniapp 1,819 tests, `packages/api` 1,680, core-ts 179 (golden); e2e live 31,
static 910, dev 2, no flaky; largest route 284.12 kB (limit 290). The commits after d3a2013 change only this report and
the spec.

## What changed
- Real bugs fixed: the room and My drops judge a silent socket's held deadline correctly (and keep a deadline a live
  socket saw pass); the room's parts fail alone (the wallet chip, the prize card); a failed drop read and an offline
  `?code=` lookup each offer the right state with Try again on all seven lookup pages; Amharic lines keep their parts
  together; the join sheet's rows have room; three mock answers follow the contract; the live-build check catches two
  more loopback forms.
- Test gaps filled, each proven by a break; one (Home's first visit) found that its e2e setup never removed the joined
  drops.
- Everything else from F12a's and F12c's MINORs closed with its reason.

## Contract requests
None.

## Follow-ups (backlog rows for the PM)
- F12a Q3: `useV1DropId` with the unrouted V1 Detail, when it goes (add to F04g's scope or its own row).
- F12a S3: a `checkScreen()` state for RoomStuck (needs a fake-server script answering the lobby to a joined user).
- Quality Q5: the time's no-break in the shared `useDateLine` (winners, the waiting room), with the tests it moves.
- F12a L4 (F27b L6): Detail's offset from the drop read's `X-Server-Time` before the first pong.
- After lane B's 0.13.26 sync: re-run the C7 contract check (it validates the new account's `Me`).

