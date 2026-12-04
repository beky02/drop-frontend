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
