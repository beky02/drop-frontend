# F70 report: the small follow-ups in one task

## Review brief
- **Session** (`apps/miniapp/src/lib/session.ts`; security leads):
  - **Log out ends other tabs (D3):** `signOut` posts `{ type: "logout", login }` on the tabs' channel. A tab whose
    session is kept under that login signs out (`sessionOver`, no second `/auth/logout`). Anything else on the channel
    is ignored. The channel exists only where a token is kept. `api.ts` passes the browser's `BroadcastChannel`, opened
    lazily; tests pass none, or a shared in-memory one.
  - **Try again (D4):** a launch refresh answered "not used" (429/503) records `relaunchAt` from `retryAfterS` (1 s
    if absent). `retry()` waits until then (the gate's button stays busy), skips if signed in meanwhile, then
    refreshes.
  - **`signIn` under the lock (D5):** it validates at once (it throws synchronously, as both screens rely on), then
    adopts under `lock` as the tracked sign-in. It revokes a session it replaces in this tab. It now returns a promise;
    the two screens call `void session.signIn(…)`.
- **Sign up's links (D1):** `LegalLine` under the `CheckCard` (`features/auth/signup-screen.tsx`), outside the label.
- **Fallback links (D2):**
  - `config/fallback.ts` now has `/legal/<page>?lang=<locale>`;
  - `features/me/safe-https.ts` accepts a path that resolves to this origin (`//host`, `/\host` and tab tricks stay
    plain text);
  - Me's footer test waits for `/config`'s link.
- **Refactors (D6, no behaviour change):**
  - `lib/use-online.ts`, used by Home, Drops and the waiting room;
  - core-ts `maskOwnMsisdn`, with its table moved there; the claim screen applies `noBreak` itself;
  - `lib/mock-preset.ts`'s `MOCK_TELEBIRR_KEY`, read by `mocks.ts` and `api.ts`.
- **Outside `owns`:** `safe-https.ts` (+ test), `api.ts`, `mocks.ts`, `mock-preset.ts`, `test/app.ts`, the three
  `useOnline` screens and `wait-screen.tsx`, `claim/status-screen.tsx` (with `own-number.ts` removed), `me.test.tsx`.
- **Smoke: relevant** (the session's sign-in, sign-out and launch refresh): the full smoke runs.

## Automated gate
| check | command | result |
|---|---|---|
| lean gate | `pnpm check`, build, size, mock build, e2e auth, auth-stay, session, welcome, me, home, drops, claim, legal, connection-screens | **PASS**: check 30/30; e2e 260 passed, none flaky; sizes `/signup` 272.28 kB, `/me` 284.19 kB, `/` 286.39 kB, `/claim/status` 274.57 kB, the largest `/drop/live` 288.42 kB (F69: 288.12; +0.3 kB, the session's channel) |
| check after the fixes | `pnpm check` (main 69dcf8cd merged in: the task skill's cleanup step) | PASS on rerun: 4 `login-screen.test.tsx` countdown tests failed once under lane A's final verify (untouched by F70; 13/13 alone, three times) |
| final verify | `pnpm verify` | **PASS** (09:33–09:45): 30/30 turbo tasks; unit miniapp 2,114; e2e 1,038 + 106 (live build) + 2 passed, none flaky; `/drop/live` 288.48 kB (limit 290); F69's cleanup at both ends (`test-results/: freed 571 kB`; cache 2.6 GB, under the cap) |
| smoke | `DROP_PORT_BASE=4173 caffeinate -i pnpm smoke` (both seeds, two admins; AC power; drop-backend 0.13.37) | **PASS** (09:45–09:52): 43 passed, none skipped; F63 ✓ (a new page signed in after one refresh) and F68 ✓ (the lost answer's retry). Seeds left: DR-6PXV4, moved by F54's step to 07:35:50 UTC (10:35:50 EAT); DR-NVV93 cancelled by F12e's |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | tests PASS | sign up: "the Terms and Privacy links under the checkbox open /config's pages in a new tab; a tap on one doesn't tick it"; fallback: `fallback.test.ts` (2), `safe-https.test.ts` (13); log out: `session.test.ts` "the other tabs of that login sign out within a moment…", "another login's tab stays signed in", "a message that isn't a log out of this login changes nothing", e2e `auth-stay.spec.ts` "Log out in one page signs the other open page out at once"; Try again: "429/503, Retry-After 3: Try again is busy until 3 s have passed…", "a sign-in during the wait ends it…"; sign-in under the lock: "during a launch refresh: the sign-in lands after it, and the pair it replaced is revoked" |
| 2 | PASS | the refactors: Home, Drops, waiting room, claim, core-ts tests green (208 + 52 in those areas; `pnpm check`) |
| 3 | PASS | `checkScreen()` on sign up in en and am (auth.spec's sign-up states, in the verify); the smoke 43/43; `pnpm verify` green; the panel: Q1 MAJOR fixed (its test red first), the minors fixed or followed up; none open |

## Tests proven
| test | what was broken | result |
|---|---|---|
| "the other tabs of that login sign out within a moment…" | `signOut` posts nothing | red |
| "another login's tab stays signed in", "a message that isn't a log out…" | the listener signs out on any login / any message | red, 2 each |
| "429/503, Retry-After 3…" | `relaunch` without the wait | red, 3 (with the sign-in one) |
| "a sign-in during the wait ends it" | the relaunch after a sign-in | red |
| "during a launch refresh: the sign-in lands after it…" | `signIn` adopting without the lock; then without revoking the replaced pair | red, red |
| sign up's links | the `LegalLine` removed (and before it existed) | red |
| `safe-https.test.ts` "//evil…", "/\evil…", "/\t/evil…" | the origin check dropped | red, 3 |
| `fallback.test.ts` "are this host's /legal pages", `safe-https` same-origin paths | before the change | red |
| core-ts `maskOwnMsisdn` (8) and the index's export list | before it existed | red |
| **review fixes** | | |
| Q1: "during a launch refresh…" now pins the revoked token (`mock-refresh-2`) | `replaced` read after `adopt` (it would revoke the new sign-in) | red, 3 |
| SEC2: "a launch that queued behind a sign-in in this tab never touches the sign-in's token" | no early return under the lock | red |
| SEC3: "a tab whose launch refresh is out when that login logs out…" | `run.loggedOut` ignored | red |
| SEC4: "a phone sign-in after a lost refresh answer revokes the spent token's family too" | `!refreshSpent` kept | red |
| Q3: "429/503…": `pending()` null and `getToken()` at once during the wait | the wait tracked | red, 2 |
| SEC1: `safe-link.test.ts` "/.//evil…", "/%2e//evil…", "/legal/..//evil…" | before the fix | red, 3 |
| Q2: code screen "busy until the sign-in lands; one that fails clears nothing", sign up "Create stays busy until the sign-in lands…" | `void session.signIn` (no await) | red, 2 |
| Q5: claim G7's number with no-break spaces | both `noBreak`s removed (`ownNumber`'s and G7's own `keepTogether`; either alone keeps it, so only both turn it red) | red |
| Q6: e2e "Log out in one page…" (nothing sent by the second page since the click) | the log out message not posted (mock rebuilt) | red (the second page stayed on Me) |

## What changed
- Sign up shows log in's linked Terms · Privacy line under its checkbox; the fallback config's legal links are this
  host's `/legal` pages (`safeLinkHref` takes a path that stays on this origin).
- A log out ends the other tabs of that login at once; Try again after a launch's 429/503 waits for `Retry-After`;
  a phone sign-in lands under the cross-tab lock (the screens stay busy until it does).
- One `useOnline`; `maskOwnMsisdn` in core-ts; the mock preset key in one module.

## Deviations from the design
Sign up's board has no legal line under the checkbox: added by the PM's call (no new copy), D1.

## Contract requests
None.

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2AuthProfile (A4) | default | `e2e/screenshots/signup-default-am.png` | `signup-default-en.png` | yes, plus log in's legal line under the checkbox (the PM's call, D1) |
| V2AuthProfile (A4) | taken | `signup-taken-am.png` | `signup-taken-en.png` | the same |
| V2AuthProfile (A4) | invalid | `signup-invalid-am.png` | `signup-invalid-en.png` | the same |
| V2AuthProfile (A4) | ticked | `signup-ticked-am.png` | `signup-ticked-en.png` | the same |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | the sign-in-under-lock test counted logouts, never which token: revoking the new sign-in would pass | fixed in 0d2ee80b: the body pinned (`mock-refresh-2`); red with `replaced` read after `adopt` |
| SEC1 | security | MINOR | dot segments (`/.//host`, `/%2e//host`, `/legal/..//host`) resolve to `//host` and passed the same-origin check | fixed in 3d71e9d6: a resolved path starting `//` is refused; tests red first |
| SEC2 | security | MINOR | a launch refresh queued behind a sign-in in this tab spent the sign-in's kept token | fixed in 0d2ee80b: signed in already → the launch does nothing; test red first |
| SEC3 | security | MINOR | a tab mid-launch ignored the logout message and could re-keep the logged-out login | fixed in 0d2ee80b: the launch notes its login; a logout of it lets the answer go (revoked), signed out, nothing kept; test red first |
| SEC4 | security (quality's note) | MINOR | `signIn` didn't revoke a spent token it replaced | fixed in 0d2ee80b: revoked as `signOut` does (only to `/auth/logout`); test red first |
| Q2 | quality (security's note) | MINOR | the screens didn't wait for the sign-in: no busy state during a lock wait, a rejection lost silently | fixed in ce23c54b: both await it in `onSuccess` (busy until it lands; a failure is the error line, nothing cleared); tests red first |
| Q3 | quality (security's note) | MINOR | Try again's wait had no cap and blocked `getToken`/`pending()` the whole time | partly: the full server wait stays (the spec: "busy until the server's wait has passed"), but it is no longer `inFlight` (nothing else waits on it; double taps share it); test red first |
| Q4 | quality (security's note) | MINOR | api.ts's comment said the channel opens only with a kept token; the session subscribes at boot where a token can be kept | fixed: the comment says when it opens (outside telebirr, with Web Locks) |
| Q5 / S3 | quality, spec | MINOR | no test kept the own number on one line after the move | fixed: G7's text asserted with no-break spaces (red only with both `noBreak` guards removed) |
| Q6 | quality | MINOR | the e2e relied on a 1 s timeout | fixed: default timeout, and nothing sent by the second page since the click |
| Q7 | quality | MINOR | `safeHttps` no longer said what it does | fixed in 3d71e9d6: `safeLinkHref` in `src/lib/safe-link.ts` |
| D1 | design-match | MINOR | the line sat ~26 px under the card, looser than the page's 14–16 px | fixed: the extra margin dropped (its 48 px links give the gap) |
| S1 | spec | MINOR | no Screens section | fixed (above) |
| S2 | spec | MINOR | legal.spec's header said sign up has no links | fixed |
| S4 | spec | MINOR | plan drift (`notBefore`, files) | fixed in plan.md |

Notes:
- Security: F63 SEC3 also asked for `clear` under the lock; left out (a log out must be instant: plan Out of scope), and a
  log out now reaches the other tabs at once (D3), which covers the tab that would have re-kept it (SEC3's fix).
- Design: the line repeats the checkbox's "18+" meaning (the PM's call, no new copy); a copy without "18+ only." would
  be a later copy decision. The consent-changed error line in Amharic isn't in the screen set (estimated to fit; D1's
  8 px back helps).
- Spec: running core-ts's tests directly in `packages/core-ts` fails while collecting (two vitest copies); through turbo,
  as the gate runs them, they pass. Not this task's.

## Gaps
- `login-screen.test.tsx`'s four Retry-After countdown tests failed once in `pnpm check` while lane A's final verify ran
  (fake timers under load); 13/13 alone three times; F70 doesn't touch that screen.
- The cross-tab logout uses `BroadcastChannel` (Safari 15.4+, Chrome); without it the other tabs sign out at their next
  request, as before. The telebirr WebView keeps no token, so there is no channel there.
- Q3's long waits: a server `Retry-After` of a minute keeps Try again busy for a minute (the spec's rule), with no
  countdown on the button.

## Follow-ups
- A copy decision: sign up's legal line without its "18+ only." (it repeats the checkbox).
- A `signup-consent-am` screen state, to see the consent-changed line's fit at 360 × 800.
