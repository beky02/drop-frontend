# F33a — report

## Review brief
- **Session** (`lib/session.ts`, `answer-by.ts`, `query-client.ts`, `api.ts`): `start()` restores else anonymous;
  `signIn(session)`, `signOut()` (clears at once, then bounded `POST /auth/logout`); a refused refresh or a spent
  token's 401 signs out (D2). A refresh answered after a logout or phone sign-in is dropped and its new token revoked.
  SEC1 `abortOverdue()`, SEC2 resend keeps the signal, SEC3 identity after clearing, `retry()` joins a refresh.
- **The mock world** (D3, changed while building): `insideTelebirr` (mock build + test harnesses only) keeps V1's
  telebirr sign-in at start and in a hand-over, so 52 hand-over tests keep their single-identity meaning; a live build
  has it off. Phase 1's rules have their own tests (a stored session reloaded with it off).
- **Gate** (`lib/session-gate.tsx`): the protected list, `/welcome?next=`, `safeNext` (routes.ts paths only, same
  origin, no sign-in page), consent → `/welcome?next=`, signed in on a sign-in page → next or `/`.
- **UI**: A1 (`features/auth/welcome-screen.tsx`, V2Auth), the consent view on the kit (`consent-view.tsx`; text and
  version unchanged; busy 503 + Retry-After resent with the same key), Me's Log out row. V1 welcome screen deleted.
- **Risk**: tokens/storage on logout and on a late refresh; `next` as an open redirect; the gate now hides `/me*`,
  `/claim*` and the room pages from anyone signed out (any e2e that opened them signed out).
- **Not done**: A2/A3/A4 (F33b/F33c; `/login` stays a placeholder), the "from ETB" fact (pending money copy),
  the practice link (F35), "Lost your phone?" note (D1). Owner copy answers pending (D1 defaults shipped).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| typecheck, lint, unit, golden, i18n, format, static source | PASS | `pnpm check` (after the review-gate fixes in 2d6f7bf) |
| live build | PASS | `pnpm build` |
| size | PASS: largest `/drop/live` 284.08 kB, `/drop` 282.82, `/` 281.48, `/me` 276.63, `/welcome` 264.80 (limit 300, stop 290). The gate now imports routes.ts into every page: about 1.1 kB gzipped each | `pnpm size` |
| e2e (static, mock build) | 830 passed, 2 failed: `smoke › /welcome shows its heading in the HTML` (fixed in 2fde8ba: the heading is A1's, the loops open /welcome signed out; the six welcome-related specs then 246/246) and `live-room › live-joined-toast-en` (main's own bug, fixed by fix/live-joined-toast, merged in main 7921d52 after this branch began: it comes with the merge of main before the final verify) | `pnpm run build:mock && playwright test --project=static` |

## Self-review
- Server is right: consent marks the session only on the 204; logout clears locally first by design (the server's
  answer can't keep a session alive here); a late refresh never re-adopts a session after logout.
- Money: none touched (the "from ETB" fact isn't shipped).
- Clock: SEC1 reads the monotonic and wall deadlines through `answer-by.ts` only; no new timers outside it but the
  logout's bound (`within`, the session's existing helper).
- Idempotency: consent keeps one key per acceptance, the same on the busy resend (tested); logout sends none (the
  contract declares no header for it).
- New values: `next` is only read through `safeNext`; `insideTelebirr` is set only in `lib/api.ts`'s mock branch and
  test harnesses (grep).
- Async tests: the new tests wait on the request log or the session snapshot, not on text already on screen.
- Static export: no `useSearchParams` in the gate (it reads `window.location.search` in its redirect effect only); no
  new route segments; `pnpm build` in the gate below.
- Privacy: no phone number on A1, the consent view or Me's row; tokens only in `drop.session`, removed at logout.
- Copy: A1's and Me's lines copied from `docs/handoff/i18n/{en,am}.json` by script and checked back; the "telebirr"
  badge and "DROP" wordmark are brand marks (as the header's), not copy.
- Docs: plan D3 and the screens table updated to what was built.

## Tests proven
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| session › phase 1 › start() restores the stored session, else is anonymous | `start()` signs in through the bridge without a stored session |
| session › phase 1 › signIn() … something that isn't a session changes nothing | `signIn` adopts a value that isn't a session |
| session › phase 1 › signOut() forgets the session at once … | `signOut` doesn't clear before the logout request |
| session › phase 1 › a logout refused / offline still signs out | the logout's error not caught (offline); no clear before the request (refused) |
| session › phase 1 › a logout that never answers ends at its bound | the logout request unbounded |
| session › phase 1 › a refresh token a lost refresh may have used is still logged out (contract: its family ends) | the logout skipped for a spent token (the first build's rule, changed after reading `/auth/logout`) |
| session › phase 1 › a logout while a refresh runs … its new token is revoked | the refresh's "session changed meanwhile" guard removed |
| session › phase 1 › a phone sign-in while a refresh runs keeps the new session | the same guard removed |
| session › phase 1 › a join whose refresh is refused after the phone sign-in … | the same guard removed (the late 401 signed the phone user out) |
| session › phase 1 › a refused refresh signs out as a new identity (D2) | a refused refresh signs in again through the bridge |
| session › phase 1 › a refresh whose answer was lost … the next 401 signs out (D2) | the same |
| session › phase 1 › retry() while a refresh runs is that refresh | `retry()` always starts a telebirr sign-in |
| session › phase 1 › … deadline passed during the refresh is never sent again (F04f SEC1) | `abortOverdue()` not called before the resend |
| session › phase 1 › the resend carries the request's own signal … (F04f SEC2) | the resend is the clone (whose `clone()` dropped the signal) |
| query-client › a hand-over whose clearing failed is tried again … (SEC3) | the identity set before the clearing batch |
| session-gate › signed out on /drop/live/ … to A1 with the way back | `/drop/live` left out of the protected list |
| session-gate › signed out on /me/wallet/ … | the protected trees matched only at their root |
| session-gate › signed out on /meet/: the route shows | a tree matched as a bare prefix (`/meet` read as `/me`) |
| session-gate › a next= that is a tab the parser drops is ignored | the origin check removed (`/\t/evil.example/me` became `/me`) |
| session-gate › a next= that is a path outside routes.ts is ignored | the routes.ts check removed |
| session-gate › a next= that is a sign-in page (a loop) is ignored | the sign-in pages allowed as `next` |
| session-gate › signed in on /login/?next=%2Fdrops: to /drops | `next` ignored (always Home) |
| session-gate › a user who must consent goes to /welcome with the way back … | the consent redirect without `next` |
| session-gate › a sign-in error on A1 stays A1 … | the gate's sign-in error screen shown on A1 too |
| consent-view › a 503 INTERNAL with Retry-After is resent by itself after the wait, with the same key | no resend (`retry: false`); then a resend before the wait (`retryDelay: 0`) |
| consent-view › a 503 without Retry-After is not the busy answer | a 503 without `Retry-After` taken as busy |
| consent-view › shows the six rules … Get started is locked until the box is ticked | the button never locked |
| welcome-screen › flag off: … no telebirr | the telebirr button shown without its flag; a third (pending) fact added |
| welcome-screen › otpLogin off: no phone login on offer | the phone button shown without `otpLogin` |
| welcome-screen › the legal line … https only | `safeHttps` skipped (a `javascript:` link rendered) |
| welcome-screen › flag on, telebirr refuses: the error banner … | the banner never rendered |
| welcome-screen › flag on, the exchange gets no answer: the offline banner | offline shown as the generic error |
| me › Log out › signs out at once … POST /auth/logout | the row's tap does nothing |

The consent tests moved from `features/welcome/welcome.test.tsx` (V1 A1, 10 tests, 3.28 s, real-time tap-latch waits)
to `features/auth/consent-view.test.tsx` (12 tests, 1.39 s, fake timers: no real-time wait left).
