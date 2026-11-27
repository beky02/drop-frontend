# F27a — report

## Review brief
- **Split** from F27 at its plan gate (the lead: L, ~5–6 h): F27a the join's logic, no screen; F27b the screens, with
  the owner's questions in its spec. F25a's join half (its AC 2) moved here (`docs/tasks/F27/plan.md` D1–D4).
- **The join mock** (`packages/api/src/mocks/areas/join/handlers.ts`): drop-backend's order (0.13.5): existing
  registration (200) → FLAG_OFF → JOIN_CLOSED → ON_BREAK (safer play) / EXCLUDED → ENTRY_FEE_ACK_REQUIRED →
  INSUFFICIENT_FUNDS → LIMIT_* (safer play); the optional body; a 201 with it records `entryFeeAcknowledged`.
- **`useJoin`** (`features/join/use-join.ts`): one request per double tap (a synchronous guard: two taps before React
  re-rendered sent two); the tick's body per tap, only where the server takes it (`sendsAck`: mock mode, or B20 marked
  built); a short busy 503 resent once with its key; "Try again" held through a final 429's / busy 503's `Retry-After`
  (`retryHeld`, `retryAt`); `mayHaveCharged` exposed.
- **`joinRefusal`** (`join-view.ts`, beside V1's): every answer → V2's view and whether "nothing was charged" may be said.
- **`detailBar`** (`features/drop/cta.ts`, beside V1's): V2's sticky bar; `joinOpen`, else the pre-B20 rule.
- **Monotonic deadlines** (`lib/answer-by.ts`): a branded `Deadline` on `performance.now()`; callers changed by a line:
  `lib/owner.ts`, `features/topup/use-topup.ts`, `use-topup-flow.ts`, `features/live/use-bid.ts` (the tap's resend
  window), V1 `features/drop/detail-screen.tsx`, `use-join.ts`.
- **Risk:** money (the body's gate, same key on every resend, no early Try again, "nothing charged"), live (the bid's
  resend window on the new clock). No screen, no string, no query key.

## Self-review
- Server is right: no balance, "joined" or bar change before an answer; the join still invalidates wallet, lists and the
  drop on every answer (unchanged).
- Money: `detailBar` passes only the drop's `entryFeeSantim` (the test uses 1,234 santim); no literal fee in app code.
- Clock: deadlines on `performance.now()`; `detailBar` reads the phone's clock only for "opens at" and the pre-B20 rule
  (as V1's did, contract request 010).
- Idempotency: the same key on the busy resend and on Try again; a new key after a coded refusal; one request per double
  tap; the tick's body travels with the action (every resend of a tap sends the same request).
- New values: `retryHeld`/`retryAt`/`mayHaveCharged` read by nothing yet (F27b); `sendsAck` defaults from `API_MODE`
  and the contract's mark.
- Async tests: the hook tests wait on the held sends and jump the fake clock; the mock tests read the answers.
- Static export, boundaries, privacy, copy: untouched (no screen, no string).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (after the hold's timer always fires from a timeout: React's lint refused a synchronous setState in the effect) | `pnpm check` |
| build, size | PASS; largest route 282.37 kB (unchanged: no screen) | `pnpm build`, `pnpm size` |
| e2e | PASS: live 37, static 682/682 | `playwright test --project=live`, `--project=static` |
| final `pnpm verify` | pending | under the lock |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `features/drop/cta.test.ts` › detailBar (18): each variant; the fee is the drop's 1,234 santim |
| 2 | PASS | `mocks/areas/join/join.test.ts` (8): the order step by step, ALREADY_JOINED first, the tick 409 → 201, `entryFeeAcknowledged` after, a refused join with the body records nothing, ON_BREAK / LIMIT_* never with safer play off, a free entry never FLAG_OFF |
| 3 | PASS | `features/join/join-errors.test.ts` (12): every answer → its view and `nothingCharged`; the tick then low against MSW |
| 4 | PASS | `features/join/use-join.test.tsx` › F27a (10): double tap, lost answer, busy 503 resend, new key after a refusal, Try again held (429 and busy 503, fake timers), a short Retry-After answered again, no hold without an answer, the body ticked / unticked / not taken |
| 5 | PASS | `lib/answer-by.test.ts` › monotonic deadlines (3) |
| 6 | pending | the final `pnpm verify` |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| answer-by › Date.now() moved back / forward (2) | `monoNow` on `Date.now()` | 2 failed; restored |
| join mock › each code wins over the next | ENTRY_FEE_ACK_REQUIRED after INSUFFICIENT_FUNDS | failed; restored |
| join mock › a refused join with the body records nothing | the tick recorded before the checks | failed; restored |
| join mock › safer play off: no break, no limits | the safer-play guards removed | failed; restored |
| join-errors › an earlier send may have charged | `mayHaveCharged` ignored | failed; restored |
| join-errors › the busy 503 stored nothing | the busy rule removed | failed; restored |
| use-join › a double tap sends one request | the synchronous guard removed (found a real gap first: two taps sent two) | failed; restored |
| use-join › Try again held (429, busy 503) | the hold check removed | 2 failed; restored |
| use-join › a busy 503 is sent again once | the busy resend removed | failed; restored |
| use-join › live mode before B20 sends no body | `sendsAck` ignored | failed; restored |
| cta › detailBar (5) | a literal 1,000 fee | 5 failed; restored |
| cta › no joinOpen: never live | the pre-B20 rule opening live drops | failed; restored |
| cta › low (2) | the low check removed | 2 failed; restored |

## Tests changed
- `features/join/money-actions.test.tsx` J19: a busy 503 is now resent by itself after its `Retry-After`; the resend's
  403 is still a refusal (the test's point), reached without a Try again tap.
- `lib/owner.test.ts`, `features/topup/use-topup.test.ts`: deadlines built with `deadlineIn()`.
