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
| check | command | result |
|---|---|---|
| contract | `pnpm contract:sync --check` | PASS: 0.13.35, no drift |
| check | `pnpm check` | PASS after Prettier on five files (attempt 2): unit miniapp 1,978, api 1,737, live 240, ui 492, root 385; lint 0 errors; i18n and contract types OK |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route `/drop/live` 286.43 kB (F57b: 286.23 kB), `/drop` 286.31 kB, `/` 284.44 kB |
| mock build | `pnpm build:mock` | PASS |
| area e2e | `playwright test --project=static` api-calls, home, drops, detail, drop-code, me, wallet, shell, my-drops, live-room, wait-room, acceptance | first run 355 passed, 3 failed (the call budget: (c) +2 `/me/drops`, (j) the fake's unanswered sub): budget (c) 16 with its reason, (j) answers the sub; (j) alone 4/4 at 0 calls |
| after the review fixes | `pnpm check`, build, size, mock build, area e2e (+ bid-log) | PASS: unit miniapp 1,985, api 1,737, root 385; largest route `/drop/live` 286.53 kB; e2e 372 passed, none flaky |
| final, attempt 1 | `pnpm verify` (main merged: board and docs only), on AC, under `final-verify.lock` | FAIL, two real fallouts (not flakes): `session.spec` counted the Wallet's token-less list reads as the user's; `back.spec`'s live join forgot the registration after Drops had read `/me/drops`. Everything else green (unit, build, size, e2e live 100, static 995) |
| fixes | `session.spec`: the public reads checked token-less; `back.spec`: holds `/me/drops` until the registration is forgotten | the two specs 44/44 |
| final, attempt 2 | `pnpm verify` at 17f99c9, on AC, under `final-verify.lock` | **PASS**: unit miniapp 1,985, api 1,737, root 385; e2e live 100, static 997, dev 2, no flakes; build; size, the largest route `/drop/live` 286.53 kB |
| smoke, run 1 | `make seed-drop MINUTES=45`; `caffeinate -i pnpm smoke` (`DROP_PORT_BASE=4173`, under `smoke.lock`), on battery at 97 % (after the PM's release, 0024 applied) | 38 passed, 3 skipped (no `SMOKE_ADMIN_TOKENS`: F54, F12e's cancel, F50); F64's step passed: shared `public, max-age=0, s-maxage=5`, with a token `no-store` |
| smoke, run 2 | both seed-drops, `SMOKE_ADMIN_TOKENS` (`make admin-token`, two admins) | 21 passed, F54 failed: Detail's token-less by-code read got B31's shared copy from before the admins' move (no moved note), 19 not run. The PM's (a): accept the ≤ 5 s, request 025, the smoke reads the screens 6 s after the move |
| smoke, run 3 | the same, after 46257c1, on AC | **41 passed** (the 40 and F64's step), none skipped |

## Call budget (AC 3): the mock journeys
`e2e/api-calls.spec.ts` on the mock build (`API-CALLS` lines):

| journey | F57b | F64 | why |
|---|---|---|---|
| (a) cold Home, signed in | 9 | 9 | Your drops already read `/me/drops` |
| (a) cold Home, signed out | 4 | 4 | |
| (b) the tabs | 2 | 2 | |
| (c) Detail → join → You're in → waiting room | 14 | 16 | +`GET /me/drops` ×2: Detail's cold open ("joined") and the join's re-read of it (the server's word that the user is in). F57c takes the join down |
| (d) room, 3 bids | 3 | 3 | |
| (e) hidden 20 s, Home / room | 1 / 0 | 1 / 0 | |
| (e') hidden 40 s, Home | 2 | 2 | |
| (f) socket cut | 1 | 1 | |
| (g) settings switch | 1 | 1 | |
| (h) Detail by its code | 6 | 7 | +`GET /me/drops` ("joined"; Home's own key, so 0 after a Home start) |
| (i) claim open 35 s | 0 | 0 | |
| **(j) Home, Drops, Winners, Me idle 2 min, visible (AC 3)** | the bell's `/me` every 60 s | **0 each** | B31: no interval |

(j) answers the cards' socket as drop-backend does (the live drop's lobby): a `sub` the fake left unanswered made the
live client replace its socket every ~12 s (10 tickets in 2 min), which the real server never leaves it.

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
| `bid-log.test.tsx` "signed in, the result (the winner, the totals) is read without the token" (review S1/C2) | `resultQuery(api, dropId, signedIn)` back: failed |
| `my-drops.test.tsx` "Finished empty while the user is in the open live drop: no Join row for it…" (review C1/S2) | the live list without the `select` and the `known` wait: the Join row shown, failed |
| `app-shell.test.tsx` "a drop the user is in… is never the cheapest open one…" (partial page step, review C3) | `complete` without the `nextCursor` check: amber stayed, failed |
| `app-shell.test.tsx` "a failed read of the user's drops leaves the cheapest open fee unknown" (review Q1) | `known` true on an error: amber, failed |
| `drop-detail.test.tsx` "the user's own read refused: the bar shows…", `home-screen.test.tsx` "the user's own /me/drops refused: the cards show…" (review Q3) | `pending` as "no data yet": the skeleton held, both failed |
| `drop-detail.test.tsx` "the start's re-read is the shared copy from before it… read again past its age" (review L1) | the late look returning at once: UPCOMING stayed, failed |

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
| AC | status | evidence |
|---|---|---|
| 1 | MET | `contracts/VERSION` 0.13.35; `pnpm contract:sync --check`: in sync; request 024 `synced` |
| 2 | MET | the tests in "Tests proven", each red first: no token on the five public reads (`queries.test.ts`, `bid-log.test.tsx`), the bell without an interval (`me-refetch.test.tsx`), "joined" from `/me/drops` (`home-screen.test.tsx`, `drop-detail.test.tsx`), no clock from a shared answer (`queries.test.ts`) |
| 3 | MET | `e2e/api-calls.spec.ts` (j): Home, Drops, Winners and Me idle 2 min while visible, 0 requests each |
| 4 | MET | the smoke run 3: 41 passed, none skipped; F64's step proves the shared answers and the token-less lists against drop-backend |
| 5 | MET (verify) | `pnpm verify` attempt 2 green; the panel ran (contract-keeper, security, live-clock, quality, spec); its 3 MAJORs fixed with tests, not re-reviewed |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract-keeper (spec S2) | MAJOR | My drops' empty row read `isRegistered` from the token-less live list: on an empty Finished tab, a priced Join for a drop the user is in | fixed: the list's `select` from `useJoined` (read on Finished), the row only once `known`; test |
| S1 | spec-verifier (contract C2, quality Q5, security note) | MAJOR | the bid log sent the token on its result read (it needs no `mine`/refund): AC 2's first bullet | fixed: `resultQuery(api, dropId, false)`; test |
| L1 | live-clock | MAJOR | Detail's one re-read after a socket event is B31's shared copy (≤ 5 s old): it can predate the event, and nothing reads again | fixed: while the socket still disagrees after an answer, one more read past `SHARED_DROP_AGE_MS` (6 s), at most twice; test |
| C3 | contract-keeper | MINOR | `/me/drops` is one page of 20: unmatched drops were set "not joined" when it had more | fixed: `complete` (no `nextCursor`); unmatched stay unknown; the cheapest fee only when `known`; test |
| Q1 | quality | MINOR | the WalletChip priced the cheapest fee when `/me/drops` failed (Me and Wallet didn't) | fixed: one `known` flag in all three; test |
| Q2 | quality | MINOR | Detail's hold test didn't pin the loading state | fixed: asserts the drop answered and `aria-busy` |
| Q3 | quality | MINOR | no test for a failed `/me/drops` on Home and Detail | fixed: two tests |
| Q4 | quality | MINOR | `refetchDrop` re-reads `/me` now | fixed: `rereadJoined` |
| Q6 | quality | MINOR | the Detail merge copied in two screens | fixed: `withJoinedDrop` |
| Q7 | quality | MINOR | dead `signedIn` deps in the waiting room's effects | fixed |
| Q8 | quality | MINOR | me-refetch's header and a const between imports | fixed |
| L2 | live-clock | MINOR | a scheduled drop's room subscribed as a room sub while `/me` was out (a replace on a slow `/me`) | fixed: lifecycle-only until REST says joined (the room sends everyone to the waiting room for a scheduled drop) |
| L3 | live-clock | MINOR | no test for a cached pre-join `/me {false}` invalidated by the join (the code is right: TanStack's refetch-on-mount state) | follow-up (below) |
| SEC1 | security | MINOR | the smoke read `request.headers().authorization`, which may omit security headers | fixed: `allHeaders()`, with a positive control (`/me/drops` carries it) |
| SEC2 | security | MINOR | the smoke's `isRegistered` contrast passed on an empty list | fixed: asserts items first |
| S3–S5 | spec-verifier | MINOR | spec status; plan Design and AC row; a test outside `owns` unlisted | fixed (the README table is the PM's) |

Notes: stale comments in `use-shell-data.ts` and `dropsPart` fixed (contract-keeper's note). The room's exit uses
`joinOpen` from its first shared read (a pause since then sends the user to the join sheet, JOIN_CLOSED, nothing
charged): as main.

## Gaps
- **B31's shared window on Detail** (the smoke's F54 step, 3 Dec 2026): a Detail opened within 5 s of an admin's
  change to a drop (a postpone, cancel, pause…) may get the shared copy from before it, and keeps those values for its
  10-minute lifetime: its lifecycle-only socket gets no event for a change made before it subscribed. The waiting room
  is right (its socket). The PM accepted the contract's ≤ 5 s (option (a)); request 025 asks drop-backend to drop the
  shared copy on every admin change. The smoke reads the screens 6 s after the move.
- A user in more than 20 active drops: drops past `/me/drops`' first page are unknown (shown without "joined", the
  Join the server's word; no cheapest fee).
- Fixes after the panel (C1, S1, L1, C3, Q1–Q8, L2, SEC1–2) were not re-reviewed.

## Contract requests
- 024 (bell on return, shared public reads): `synced` with 0.13.35.
- [025](../../contract-requests/025-shared-copy-dropped-on-admin-change.md) (proposed, the PM's (a), 3 Dec 2026):
  drop-backend drops its shared copy of a drop (`/drops/{id}`, by-code, the lists that hold it) the moment an admin
  changes it.

## Follow-ups (for the PM)
- L3: a room test for lobby → join sheet → 201 → room with a cached pre-join `/drops/{id}/me` (live-clock).
