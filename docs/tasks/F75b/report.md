# F75b report: API calls at 10,000 players, part 2 (around the drop)

## Review brief
Re-planned on 5 Dec after main widened the spec (the architecture review, binding; plan D1–D10). Grouped by concern:
- **Cache classes** (packages/api): config once per app open (`CONFIG_STALE_MS = Infinity`, no return read); `/me` once a
  session (`ME_STALE_MS = Infinity`); `readOnMountWhenMarked` for the private reads' readers around the drop (header,
  Home, Drops' `useJoined`, Me): a mount reads only without data or once marked. F57's read-here screens untouched.
- **The bell**: the count marks only the inbox (shell/use-shell-data.ts); an unread money notice in an inbox answer reads
  the wallet once (R6; the app's query cache, lib/query-client.ts); the return's `/me` read waits a random 0–10 s (R8).
- **No REST read to confirm an end** (R5): drop-card.tsx and my-drops-screen.tsx's live-join row leave at once (latched)
  and mark the lists; drop-detail.tsx, joined-screen.tsx re-read nothing for an end (start/pause/move still do).
- **Home's cards** (drops/ended-drop.ts, live-clock.tsx, drop-card.tsx, home-screen.tsx, drops-screen.tsx,
  home/your-drops.tsx): no slot for a drop its cache says ended; wait for a stale list's answer.
- **My drops' two keys, one read** (queries/me.ts); Your drops' deadline re-read spread (my-drops/use-overdue.ts).
- **Risk:** money (balances kept longer: still server answers, corrected by writes, marks, money notices, returns past
  5 min, the wallet screen); live (cards not following ended drops; Detail/You're in show an end from the event's facts).
- **Not here / deviations:** F75's single writer (no second one here; join's write stays until it lands); My drops kept
  as two keys with one read (D6); read-here copies and the Me smart button's end re-read (follow-ups); F76's socket rules.
- Size (gate 290 kB): `/drop` 289.41 → 289.95, `/` 288.19 → 288.94, `/drop/live` 286.68 → 287.12 (every route +0.44:
  the bell's rules and the read policies). Under the gate, ~50 B left on `/drop` (before the review fixes): a risk when F75 merges.

## The ended-rows guard (5 Dec, the PM: "they're your screens")
F75's writer puts an event's status into cached list rows (3af4e53c, lane A); a row whose status says the drop ended
then showed as an upcoming card. Now Home's and Drops' lists, Your drops and My drops' Active drop such rows
(`stillToPlay`, features/drops/ended-statuses.ts); Me's smart button already needs a LIVE row (`isOutbidLive`). Tests, each
red first: home-screen "a cached list's row whose status says the drop ended isn't shown…", drops-screen (the same),
your-drops "a row whose status says the drop ended isn't shown", my-drops "… isn't shown on Active" (first written green:
the row moved to Starting soon, not an article; strengthened to no text anywhere).

## Self-review
- Server is right: no number shown before the server's; nothing patched from a local sum; the money-notice rule reads the
  wallet (never writes it); an end shows from the event's own facts (F71's write), never guessed.
- Money: no santim arithmetic touched; no fee or ladder literal; F57's read-here screens unchanged (D2).
- Clock: no countdown touched; the random waits are one `setTimeout` per return or deadline, cleared on unmount.
- Idempotency: no write touched.
- New values: `CONFIG_STALE_MS` (Infinity) only in `configQuery`; `ME_STALE_MS` (Infinity) only in `meQuery`;
  `BELL_RETURN_SPREAD_MS` in the shell and its tests; `ENDED_STATUSES` in the cards, Detail and You're in.
- Async tests: each waits on the reads it counts (mock log) after advancing past the random waits.
- Static export: nothing route- or config-related changed.
- Boundaries and privacy: features import `features/drops/ended-drop` (feature → feature, as `use-joined` already is);
  no phone shown.
- Copy: none added. Screens: none changed by design (touches_ui: false).
- Docs: plan's Files and the tests named here match the diff.

## Tests proven
Each test passed with its fix, then failed with the fix taken out, then passed again with it restored (4 Dec 2026).

| test | what was broken |
|---|---|
| live-cards.test.tsx "a drop whose own cache says it ended … gets no slot" | `!endedInCache` removed from the slot's condition |
| live-cards.test.tsx "a card waits while its list is read again … keeps following" | the wait (initial `cleared` true); and the latch (the slot on `listSettled` directly) |
| my-drops.test.tsx "a silent socket, the row read with its deadline ahead…" (now with `Math.random` pinned) | the spread set to 0 (it first stayed green: the test waited the whole spread; tightened to assert no read at the deadline) |
| me-refetch.test.tsx "the bell's count moving marks the inbox stale and reads no wallet; an unread money notice … reads it once" | `useMoneyNotices` not called; and the old count → wallet invalidation put back |
| me-refetch.test.tsx "the return's read waits a random time under BELL_RETURN_SPREAD_MS…" | the random wait set to 0 |
| use-config.test.tsx "is read once per app open…" | `CONFIG_STALE_MS` back to 5 min |
| drop-detail.test.tsx "a cancel reads the drop no more (F75b, R5)…" | the ended status not excluded (`liveStatus = live.status`) |
| joined-screen.test.tsx "the drop ends while You're in is open: neither the drop nor drop/me is read again" | `ended` back in the disagreement |
| drops-screen.test.tsx "a live card whose drop closes reads no list" | the card's end → `invalidateQueries(["drops"])` put back |
| my-drops.test.tsx "the open live drop closes while shown: no list is read" | the row's end → `invalidateQueries(allDrops)` put back |
| me.test.ts "My drops' pages read from their first page write it into Home's key…" / "a next page doesn't…" | the `setQueryData` removed; and written on every page |

## The journeys (e2e/api-calls.spec.ts, mock build)
| journey | main (d072c930) | F75b | budget |
|---|---|---|---|
| (k) leave a room for the lists and come back (one bid, a notice meanwhile) | wallet ×2, me, me/drops, drop/me: **red** | wallet, me, me/drops, drop/me: once each | each ≤ 1 |
| (l) Home just after a drop ended (closed, result, Back) | **1 ticket** (and its `sub`): **red** | 0 tickets, no `sub`; lists ×2, me, me/drops (marked by the close) | 0 tickets |
| (m) Home → Drops → Home within a minute | nothing | nothing | 0 reads (green on main: kept as a guard) |
| (n) a long session: 6 min, Drops → Me → Home, no write, no return | config, me, me/drops, wallet: **red** | lists ×2 (public, past 60 s), 2 tickets (the clock jump's reconnect) | 0 private reads |
| the 16 F57 journeys (a)–(j) | as their budgets | unchanged, all within | unchanged |

(n) moves the mock's live deadline an hour away: with the 6 min clock jump the socket catches up after the deadline, and
Your drops reads My drops once by F30d's rule (the row's state is unknown then: a missing number, now spread 0–10 s).

## Automated gate
| check | result | command |
|---|---|---|
| unit, lint, typecheck, i18n, contract types, prettier | PASS (after a prettier fix): 30/30 turbo tasks; the area files again after the review fixes (61 files, 1,180 tests; a load spike from lane A timed out 9 tests once, all passed alone) | `pnpm check`, `pnpm vitest run …` |
| live build | PASS | `pnpm build` |
| size-limit | PASS: `/drop` 289.95, `/` 288.94, `/drop/live` 287.12, `/me` 286.54 kB (gate 290) | `pnpm size` |
| area e2e (mock) | PASS: 332 passed (api-calls, home, drops, me, my-drops, shell, wallet, messages, detail) on 4dc844bd | `pnpm build:mock && playwright test --project=static …` |
| real-backend smoke | PASS: 40 passed, 3 skipped (the admin-token ones), on 4dc844bd, under smoke.lock | `make seed-drop` then `DROP_PORT_BASE=4173 pnpm smoke` |
| final `pnpm verify` | **PASS** on 41ed2bf8 (main 8932756c in, the review fixes and the ended-rows guard), on AC, `caffeinate -i`, under final-verify.lock: 30/30 turbo tasks; unit mini-app 2,167, api 1,755; e2e 106 (live) + 1,042 (static) + 2 (dev), none flaky; `/drop` 289.94, `/` 289.17, `/drop/live` 287.10 kB | `pnpm verify` |
| smoke after the fixes | **PASS** on 41ed2bf8: 40 passed, 3 skipped (the admin-token ones) | `make seed-drop`, `DROP_PORT_BASE=4173 pnpm smoke` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 budgets red then green | MET | (k), (l), (n) red on main (wallet ×2; 1 ticket; config/me/me-drops/wallet), green here; (m) green on main, kept as a guard (spec review S2) |
| 2 money numbers from server answers | MET (money review: PASS) | F57's read-here screens untouched; nothing writes or computes a balance; D5's reading of AC 2 named for the PM |
| 3 verify, smoke, gates | MET | final verify and smoke PASS on 41ed2bf8; sizes under 290 kB |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | BLOCKER | Your drops' row showed "You're leading" from the old read once a cached drop closed (the slot let go) | fixed 470be3ac: the end is latched and the row says "result coming"; your-drops test red then green |
| S1 (Q2, L2, M1) | spec, quality, live-clock, money | MAJOR | with the end re-read gone, an ended drop's card and My drops' live-join row stayed under Live with their Join | fixed 470be3ac: they leave at once (the event, an ended status or the cache; latched) and mark the lists; drops-screen and my-drops tests red then green |
| Q1 | quality | MAJOR | the money-notice rule lived in the header, absent on the inbox's page: it never fired | fixed 470be3ac: in the app's query cache; query-client test red then green |
| Q4 | quality | MINOR | screens' `/me` readers read a marked `/me` on a return, skipping the jitter | fixed: `meQuery` `refetchOnWindowFocus: false`; queries test red then green |
| C1 (M3) | contract, money | MINOR | DROP_POSTPONED moves no money | fixed (and tested) |
| C2 | contract | MINOR | the money set untyped | fixed: typed by the contract's enum |
| C3 | contract | MINOR | config's comment wrong on `max-age`; `minAppBuild` reaches an open session only at the next app open | comment fixed; the trade-off named for the PM (plan D3) |
| Q3 | quality | MINOR | the bell's return wait: comment wrong, and lost when the header unmounts | comment fixed and a hidden page skips at fire time; the unmount case: follow-up |
| Q5 | quality | MINOR | `readOnMountWhenMarked` redundant on `/me` readers, doc says config | fixed |
| Q6 | quality | MINOR | cards' cache listener not batched | fixed (`notifyManager.batchCalls`) |
| Q7 | quality | MINOR | `listSettled` wiring on Home/Drops untested | follow-up |
| Q8 | quality | MINOR | You're in test's loose bound | fixed (`toBe`) |
| Q9 | quality | MINOR | a sleep before (k)'s bid; spies restored inline | `vi.restoreAllMocks()` in afterEach; the 500 ms tap is journey (d)'s own pattern, kept |
| Q10 (L4) | quality, live-clock | MINOR | `refetchQueries` cancels a read in flight | fixed (`cancelRefetch: false`) |
| L3 | live-clock | MINOR | a card's "ended" flips back after the cache forgets the drop | fixed (latched) |
| L5 | live-clock | MINOR | a disabled list counts as settled | follow-up |
| L6 | live-clock | MINOR | My drops' live-join row without the gates | ended gate added; `listSettled` there: follow-up |
| L7 | live-clock | MINOR | no test of an end while followed showing the right card | card/row tests added; exact clock text: follow-up |
| S2 | spec | MINOR | (m) green on main; (k) never takes the room's Back-without-history path | (m) recorded as a guard; a cold-room (k) variant: follow-up |
| S3 | spec | MINOR | You're in's own read-here copy not folded in | follow-up, with the waiting room's (F75's) so the three become one together |
| S4 | spec | MINOR | docs out of step | fixed (spec `verifying`, plan Files, lane A handover); README is the PM's in lane mode |
| M2 | money | MINOR | a credit for an unfollowed drop reaches the header when the inbox is read, the wallet opens, an action, or a return past 5 min | by design (D5, the review's R6); AC 2's reading named for the PM |
| C4 | contract | MINOR | contracts 0.13.38 vs drop-backend 0.13.40 | not this task: a `contracts: sync` PR (the PM) |

Notes: My drops' live card re-read My drops at an end beside the live store's own read: now it marks only (live-clock note).

## Gaps
- The review fixes (470be3ac) were not re-reviewed: each has a test proven red then green.
- The review fixes and the ended-rows guard were covered by the final verify and a second smoke (41ed2bf8).
- The interim until F75's writer lands: an ended drop's list row stays in the list's cache (the card hides it); a start,
  pause or move still re-reads Detail and You're in.

## Follow-ups
- Q3: the bell's return wait survives tab navigation (own the timer outside the header).
- Q7/L5/L6/L7: test `listSettled` on Home and Drops with a held list read; a disabled list isn't settled; the live-join
  row's `listSettled`; an end while followed, with the clock's exact text.
- S2: a (k) variant that opens the room cold (Back to My drops, then Home): `GET /me/drops` ≤ 1.
- S3: the three read-here copies into `use-read-here.ts`, with lane A (the waiting room is F75's): filed by the PM in
  BACKLOG §4 (859d34dd), after F75 and F75b merge.
- The Me smart button's My drops re-read when its drop ends (waits on F75's writer patching My drops rows).
- Join's `writeJoinAnswer` onto F75's writer (`writeUserNumbers`) once it lands (plan D9): filed in BACKLOG §4
  (859d34dd).
- `/drop` at 289.95 kB: ~50 B under the gate before F75 merges.

## Contract requests
None.

## What changed
- Config once per app open, `/me` once a session (the bell's return read jittered), the private reads around the drop
  read on mount only without data or once marked.
- The bell reads the wallet only for an unread money notice (the app's query cache), never on a moved count.
- No REST read to confirm an end: cards and My drops' live-join row leave at once; Detail and You're in read nothing.
- Home's cards take no slot (ticket, sub) for an ended drop, and wait for a stale list's answer.
- My drops' first page read once for both keys; Your drops' deadline re-read spread over 0–10 s.

## Deviations from the design
- touches_ui: false, but an ended drop's card now leaves Live at once (before: after a list re-read): the server's word
  shown sooner, no new state or copy.
- D6: My drops kept as two keys with one read (the review asked for one key); accepted by the PM on 5 Dec 2026.

