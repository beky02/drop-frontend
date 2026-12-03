# F57 plan: API calls only when needed, across the whole mini-app

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "The owner says "Yes, start F57". Run `/task F57 auto`").
**Revised mid-task** (main 4502bd2, the spec's "Decided"): the owner's yes on 3 Dec, "use those numbers" — the bid's
answer and the socket's `you` stand in for re-reading `/wallet` and `/drops/{id}/me` (D5, D12, D13); the PM's
`api-policy.md` weighed (D14).
Branch `task/F57-calls-when-needed` from local main d5e5709, then main 9071004 (the PM's audit, `api-audit.md`). Scoped
by the PM's message, the spec, the 2 Dec trace and the 3 Dec audit (no project-lead scope: in lane mode the PM keeps
the board). Lane A's F58 owns `drop-detail.tsx` and `joined-screen.tsx`: their query options wait until F58 merges
(the PM), then main is merged and they are done here (D9).

## Understanding
Every read in the mini-app runs on TanStack's defaults: `staleTime` 0, so each mount, each return to the app and each
reconnect reads again whatever is on screen, and refreshes stack (a bid, a snapshot and a return each read `/wallet`).
The goal is that a read goes to the server only when its answer may have changed: no data yet or past its lifetime,
the app's own write changed it (invalidated once, after the server's answer), the server said so (a live snapshot or
end), the contract asks for it (the bell), or a known wait (the result's and the claim's polls). Each read gets a
lifetime in its own query options from the table below; writes invalidate everything they change, because a lifetime
now hides what `staleTime` 0 used to cover; the live store's snapshot refresh skips a read that is already on its way
or just answered. An e2e call budget per journey pins the result.

## Doc conflicts and decisions
- **D1 Shared default** (`queryClientConfig`): `staleTime` 10 s (`DEFAULT_STALE_MS`) for any read without its own row,
  with TanStack's focus, mount and reconnect refetches left on: they now respect each read's lifetime. Every read in
  the table still names its lifetime in its own options (AC 1), so the default is a floor, not the policy.
- **D2 `/me` and the bell.** The contract (`GET /me/notifications`): "refetch on focus and every 60 s". The bell is
  the one reader that polls (the shell's observer, `meBellRefetch`): every 60 s, and on a return when its copy is
  older than 10 s (`ME_FOCUS_STALE_MS`) — not `"always"`: a copy under 10 s old is the answer a focus read would bring
  (AC 2: a return within the lifetime reads nothing). Every other reader (`meQuery`) takes `/me` as fresh for 60 s
  (`ME_STALE_MS`, the bell's own cadence): a screen change no longer reads `/me` (the audit: nearly every page). The
  shell's `staleTime: Infinity` override goes (the bell's 10 s rules its observer). Writes that change `/me`
  invalidate it (D6).
- **D3 Me's second `/me`** (audit 2): `handle-sheet.tsx`'s rename-window read (`["me","rename-window"]`, needed for
  `X-Server-Time`) is mounted while the sheet is shut. It reads only while the sheet is open (`enabled: open`). That
  file is outside `owns` (`features/me/components/`): a one-line change, named here for the PM.
- **D4 `/drops/{id}` in the waiting room and the live room** (spec 6): not read again on a return
  (`refetchOnWindowFocus: false` in both screens): the socket holds the drop there, and the room's lobby ladder and
  the waiting room's own invalidations read it when they need it. Its 30 s lifetime stays elsewhere.
- **D5 One refresh per event** (spec 3), in `lib/live.tsx`:
  - a snapshot of a drop the user isn't in (`isRegistered: false`, an ended drop's public snapshot on a card) refreshes
    nothing (audit 7);
  - a snapshot of a joined drop waits `YOU_WAIT_MS` (1 s) for the `you` that follows it (the contract sends one right
    after each snapshot): it came → REST is only marked stale (`refetchType: "none"`), for the next screen that reads
    it; it didn't → the throttled read as before, which skips a key already on its way or answered within
    `REFETCH_EVERY_MS` (2.5 s): that read is this moment's answer;
  - the throttle's trailing call (a later snapshot inside the window) always reads: the state after the burst;
  - a cancel or postpone (money moved) always reads, cancelling an older read as today, and also invalidates My drops
    (the drop changes tab); a pending wait for a `you` then reads nothing more;
  - a close of a drop the user is in invalidates My drops and marks `/me` (a win's `pendingClaim`), no money read.
  - The app's own writes keep `invalidateQueries`' default (`cancelRefetch: true`) when they read: a read that left
    before the server's answer may predate it (rule 2).
- **D6 Writes invalidate everything they change** (a lifetime now hides a missing invalidation that `staleTime` 0
  covered). Found missing, added:
  - join: My drops (`["myDrops"]`, both tabs: Home's strip, Me, My drops) and `/me` (`onboarding.dropJoined`, review
    Q4's reason Home read `/me` on each visit), marked stale without reading it now (`refetchType: "none"`: the shell's
    bell reader would read it at once for nothing a join screen shows); after a ticked send `/me` is read as today;
  - bid: My drops (`mine.bidsUsed`, `spentSantim`, `isLeader`) and the drop's bid log, marked (not on screen in the
    room); `/me` read only with `flags.saferPlay` (spec 4), otherwise marked stale (`refetchType: "none"`); the user's
    state and the wallet per D13;
  - a claim write: `/me` marked (`pendingClaim`, Me's prize button);
  - the ledger (`/wallet/ledger`): its key moves under `["wallet", …]`, so every write and live end that invalidates
    the wallet invalidates the ledger too (H1's Recent and H2), with no new call unless it is on screen.
- **D7 `"always"` and the contract's list rules.** `myDrops*` lose `refetchOnWindowFocus: "always"`: the contract
  (0.13.24) says "reload the tab from the first page when you need it exact", not on every focus; past its 30 s
  lifetime a return reads it again from the first page (an infinite query's refetch starts there), and every write
  that changes it invalidates it (D6).
- **D8 Kept as they are:** `/config` 60 s (the contract's `max-age=60`; the spec's "minutes" would outlive it) and A3's
  explicit fresh read; the drop lists and `/drops/{id}` 30 s; the result's and the claim's polls; by-code and the
  daily root once; Practice, Fairness and How it works (no calls); Me's and Wallet's two drop lists (they price the
  cheapest open entry, Me's review M3: shared with Home, now cache hits); the room's lobby ladder; the live client's
  reconnect rules (out of scope).
- **D9 Detail and You're in** (F58's files, merged into this branch at b73f278): Detail of a drop in a final status
  follows no live drop (no ticket, audit 4). You're in, the waiting room and Help each quote only an answer read since
  the page opened (You're in's D2, money M1, F55). `refetchOnMount: "always"` doesn't cover a reader whose `enabled`
  turns on after mount (TanStack checks staleness then), so those readers take `useStaleUntilReadHere(lifetime)`
  (`lib/use-read-here.ts`): stale until an answer comes after the page opened, then the read's own lifetime.
- **D10 Same endpoint, two keys** (audit 6): Home's winners and the Winners tab, Home's strip and My drops keep their
  own keys, each with the lifetime (60 s, 30 s), so a visit within it reads nothing. One shared first page would save
  one call per visit; not worth a new cache seam here.
- **D11 `/winners` ×3 on a signed-out cold start** (audit 3): the session gate remounts the tree as the session
  settles (`Fragment key={identity}`); public reads survive the hand-over (`spectatorRoots`), so with a lifetime the
  remounts reuse the first answer. The cold-start journey proves it.
- **D12 The owner's yes** (3 Dec, the spec's "Decided"): the server's numbers already on the phone stand in for a
  re-read: the bid's answer and the socket's `you` (`balanceSantim`, `bidsUsed`, `spentSantim`, `nextFeeSantim`,
  `isLeader`). Never a local sum. Re-read only without them: an unknown outcome or a refusal, or a `you` that didn't
  come within ~1 s.
- **D13 After a bid:** the 201 carries `seq`; the live store waits `YOU_WAIT_MS` for a `you` at that `seq` or later
  (`expectYou`): it came → the user's state and wallet are only marked stale (the room shows the `you`'s numbers, as it
  already prefers them); it didn't → read them. A refusal or an unknown outcome reads them at once, as before. While the
  room or the waiting room follows the drop, the socket owns the user's state there (the PM's rule 1): their REST
  readers of `/drops/{id}/me` and `/wallet` don't re-read on a return (`refetchOnWindowFocus: false`); the live store
  reads them when no `you` comes. Not patched into the cache: the wallet's other fields (`topupRoomSantim`, today's
  spend) would then disagree with its balance; the next screen outside the room reads it once.
- **D14 The PM's `api-policy.md`**, weighed: rules 1, 2, 4, 6, 7 taken (above). Not taken, each the owner's or a
  follow-up: the 30 s return threshold and `/config` for 5 min (open with the owner, the spec says; `/config` keeps the
  contract's 60 s); its longer lifetimes (wallet 30 s, lists 60 s, winners 5 min: the spec's starting points kept,
  ~10 s and 30–60 s); one key per endpoint (D10); You're in's balance from the join's `balanceAfterSantim` (its D2 reads
  the wallet once on opening: one read per join, a follow-up, below).
- **D15 The owner's stance** (main b3a4a5a, landed after the panel and the smoke: "don't overload our backend… be very
  brave"): target budgets and bolder lifetimes (`/me` and `/wallet` 5 min, a 30 s return threshold, a `PATCH`'s answer
  standing in for `/me`, by-code seeding the drop, a join in ≤ 2 calls, no claim poll). Not in this branch yet: asked
  the PM whether it is F57's or a follow-up's. The claim poll's removal conflicts with 06-acceptance §5 (H6 asks again
  every 30 s, F36), and the bell's poll with the contract (request 024 asks drop-backend to change it).
- No contract change, no new copy, nothing a user sees.

## Refresh policy (AC 1): one row per read
Lifetime = the read's `staleTime`, in its own query options. "Return" = TanStack's focus refetch (a `visibilitychange`
to visible), which reads only past the lifetime.

| read | key | what changes it | how the app learns | lifetime | on a return | change |
|---|---|---|---|---|---|---|
| `GET /config` | `config` | ops (flags, rules) | time (`max-age=60`) | 60 s | past 60 s | kept |
| `GET /me` (screens) | `me` | the user's writes (prefs, locale, handle, limits, consent, SMS, read marks, join's onboarding); bids (today's spend); the server (unread count, a break's end) | invalidation after each write (D6); the bell | 60 s `ME_STALE_MS` | the bell's reader decides | was 0 |
| `GET /me` (the bell, shell) | `me` | as above; new notices | every 60 s + on a return | 10 s `ME_FOCUS_STALE_MS` | past 10 s | was `"always"` + `Infinity` |
| `GET /me` (rename window) | `me`,`rename-window` | the server's clock, a rename | read while the sheet is open | 10 s (default) | sheet open only | `enabled: open` (D3) |
| `GET /me/drops` (Home strip, Me) | `myDrops`,tab | join, bid, end, cancel | invalidation (D6), lifetime | 30 s `MY_DROPS_STALE_MS` | past 30 s | was 0 + `"always"` |
| `GET /me/drops` pages (My drops) | `myDrops`,tab,`pages` | as above | as above | 30 s | past 30 s, from page 1 | was 0 + `"always"` |
| `GET /me/notifications` pages | `notifications`,tab | new notices; read marks | mark-read invalidates; lifetime | 10 s (default, explicit) | past 10 s | explicit |
| `GET /wallet` | `wallet` | join, bid, top-up, refund, demo credit | invalidation; live end; in a followed drop the socket's `you` (D13) | 10 s `WALLET_STALE_MS` | past 10 s; never in the room or waiting room (the socket owns it) | was 0 |
| `GET /wallet/ledger` pages | `wallet`,`ledger`,group,q | the same money moves | the wallet's invalidations (prefix, D6) | 30 s `LEDGER_STALE_MS` | past 30 s | was 0, key moved |
| `GET /drops?status=` | `drops`,tab,signedIn | a drop starts, ends, a join (`isRegistered`) | join invalidates; a card's end; lifetime | 30 s | past 30 s | kept |
| `GET /drops/{id}` | `drop`,id,signedIn | status, joins | join invalidates; the socket in the waiting room and room | 30 s | past 30 s; never in the waiting room or room (D4) | per screen |
| `GET /drops/{id}/me` | `drop`,id,`me` | join, bid, live | invalidation; the socket's `you` (D5, D13); read without one | 10 s `DROP_ME_STALE_MS` | past 10 s; never in the room or waiting room | was 0 |
| `GET /drops/{id}/result` | `result`,id,signedIn | the close, refunds | the result's poll until final | 30 s | past 30 s | kept |
| `GET /drops/by-code/{code}` | `drop-code`,code | never | — | ∞ | never | kept |
| `GET /drops/{id}/bids` pages (bid log) | `bidPages`,id,signedIn | bids while live | lifetime; the user's bid marks it (D6) | 10 s (default, explicit) | past 10 s | explicit |
| `GET /drops/{id}/bids?limit=` (result) | `latestBids`,id | never (ended) | — | ∞ | never | kept |
| `GET /winners` (Home) | `winners`,q | a drop is won | lifetime | 60 s `WINNERS_STALE_MS` | past 60 s | was 0 |
| `GET /winners` pages (G3) | `winnersPages`,q | as above | lifetime | 60 s | past 60 s | was 0 |
| `GET /awards/{id}` | `award`,id | the call desk, the user's claim writes | the claim's poll; writes invalidate | 30 s `AWARD_STALE_MS` | past 30 s | was 0 |
| `GET /public/hash/daily/{date}` | `dailyRoot`,date | never once published | — | ∞ once loaded | never | kept |
| `GET /handles/check` | `handleCheck` | others take names | lifetime | 30 s | — | kept |
| `GET /handles/suggest` | (a fetch on tap, sign-up) | — | the tap | — | — | kept |
| `GET /wallet/topups/{orderId}` | (a fetch) | the payment | the order's poll (phase 2, hidden) | — | — | kept |
| `GET /drops/{id}/share` | (a fetch on tap) | — | the tap | — | — | kept |
| `POST /live/ticket` | (the live client) | per socket | a socket per page that follows a live drop | — | 30 s hidden closes it (client) | Detail of a final drop follows none (D9) |

## Design
- `packages/api/src/query-client.ts`: `DEFAULT_STALE_MS` in the shared defaults.
- `packages/api/src/queries/*`: each lifetime as a named constant in its area's file and in its read's options;
  `meBellRefetch` = `{ staleTime: ME_FOCUS_STALE_MS, refetchOnWindowFocus: true, refetchInterval: ME_REFETCH_MS }`;
  the ledger keys under `wallet`; a `myDropsRoot` key (`["myDrops"]`) for the writes.
- `apps/miniapp/src/lib/live.tsx`: `refetch(dropId, why)` with `why` = `"snapshot" | "latest" | "ended"` (D5);
  `refetchUserState` reads the query cache's state to skip a read on its way or answered within the window.
- Writes: `use-join.ts` and `use-bid.ts` (D6, spec 4: `useConfig(api).flags.saferPlay`).
- Screens: `wait-screen.tsx` and `room-screen.tsx` (`refetchOnWindowFocus: false` on the drop's read); the shell drops
  its override; `handle-sheet.tsx` (D3); after F58: `joined-screen.tsx`, `drop-detail.tsx` (D9).
- No MSW, contract, i18n or UI change.

## Call budget (spec 5, AC 4): `e2e/api-calls.spec.ts`
Mock build (`--project=static`), the fake live server for the socket. Each journey counts the browser mock's log
(`window.__dropMocks.log`, one row per request, by `op`) from its start, after the page settles (no request for 1.5 s),
and fails above its budget per endpoint and in total. Hidden and visible as the live client and TanStack read them
(`document.visibilityState` and its event, as `connection-room.spec.ts` does).
- (a) cold start → Home (signed in, and signed out);
- (b) Home → Drops → Winners → Me → Home by the tab bar;
- (c) Detail of an upcoming drop → join → You're in → waiting room;
- (d) the live room, 3 bids answered;
- (e) hidden 20 s and back: on Home, in the live room;
- (f) the room's socket cut by the server, then back (the fake server's close).

The counts on main (before) and after, per journey and endpoint, go in report.md with the total cut. The budgets are
the after counts (no slack beyond what a journey's own timing can vary).

## Screens and states
None: nothing a user sees changes (`touches_ui: false`). The existing screens' e2e specs must stay green.

## Files
- `packages/api/src/query-client.ts`: the shared default.
- `packages/api/src/queries/{me,wallet,join,bids,winners,awards,notifications}.ts`: lifetimes, the bell, the ledger
  key, `myDropsRoot`, `bidPagesAll` (`config.ts` and `drops.ts` unchanged: D8 keeps their lifetimes);
  `packages/api/src/index.ts` (exports `DEFAULT_STALE_MS`); `queries.test.ts`: the lifetimes and the key rows.
- `apps/miniapp/src/lib/live.tsx` (+ `live.test.tsx`): D5.
- `apps/miniapp/src/shell/use-shell-data.ts`: the bell's own lifetime, no override.
- `apps/miniapp/src/features/join/use-join.ts`, `features/live/use-bid.ts` (+ their tests): D6.
- `apps/miniapp/src/features/wait/wait-screen.tsx`, `features/live/room-screen.tsx`: D4.
- **Outside `owns`:** `apps/miniapp/src/features/me/components/handle-sheet.tsx` (D3, one line); co-located tests that
  pin the old behaviour (`me-refetch.test.tsx`, `my-drops.test.tsx`, `room-bid.test.tsx`, `locale.test.tsx`,
  `queries.test.ts` and any the change turns red), each updated to the new rule with the reason.
- After F58 merged: `features/join/joined-screen.tsx`, `features/drop/drop-detail.tsx` (D9).
- `features/live/use-room-user.ts`, `features/claim/use-claim-writes.ts`, `features/help/use-report-drop.ts` (owned
  `use-*.ts`): D13, D6, D9.
- **Outside `owns`:** `apps/miniapp/src/lib/use-read-here.ts` (new, D9's lifetime that counts only answers read here);
  `apps/miniapp/src/test/live-room.tsx` (the test harness now wires the app's hand-over rule, as Providers does: with
  lifetimes a remount no longer re-reads the previous identity's data on its own); `features/drop/drop-detail.tsx`
  (not a `*-screen.tsx`: which drops Detail follows, D9; F58's file, merged first); `e2e/me.spec.ts` (the demo-low
  screen holds every request: the shell reads the wallet at boot) and `e2e/live-backend.smoke.ts` (F54's step finds
  its moved card on the Drops tab: Home shows only the soonest few, and another run's drops filled them).
- New tests: `lib/query-lifetimes.test.tsx`; additions in `lib/live.test.tsx`, `features/live/room-bid.test.tsx`,
  `features/claim/claim.test.tsx`, `features/join/join.test.tsx`, `features/notifications/me-refetch.test.tsx`.
- `e2e/api-calls.spec.ts` (new).
- `docs/tasks/F57/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | the policy table above; each lifetime in its read's options, pinned by `queries.test.ts` / the area tests ("each read's lifetime") |
| 2 | `lib/query-lifetimes.test.tsx` (new): "a return within the lifetime reads nothing", "past it, only the stale reads…", "past 30 s the drop lists too; past 60 s…", "a screen mounted again within the lifetime…"; `room-bid.test.tsx` "one refresh per event (F57 AC 2)": "a bid's answer with no you, then a snapshot and a return: … read once", "a bid's answer and its you within ~1 s: … reads neither", "a bid doesn't read /me while safer play is off", "with safer play on, a bid reads /me again"; `lib/live.test.tsx`: "one refresh per event…", "the you that follows a snapshot within ~1 s stands in for the read…", "a snapshot of a drop the user isn't in…", "a close of a drop the user is in…". Each seen red first (report: Tests proven) |
| 3 | the existing money and live tests green (join, bid, top-up, preferences, room, waiting room); D5/D6 reviewed by money and live-clock |
| 4 | `e2e/api-calls.spec.ts` journeys (a)–(f) under budget; before/after counts in report.md |
| 5 | `pnpm verify` under the lock; the panel: quality, spec, money, live-clock, contract-keeper |
| 6 | the real-backend smoke, full run (on AC power, `DROP_PORT_BASE=4173`) |

## Risks
- **Money (rule 2):** a lifetime hides a write that doesn't invalidate. Covered by D6's audit of every write and by
  each money test still reading the server's next answer; the wallet's lifetime is the spec's 10 s; writes still
  cancel an older read.
- **Live:** the `you` after a snapshot or a bid is the server's state; without one within 1 s REST is read, so a lost
  `you` costs a second, never a wrong number (the bar stays locked for the 201's 3 s settle meanwhile). The trailing
  and ended refreshes always read. The room's lobby ladder reads `/drops/{id}` itself.
- **The bell:** a notice can show up to 60 s late, as today; on a return within 10 s of a read it waits for the poll.
- **Tests that leaned on `staleTime` 0** may assert data that now comes from the cache: each red test is read for
  whether the app is wrong (fix the app) or the test (update it with the reason).
- Privacy, accessibility, bundle: no change (a few constants).

## Out of scope
You're in's balance from the join's `balanceAfterSantim` (D14, a follow-up); the live client's reconnect rules and the gateway's dropped sockets; a contract change
(the unread count on the socket would let the bell stop polling: noted as a possible request, not raised); bundle
size and render speed; `apps/admin`.

## Sub-tasks
None (~4–5 h with the owner's yes; one reviewable diff of query options, the writes, the live refresh and one e2e
spec).
