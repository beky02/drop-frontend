# F57 report: API calls only when needed, across the whole mini-app

## Review brief
- **Lifetimes** (`packages/api/src/query-client.ts`, `queries/*`): the shared default `staleTime` 10 s; every read
  names its own lifetime in its options (the plan's policy table, pinned in `queries.test.ts`). The bell reads `/me` on
  a return past 10 s and every 60 s (not `"always"`); screens take `/me` as fresh for 60 s; My drops lose `"always"`
  (30 s); the ledger's keys sit under the wallet's, so every money write's invalidation reaches it.
- **The server's numbers** (the owner's yes, 3 Dec; `lib/live.tsx`, `features/live/use-bid.ts`, `use-room-user.ts`):
  after a snapshot of a joined drop or the user's own 201, the live store waits ~1 s for the `you` that follows; it
  came → REST only marked stale; it didn't → read. In the room and the waiting room the socket owns the user's state:
  no REST re-read on a return. A refusal or an unknown outcome reads at once, as before. Never patched, never a sum.
- **One refresh per event** (`lib/live.tsx`): no refresh for a drop the user isn't in; the no-`you` read skips a key
  being read or answered within 2.5 s; a joined drop's close marks My drops and `/me`.
- **Writes** (`use-join.ts`, `use-bid.ts`, `use-claim-writes.ts`): the invalidations a lifetime would otherwise hide
  (My drops, `/me`'s onboarding and pendingClaim, the bid log); `/me` after a bid only with `flags.saferPlay`.
- **Screens:** the waiting room and the room don't re-read the drop on a return; You're in, the waiting room and Help
  count only answers read since the page opened (`lib/use-read-here.ts`); Detail follows no final drop (no ticket);
  the rename window reads only while its sheet is open.
- **Where the risk is:** money (a lifetime hiding a write that doesn't invalidate: D6's audit; the `you` standing in
  for the wallet: D13); live (the 1 s wait, the throttle). Outside `owns`: `lib/use-read-here.ts`,
  `test/live-room.tsx`, `features/me/components/handle-sheet.tsx` (plan Files).
- **Decisions:** auto-approved plan D1–D14; the owner's yes (D12). Not done: the 30 s return threshold and `/config`
  for 5 min (open with the owner); You're in's balance from the join's answer (a follow-up).

## Automated gate
| check | command | result |
|---|---|---|
| unit + lint + types + golden + i18n | `pnpm check` | PASS but one flake under load: `topup-sheet.test.tsx` "still PENDING after the polls" (a 5 s find timed out; 29/29 alone, twice) |
| e2e, every static spec (mock build) | `playwright test --project=static` | 987 passed, 2 failed: `me-demo-low-{am,en}` (the test changed the balance after the shell's boot read; fixed in 874f49f by holding every request, as its telebirr state does; `me.spec.ts` 57/57 after) |
| call budget | `playwright test --project=static e2e/api-calls.spec.ts` | 8/8, twice |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 285.53 kB (F54: 284.63 kB) |

## Call budget (AC 4): before (main 9071004) and after, mock build
Before, by journey and endpoint (`API_CALLS_RECORD=1 playwright test --project=static e2e/api-calls.spec.ts`, main's
code with the new spec):

| journey | total | by endpoint |
|---|---|---|
| (a) cold start → Home, signed in | 9 | config 1, drops 2, me 1, me/drops 1, wallet 1, winners 1, auth/telebirr 1, live/ticket 1 |
| (a) cold start → Home, signed out | 4 | config 1, drops 2, winners 1 |
| (b) Home → Drops → Winners → Me → Home | 9 | me 3, me/drops 2, wallet 1, winners 2, live/ticket 1 |
| (c) Detail → join → You're in → waiting room | 20 | config 1, drop 2, drop/me 3, by-code 1, me 4, wallet 6, auth 1, registrations 1, live/ticket 1 |
| (d) the live room, 3 bids | 12 | drop/me 3, me 3, wallet 3, bids 3 |
| (e) hidden 20 s and back, Home | 5 | me 1, me/drops 1, wallet 1, winners 1, live/ticket 1 |
| (e) hidden 20 s and back, live room | 5 | drop/me 2, me 1, wallet 2 |
| (f) the room's socket cut and back | 3 | drop/me 1, wallet 1, live/ticket 1 |
| **all** | **67** | |

After (this branch, the same spec; the budgets are these counts, green twice running):

| journey | before | after | after, by endpoint |
|---|---|---|---|
| (a) cold start → Home, signed in | 9 | 9 | the same reads, once each |
| (a) cold start → Home, signed out | 4 | 4 | config 1, drops 2, winners 1 |
| (b) Home → Drops → Winners → Me → Home | 9 | 2 | winners 1 (G3's own key), live/ticket 1 |
| (c) Detail → join → You're in → waiting room | 20 | 15 | config 1, drop 2, drop/me 2, by-code 1, me 2, wallet 4, auth 1, registrations 1, live/ticket 1 |
| (d) the live room, 3 bids | 12 | 3 | bids 3 |
| (e) hidden 20 s and back, Home | 5 | 3 | me 1, wallet 1, live/ticket 1 |
| (e) hidden 20 s and back, live room | 5 | 0 | — |
| (f) the room's socket cut and back | 3 | 1 | live/ticket 1 |
| **all** | **67** | **37** | **−30 (−45 %)** |

Main's code is over budget in six of the eight journeys (every one but the two cold starts), so the spec fails on it.

## Tests proven
| test | how it went red |
|---|---|
| `query-lifetimes.test.tsx` (4 tests: a return within the lifetime; past 20 s only the stale reads; past 30 s and 60 s; a remount) | main's code (staleTime 0): all four red (`/me`, `/wallet`, `/winners` re-read on a 5 s return and a remount) |
| room-bid "a bid's answer with no you, then a snapshot and a return: … read once" | the snapshot never skipping a key just answered: red; the wallet with no lifetime: red |
| room-bid "a bid doesn't read /me while safer play is off" | `/me` always read after a bid: red |
| room-bid "with safer play on, a bid reads /me again" | `/me` never read after a bid: red |
| room-bid "a bid's answer and its you within ~1 s: … reads neither" | the bid's `you` ignored (always `noYou`): red; the room's REST readers re-reading on a return: red |
| live "a close of a drop the user is in marks their lists…; a lobby's close marks nothing" | every close marking, joined or not: red |
| live "a snapshot of a drop the user isn't in … refetches nothing" | the `isRegistered` check dropped: red |
| help "a cached /me is never quoted…", "the fresh /me read fails while an older one is cached…" (existing, F55) | the plain 10 s lifetime on Help's read (no read since the page opened): both red, which is why `useStaleUntilReadHere` exists |
| wait-room "before the user's REST state answers for this page, a cached pre-join one shows no number (money M1)" (existing) | the plain lifetime on the waiting room's reads: red |
| room-bid SEC1 hand-over tests (existing) | the harness without the app's hand-over rule: red (with lifetimes nothing re-read the previous identity's data) |
| claim "a claim marks /me stale … without reading it here" | the claim's `/me` marking dropped: red |
| `e2e/api-calls.spec.ts` budgets | main's code (the before counts): six of eight journeys over budget |
