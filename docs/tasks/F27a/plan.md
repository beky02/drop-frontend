# F27a — plan

**Auto-approved** (chain + lane mode, lane B; split from F27 at its plan gate, 27 Nov 2026).

## Understanding
Before any V2 screen shows a join, the join's decisions have to be right: the fake server asks for the one-time tick
and answers the 409s in drop-backend's order; the join sends the tick's body only where the server takes it; a busy
answer is resent once after its `Retry-After`, and "Try again" never goes before it may; every deadline runs on a clock
the phone can't move back; and V2's sticky bar is a pure function of the server's drop, the wallet and `/config`.

## Doc conflicts and decisions
- **D1 — the body's gate:** the live-mode middleware refuses a marked body before it leaves (`NOT_AVAILABLE_YET`), and
  mock mode has no gate. So `useJoin` takes `sendsAck` (default: mock mode, or the body marked built): the tick's body
  goes only when ticked and `sendsAck`; in live mode before B20 it is never sent (and the server never asks for it).
- **D2 — the body per tap:** the tick is decided at the tap, so it travels in the action's variables; every resend and
  "Try again" of that action sends the same body with the same key. The re-join after INSUFFICIENT_FUNDS keeps the key
  (rule 5) and sends the tap's own body: the server stores no failure, so the same key with a different body after a
  refusal is a new evaluation, not "a key used for a different request" (contract: "Failures are not stored").
- **D3 — the busy 503** (`INTERNAL` with `Retry-After`: nothing charged or stored) is resent once automatically when
  `Retry-After` ≤ 10 s (`RATE_LIMIT_MAX_WAIT_S`), like a short 429, with the same key. Any final 429 or busy 503 holds
  "Try again" until its `Retry-After` has passed (`retryAt`, a monotonic deadline); a NETWORK or plain 5xx doesn't hold.
- **D4 — monotonic deadlines:** `answer-by.ts` gets a branded `Deadline` (`deadlineIn(ms)`, `monoNow()`, `earliest()`)
  on `performance.now()`; `answerBy(deadline: Deadline, …)`. Every caller changes by a line (the type makes a missed one
  a compile error): `owner.ts`, `use-join.ts`, `use-topup.ts`, `use-topup-flow.ts`, `use-bid.ts` (the tap's resend window
  becomes a `Deadline`), V1 `detail-screen.tsx`.
- **D5 — V2's bar beside V1's:** `detailBar()` in `cta.ts` next to V1's `detailCta()` (V1 Detail stays routed until
  F27b). `joinOpen` decides; when the server doesn't send it (before B20) the fallback is the pre-B20 rule: SCHEDULED
  from `registrationOpensAt`, never LIVE (joins close at the start until B20). An unknown balance offers the join (the
  server decides: no optimistic low state). A POSTPONED status (legacy, until B25) reads as ended (its result says
  postponed).
- **D6 — V2's join views beside V1's:** `joinRefusal()` in `join-view.ts` next to V1's `viewAfterJoinError()`, with
  `nothingCharged` per answer: true for a coded 4xx and the busy 503 / 429 (stored nothing), false for NETWORK and
  UNKNOWN (may have charged). EXCLUDED is a refusal banner in V2 (V1 showed G6).
- **D7 — the mock's order** (0.13.5): existing registration (200) → FLAG_OFF (paid entry, `flags.paidBidding` off) →
  JOIN_CLOSED → ON_BREAK (`me.breakUntil`, safer play on) / EXCLUDED (`me.excludedUntil`) → ENTRY_FEE_ACK_REQUIRED →
  INSUFFICIENT_FUNDS → LIMIT_REACHED_DAILY / _MONTHLY (safer play on; a null limit is none). A 201 with the body sets
  `me.entryFeeAcknowledged`. Scenarios still answer before it.

## Design
- `packages/api/src/mocks/areas/join/handlers.ts`: the order above; reads the optional JSON body.
- `apps/miniapp/src/features/join/use-join.ts`: `join(callbacks, { acknowledge })`; `JoinVariables.acknowledge`;
  `sendsAck` dep; the busy-503 resend in `retry`/`retryDelay`; `retryAt` (state + one timer); `retry()` refused while
  held. Keys, owners, open sends: unchanged.
- `apps/miniapp/src/features/join/join-view.ts`: `joinRefusal(error)` → `{ view, nothingCharged }`.
- `apps/miniapp/src/features/drop/cta.ts`: `detailBar(drop, { signedIn, balanceSantim, topupOn, nowMs, joinClosed })`.
- `apps/miniapp/src/lib/answer-by.ts`: `Deadline`, `deadlineIn`, `monoNow`, `earliest`, `answerBy(deadline)`.
- No query key, no i18n key, no screen. Amounts: only the drop's `entryFeeSantim` passes through the bar.

## Screens and states
None (F27b).

## Files
The spec's `owns`: the join mock, `use-join.ts` (+ test), `join-view.ts` (+ `join-errors.test.ts`), `cta.ts` (+ test),
`answer-by.ts` (+ test), the deadline's callers (`owner.ts` (+ test), `use-topup.ts`, `use-topup-flow.ts`, `use-bid.ts`,
V1 `detail-screen.tsx`), `v1-files.txt` (the lines of files rewritten), `docs/tasks/F27a/**`. Outside it, listed for the
PM: `docs/tasks/F27/{spec,plan}.md`, `docs/tasks/F27b/spec.md`, `docs/tasks/F25a/spec.md` (the move note).

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `features/drop/cta.test.ts` › `detailBar` | each variant from its inputs; the fee is the drop's (a non-default 1,234 santim) |
| 2 | `mocks/areas/join/join.test.ts` | each step of the order wins over the next; ALREADY_JOINED first; the tick's 409 then 201; `entryFeeAcknowledged` after; ON_BREAK / LIMIT_* only with safer play on |
| 3 | `features/join/join-errors.test.ts` | each 409 → its view and `nothingCharged`; unacknowledged + low: the tick, then low, against MSW |
| 4 | `features/join/use-join.test.tsx` | one request per double tap; the same key on a lost answer and a busy 503; a new key after an answer; Try again held through `Retry-After` (fake timers); the body only when ticked and built |
| 5 | `lib/answer-by.test.ts` | `Date.now()` moved back doesn't stretch a deadline |
| 6 | `pnpm verify` | under the lock |

## Risks
Money: the body's gate (never in live mode before B20), the same key on every resend, no early Try again, "nothing
charged" only for answers that stored nothing. Live: the bid's resend window moves to the monotonic clock (`use-bid.ts`):
its tests must still pass; timers cleared on unmount. No UI, no bundle change beyond a few lines.

## Out of scope
Every screen and string (F27b); safer-play hiding (F25a); top-ups (F04g).

## Sub-tasks
None.
