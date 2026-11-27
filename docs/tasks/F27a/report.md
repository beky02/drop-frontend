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
| build, size | PASS; largest route 282.45 kB (F25 282.37: no screen) | `pnpm build`, `pnpm size` |
| e2e | PASS: live 37, static 682/682 | `playwright test --project=live`, `--project=static` |
| final `pnpm verify` | PASS in 231 s on `8e21b7f` (`main` 31e7a65 merged in), under the lock (removed): e2e live 37, static 682, dev 2, none flaky; size-limit 37/37, largest 282.48 kB | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `features/drop/cta.test.ts` › detailBar (18): each variant; the fee is the drop's 1,234 santim |
| 2 | PASS | `mocks/areas/join/join.test.ts` (8): the order step by step, ALREADY_JOINED first, the tick 409 → 201, `entryFeeAcknowledged` after, a refused join with the body records nothing, ON_BREAK / LIMIT_* never with safer play off, a free entry never FLAG_OFF |
| 3 | PASS | `features/join/join-errors.test.ts` (12): every answer → its view and `nothingCharged`; the tick then low against MSW |
| 4 | PASS | `features/join/use-join.test.tsx` › F27a (10): double tap, lost answer, busy 503 resend, new key after a refusal, Try again held (429 and busy 503, fake timers), a short Retry-After answered again, no hold without an answer, the body ticked / unticked / not taken |
| 5 | PASS | `lib/answer-by.test.ts` › monotonic deadlines (3) |
| 6 | PASS | `pnpm verify` on `8e21b7f`, above |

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
| answer-by › a sleep ends it; msLeft (2) | `msLeft` on the monotonic clock only | failed; restored (and wall-only fails "moved back") |
| bid › a resend held over a sleep isn't sent (L1) | `msLeft` on the monotonic clock only | failed; restored |
| use-join › a tap during the hold (Q1) | the hold check in `join()` removed | failed; restored |
| use-join › the re-join after INSUFFICIENT_FUNDS carries the tick (M2) | the stored tick ignored | failed; restored |
| use-join › an open send from another screen (M3) | `mayHaveCharged = earlier` | failed; restored |
| use-join › /me refetched (C3) | the invalidation removed | failed; restored |
| use-join › a busy 503 sent again once (Q5) | `failures < 1` removed | failed; restored |
| join-errors › 422 and the busy 503 (M1, M3) | (before the fix) | 2 failed; pass |
| cta › exactly the fee (Q9) | `<` → `<=` | failed; restored |
| join mock › a malformed body is 422 (C2) | read as no body | 3 failed; restored |

## Review findings
Panel on `d74a8df`: spec PASS, contract PASS, quality FAIL (Q1 MAJOR), money FAIL (M1, M2, M3 MAJOR), live-clock FAIL
(L1 MAJOR). Fixes in `b6ef608`, `f2515ee`, `7d77454`, each proven red then green (below); not re-reviewed (no BLOCKER).

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | the bid's resend window only on `performance.now()`, which stands still while the phone sleeps: a resend could leave minutes after the tap | fixed `b6ef608`: a `Deadline` ends when either clock says so (opaque; `msLeft`, `passed`); tests "a sleep … ends it", bid "a resend held over a sleep isn't sent" |
| Q1 = M4 = L4 | quality, money, live-clock | MAJOR | `join()` went round the Retry-After hold (it is the same join, same key) | fixed `f2515ee`: `join()` waits too; test "a tap on Join during the hold sends nothing" |
| M2 = C1 = Q2 | money, contract, quality | MAJOR | the tick didn't travel with a kept key: 422 after a lost answer, or the tick asked again after a top-up (rule 5) | fixed `f2515ee`: the tick is stored beside the key (`join-key.ts` `acknowledged`); every later send with it carries the body; tests after a lost answer, across a remount after INSUFFICIENT_FUNDS, and with no storage |
| M3 | money | MAJOR | `mayHaveCharged` ignored open sends kept from another screen | fixed `f2515ee`: any open send counts; the busy 503 never says "nothing charged" (another join is under way, `7d77454`); test |
| M1 | money | MAJOR | a 422 VALIDATION said "nothing was charged" (the key may hold a 201) | fixed `7d77454`: unknown, not charged-free; test |
| C3 = S5 | contract, spec | MINOR | `/me` not refetched after a ticked join | fixed `f2515ee`: after a ticked send and on ENTRY_FEE_ACK_REQUIRED |
| C2 | contract | MINOR | the mock took any other body as "no body" | fixed `7d77454`: 422 VALIDATION first; tests |
| S1 | spec | MINOR | the live default `SENDS_ACK` untested | fixed: `sendsAckIn(mode)` and a test |
| S4 | spec | MINOR | V1 Detail's Try again didn't show the hold | fixed: `busy` reads `retryHeld` |
| Q4 = L2 | quality, live-clock | MINOR | the brand let `Date.now()` arithmetic compile | fixed with L1 (opaque) |
| Q5, Q6, Q8, Q9 | quality | MINOR | busy resend "once" unproven; a thin timing margin; a self-measured clock test; three bar cases and the exact low view | fixed (tests) |
| S2 | spec | MINOR | F25a still claimed the moved work | fixed: its title and AC 2 say moved; the PM trims its `owns` |
| S3 | spec | MINOR | README has no F27a/F27b rows | for the PM (lane rule) |
| L3 | live-clock | MINOR | `detailBar`'s phone clock, `joinClosed` latched | follow-up in F27b's Notes (server-corrected now from the ticker) |
| Q3 | quality | MINOR | the busy check written in three hooks | follow-up: `isBusy`/`busyDelayMs` in `packages/api/src/retry.ts` (outside owns) |
| Q7 | quality | MINOR | J19 waits a real second | follow-up: the V1 file goes with F27b |
| C4 | contract | MINOR (on main) | the mock never answers a join's in-flight duplicate with the busy 503 | follow-up (`mocks/respond.ts`) |
| M5 | money | MINOR | with safer play on, a free entry can be LIMIT_REACHED_* | follow-up: confirm with drop-backend |
| — | money | note | top-up and owner waits now also end on the wall clock after a sleep (the safe side) | — |
| — | contract | note | a joined user on a paused drop gets `paused`, not "enter live" | kept: the spec's "paused → no button" |

## Real backend
Not run for F27a: it adds no app flow the smoke can drive (no screen; the logic is covered against the mock's 0.13.5
order). The PM's live join run (sign-up with demo money, Detail, join, You're in) is F27b's, with its screens; F25's
smoke already joined a seeded drop on drop-backend 0.13.5 through the API.

## Gaps
- The in-memory path for a kept tick (`open.action.acknowledge`) is a second safety net: the key store keeps what it
  wrote even without storage, so no test reaches it alone (it matters only when a storage read throws).
- A sleep is modelled by moving the wall clock under fake timers; no device run (F12).
- The Retry-After hold lives in the screen's hook: after a reload, a tap goes at once (same key, so never charged twice;
  the server may answer 429 again). Keeping it beside the key is a follow-up if F27b wants it.
- V1 `join.test.tsx` "a final 429 keeps the key": the error page's Try again is busy through the 30 s hold now (S4).

## Tests changed
- `features/join/money-actions.test.tsx` J19: a busy 503 is now resent by itself after its `Retry-After`; the resend's
  403 is still a refusal (the test's point), reached without a Try again tap.
- `lib/owner.test.ts`, `features/topup/use-topup.test.ts`: deadlines built with `deadlineIn()`.

## What changed
- The join mock answers in drop-backend's order with the one-time tick (and 422 for a malformed body).
- `useJoin`: one request per double tap; the tick's body travels with its key where the server takes it; a short busy
  503 is resent once; every join entry waits for `Retry-After`; "nothing charged" only when nothing may have charged.
- `joinRefusal` and `detailBar`: V2's join views and sticky bar as pure functions, for F27b.
- Deadlines end on whichever clock passes first (a clock moved back or a sleep can't stretch them); the bid's resend
  window uses it.

## Deviations from the design
None (no screen).

## Contract requests
None.

## Follow-ups
- For F27b (in its spec's Notes): pass `mayHaveCharged` to `joinRefusal`; show the hold on every join entry; a
  server-corrected now for `detailBar` and `joinClosed` reset; the owner's free-entry tick question.
- `isBusy` / `busyDelayMs` / `shouldRetryBusy` into `packages/api/src/retry.ts`, used by the join, the bid and
  `joinRefusal` (Q3).
- The mock: a join's in-flight duplicate answers the busy 503 (C4, `mocks/respond.ts`); a free entry and the limits
  with safer play on (M5, confirm with drop-backend).
- For the PM: README rows for F27a and F27b; trim F25a's `owns` (`mocks/areas/join/**`, `features/join/join-sheets.tsx`,
  `e2e/detail.ts`); F04f's spec lists A4 and the Retry-After row, done here.

