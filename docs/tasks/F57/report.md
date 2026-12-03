# F57 report: API calls only when needed, across the whole mini-app

## Review brief
- **Lifetimes** (`packages/api/src/query-client.ts`, `queries/*`): the shared default `staleTime` 10 s; every read
  names its own lifetime in its options (the plan's policy table, pinned in `queries.test.ts`). The bell reads `/me` on
  a return past 10 s and every 60 s (not `"always"`); screens take `/me` as fresh for 60 s; My drops lose `"always"`
  (30 s); the ledger's keys sit under the wallet's, so every money write's invalidation reaches it.
- **The server's numbers** (the owner's yes, 3 Dec; `lib/live.tsx`, `features/live/use-bid.ts`, `use-room-user.ts`):
  after a snapshot of a joined drop or the user's own 201, the live store waits ~1 s for the `you` that follows; it
  came → REST only marked stale (a 201 marks it at once, review M1); it didn't → read. In the room and the waiting room the socket owns the user's state:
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
| smoke, full | `make seed-drop`, `make seed-drop MINUTES=45`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke`, on AC power | first run: 20 passed, F54's step failed (lane A's concurrent smoke filled Home's two "Starting soon" slots), 19 not run; after its fix (25a33a8): **40 passed, none skipped** |
| final | `pnpm verify` under the lock, after merging main 1278f88 (e39cc2f) | PASS: unit miniapp 1,965, root 385; e2e live 100, static 989, dev 2, no flakes; build; size, the largest route 285.62 kB |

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
| room-bid "a screen opened within the you's wait after a 201 reads the wallet…" (review M1) | the 201's stale-mark dropped: red (the chip kept the cached balance, no read) |
| room-bid "a 201 marks My drops' rows and the drop's bid log stale…" | the bid's marks dropped: red |
| room-bid "a bid's answer with no you, then a snapshot and a return…" (rewritten for review Q2: the resync brings no `you`) | the snapshot never skipping a key just answered: red |
| join "a join's 201 refetches the wallet, the drop and the lists…" (+ My drops, `/me`) | the join's My drops invalidation dropped: red |
| live "a close learned from a resync's snapshot … marks the lists too" (review L1) | the snapshot's close check dropped: red |
| live R5 (hand-over: nothing for the next identity) and "expectYou after the user's 201…" (review Q3, L4) | the `you` waits not cleared on a hand-over: both red |
| me-refetch "the header mounting again … reads nothing" (review Q1) | the bell's `refetchOnMount` rule dropped: red |

## Self-review
- **Server is right:** nothing shows a balance, spent, bids or joined before the server says so. After a 201 the
  room shows the `you` (the server's numbers); without one in ~1 s REST is read. Nothing is patched or summed.
- **Money:** integer santim untouched; no new arithmetic on money; the wallet's lifetime is the spec's 10 s.
- **Clock:** no clock code changed; `YOU_WAIT_MS` is a wait for a message, not a countdown.
- **Idempotency:** unchanged (keys, retries).
- **New values:** each lifetime constant is read only by its own query's options (and the read-here hook).
- **Async tests:** the new tests wait for the reads they count (`run(...)` past each wait), and each was red first.
- **Static export, boundaries, privacy, copy:** no change.
- **Docs:** the plan's Files list and AC rows match the code (review S3 fixed).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | the plan's refresh policy (one row per read); `queries.test.ts` "each read's lifetime, in its own options" (40/40) |
| 2 | done | `query-lifetimes.test.tsx` (4), room-bid "one refresh per event (F57 AC 2)" (6), live.test's F57 tests; each red first (Tests proven) |
| 3 | done | the existing money and live tests green; money-reviewer's BLOCKER (M1) fixed with a red-proven test; live-clock PASS |
| 4 | done | `e2e/api-calls.spec.ts` 8/8; before/after per journey and endpoint above: 67 → 37 calls |
| 5 | done | the final `pnpm verify` green (gate); no BLOCKER or MAJOR open (M1 fixed) |
| 6 | done | the full smoke on drop-backend, on AC power: **40 passed, none skipped** (after F54's step looked for its card on the Drops tab: a first run failed there because another lane's concurrent smoke filled Home's two "Starting soon" slots) |

## Review findings
Panel: spec PASS, contract-keeper PASS, live-clock PASS, quality PASS, money FAIL (M1).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 / M3 | money | BLOCKER | After a 201 nothing was marked stale until the 1 s wait ended, and then only marked: a screen opened inside that second (Home's header chip) kept the pre-bid balance | fixed: the 201 marks the drop's `/me` and the wallet stale at once, so the next screen reads them; test red without it |
| L1 | live-clock | MINOR | A close learned from a resync's snapshot never marked My drops or `/me` | fixed: the snapshot's closed statuses mark them, once per drop with the event; test red without it |
| Q1 | quality | MINOR | The bell's header mounts again on every return to a tab, and its 10 s lifetime re-read `/me` | fixed: its `refetchOnMount` reads only a `/me` marked stale; test red without it |
| Q2 | quality | MINOR | The one-refresh test's resync brought a `you`, so it never reached the skip it claimed | fixed: the resync's reply has no `you`; red with the skip broken |
| Q3 / L4 | quality, live-clock | MINOR | No test of a hand-over dropping a pending `you` wait, nor of `expectYou`'s cases | fixed: R5 asserts nothing for the next identity; an `expectYou` test (came, older, hand-over); both red without the clear |
| Q4 | quality | MINOR | e2e (d): the mock's bid seq drifted below the socket's, so bids 6 and 7 never waited | fixed: Meron's bid goes in the mock's feed too |
| Q5 | quality | MINOR | Budgets with no slack against real time; `settle` returned silently at its limit | fixed: `settle` throws; reads that fall due by elapsed time are allowed explicitly (`due`); the bid's messages pushed as soon as its 201 is out |
| Q6 | quality | MINOR | The socket-owned reads still re-read on a browser `online` | fixed: one `SOCKET_OWNED_READ` (no focus, no reconnect refetch) on the room's and waiting room's reads |
| Q8 | quality | MINOR | Two lifetime constants sat between a function and its doc comment | fixed |
| S1 | spec | MINOR | The new marks (the `you` branch, the join's, the bid's) had no test | fixed: a `you` unit test; join and room-bid assertions; each red without its mark |
| S2 / S3 | spec | MINOR | No Self-review; the plan's Files list and table off | fixed (above; the plan) |
| S4 | spec | MINOR | You're in's balance from the join's answer is deferred | follow-up (below) |
| C1 | contract-keeper | MINOR | The bell reads on a return only past 10 s; the contract says "refetch on focus and every 60 s" | kept (plan D2): the 60 s poll stays, a copy under 10 s old is what a focus read brings; for the owner or a contract rewording (below) |
| C2 / M2 | contract-keeper, money | MINOR | Phase 2: in the room and the waiting room a top-up credit after the order's polls, and `topupRoomSantim`, aren't re-read on a return | follow-up (phase 2, `flags.topup` off today) |
| C4 | contract-keeper | MINOR | An admin's move re-sorts My drops' active tab and marks nothing (up to 30 s old) | follow-up (the contract allows it) |
| L2 | live-clock | MINOR | Before F57 too: the room prefers a held `you` over a newer REST answer, so a lost own-bid `you` can unlock the bar on the old bid number (a 409 refuses the tap) | follow-up |
| L3 | live-clock | MINOR | The REST fallback after a 201 starts at +1 s, leaving ~2 s of the 3 s settle for its answer on 3G | follow-up (a refused tap is the worst case) |
| Q7 | quality | MINOR | The no-`you` read treats a read still in flight as this snapshot's answer | rejected: the spec allows skipping a key fetched within a short window (D5), the `you` after the snapshot is the server's state, and the trailing call reads the latest |

Notes: C3 (the seq rules match the contract), C5 (the keys hold every input), Q9 (three "answered here" helpers: fold
into one later), Q10 (the read-here hook is right on TanStack 5.108), L5 (one extra read when a cancel lands inside a
bid's wait), L6 (Detail of a final drop uses the phone's clock; nothing there counts down). C6: drop-backend is at
0.13.34; the sync is F59's.

## Gaps
- Flaky under load, not F57's: `topup-sheet.test.tsx` "still PENDING after the polls" timed out once in the full
  `pnpm check` (29/29 alone, twice).
- In e2e (d) a tap the same instant the outbid line drew sent nothing in two early runs; with a person's 0.5 s it
  always sends. Not diagnosed (it may be the test's click landing on a re-rendering button): for the QA pass.
- Two smoke runs ran against the shared drop-backend at once (lane A's and this one), which is what failed F54's
  step the first time; the smoke has no lock like the final verify's.
- Not re-reviewed: every fix after the panel. M1's (the 201 marks the user's state stale at once) is red-proven; the
  others, each red-proven too, are L1 (a resync's close marks the lists), Q1 (the bell's `refetchOnMount`), Q2 and
  Q3/L4 (tests), Q4/Q5 (the budget spec's seq, `settle`, `due` allowances), Q6 (`SOCKET_OWNED_READ`: no reconnect
  refetch), Q8 (comment placement), S1 (mark assertions), and the smoke's F54 step (its card on the Drops tab).

## Contract requests
- [024: the bell on return, and token-less shared public reads](../../contract-requests/024-bell-on-return-and-shared-public-reads.md)
  (drop-backend B31, proposed): until it is synced the bell keeps its 60 s poll (the contract asks for it), on the one
  shared `/me` key.

## House rule changed (for the owner, through the PM)
- `frontend-patterns` (`.claude/skills/`) still says "invalidate, never patch the cache". The owner's yes (3 Dec)
  lets the server's numbers already on the phone (the bid's and join's answers, the socket's `you`) stand in for a
  re-read. F57 patches nothing either way: it marks the reads stale and lets the screens that follow the drop show the
  `you`. Not edited (`.claude/` asks the owner first).

## Follow-ups (for the PM)
- **F57b** (the PM, 3 Dec: the owner's stance): `/me` and `/wallet` 5 min, the 30 s return threshold, a PATCH's answer
  standing in for `/me`, by-code seeding `/drops/{id}`, a join in ≤ 2 calls, the stance's bolder lifetimes, and
  `/config` read only when needed and older than 5 min (no read on a return). The claim poll stays until the owner
  answers (06-acceptance §5).
- Token-less public reads with "joined" from `/me/drops` (request 024's second half): the contract already allows
  anonymous reads.
- You're in's "Balance now" from the join's own answer (`balanceAfterSantim`), the owner's yes for the join: today it
  reads `/wallet` once on opening (its D2), one read per join (journey c: wallet 4).
- The open owner calls in `api-policy.md` §5: the 30 s return threshold, and `/config` for 5 minutes.
- Phase 2 (C2/M2): re-read the wallet in the room and the waiting room on a return while `flags.topup` is on, or when
  the room enters its top-up state.
- My drops after an admin's move (C4); the room preferring REST over an older `you` (L2); the settle window after a
  lost `you` (L3); one "answered here" helper (Q9).
- The bell vs the contract's "refetch on focus" (C1): the owner's call, or a rewording for drop-backend.
- A lock for smoke runs against the shared drop-backend, like the final verify's.
