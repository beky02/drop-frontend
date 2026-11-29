# F33a — report

## Tests proven
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| session › phase 1 › start() restores the stored session, else is anonymous | `start()` signs in through the bridge without a stored session |
| session › phase 1 › signIn() … something that isn't a session changes nothing | `signIn` adopts a value that isn't a session |
| session › phase 1 › signOut() forgets the session at once … | `signOut` doesn't clear before the logout request |
| session › phase 1 › a logout refused / offline still signs out | the logout's error not caught (offline); no clear before the request (refused) |
| session › phase 1 › a logout that never answers ends at its bound | the logout request unbounded |
| session › phase 1 › a signed-out session or a spent refresh token sends no logout | the spent token sent to `/auth/logout` |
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
