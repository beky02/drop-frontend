# F70 plan: the small follow-ups in one task

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Lane B's next is F70… Run `/task F70 auto` now"). Branch
`task/F70-small-follow-ups` from local main 54c761ce. No project-lead scope in lane mode.

## Understanding
Six small items the last tasks left, batched as the owner prefers. Sign up gets the readable Terms · Privacy links
under its checkbox. The fallback config's legal links point at the app's own `/legal` pages. A log out in one tab ends
the others at once instead of at their next request. Try again after a launch refresh answered "busy" waits for the
server's time. A phone sign-in waits for any refresh holding the cross-tab lock, so the two never overlap. And three
small refactors: one `useOnline`, `maskedOwn` in core-ts, one mock preset constant.

## Doc conflicts and decisions
- **D1 Sign up's links:** the existing `LegalLine` (log in's "18+ only. By continuing you accept the Terms · Privacy")
  under the checkbox card, outside its label: no new copy (the PM, 3 Dec: "A4 shows the existing `LegalLine`… under the
  checkbox"). Its first words repeat the checkbox's meaning; that's the PM's call, not new copy.
- **D2 Fallback legal links "on this host":** same-origin paths, `/legal/terms?lang=<locale>` and
  `/legal/privacy?lang=<locale>`, the form drop-backend's config serves. One HTML for the prerender and the browser
  (no hydration mismatch), right on any host. `safeHttps` (the links' guard, F10a SEC1) also accepts a **same-origin
  path**: it must resolve to this origin (never `//host`, `/\host`, a scheme), else it stays plain text.
- **D3 Log out ends other tabs:** a `BroadcastChannel("drop.session")` message `{ type: "logout", login }` from the tab
  that logged out. A tab whose session is kept under that login signs out at once (`sessionOver`: no second
  `/auth/logout`; the first tab revoked it). Another login's tabs ignore it. Only where a token is kept (outside telebirr,
  with the lock). No `BroadcastChannel`: as before (next request). The session takes the channel as an option; the app
  passes the browser's; tests pass a shared in-memory one (none by default, so test threads never talk).
- **D4 Try again after 429/503:** the launch refresh's "not used" answer records the server's time (`retryAfterS`, 1 s if
  absent). Try again waits until then (the button stays busy: the gate's `busy` lasts while `retry()` runs), then refreshes.
  A sign-in meanwhile ends the wait without a refresh.
- **D5 `signIn` under the lock:** `signIn` checks the answer at once (a bad answer still throws on the spot, as both
  screens rely on) and adopts it under the cross-tab lock, tracked as the session's one sign-in. It returns a promise;
  the screens don't wait on it (the gate takes the user on when it signs in). A session it replaces in this tab (a launch
  refresh that finished first) is revoked (`/auth/logout`), as F63 let go of a launch's pair when a sign-in won.
- **D6 Refactors:** `lib/use-online.ts` (`useOnline`), used by Home, Drops and the waiting room; `maskOwnMsisdn` in
  core-ts (pure, the contract's E.164 only, no `noBreak`: the claim screen applies it at render); `lib/mock-preset.ts`
  holds `MOCK_TELEBIRR_KEY` for `lib/mocks.ts` and `lib/api.ts` (no mock code in it, so none reaches a live build).

## Design
- `features/auth/signup-screen.tsx`: `<LegalLine api={api} />` after the `CheckCard`.
- `config/fallback.ts`: the legal URLs; `features/me/safe-https.ts`: same-origin paths.
- `lib/session.ts`: `SessionOptions.channel?: SessionChannel | null` (`post`, `subscribe`); `signOut` posts the logout;
  the subscription signs a kept session of that login out (and lets a launch of that login go, review SEC3);
  `relaunchAt` from a "not used" launch; `retry()` waits for it (not `inFlight`: nothing else waits, review Q3);
  `signIn` under `lock`, returning the tracked promise; the screens await it (review Q2).
- `lib/api.ts`: `channel` (default `browserChannel()`, null without `BroadcastChannel`) passed to the session;
  `MOCK_TELEBIRR_KEY` imported. `src/test/app.ts`: `bootApp({ channel })`, null by default.
- Refactors as D6.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2AuthProfile (A4) | `/signup` | default, taken, invalid, ticked (the links under the checkbox) | e2e auth.spec's sign-up states (existing) | `signup-*-{en,am}` |

## Files
- `apps/miniapp/src/features/auth/signup-screen.tsx` (+ its test): the links; awaits the sign-in (Q2).
- `apps/miniapp/src/features/auth/code-screen.tsx` (+ its test): awaits the sign-in (Q2).
- `apps/miniapp/src/config/fallback.ts` (+ a test): the URLs.
- `apps/miniapp/src/lib/session.ts`, `session.test.ts`: D3, D4, D5.
- `apps/miniapp/src/lib/use-online.ts` (new); `packages/core-ts/src/phone.ts` (+ test, index export).
- `e2e/auth-stay.spec.ts`: a log out in one page ends the other page's session (the real `BroadcastChannel`).
- **Outside `owns`** (each needed by an item):
  - `features/me/safe-https.ts` → `lib/safe-link.ts` (`safeLinkHref`, + test; review Q7): D2's same-origin path; its
    callers `features/me/me-screen.tsx` (+ `me.test.tsx`, which waits for `/config`'s link) and `auth/components/legal-line.tsx`;
  - `lib/api.ts`: the channel (D3), the preset constant (D6);
  - `lib/mocks.ts`, `lib/mock-preset.ts` (new): the constant;
  - `src/test/app.ts`: `bootApp`'s channel;
  - `features/home/home-screen.tsx`, `features/drops/drops-screen.tsx`, `features/wait/wait-offline.tsx`
    (+ `wait-screen.tsx`'s import): the shared `useOnline`;
  - `features/claim/status-screen.tsx`, `own-number.ts` and its test (removed): `maskedOwn` moved; `claim.test.tsx`
    pins the number on one line (Q5);
  - `e2e/legal.spec.ts`: its header comment (S2).
- `docs/tasks/F70/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `signup-screen.test.tsx`: both links under the checkbox, a tap on one doesn't tick it; `fallback.test.ts` + `safe-https.test.ts`: the `/legal` paths, shown as links; `session.test.ts`: "a log out in one tab signs the other out at once" (and another login's tab stays), "Try again after a launch's 429 waits for Retry-After" (busy until then, the refresh after), "a sign-in during a launch refresh waits for it" (one at a time; the replaced pair revoked); e2e `auth-stay.spec.ts` two pages |
| 2 | the refactors: every existing test green (Home, Drops, waiting room, claim), `phone.test.ts` with maskedOwn's table |
| 3 | `checkScreen()` on sign up in en and am (auth.spec's states); the smoke (session: relevant); `pnpm verify`; the panel: security (lead), quality, spec, design-match |

## Risks
- **Security:** a broadcast logout forged by a page? Same-origin only (`BroadcastChannel`), and it can only sign out. A
  same-origin path in `safeHttps`: resolved against this origin, anything else plain text. `signIn` under the lock: a
  stuck lock (another tab's refresh) delays a sign-in by its bound (12 s + the retry), never forever.
- **Session regressions:** each change has red-first tests; the existing session suite stays green; the smoke.
- **UI:** the sign-up screen's height at 360 × 800 with one more line; `checkScreen` in both languages.

## Out of scope
F66b, F12h; `signOut`/`clear` under the lock (a log out must be instant); any other cross-tab event (a refused refresh
still ends other tabs at their next request).

## Sub-tasks
None.
