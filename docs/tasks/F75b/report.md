# F75b report: API calls at 10,000 players, part 2 (around the drop)

## Review brief
- **Private reads around the drop** (`/me`, `/wallet`, `/me/drops`): the header, Home, Drops (`useJoined`) and Me read
  them on mount only without an answer or once marked (`readOnMountWhenMarked`, packages/api/src/query-client.ts), never
  because a lifetime ran out on a navigation; a return still reads past the lifetime (plan D2). F57's read-here screens
  (waiting room, You're in, result, Help) untouched: the policy is on the readers, not in the query options.
- **The header's double wallet read** (shell/use-shell-data.ts, `walletAnsweredNow` in queries/wallet.ts): the bell's
  moved count reads the wallet only without a read on its way or answered in the last 2.5 s (D4).
- **My drops' two keys** (lib/query-client.ts): the pages' first page is written into Home's key (D5).
- **Config** (queries/config.ts): 30 min, read by a mount only without a copy or once marked, on a return past 30 min (D3).
- **Home's live cards** (features/drops/ended-drop.ts, live-clock.tsx, drop-card.tsx, home-screen.tsx, drops-screen.tsx,
  home/your-drops.tsx): no slot for a drop whose cache says it ended; wait for a stale list's answer; the lists' re-read
  after an end spread over 0–10 s; Your drops' timed My drops re-read spread too (my-drops/use-overdue.ts) (D6).
- **Risk:** money (balances shown longer without a re-read: still server answers, corrected by writes, marks and returns);
  live (cards not following: frozen or "–:––" clock meanwhile).
- **Not here:** `lib/live.tsx`'s `you` marking the wallet stale (F75's file; lane A told, D7), the room, waiting room,
  result (F75).
- Outside `owns` (plan D1): shell/use-shell-data.ts, lib/query-client.ts, my-drops/use-overdue.ts (+ their tests),
  config/use-config.test.tsx, my-drops/my-drops.test.tsx, notifications/me-refetch.test.tsx (tests of the changed rules).

## Tests proven
Each test passed with its fix, then failed with the fix taken out, then passed again with it restored (4 Dec 2026).

| test | what was broken |
|---|---|
| use-config.test.tsx "is fresh for 30 minutes, and a mount past them reads nothing (F75b)…" | `refetchOnMount: readOnMountWhenMarked` removed from `configQuery` |
| me-refetch.test.tsx "back on a tab after bids, the wallet is read once…" | red before the fix (3 reads, not 2); then the `walletAnsweredNow` check replaced by `true` |
| query-client.test.ts "My drops' pages answering write their first page into Home's key…" | red before the fix; then `shareMyDropsFirstPage` not called |
| query-client.test.ts "a next page doesn't…" | the `fetchMore` guard removed |
| live-cards.test.tsx "a drop whose own cache says it ended … gets no slot" | `!endedInCache` removed from the slot's condition |
| live-cards.test.tsx "a card waits while its list is read again … keeps following" | the wait (initial `cleared` true); and the latch (the slot on `listSettled` directly) |
| ended-drop.test.ts "marks both lists at once and reads the shown ones after the random wait" | the delay set to 0 |
| ended-drop.test.ts "once per drop … a list read meanwhile isn't read again" | `stale: true` removed from the refetch |
| my-drops.test.tsx "a silent socket, the row read with its deadline ahead…" (now with `Math.random` pinned) | the spread set to 0 (it first stayed green: the test waited the whole spread; tightened to assert no read at the deadline) |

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
