# F02e — report

> **Corrected by F04c (22 Nov 2026).** Three claims below were false. E6 and D9 protect one request, not a tap: a
> join's resend was a new request and went out with the next sign-in's token (reproduced, ETB 10 charged). "Money:
> not touched" was wrong: the remount dropped a top-up still being polled, so a second order and sheet could open. And
> "the next tap … gets a new key, which is right" didn't hold for money already in flight. See
> [F04c's report](../F04c/report.md); the forgotten order is still open (F04d).

## Review brief
- **Diff:** `git diff task/F02d-session-identity...HEAD`. F02d (and F05b under it) isn't merged, so don't review
  `main...HEAD`.
- **Spectator reads** (`packages/api/src/client.ts`, `queries.ts`): `asSpectator`, a per-request middleware that
  deletes the Authorization header. openapi-fetch runs it after the client's own `onRequest`. `dropsQuery` and
  `dropQuery` pass it when `signedIn` is false (E3, F02d C1).
- **Remount** (`apps/miniapp/src/lib/session-gate.tsx`): `SessionGate` returns `<Fragment key={identity}>` around the
  route, so a hand-over remounts every screen (E1, F02d SEC-N4).
- **LocaleSync** (`src/features/locale/locale-sync.tsx`): `wasPending` and `sendChoice` reset when the identity
  changes (E2, F02d SEC-N3).
- **Session** (`session.ts`):
  - `publish` returns early when status, `consentRequired`, `error` and `identity` are unchanged (E4, P3).
  - `retry()` while `signing-in` returns `inFlight` (E5, Q3).
- **Where the risk is:**
  - The remount closing something mid-action. It only happens on a hand-over, never on the first sign-in or a
    refresh, and never at hydration: the server snapshot's identity is 0.
  - A listener that relied on the refresh publish. None does (grepped `subscribe(`).
  - `retry()` returning a sign-in that then fails.
- **After review:** E6 makes `getToken` keep the identity a request was made for, so a request that waited through a
  refused refresh goes out with its own, now refused, token (SEC-E1).
- **The user's decision:** "Approve plan" at the plan gate, with E1–E5 as written. E6 extends F02d's D9, which the
  user left to the recommendation.
- **Not done:** the pending top-up in sessionStorage (F07), `packages/live` close/abort, clearing finished mutations
  from the MutationCache.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| First run, before the review fixes | PASS: 1,534 unit tests (api 425, ui 427, miniapp 228, core-ts 140 with the golden CSVs, live 122, root 113, config 47, i18n 17, telebirr 15), 401 Playwright tests (live 14, static 165, dev 2, stories 220), no retries; the live build has no MSW code and no dev tools | `pnpm verify` |
| size-limit (first run) | `/` 254.90 kB (F02d 254.69), `/drop` 259.00 kB (F02d 258.78), `/welcome` 246.01 kB, every other route 241.98–242.16 kB, of 300 kB | `size-limit` |
| Final run, after the review fixes | PASS: 1,535 unit tests (miniapp 229, the rest as above), 401 Playwright tests, no retries; live build clean; size-limit `/` 254.95 kB, `/drop` 259.04 kB, `/welcome` 246.05 kB, every other route 242.03–242.21 kB, of 300 kB | `pnpm verify` |

## Self-review
- **Server is right:** nothing optimistic. The remount shows the screen's own loading state, then the server's data.
- **Money:** not touched. Join keys in sessionStorage survive a hand-over, which is harmless because the server
  scopes keys per user (F02d SEC-N2 note).
- **Clock and live:** not touched. The live room remounting on a hand-over matches the rebuilt client (F02d).
- **Idempotency:** a remount drops a screen's in-memory key. The next tap is the next identity's action, so it gets
  a new key, which is right.
- **New values:** `identity` is read in `SessionGate` (the key) and `LocaleSync` (the owner ref). `asSpectator` is
  used only by the two `signedIn: false` variants.
- **Async tests:** the Home test waits for "Alerts on" before the hand-over and for the button after it. The
  SessionGate test taps before and checks after. The LocaleSync tests wait for the new identity's snapshot.
- **Static export:** no change. Hydration matches: both the server snapshot and the first client snapshot have
  identity 0.
- **Boundaries:** `asSpectator` lives in `packages/api`. The app doesn't change its callers.
- **Copy and screens:** none.
- **Docs:** the lib README and frontend-patterns cover the remount and the spectator rule. F02d's follow-up rows
  point here.

## Tests proven
| Test | What was broken | Result |
| --- | --- | --- |
| queries.test.ts › "the spectator variants … never send a token; the signed-in ones do" | before the code; then `middleware: []` on both variants | failed both times (`["GET /drops", true]` for the spectator) |
| session-gate.test.tsx › "a hand-over remounts the route …" | before the code (no key) | failed: "taps 1" still shown |
| home.test.tsx › "alerts turned on by the previous identity don't carry over …" | before the code (no key; F02d's cache removal alone) | failed: no "Turn on drop alerts" button |
| locale.test.tsx › "a choice made on A1 under the previous identity …" | before the code; then the two ref resets removed | failed both times: `PATCH /me/preferences` sent |
| session.test.ts › "a token refresh publishes nothing …" and the updated identity test | before the code | 2 failed: a `signed-in 0` publish |
| session.test.ts › "two overlapping retries are one sign-in and one new identity" | before the code | failed: 2 `POST /auth/telebirr` |
| session.test.ts › "a join tapped while a refused refresh runs …" (E6) | before the code; then the `owner` check removed | failed both times: 201, the join ran for the next sign-in |
| locale.test.tsx › "after a re-sign-in with consent still pending, the choice is sent once that sign-in consents" (S1) | a new identity never sets `sendChoice` | failed: no PATCH |
| locale.test.tsx › "a choice made on A1 under the previous identity …" (with the shared cache rule, Q2) | the ref resets removed | failed: PATCH sent |
| queries.test.ts › the spectator test (with N2's `isRegistered` check) | no `asSpectator` | failed: `[true, true]` instead of `[false, true]` |
| typecheck › `SNAPSHOT_FIELDS` (Q1) | a `phoneMask` field added to `SessionSnapshot` | `tsc` error: `'true' is not assignable to type '"phoneMask"'` |

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | MET | `home.test.tsx` › "alerts turned on by the previous identity don't carry over …": after the hand-over the button is back, and the next identity's tap sends its own PATCH (authenticated, a new key). `session-gate.test.tsx` › "a hand-over remounts the route …": "taps 1" survives a refresh, and "taps 0" after a hand-over |
| 2 | MET (see the spec's review note) | `locale.test.tsx`: no PATCH for a next identity that has already consented (waits for its own `/me`). A pending re-sign-in sends the language it consents in, once |
| 3 | MET | `queries.test.ts`: the spectator variants are `authenticated: false` with no `isRegistered`; the signed-in ones are `true` with it |
| 4 | MET | `session.test.ts`: a refresh publishes nothing; two overlapping retries make one `POST /auth/telebirr` and one new identity |
| 5 | MET | final `pnpm verify` PASS; `/drop` 259.04 of 300 kB (+0.26 kB over F02d) |

## Screens
None: no new screen or state. On a hand-over the route remounts and shows its own loading state.

## Review findings
Panel: spec-verifier, quality-reviewer, security-reviewer, contract-keeper, perf-budget. All PASS; no BLOCKER or
MAJOR.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| SEC-E1 | security | MINOR, pre-existing, high impact | A request waiting for its token through a refused refresh was sent with the next sign-in's token (a join, a bid, a preference) | Fixed in c146772 (E6, extends D9); tested and proven |
| Q1 | quality | MINOR | `publish`'s comparison listed four fields by hand: a new snapshot field would be dropped silently | Fixed in c146772: `SNAPSHOT_FIELDS` with a type check |
| Q2 | quality | MINOR | The locale and Detail harnesses lacked Providers' cache rule; the locale test asserted before the next `/me` | Fixed in c146772: `src/test/providers.tsx` in the Home, locale and Detail harnesses; the test waits for `/me` |
| Q3 | quality | MINOR | `retry()`'s doc and rejection behaviour were out of date | Fixed in c146772 |
| S1 | spec | MINOR | The plan didn't name the test for AC 2's second half | Fixed: plan row and the proof above |
| S2 | spec | MINOR | The report was a draft | Fixed: this report |
| S3 | spec | MINOR | The Home test didn't tap as the next identity | Fixed in c146772 |

Notes, no decision needed:
- Q4 (quality): `asSpectator` was exported. It is now internal to `packages/api`.
- Q5 (quality): the overlapping-retries test's gate did nothing. Removed.
- S4 / SEC-E3 (spec, security): a next identity with consent pending sends the language it consents in (C3). The comment and the spec say so.
- N1 (contract): drift against drop-backend's unmerged 0.6.0 (B08); its own sync PR.
- N2 (contract): the spectator test now also checks that there is no `isRegistered`.
- N3 / N4 (contract, perf): a spectator read still waits in `getToken` before its header goes. Harmless while those queries wait for the session to settle.
- N1–N3 (perf): the remount costs no extra request; `publish` and `retry()` save re-renders and round trips.
- SEC-E2 (security): LocaleSync's `useChangeLocale` callbacks sit above SessionGate. A previous identity's PATCH that answers after a hand-over can set the screen's language to its locale until the next `/me` change. Language only; follow-up.
- Quality (a11y note): a hand-over's remount drops focus to `body`. Follow-up with the a11y pass (F12).

## Gaps
- The mock API has one user, so the "next identity" is the same mock account with changed data.
- No Playwright run of a hand-over: the mock build can't refuse a refresh from Playwright. Covered in jsdom with
  the real session, SessionGate, Home, LocaleSync and the cache.

## What changed
- A hand-over remounts the route, so no screen keeps the previous identity's state.
- LocaleSync forgets the previous identity's pending consent and choice.
- Spectator reads never send a token, so the public cache key is always a spectator's answer.
- A request keeps the identity it was made for: one waiting for its token through a refused refresh is never sent
  with the next sign-in's token.
- The session publishes only a snapshot that changed, and a retry while signing in is that sign-in.

## Deviations from the design
None.

## Contract requests
None.

## Follow-ups
- **Session lane:** LocaleSync's `useChangeLocale` callbacks ignore an answer that arrives after a hand-over (SEC-E2).
- **F12 (a11y):** after a hand-over's remount, move focus to the route's heading.
- **F07:** the pending top-up in sessionStorage (F02d SEC-N2), unchanged here.
- **packages/live:** `close()` aborts a ticket in flight and stays closed (the card proposed in F02d). Done in F05c.
