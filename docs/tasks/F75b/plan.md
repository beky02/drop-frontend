# F75b plan: API calls at 10,000 players, part 2 (around the drop)

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Start F75b in this worktree with /task F75b auto, after
merging main in"). Branch `task/F75b-around-the-drop` from local main d072c930. No project-lead scope in lane mode.

## Understanding
Every read the mini-app makes around a drop is made by every player, often in the same second. The 4 Dec staging run
read the wallet 4 times in 41 s, My drops twice in 6 s, config at each shared moment, and Home's card took a ticket for a
drop that had ended 50 s before. This task makes Home, the lists, Me and the shell read each thing once per navigation,
reads the private reads (`/me`, `/wallet`, `/me/drops`) only on a user action, a return or a missing number, gives
config a lifetime that fits it, and keeps Home's live cards off the socket for a drop already known to have ended. The
room, the waiting room, the result page and `lib/live.tsx` are F75's (lane A).

## What the run's reads came from (around the rooms)
Read from the code against the timeline (`docs/tasks/F75/staging-run-2026-12-04.txt`):

| time | read | cause | here |
|---|---|---|---|
| 20:09:23 | `me/drops?tab` + `drops?status` | the room's Back had no history: its fallback, My drops (`myDropsPagesQuery` + the live list) | ok (once) |
| 20:09:30.068 | wallet, `me/drops`, me, `drops?status` | Home: the shell's wallet (marked by the bids), Your drops' `myDropsQuery` (**another key for the same first page**), `/me` (marked by the bids), the upcoming list | wallet/me ok; **`me/drops` a repeat** |
| 20:09:30.346 | wallet again | the bell's count moved on that `/me` (`useShellAccount` reads the wallet when it moves), 1 ms after the wallet's own answer | **repeat** |
| 20:09:33 | winners, ticket | Home's strip; Home's live cards | ok |
| 20:09:38 | wallet | Detail's reader: the cards' socket gave the joined A17's snapshot and `you`, which marks the wallet stale (`lib/live.tsx`, `refetchUserState("you")`) even when the balance is the same | **F75's file**: lane A told (below) |
| 20:10:11 | drop/me, config, wallet | the A17 room's mount; config past 5 min | room: F75; config: here |
| 20:19:20 | `me/drops`, lists ×2, **ticket** | Home: My drops marked by the A17's close; both lists past 60 s; a live card for the A17 from the cached live list (the drop's own cache said AWARDED) | **ticket** |
| 20:19:22.565 | wallet | that card's socket: the closed drop's snapshot with no `you` → `refetchSoon` → the wallet read | goes with the ticket |
| config ×4 | | each time a screen mounted past 5 min: the waiting room → room (20:05), the room (20:10), the close (20:18) | **here** |

The 20:14:30 / 20:14:46 bursts happened in the room, with no Home, list or Me reader mounted: lane A's (F75 item 4).

## Doc conflicts and decisions
- **D1 Owns.** Outside the spec's `owns`, with the reason (lane A owns none of them):
  `apps/miniapp/src/shell/use-shell-data.ts` (the bell's wallet re-read is there),
  `apps/miniapp/src/lib/query-client.ts` (the app's QueryCache hook: My drops' two keys share their first page),
  `apps/miniapp/src/features/my-drops/use-overdue.ts` (Home's Your drops' timed re-read of My drops).
- **D2 "Private reads only on a user action, a return or a missing number" (scope 2).** For the readers around the drop
  (the shell, Home, Drops, Me, `useJoined`): a mount reads `/me`, `/wallet`, `/me/drops` only with no answer yet or when
  a write or the server marked it (`isInvalidated`), never because its lifetime ran out on a navigation. A return to the
  app (the return rule: 30 s away) still reads what is past its lifetime. Screens that quote money from an answer read
  since their page opened keep their rule (F57: `useStaleUntilReadHere` in the waiting room, You're in, the result,
  Help): the policy goes on the readers, not into the query options, so theirs is untouched. The wallet page (H1) and
  the top-up keep their own reads.
- **D3 Config's lifetime: 30 min, never read by a screen's mount.** Read at app start (no copy yet), on the server's word
  (`FLAG_OFF`, `CONSENT_REQUIRED` mark it), and on a return to the app once 30 min old. Why: it rarely changes; its
  `max-age=60` is for shared caches; a flag switched off is caught at once by `FLAG_OFF`, consent by `CONSENT_REQUIRED`;
  `minAppBuild` changes with a deploy. A screen's mount is the problem: the room and the result mount in the same second
  for every player (staging: 20:05:00, 20:18:30). Replaces F57b's 5 min ("every 5 minutes ok", the owner, 3 Dec, was a
  ceiling, not a need); sign up's own `staleTime: 0` read stays (the consent version). **This changes F57's derived rule**
  (F57 spec: "only when a screen needs it and the copy is older than 5 minutes … a return to the app doesn't read it by
  itself"): a mount no longer reads it past its lifetime (the shared moments), and a return past 30 min does (a long
  WebView session gets a flag switched on; returns are spread across players). The owner's words stand ("not like
  polling … called when it is necessary"); F75b's scope 3 hands this choice to the plan. Named for the PM to confirm.
- **D4 The bell's wallet re-read** skips a wallet read already on its way or answered within the last 2.5 s: that read is
  this moment's answer (F57's throttle rule, `lib/live.tsx` `answersNow`, the same window). A credit that lands in those
  milliseconds shows on the next action or return (it errs low, as `WALLET_STALE_MS` says; the money also comes by SMS).
- **D5 My drops' two keys.** When My drops' pages (`["myDrops", tab, "pages"]`) answer, their first page is written into
  Home's key (`["myDrops", tab]`, the same request) with the answer's time: the next reader reads nothing. Not the other
  way (it would drop the pages already shown).
- **D6 Home's live cards.** A card follows its drop (a slot, so a ticket and a `sub`) only when (a) the drop's own cache
  doesn't say it has ended (`FINAL_DROP_STATUSES`: an event's facts or a read; final never goes back), and (b) its list
  isn't being read again because it was stale: it waits for the answer (once it follows, a later re-read doesn't stop it:
  no `unsub`/`sub` churn on a return). A card whose drop ended (the socket or the cache) marks the lists stale at once and
  reads them after a random 0–10 s (one per drop): the close is a shared moment. Your drops' timed re-read of My drops
  (a deadline passed while the socket isn't speaking) waits the same random 0–10 s.
- **D7 The `you` that marks the wallet** (row 20:09:38) is in `lib/live.tsx` (F75's). Told lane A (4 Dec): F75b can add
  `writeServerBalance` to `wallet.ts` if F75 wants it (equal balance: nothing; different: written and marked); their
  call. Until then journey (n) keeps the user out of live drops so it measures this task's readers.

## Design
No contract change, no new endpoint, no copy. Query keys unchanged.
- `packages/api/src/query-client.ts`: `readOnMountWhenMarked` (`refetchOnMount`: no data or `isInvalidated`), exported.
- `packages/api/src/queries/config.ts`: `CONFIG_STALE_MS` 30 min, `refetchOnMount: readOnMountWhenMarked`,
  `refetchOnWindowFocus: true` (the return rule).
- `packages/api/src/queries/wallet.ts`: `walletAnsweredNow(state, nowMs)` (D4).
- `packages/api/src/queries/me.ts`: `firstPageFromPages` helper for D5.
- `apps/miniapp/src/lib/query-client.ts`: QueryCache `onSuccess`: My drops' pages → Home's key (D5).
- `apps/miniapp/src/shell/use-shell-data.ts`: wallet reader `readOnMountWhenMarked`; the bell's re-read skips (D4).
- `features/home/home-data.ts`, `features/drops/use-joined.ts`, `features/me/me-screen.tsx`: `readOnMountWhenMarked` on
  `/me`, `/me/drops`, `/wallet` (D2).
- `features/drops/live-clock.tsx` `useFollowedDrop(dropId, { listSettled })`; `features/drops/ended-drop.ts` (new):
  `useEndedInCache(dropId)`, `useListsAgainWhenEnded(dropId, ended)` (D6); `drop-card.tsx`, `home-screen.tsx`,
  `drops-screen.tsx`, `home/your-drops.tsx` pass the list's state; `my-drops/use-overdue.ts` spreads its re-read.
- Money: no amount computed; the readers show the same server answers, read less often (F57's rule held: D2).

## Screens and states
None change (touches_ui: false). No screenshots.

## Files
- `docs/tasks/F75b/{plan,report,spec}.md`.
- `packages/api/src/query-client.ts` (+ test), `queries/config.ts`, `queries/wallet.ts`, `queries/me.ts` (+ tests).
- `apps/miniapp/src/lib/query-client.ts` (+ test) — D1.
- `apps/miniapp/src/shell/use-shell-data.ts` (+ test) — D1.
- `apps/miniapp/src/features/home/{home-data.ts,home-screen.tsx,your-drops.tsx}` (+ tests).
- `apps/miniapp/src/features/drops/{use-joined.ts,live-clock.tsx,drop-card.tsx,drops-screen.tsx,ended-drop.ts}` (+ tests).
- `apps/miniapp/src/features/me/me-screen.tsx`.
- `apps/miniapp/src/features/my-drops/use-overdue.ts` — D1.
- `e2e/api-calls.spec.ts`: journeys (k)–(n).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `e2e/api-calls.spec.ts` (k) leave a room for the lists and come back | each operation ≤ 1 (red on main: wallet ×2, `me/drops` ×2) |
| 1 | (l) Home just after a drop ended | 0 tickets, no `sub` for it (red on main: 1 ticket) |
| 1 | (m) Home → Drops → Home within a minute | no read again |
| 1 | (n) a long session | no private read past the lifetimes without an action or a return (red on main) |
| 1 | unit: shell (bell skip), query-client (pages → key), live cards (ended in cache, stale list), config options | each rule, red then green |
| 2 | money-reviewer; the readers keep showing server answers; F57's read-here screens untouched (D2) | review |
| 3 | `pnpm verify`; the smoke (API, money); `pnpm size` | gate |

## Risks
- Money: a balance shown longer without a re-read (D2, D4): only past answers of the server, corrected by every write,
  mark and return; F57's read-here screens unchanged.
- Live: a card that waits for its list or skips an ended drop shows its frozen or "–:––" clock meanwhile (as signed out).
- Bundle: a few hundred bytes on Home/Drops; checked by size-limit.

## Out of scope
The room, the waiting room, the result, `lib/live.tsx` (F75), My drops' page reading Home's key (follow-up), the bell's
contract, server-side scale (drop-backend).

## Sub-tasks
None.
