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
**Re-planned on 5 Dec 2026** after main's board widened this spec (the PM's architecture review,
`docs/tasks/F75/architecture-review.md`, and its cache classes of 5 Dec; merged into this branch at 80c69ec6). The review
is binding here; where it differs from the first plan, it wins.
- **D1 Owns.** The widened `owns` now covers `features/drop`, `features/join`, `features/my-drops` and `shell/`. Outside
  it: `apps/miniapp/src/lib/query-client.ts` (the app's query cache: the money-notice rule must hold on the inbox's own
  page, which has no header; review Q1). Lane A owns none of it.
- **D2 Private reads around the drop** (`/wallet`, `/me/drops`): the header, Home, Drops (`useJoined`) and Me read them
  on mount only without an answer or once marked (`readOnMountWhenMarked`), never because a lifetime ran out on a
  navigation; a return still reads the wallet past its 5 min. F57's read-here screens (waiting room, You're in, result,
  Help) keep their rule: the policy is on the readers.
- **D3 Config: once per app open** (the review's class, R8): `staleTime: Infinity`, no return read; re-read only when a
  server answer marks it (`FLAG_OFF`, `CONSENT_REQUIRED`). Supersedes F57's 5 min (and the first plan's 30 min).
- **D4 `/me`: once a session** (R8): `staleTime: Infinity`; the player's own writes mark it; the bell reads it on a
  return (30 s away) once 10 s old, **after a random wait under 10 s** (`BELL_RETURN_SPREAD_MS`, the shell's own focus
  listener; TanStack's focus refetch is off for it): a "drop starting" SMS brings everyone back together.
- **D5 The bell re-reads the wallet only for money notices** (R6): a moved count marks the inbox only. An inbox answer
  that brings an unread money notice (DROP_CANCELLED, DEMO_CREDIT; a postpone moves no money) reads the wallet once per
  notice per app open (the app's QueryCache `onSuccess`, lib/query-client.ts: it holds on the inbox's own page). A credit
  the inbox hasn't been read for shows on the wallet screen, the player's own action, a return past 5 min, or by SMS (it
  errs low). **For the PM to confirm** (money review M2): AC 2's "read since its page opened" read as F57's read-here
  screens only.
- **D6 My drops' two keys** (the review's "one key, not two"): kept as two keys with **one read**: the pages' first page
  is written into Home's key from the pages' own `queryFn` (`client.setQueryData`). A single key would make Home refetch
  every page My drops loaded. **Accepted by the PM (5 Dec 2026):** two keys with one read; the budget proves the one read.
- **D7 No REST read to confirm an end** (R5): Home's and Drops' cards and My drops' live-join row read no list on an end
  and **leave at once** (the event, an ended status or the drop's own cache; latched: a drop never un-ends), marking the
  lists for their next reader (review S1/Q2/L2); Your drops' row says "result coming" (review L1); My drops' live card
  marks My drops (the live store reads it for the user's own drops);
  Detail and You're in don't re-read the drop or drop/me for an end (the `end` event or an ended status); a start, a
  pause or a move still re-reads while the drop's read disagrees (until F75's writer writes those facts). The event's
  facts reach the drop and list rows through F75's writer (lane A told).
- **D8 Home's cards: no ticket for an ended drop** (scope 4): no slot while the drop's own cache says it ended
  (`useEndedInCache`, passed in by the card) or while its list is read again because it was out of date (once followed,
  a re-read doesn't stop it).
- **D9 The writer is F75's** (R4.1, "F75b calls it rather than building a second one"): F75b adds no balance writer;
  join's `writeJoinAnswer` (balance written, wallet marked) stays until F75's writer lands (follow-up).
- **D10 Your drops' timed re-read** (a LIVE row's deadline passed while its socket isn't speaking, F30d): spread over a
  random 0–10 s; it is the row's missing number, not a lifetime.
- **Not here:** the three "read here" copies (wait-screen is F75's; agree with lane A: follow-up), the Me smart button's
  My drops re-read when its drop ends (not in R5's list; it waits on F75's writer patching My drops rows: follow-up),
  the socket's lifetime and Home's cards' hide rule (F76).

## Handed to lane A (F75), 4–5 Dec 2026
- A `you` marks the wallet stale even when the balance is unchanged (`lib/live.tsx` `refetchUserState("you")`): the
  next screen with a wallet reader reads it; F75's single writer should write the number instead.
- List rows: the end's facts aren't written into the drop lists or My drops rows (only into `drop(id)` when cached);
  F75b hides the card locally meanwhile (D7).
- F75b's withdrawn `writeServerBalance` offer: F75 owns the only writer; join's `writeJoinAnswer` switches to it later.

## Design
No contract change, no new endpoint, no copy. Query keys unchanged.
- `packages/api`: `readOnMountWhenMarked` (query-client.ts); `CONFIG_STALE_MS = Infinity`, no focus read (config.ts);
  `ME_STALE_MS = Infinity`, `BELL_RETURN_SPREAD_MS`, the bell's TanStack focus refetch off, My drops' first page shared
  (me.ts).
- `shell/use-shell-data.ts`: the wallet reader's mount policy; the count marks only the inbox; money notices read the
  wallet (`useMoneyNotices`); the bell's jittered return read (`useBellOnReturn`).
- `features/home` (home-data, home-screen, your-drops), `features/drops` (use-joined, live-clock, drop-card,
  drops-screen, ended-drop), `features/me/me-screen.tsx`: D2, D8.
- `lib/query-client.ts`: the money-notice rule (D5).
- `features/drop/drop-detail.tsx`, `features/join/joined-screen.tsx`, `features/my-drops/my-drops-screen.tsx`: D7;
  `features/my-drops/use-overdue.ts`: D10.

## Screens and states
None change (touches_ui: false). No screenshots.

## Files
- `docs/tasks/F75b/{plan,report,spec}.md`.
- `packages/api/src/{query-client.ts,index.ts,queries.test.ts}`, `queries/{config,me,wallet}.ts` (+ config, me tests).
- `apps/miniapp/src/shell/use-shell-data.ts`; tests in `features/notifications/me-refetch.test.tsx`,
  `lib/query-lifetimes.test.tsx`, `config/use-config.test.tsx`.
- `apps/miniapp/src/features/home/{home-data.ts,home-screen.tsx,your-drops.tsx}`.
- `apps/miniapp/src/lib/query-client.ts` (+ test): the money-notice rule (D1, D5).
- `apps/miniapp/src/features/drops/{use-joined.ts,live-clock.tsx,drop-card.tsx,drops-screen.tsx,ended-drop.ts,ended-statuses.ts}`
  (+ `ended-drop.test.ts`, `live-cards.test.tsx`, `drops-screen.test.tsx`).
- `apps/miniapp/src/features/me/me-screen.tsx`.
- `apps/miniapp/src/features/drop/drop-detail.tsx` (+ test), `features/join/joined-screen.tsx` (+ test),
  `features/my-drops/{my-drops-screen.tsx,use-overdue.ts}` (+ `my-drops.test.tsx`).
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
