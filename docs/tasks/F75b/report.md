# F75b report: API calls at 10,000 players, part 2 (around the drop)

## Review brief
Re-planned on 5 Dec after main widened the spec (the architecture review, binding; plan D1–D10). Grouped by concern:
- **Cache classes** (packages/api): config once per app open (`CONFIG_STALE_MS = Infinity`, no return read); `/me` once a
  session (`ME_STALE_MS = Infinity`); `readOnMountWhenMarked` for the private reads' readers around the drop (header,
  Home, Drops' `useJoined`, Me): a mount reads only without data or once marked. F57's read-here screens untouched.
- **The bell** (shell/use-shell-data.ts): the count marks only the inbox; an unread money notice in an inbox answer reads
  the wallet once (R6); the return's `/me` read waits a random 0–10 s (R8).
- **No REST read to confirm an end** (R5): drop-card.tsx, my-drops-screen.tsx (live-join row), drop-detail.tsx,
  joined-screen.tsx (an end event or ended status re-reads nothing; start/pause/move still do until F75's writer).
- **Home's cards** (drops/ended-drop.ts, live-clock.tsx, drop-card.tsx, home-screen.tsx, drops-screen.tsx,
  home/your-drops.tsx): no slot for a drop its cache says ended; wait for a stale list's answer.
- **My drops' two keys, one read** (queries/me.ts); Your drops' deadline re-read spread (my-drops/use-overdue.ts).
- **Risk:** money (balances kept longer: still server answers, corrected by writes, marks, money notices, returns past
  5 min, the wallet screen); live (cards not following ended drops; Detail/You're in show an end from the event's facts).
- **Not here / deviations:** F75's single writer (no second one here; join's write stays until it lands); My drops kept
  as two keys with one read (D6); read-here copies and the Me smart button's end re-read (follow-ups); F76's socket rules.
- Size (gate 290 kB): `/drop` 289.41 → 289.95, `/` 288.19 → 288.94, `/drop/live` 286.68 → 287.12 (every route +0.44:
  the bell's rules and the read policies). Under the gate, 50 B left on `/drop`: a risk when F75 merges.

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
