# F72 plan: F12h's minors and the small leftovers

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Lane B's next is F72. Run `/task F72 auto`"). Branch
`task/F72-minors` from local main 028b91f4. No project-lead scope in lane mode. Final verify and smoke wait for AC (the PM).

## Understanding
F12h passed every row and left 15 MINORs; this batches them with the small leftovers. Three session gaps close: a
sign-in that replaces a login tells that login's other tabs, a tab waiting for the lock refuses a login logged out
meanwhile, and the lost-answer retry's resends stay inside the server's 30 s window. The tap latch stops trusting the
wall clock; the legal links' tap boxes stop overlapping; the release check's loopback pattern widens; and six test-hygiene
items harden tests F12h found weak.

## Doc conflicts and decisions
- **D1 SEC-N1:** `signIn` posts `{type:"logout", login}` for the login it replaced (only when one was kept here).
- **D2 SEC-N2:** the session remembers every login a logout message named, for the page's life; a launch whose kept
  token belongs to one refuses (signed out, nothing sent, the slot left: a revoked family fails closed elsewhere).
- **D3 C2:** after a lost answer, a resend (the retry or a wait-and-resend) starts only while `now − firstSent` + its wait
  is under 28 s (the server's 30 s from its rotation, which comes after the first send; 2 s for the trip). A 429 past it
  stays "not used" (proven unused), a 503 past it is lost (sign in again), as today's cap does. SEC4's test title says
  what it proves (the retry within 22 s of the first send).
- **D4 m2:** the tap latch counts on `performance.now()` (monotonic), capped at `DOUBLE_TAP_MS`.
- **D5 MN2 is already pinned:** F66a's double-tap test (`detail-sheet-back.test.tsx:289`) asserts "ETB 85 → ETB 75" after
  the 201 and never "ETB 65" (F12h quality: it fails with the fix reverted). F72 proves that red again; no new
  assertion. MN1: the comment only.
- **D6 The legal links:** the "·" gets `mx-s-2` (6 px each side), so the two links' 48 px boxes (8 px padding each side,
  pulled back by the negative margin) no longer meet; the line is otherwise the same. Proven by an e2e layout assertion
  (Terms' box ends before Privacy's starts) on Welcome, log in and sign up, en and am.
- **D7 Q3:** the storage keys move to `lib/session-keys.ts` (no imports), used by `session.ts`, the smoke and
  `auth-stay.spec.ts` (outside `owns`: the new module).
- **D8 Q1:** `longTimers()` skips only TanStack's cache collection (its `removable` module), so a TanStack retry's long
  sleep is seen; a test shows it.
- **D9 Q2:** the guard is reachable: a JOIN_CLOSED answer landing after ✕ while the close's Back is still on its way calls
  `setSheet(null)` again. A test holds that answer and counts one Back.
- **D10 `signup-consent-am`** isn't one line (its refusal needs a mocked VALIDATION and a new consent version in the
  e2e helper): left out, as the spec allows.
- **D11 Lane A's files:** `lib/live.tsx` is only imported (Q5 reads `YOU_WAIT_MS`), never edited.

## Design
- `lib/session.ts`: D1 (signIn), D2 (`loggedOut` set; the listener adds; `launchRefresh` refuses), D3 (`firstSentAt`;
  the wait loop's bound; `RETRY_SEND_BY_MS = 28_000`).
- `features/join/pay-tap.ts`: D4. `features/auth/components/legal-line.tsx`: D6. `scripts/api-mode.mjs`: the loopback
  pattern (127/8, 0.0.0.0, `[::1]` and its long forms, `localhost.`, any case, any path).
- Tests and hygiene as D5, D7–D9; C1: e2e (j) answers with snapshot + you.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Auth (A1, A2, A4) | `/welcome`, `/login`, `/signup` | the legal line (6 px more around the "·") | auth.spec's states (existing `checkScreen`) | `auth-*`, `login-*`, `signup-*` |

## Files
- `apps/miniapp/src/lib/session.ts`, `session.test.ts`; `lib/session-keys.ts` (new, outside `owns`: D7).
- `apps/miniapp/src/features/join/pay-tap.ts` (+ new `pay-tap.test.ts`).
- `packages/api/src/queries/wallet.ts` (comment).
- `apps/miniapp/src/features/drop/detail-sheet-back.test.tsx` (Q2's test).
- `apps/miniapp/src/features/auth/login-screen.test.tsx`, `code-screen.test.tsx` (Q1).
- `apps/miniapp/src/features/live/room-bid.test.tsx` (Q5).
- `apps/miniapp/src/features/auth/components/legal-line.tsx`; `e2e/auth.spec.ts` (the boxes' layout test).
- `e2e/api-calls.spec.ts` (C1), `e2e/live-backend.smoke.ts` and `e2e/auth-stay.spec.ts` (Q3), `e2e/smoke-order.test.ts`
  (Q4).
- `scripts/api-mode.mjs`, `scripts/api-mode.test.mjs` (SEC4).
- `docs/tasks/F72/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `session.test.ts`: SEC-N1 (the replaced login's other tab signs out), SEC-N2 (a launch waiting for the lock after a logout doesn't sign in), C2 (no resend at or past 28 s); `pay-tap.test.ts` (a clock jump back); MN2 (`detail-sheet-back.test.tsx:289` red without `paidFrom`); `api-mode.test.mjs` (the new spellings refused); e2e `auth.spec.ts` (the boxes don't overlap) |
| 2 | the hygiene: every existing test green; Q1's, Q2's, Q4's new checks red first |
| 3 | `checkScreen()` on Welcome, log in, sign up (en, am); the smoke (on AC); `pnpm verify` (on AC); the panel: security (lead), money, quality, spec, design-match |

## Risks
- **Security (session):** each change red first; the session suite stays green; the smoke.
- **The release check:** a too-wide pattern could flag a real https base: tests for `https://api.drop.et/v1` passing.
- **UI:** 12 px wider legal line; `checkScreen` on 360 px in both languages.

## Out of scope
m1 (F62); F71's and F62's files; Try again's countdown; `signup-consent-am` (D10).

## Sub-tasks
None.
