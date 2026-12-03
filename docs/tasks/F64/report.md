# F64 report: sync 0.13.35 (B31), the bell without an interval, token-less public reads

## Review brief
- **Sync** (4d5f934): contracts 0.13.35 (B31's doc comments and WS `registered`'s description); request 024 `synced`.
- **Token-less public reads** (`packages/api/src/queries/drops.ts`): `dropsQuery(api, tab)`, `dropQuery(api, id)`,
  `dropByCodeQuery(api, code, seed?)` always `asSpectator`, public keys (`[..., false]`, kept on a hand-over);
  `resultQuery(api, id, mine)` keeps the token only for `mine` (the result screen, signed in). `use-drop-id.ts`:
  by-code seeds the public drop key (F57b D7 reversed, as its follow-up said).
- **"Joined" from the user's own reads** (`features/drops/use-joined.ts`): `useJoined` reads `myDropsQuery("active")`,
  `withJoined` puts `isRegistered` back as the lists' `select`. Home, Drops, Detail (V2 and the unrouted V1), Me's and
  Wallet's cheapest fee, the shell's WalletChip (cache only). A signed-in user's cards, Detail and the cheapest fee
  **wait** for it. The room's gate (`room-screen.tsx`) reads REST's "joined" from `GET /drops/{id}/me` (the room's own
  key), and the lobby ladder re-reads that.
- **The bell** (`me.ts`): `meBellRefetch` has no `refetchInterval`.
- **Risk:** a card or Detail held while My drops is out (latency, not calls: Home reads the same key); a failed My
  drops read shows cards without "joined" (the Join stays the server's word); the room's lobby ladder on a new REST
  source (live-clock). Outside `owns` (plan's Files): `room-screen.tsx`, `wait-screen.tsx`, `joined-screen.tsx`,
  `claim-route.tsx`, `me-screen.tsx`, `wallet-screen.tsx`, `shell/app-shell.test.tsx`, `lib/*` tests.
- **Not done:** a CDN (drop-backend's); F57c's join.

## Automated gate
(filled after the lean gate)

## Call budget (AC 3): the mock journeys
(filled after the e2e run)

## Tests proven
| test | broken to see it fail |
|---|---|
| `queries.test.ts` "the five public reads never send a token, whatever the session…" | `dropsQuery`'s middleware `[]` (the token goes): failed |
| `queries.test.ts` "no clock reading comes from a shared answer…" | `dropsQuery` returned `readAtServerMs`: failed |
| `me-refetch.test.tsx` "never reads /me on an interval… a read call reads it" | the bell's `refetchInterval` back: failed |
| `home-screen.test.tsx` "an upcoming card says You're in from the user's own /me/drops; the lists go without the token" | Home's lists without the `select`: "Join" shown, failed |
| `drop-detail.test.tsx` "the bar says Open waiting room from the user's /me/drops…" | Detail's drop without the merge: failed |
| `drop-detail.test.tsx` "while the user's own read is out, no Join: the page waits for it" | Detail without the `joined.pending` wait: Join shown, failed |
| `room.test.tsx` "the lobby, and REST's word (the user's own /drops/{id}/me since B31) fails for good: Try again…" | `restFailed` without the `/me` read's failure: a spinner, failed |
| `use-drop-id.test.ts` "a ?code= costs one call: by-code without the token…" | rewritten from F57b's (token, `isRegistered`); the token-less test above covers the middleware |

## Self-review
- **Server is right:** "joined" is the server's (`/me/drops`, the drop's `/me`); nothing shows joined before it; a
  join invalidates My drops (`myDropsRoot`) and the drop, so it shows after the server's answer.
- **Money:** no amount changes source; the cheapest open fee excludes joined drops only once the user's read says so,
  unknown otherwise (no fee, never a guess).
- **Clock:** no `X-Server-Time` read from a shared answer (test); the room and the cards count from the socket.
- **Idempotency:** untouched.
- **New values:** `isRegistered` on the lists, Detail and the cheapest fee now comes from `useJoined`; the room's gate
  from the drop's `/me`; grep of every `isRegistered` reader in the plan's D3.
- **Async tests:** each waits for the read it asserts (the fake clock run past the reads; held reads released).
- **Static export, boundaries, privacy, copy:** unchanged; no copy.
- **Docs:** plan D3 updated at implementation (Detail from `/me/drops`, the room from the drop's `/me`).

## Acceptance criteria
(filled at the end)

## Review findings
(filled after the panel)

## Gaps
- My drops' active tab is read as one page (20): a user in more than 20 active drops would see the 21st's card as not
  joined (the Join stays the server's word).

## Contract requests
- 024 (bell on return, shared public reads): `synced` with 0.13.35.

## Follow-ups (for the PM)
