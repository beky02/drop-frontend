# F02d — report

## Review brief
- **Diff:** `git diff task/F05b-fake-live-server...HEAD`. F05b is done but not merged, so `main...HEAD` would
  include F05b too. The change is ~720 lines, most of it tests.
- **Session** (`apps/miniapp/src/lib/session.ts`): `SessionSnapshot.identity`. `handOver()` bumps it once, at the
  start of a hand-over: `clear()`, the top of `signIn()`, or a non-refresh `adopt()`. It only bumps after the current
  identity has settled (`claimed`), so the first sign-in and the later steps of the same hand-over change nothing.
- **Live** (`live.tsx`): `follow()` rebuilds on `identity`; the status-based `SETTLED` rule is gone (SEC2).
- **Cache:**
  - `forgetPreviousUser` in `query-client.ts` runs `removeQueries` on `isUserScopedKey` (`packages/api/src/queries.ts`)
    when the identity changes (SEC4). `providers.tsx` subscribes it in an effect.
  - `isUserScopedKey` treats every key as the user's except the spectator's `drops`/`drop` with `signedIn: false`.
- **Where the risk is:**
  - Bumping late, at `adopt()`: the previous balance stays on screen while signing in, because SessionGate keeps the
    route mounted.
  - Bumping twice in one hand-over, which wastes a ticket.
  - A reader that isn't gated by `useSettledSession`: `removeQueries` doesn't notify observers.
- **The user's decision:** "Approve plan" at the plan gate, with D1–D8 as written.
- **Not done:** a sign-out or account switch flow, a server user id, cancelling mutations on a hand-over.

## Self-review
- Server is right: no UI, optimistic state or money path touched.
- Money: none touched.
- Clock: none touched.
- Idempotency: none touched. A request retried after a refused refresh keeps its key, as before (F02b).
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

`clear()`'s and a non-refresh `adopt()`'s `handOver()` are guards for a future flow (a sign-out, an account switch).
Today every `clear()` is followed by `signIn()`, which bumps first. No test isolates them, and none can without a
new public method.
