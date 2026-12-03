# F64 plan: sync 0.13.35 (B31), the bell without an interval, token-less public reads

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "Run F64 straight after F57b merges (chain mode)"). Branch
`task/F64-sync-0-13-35` from local main cad5c70 (F57b merged). Contract syncs from drop-backend's main have the owner's
standing approval.

## Understanding
drop-backend's B31 answered our request 024: the bell is read on a return and after the user's own actions, never on an
interval; and the anonymous answers of the drop lists, a drop, by-code, `/winners` and a result are shared for a few
seconds. A shared answer only helps if the app sends those reads without the token, so this task makes them token-less
with public cache keys, takes "joined" from the user's own reads (`GET /me/drops`, `GET /drops/{id}/me`) instead of the
public answers' `isRegistered`, drops the bell's 60 s poll, and checks no clock offset comes from a shared answer.

## Doc conflicts and decisions
- **D1 Token-less reads** (scope 3): `dropsQuery(api, tab)`, `dropQuery(api, id)` and `dropByCodeQuery(api, code)` lose
  their `signedIn` argument: always `asSpectator`, keys `["drops", tab, false]`, `["drop", id, false]`,
  `["drop-code", code, false]` (public: a sign-in or a hand-over keeps them). `winnersQuery` already is.
  `resultQuery(api, id, { mine })`: the token only where the screen needs `mine` or `refundedSantim` (the result
  screen, signed in); the bid log's read of the winner is token-less. The bid log's pages keep the session while a drop
  runs (the contract: its players only), unchanged.
- **D2 By-code seeds the public drop key** (F57b D7 reversed as its follow-up said): the token-less answer is the
  anonymous `GET /drops/{id}`, so it seeds `["drop", id, false]` for everyone; a page opened by a code still costs one
  call for the drop.
- **D3 "Joined" from the user's own reads** (scope 4):
  - the lists (Home, Drops, Me's and Wallet's cheapest open fee, the shell's WalletChip): `useJoined({api, session})`
    (features/drops) reads `myDropsQuery("active")` (SCHEDULED, LIVE, PAUSED: every drop one can join or play) and
    `withJoined(page, ids)` (as the lists' `select`) puts `isRegistered` back on each item for the existing cards,
    chips and actions, so their code stays as it is. For a signed-in user the cards and the cheapest fee **wait** for
    that read (`pending`): a drop the user is in is never shown as one to join, nor priced as the cheapest open one.
    Signed out: no "joined", as before. A failed read: the cards show without it (the Join stays the server's word)
    and the cheapest fee is unknown. The shell's WalletChip reads it from the cache only (`read: false`). My drops'
    empty state needs nothing: no active drop means none joined.
  - Detail's bar and stage: also `useJoined` (changed from `GET /drops/{id}/me` at implementation: the same key as Home
    and the lists, 2 min, so a page opened by a code still costs one call after the cold start's own reads, F57b's
    journey (h); a join reads My drops again). The page waits for it as the lists do. The unconfirmed join's re-read
    keeps `GET /drops/{id}/me` for the entry paid, once My drops says the user is in, as before with the drop.
  - The live room's gate (lifecycle-only, REST's "joined" for the lobby ladder): `GET /drops/{id}/me` (the drop's own
    screen), the key the room's user state already reads (no call more), held by the socket like the drop; the ladder
    reads it again. Lifecycle-only only once it says "not in" (no socket mode flip for a joined user). Outside the
    spec's `owns`: `features/live/room-screen.tsx`.
  - The waiting room and You're in already read `dropMe`.
  - The public reads still wait for the session to settle, as `/winners` does (a hand-over keeps their keys).
- **D4 The bell** (scope 2): `meBellRefetch` loses its `refetchInterval`; it reads on a return under the app's return
  rule (past its 10 s) and when `/me` was marked by the user's own actions (mark read reads it; a join, a bid's
  outcome and a claim mark it, read when a tab page shows the bell again). F57b's wallet re-read on the bell's count
  change now fires on those reads only: a refund for an unfollowed drop shows on the next return (the contract: money
  also goes by SMS).
- **D5 No clock from a shared answer** (scope 5): every `X-Server-Time` reader is a token-bearing answer —
  `login-state.ts` (auth), `handle-sheet.tsx` (`/me`), My drops' and Home's Your drops' `readAtServerMs`
  (`/me/drops`). The live room counts down from the socket's offset; the cards from the slots' socket offset. No
  change; a test pins that the public reads carry no clock reading.
- **D6 Privacy** (scope 6): no phone mask or delivery photo is read from a shared answer (drop-backend's rule: those
  answers are `no-store`). No copy.

## Design
- `packages/api/src/queries/drops.ts`, `winners.ts` (unchanged), `me.ts` (the bell): D1, D2, D4.
- `packages/api/src/client.ts`: unchanged (`asSpectator` already removes the token).
- `features/drops/use-joined.ts` (new): `useJoined` (`ids`, `complete`, `known`, `pending`), `joinedOf`,
  `withJoined`, `withJoinedDrop`, `useSelectJoined`.
- Call sites: every `dropsQuery`/`dropQuery`/`dropByCodeQuery` user drops the argument; `resultQuery` keeps `mine`
  for the result screen only (the bid log: `false`); the lists go through `withJoined` (Home, Drops, My drops' empty
  row); Detail (V2, V1) through `withJoinedDrop`; the room gate reads `dropMe`; the cheapest open fee only when
  `known`.
- Detail's re-read after a socket event is read once more past B31's shared age while it still disagrees (review L1).
- `lib/use-drop-id.ts`: seeds the public key.
- e2e: the call budget's idle tab pages (AC 3) and the journeys' counts; the smoke: a token-less `GET /drops` answers
  `public, max-age=0, s-maxage=…`, one with a token `no-store`.

## Files
- `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`: the sync (done).
- `packages/api/src/queries/{drops,me}.ts`, `queries.test.ts`.
- `apps/miniapp/src/features/drops/{use-joined.ts,cheapest-fee.ts,drops-screen.tsx}`, `features/home/**`,
  `features/drop/**`, `features/my-drops/**`, `features/result/**`, `features/bid-log/**`, `features/help/**`,
  `lib/use-drop-id.ts`, `shell/use-shell-data.ts`.
- Outside `owns` (D3 and the signature change): `features/live/room-screen.tsx` (the gate's "joined"),
  `features/wait/wait-screen.tsx`, `features/join/joined-screen.tsx`, `features/claim/claim-route.tsx`,
  `features/me/me-screen.tsx`, `features/wallet/wallet-screen.tsx` (the call sites: the argument dropped; the cheapest
  fee through `withJoined`).
- `e2e/api-calls.spec.ts`, `e2e/live-backend.smoke.ts`; tests that read `isRegistered` from the public answers.
- Tests outside `owns`, updated with the reason (the public keys, "joined" from `/me/drops`, the room's REST word):
  `app/providers.test.tsx`, `lib/{identity,use-drop-id,query-lifetimes}.test.*`, `shell/app-shell.test.tsx`,
  `features/live/room.test.tsx`, `features/join/money-actions.test.tsx` (J9: a suspended account's own reads are
  refused), `features/topup/kept-order.test.tsx` (N8: neither identity joined by their own reads),
  `features/wait/wait-room.test.tsx`, `features/notifications/me-refetch.test.tsx`,
  `packages/api/src/mocks/areas/drops/drops.test.ts` (the signature), `features/bid-log/bid-log.test.tsx`.
- `docs/contract-requests/024-…` (synced), `docs/tasks/F64/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `contracts/VERSION` 0.13.35; `pnpm contract:sync --check` clean |
| 2 | `queries.test.ts` "the five public reads never send a token…" (the result's `mine` case), `bid-log.test.tsx` "signed in, the result… is read without the token"; `me-refetch.test.tsx` "never reads /me on an interval… a read call reads it"; `home-screen.test.tsx` "an upcoming card says You're in from the user's own /me/drops…", `drop-detail.test.tsx` "the bar says Open waiting room from the user's /me/drops…" (the room's REST word from the drop's `/me`: `room.test.tsx`); `queries.test.ts` "no clock reading comes from a shared answer…". Each red first (report) |
| 3 | `e2e/api-calls.spec.ts` "(j) the tab pages idle 2 min while visible: no request" |
| 4 | the smoke under smoke.lock (drop-backend's local main at B31) |
| 5 | `pnpm verify`; the panel: contract-keeper, security, live-clock, quality, spec |

## Risks
- **Joined shown wrong:** a card or Detail without the user's own read shows "not joined" until it answers (the Join
  button stays the server's word: an ALREADY_JOINED join is a 200, nothing charged). The join invalidates My drops and
  the drop's `/me`, so it shows at once after.
- **Security:** fewer requests carry the token; no user data moves into a public key (the public answers carry none).
- **Live:** no change to the clock or the socket; the room's gate reads `dropMe` for REST's word.

## Out of scope
A CDN (drop-backend's and the owner's); F57c's join.

## Sub-tasks
None.
