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
| final verify | `pnpm verify` | (after the review) |
| smoke | `DROP_PORT_BASE=4173 caffeinate -i pnpm smoke` (both seeds, two admins) | (after the final verify) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | tests PASS | sign up: "the Terms and Privacy links under the checkbox open /config's pages in a new tab; a tap on one doesn't tick it"; fallback: `fallback.test.ts` (2), `safe-https.test.ts` (13); log out: `session.test.ts` "the other tabs of that login sign out within a moment…", "another login's tab stays signed in", "a message that isn't a log out of this login changes nothing", e2e `auth-stay.spec.ts` "Log out in one page signs the other open page out at once"; Try again: "429/503, Retry-After 3: Try again is busy until 3 s have passed…", "a sign-in during the wait ends it…"; sign-in under the lock: "during a launch refresh: the sign-in lands after it, and the pair it replaced is revoked" |
| 2 | PASS | the refactors: Home, Drops, waiting room, claim, core-ts tests green (208 + 52 in those areas; `pnpm check`) |
| 3 | pending | `checkScreen()` on sign up in en and am (auth.spec's sign-up states); the smoke; `pnpm verify`; the panel |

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

## Review findings
(pending)

## Gaps
(pending)

## Follow-ups
(pending)
