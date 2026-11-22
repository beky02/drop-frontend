# F02d — report

> **Corrected by F04c (22 Nov 2026).** Two statements below are wrong. D9 protects one request, not an action: a
> join's resend was a new request and ran for the next sign-in. And the F07 follow-up mustn't clear a pending order on
> any 4xx: only a 404 says it isn't this user's, and clearing on a 401 or 403 allows a second payment.

## Review brief
- **Diff:** `git diff task/F05b-fake-live-server...HEAD`. F05b is done but not merged, so `main...HEAD` would
  include F05b too. The change is ~1,000 lines, most of it tests and docs.
- **Session** (`apps/miniapp/src/lib/session.ts`): `SessionSnapshot.identity`. `handOver()` bumps it once, at the
  start of a hand-over: `clear()`, the top of `signIn()`, or a non-refresh `adopt()`. It only bumps after the current
  identity has settled (`claimed`), so the first sign-in and the later steps of the same hand-over change nothing.
- **Live** (`live.tsx`): `follow()` rebuilds on `identity`; the status-based `SETTLED` rule is gone (SEC2).
- **Cache:**
  - `forgetPreviousUser` in `query-client.ts` runs `removeQueries` on `isUserScopedKey` (`packages/api/src/queries.ts`)
    when the identity changes (SEC4). `providers.tsx` subscribes it in an effect.
  - `isUserScopedKey` treats every key as the user's except the spectator's `drops`/`drop` with `signedIn: false`.
  - After review (Q2), matching queries are `reset()` first, so every observer is told, then removed.
- **Re-send (D9, after review SEC-N1):** `session.fetch` sends a 401'd request again only if its bearer was issued
  to the current identity (`issued`, emptied by a hand-over).
- **Where the risk is:**
  - Bumping late, at `adopt()`: the previous balance stays on screen while signing in, because SessionGate keeps the
    route mounted.
  - Bumping twice in one hand-over, which wastes a ticket.
  - A reader that isn't gated by `useSettledSession`: `removeQueries` doesn't notify observers.
- **The user's decisions:** "Approve plan" at the plan gate (D1–D8). On D9, "no preference"; the recommended option
  was implemented.
- **Not done:** a sign-out or account switch flow, a server user id, cancelling mutations on a hand-over.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| First run | FAIL: `prettier --check` on `apps/miniapp/src/lib/session.test.ts` (edited by a script, which skipped the format-on-edit hook); everything before it passed | `pnpm verify` |
| Second run, before the review fixes | PASS | `pnpm verify` |
| Final run, after the review fixes | PASS: 1,527 unit tests (miniapp 222, the rest as below), 401 Playwright (live 14, static 165, dev 2, stories 220), no retries; live build clean; size-limit `/` 254.69 kB, `/drop` 258.78 kB, `/welcome` 245.79 kB, every other route 241.77–241.95 kB, of 300 kB | `pnpm verify` |
| Unit tests (second run) | 1,523 passed: api 424, ui 427, miniapp 218, core-ts 140 (the golden CSVs), live 122, root 113, config 47, i18n 17, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright (second run) | 401 passed (live 14, static 165, dev 2, stories 220); no retries, no failures | `pnpm e2e` |
| size-limit (gzip, first load; second run) | `/` 254.64 kB (F05b 254.42), `/drop` 258.73 kB (F05b 258.61), every other route ≈ 241.8–241.9 kB, of 300 kB | `size-limit` |

## Self-review
- Server is right: no UI, optimistic state or money path touched.
- Money: none touched.
- Clock: none touched.
- Idempotency: a request re-sent after a successful refresh keeps its key, as in F02b. After a hand-over it isn't
  re-sent at all (D9).
- New values: `identity` is compared only in `live.tsx` `follow()` and `forgetPreviousUser`. Nothing else infers
  identity from `status` (grepped `SETTLED`, "changes hands").
- Async tests: `identity.test.tsx` waits for the next identity's balance (or "no balance") and the second socket
  before asserting. The balance check starts at the first render that isn't signed in (the hand-over's start), not at
  the new identity, so a late bump fails it.
- Static export: one `useEffect` in Providers; nothing server-side.
- Boundaries: `isUserScopedKey` is a pure function in `packages/api`. The Providers test uses an inline bridge, not
  `import()` of the mock (lint).
- Copy and screens: none.
- Docs: the plan's Files and AC → tests tables match the code; the lib README and frontend-patterns describe the rule.

## Tests proven
| Test | What was broken | Result |
| --- | --- | --- |
| queries.test.ts › both `isUserScopedKey` tests | `share` public and `signedIn !== true` treated as public | 2 failed |
| session.test.ts › every hand-over test | `handOver()` never bumps | 5 failed |
| session.test.ts › hand-over and existing snapshot tests | `signing-in` claims the identity too (two bumps per hand-over) | 6 failed |
| session.test.ts › "the first sign-in, a reload, refreshes and consent changes keep it" | a refresh adopted as `new` | failed |
| session.test.ts › "a sign-in after anonymous / an error changes it once" | no bump at the top of `signIn()` (only at `adopt()`) | 2 failed |
| live.test.tsx › "rebuilt when the identity changes — not on a refresh or a status change alone" | the F05b status rule (before the change) | failed |
| live.test.tsx › the three rebuild tests | `follow()` never rebuilds | 3 failed |
| identity.test.tsx › the four hand-over tests | `forgetPreviousUser` a no-op (first run, before the code) | 4 failed |
| identity.test.tsx › the four hand-over tests | `invalidateQueries` instead of `removeQueries` | 4 failed |
| identity.test.tsx › "a refused refresh …", "a fall to anonymous …" | the wallet left out of the removal | 2 failed: `[8500, 8500, 20800, …]` includes the previous 8500 |
| identity.test.tsx › "a refused refresh …", "a fall to anonymous …" | bump only at `adopt()` (no bump in `clear()` or `signIn()`) | 2 failed: `[8500, null, 20800, …]` |
| providers.test.tsx › "a hand-over removes the previous identity's queries …" | Providers' `forgetPreviousUser` effect removed | failed |
| session.test.ts › the D9 tests and the F02b refused-refresh test | both `issued` checks removed (F02b's re-send) | 4 failed; before the code: the same 3 new tests, 200/201 instead of 401 |
| session.test.ts › "a join sent with the previous identity's token …" | only the check after `renew()` removed | failed (the join re-sent for the next sign-in: 201) |
| identity.test.tsx › "a refused refresh …" (the memoised chip) | no `reset()` before the removal (review Q2) | failed: the chip kept 8500 and never showed 20800 |
| identity.test.tsx › "a refused refresh …", "a fall to anonymous …" (after Q1's wait for the previous balance) | the wallet left out of the reset and the removal | 2 failed: `[8500, 8500, 8500, 8500, 20800]` |
| identity.test.tsx › the hand-over tests (review L2) | `getToken()` doesn't wait for the sign-in in flight | 3 failed |
| live.test.tsx › "a hand-over starts the refetch rules afresh …" (review L1) | the old trailing timer not cleared on a rebuild | failed |
| live.test.tsx › "a hand-over starts the refetch rules afresh …" (review L1) | `lastRefetch` not cleared on a rebuild | failed |
| live.test.tsx › "a hand-over refetches a cancelled drop again …" (review L1) | `ended` not cleared on a rebuild | failed |

Two guards aren't isolated by a test:
- The `handOver()` calls in `clear()` and in a non-refresh `adopt()`, kept for a future flow (a sign-out, an
  account switch). Today every `clear()` is followed by `signIn()`, which bumps first, and no test can reach them
  without a new public method.
- D9's check before `renew()`. The check after `renew()` already stops the re-send, so this one only avoids a no-op
  refresh replacing the sign-in in flight (review L6), a race no test reaches.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | MET | `session.test.ts` › "identity (F02d)", 7 tests pass. The exact publish sequences: `signing-in 0, signed-in 0 ×4` through a sign-in, refresh and consent; `signing-in 1, signed-in 1` for a refused refresh; `signing-in 1, anonymous 1`; `signing-in 1, signed-in 1` after anonymous or an error |
| 2 | MET | `live.test.tsx`, 5 rebuild tests pass: client counts against the identity, the catch-up, the socket swap under `AppLiveProvider`, and the throttle reset. `identity.test.tsx`: a refresh keeps `["open"]`; each hand-over gives `["closed","open"]`, a second sub, and tickets `[true,true]`, `[true,false]` or `[false,true]`; a ticket asked for during "Try again" waits for the sign-in |
| 3 | MET | `identity.test.tsx`: all 7 seeded keys survive a refresh; only the 2 spectator keys survive each hand-over. The screen and a memoised chip never show the previous balance once the hand-over begins. `providers.test.tsx`: the real Providers does the same. `queries.test.ts`: every key classified |
| 4 | MET | final `pnpm verify` PASS; `/drop` 258.78 of 300 kB (+0.17 kB over F05b) |

## Screens
None: no new screen or state. While a hand-over is signing in, Home and Detail show their existing no-data state,
not the previous balance.

## Review findings
Panel: spec-verifier, quality-reviewer, live-clock-reviewer, security-reviewer, perf-budget, contract-keeper. All
PASS; no BLOCKER or MAJOR.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| SEC-N1 | security (also perf, live-clock and quality notes) | NOTE, pre-existing, high impact | A 401'd request (a join, bid or consent) was re-sent with the next sign-in's token after a refused refresh | Fixed in e74e80b (D9; asked the user: no preference, so the recommendation). Tests: the D9 rows above |
| P1 | perf | MINOR | After a refused refresh, each loading query was fetched twice for the new identity: its re-send plus the new query | Fixed by D9 in e74e80b: the re-send no longer goes out. The signal pass-through the reviewer suggested isn't needed for this |
| Q2 | quality | MINOR | `removeQueries` doesn't notify observers: a reader the session doesn't re-render kept the previous data | Fixed in e74e80b: `reset()` then remove; the memoised chip in `identity.test.tsx` |
| Q1 | quality | MINOR | The hand-over tests didn't wait for the previous balance to be on screen first | Fixed in e74e80b: `mount()` waits for it, and the chip test waits for its own |
| L1 | live-clock | MINOR | No test that a rebuild resets the refetch throttle, the trailing timer and `ended` | Fixed in e74e80b: two tests in `live.test.tsx`, each reset proven |
| L2 | live-clock | MINOR | No test that a ticket asked for during "Try again" waits for the sign-in | Fixed in e74e80b: telebirr held during the retry |
| Q5 | quality | MINOR | Three copies of the expiry helpers | Fixed in e74e80b: `src/test/app.ts` |
| S1 | spec | MINOR | Three test names in plan.md didn't match the code | Fixed: plan.md lists the exact titles |
| S2 | spec | MINOR | The report was missing its gate, AC and findings sections | Fixed: this report |
| C1 | contract | MINOR | A `signedIn: false` query whose retry lands after a sign-in is answered for the token and survives the next hand-over | Follow-up: spectator reads should send no token. It can't happen today: a sign-in from `anonymous` has no UI, and `error` runs no queries (security confirmed) |

Notes, no decision needed:
- S3 (spec): the integration test subscribed the cache before render. It now subscribes from a parent effect, as Providers does.
- N1 (contract): `Me.userId` exists but only after `/me`, too late for D3. The plan's Out of scope says so now.
- N2 (contract): `share` is per user (the server's locale preference), so the classification is right.
- N3 (contract): contract drift against drop-backend's unmerged 0.6.0 (B08). Its own sync PR.
- P2 / L5 (perf, live-clock): `close()` doesn't abort a ticket request in flight. A 401'd one is no longer re-sent (D9); one still waiting in `getToken` goes out and is discarded. Follow-up in `packages/live`.
- P3 (perf): a refresh publishes an unchanged snapshot, so `useSession` readers re-render for nothing (pre-existing).
- Q3 / L3 (quality, live-clock): two overlapping `retry()` calls would bump twice. SessionGate allows one at a time.
- Q4 (quality): the untested guards, listed under Tests proven.
- L4 (live-clock): `close()` doesn't mark a client closed, so a late `subscribe()` on the old client opens an orphan socket for up to `lingerMs` (F05b).
- L6 (live-clock): a no-op refresh could replace the sign-in in flight. D9's first check stops 401s from before a hand-over from reaching `renew()`.
- SEC-N2 (security): the pending top-up in sessionStorage survives a hand-over. Pre-existing; follow-up.
- SEC-N3 (security): LocaleSync's refs survive a hand-over and could send A1's locale choice to the next account. Pre-existing; follow-up.
- SEC-N4 / quality note: a finished mutation's state, such as Home's "Alerts on", survives a hand-over. Pre-existing; follow-up.

## Gaps
- There is no sign-out or account-switch flow, so the `clear()` and `adopt("new")` guards can't be tested from outside.
- The mock API has one user, so the "next user" is the same mock account with a changed balance. The tests prove
  what the app holds, not what a real second account would see.
- No Playwright run of a hand-over in the browser: the mock build can't refuse a refresh from Playwright. Covered in
  jsdom with the real session, Providers, cache and live store.

## What changed
- The session's snapshot carries `identity`: unchanged through the first sign-in, refreshes and consent changes; it
  changes once when a hand-over begins.
- The live store rebuilds its client on that signal instead of the session status (SEC2 closed).
- On the same signal, every query answered for the previous token is reset and removed (SEC4 closed). Which keys
  count is decided next to `queryKeys` (`isUserScopedKey`), and a test covers every key.
- A request that got a 401 is sent again only for the identity it was sent for, so the previous identity's join,
  bid or consent never runs for the next sign-in (D9).

## Deviations from the design
None: no screen changed.

## Contract requests
None.

## Follow-ups
- **Session lane:** remount the route under SessionGate on an identity change (or reset the mutation cache), so a
  finished mutation's state (Alerts on) and mounted refs (LocaleSync, SEC-N3) start fresh (SEC-N4). Done in F02e.
- **Session lane:** spectator reads (`drops`/`drop` with `signedIn: false`) send no token, so the public key can
  never hold a user's answer (C1). Done in F02e.
- **Session lane, cheap:** `publish` skips an unchanged snapshot (P3); `retry()` returns the sign-in in flight (Q3).
  Done in F02e.
- **packages/live:** `close()` aborts a ticket request in flight and marks the client closed (P2, L4, L5). Done in
  F05c.
- **F07 (top-up):** treat a 4xx other than 429 on the pending-top-up check as "not this user's order" and clear it
  (SEC-N2). Possibly a contract request for `NOT_FOUND` on another user's order.
