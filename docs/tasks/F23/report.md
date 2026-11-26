# F23 — report

## Review brief
- **Sync:** `d26e975 contracts: sync 0.13.2` alone (0.12.1 → 0.13.2; the owner: whatever drop-backend's main has).
- **The gate (live mode):** `packages/api/src/implemented.ts` — `isImplemented(kind, key)`, `notImplementedGate`
  (refuses a marked operation, body, body field, query parameter or enum value with `NOT_AVAILABLE_YET` before fetch);
  `REQUEST_BODY_SCHEMAS` from `scripts/sync-contracts.mjs` links a `$ref`'d body's marks (F22c C1); `client.ts`
  `gateUnimplemented`, set by `apps/miniapp/src/lib/api.ts` when no mocks start.
- **MSW:** the 14 new operations (config, OTP request/verify, sign-up, logout, handles ×2, `PATCH /me/handle`,
  `/me/drops`, notifications ×2, winners, by-code, photo-consent), the changed statuses and codes, joins while LIVE
  before the deadline, no ticket without a session, the bid log for players only while LIVE/PAUSED, no safety stop.
- **packages/live:** the lobby (`LiveDrop.lobby`, `mode`), lifecycle messages outside the room never a gap,
  lifecycle-only follows (`useLiveDrop(id, { lifecycleOnly })`: no snapshot wait), `postponed` with `startAt` moves
  the start (ADR-F12), `paused.remainingMs`, pings 2 s / 5 s with two missed pongs = dead, no ticket without a
  session (`hasSession`, `stopped: "noSession"`), `maxBids`. **core-ts:** `newDeadline` clamps only with a number.
- **Decisions:** the owner's up front (0.13.2; ADR-F12 drafted `proposed`, accepted at the merge; split past ~4 h).
  Split: **F23a** takes the fakes, the sim, today's rooms and AC 5's lobby e2e. Outside `owns`: one line in the V1
  claim screen (`recipientName` nullable), `bid-answer.ts`'s guard, V1 fairness hides a running drop's refused log
  (`features/fairness/drop-log.tsx`), the app's `hasSession` (`lib/live.tsx`), harness tokens (plan D9).
- **Risk:** live/clock (lifecycle-only, the ping rule, gap rule per sub kind), money (live joins in MSW), the gate.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (on `545e98a`'s tree) | `pnpm check` (format fixed after a run; turbo tests, root 179, i18n, generated, static export) |
| build | PASS | `pnpm build` |
| size | PASS: largest `/drop/live` 277.41 kB (main before F21d's merge: 283.25; F21d's split counts) | `pnpm size` |
| e2e static, part A | PASS 523/523 (2.9 min) | `playwright test --project=static` on `3ee7ea1`'s mock build |
| e2e live specs | PASS 186/186 (2.4 min) | `… e2e/{live-room,wait-room,live-socket,live-demo,topup,check-screen}.spec.ts` on the current mock build |
| final `pnpm verify` | PASS in 323 s on `7e65d94` (`main` e6c30c4 merged in at `dc808e2`, F21c included), under the lock 27 Nov 01:29–01:35: e2e live 37, static 661, dev 2, none flaky; size-limit: largest `/drop/live` 277.22 kB | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `d26e975` holds only the sync's 6 files; `pnpm contract:sync --check` clean; `contract.test.ts` coverage: 41 user operations (27 + 14), every default answer through Ajv (1158 tests in that file) |
| 2 | PASS | `implemented.test.ts` 9/9: live refuses an operation, an inline body, a `$ref`'d body field, a query parameter (and an enum value via `unimplementedIn`) with `NOT_AVAILABLE_YET`, `fetch` never called; mock sends all four |
| 3 | PASS | `client.test.ts` › contract 0.13 (F23), 8 tests; the silent-socket test rewritten to two missed pongs |
| 4 | PASS | `clock.test.ts` › newDeadline without a hard stop (13 tests); every golden row as before |
| 5 | SPLIT → F23a | today's e2e passes unchanged on F23's client and MSW (523/523 static, mock build); the lobby e2e is F23a's AC 1 |
| 6 | PASS | below: Tests deleted and rewritten |
| 7 | PASS | `pnpm verify` on `7e65d94` (Automated gate) |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| `clock.test.ts` › newDeadline without a hard stop (13 tests) | null treated as the 3 h stop (`?? 10800`) | 3 failed (hard_stop_caps, hard_stop_with_pause, never clamps); restored 176/176 |
| `implemented.test.ts` (4 live refusals) | the gate lets every request through (`if (hit && false)`) | 4 failed; restored 9/9 |
| `contract.test.ts` › join: open while LIVE (a late join) | the 0.12 rule (`status !== "SCHEDULED"` closes) | failed; restored |
| `contract.test.ts` › bidLog: while PAUSED, 403 NOT_REGISTERED | no player check | failed; restored 1158/1158 |
| `client.test.ts` › silent socket … two pings unanswered | the missed-pong rule removed | failed; restored |
| contract 0.13 › lobby answers the sub; lifecycle ahead isn't a gap | `lobby` not treated as the sub's answer | 2 failed |
| contract 0.13 › lifecycle ahead of the lobby isn't a gap | a lifecycle message outside the room counted as a gap | 2 failed |
| contract 0.13 › lifecycle-only for 30 s | the snapshot wait armed for it | 1 failed |
| contract 0.13 › postponed moves the start; lifecycle-only takes it | `startAt` ignored | 2 failed |
| contract 0.13 › paused remainingMs | the view ignores `remainingMs` | 1 failed |
| contract 0.13 › ping cadence | the idle cadence 2 s | 1 failed |
| contract 0.13 › no ticket without a session | the session check removed | 1 failed |
| contract 0.13 › maxBids | `you.maxBids` ignored | 1 failed; restored 232/232 |

## Tests deleted and rewritten (AC 6)
| File | Change | Why |
|---|---|---|
| `packages/api/src/mocks/contract.test.ts` | "join: closed once the drop is live" → three cases (open while LIVE before the deadline, closed while PAUSED, closed at 0:00); counts 27 → 41 operations, 146 → 215 coded scenarios, 11 → 16 LOST; codes deduped; `unknownFields` follows `oneOf`; the mark keywords added to Ajv; new ticket and bid-log cases | JOIN_CLOSED no longer means "started" (B20); 0.13's operations and codes; `OtpVerifyResult` is a `oneOf` |
| `packages/api/src/mocks/browser-support.test.ts` | the ticket request carries a session | no spectator tickets (B21) |
| `packages/live/src/client.test.ts`, `react.test.tsx` | the harnesses' API clients carry a mock token; "a silent socket … replaced at 6 s" → "… once two pings in a row go unanswered" | no ticket without a session; the 0.13 ping rule |
| `packages/live/src/view.test.ts` | two pause tests send the pre-B21 `paused` (`beforeB21`) | they test the worked-out frozen clock; `remainingMs` now wins when sent |
| `packages/live/src/ws-types.test.ts` | `lobby`, `lobby.tick` samples; `paused` and `postponed` in their 0.13 shape | every server message has a sample |
| `scripts/sync-contracts.test.mjs` | "every table is empty" → "the tables hold 0.13's marks"; two `toEqual` → `toMatchObject` | 0.12.1 had no marks; 0.13.2 has them |
| `apps/miniapp/src/lib/live-demo/sim.test.ts` | the deadline check without `maxDurationS` | the sim plays no hard stop (F37 touches no caller) |
| `e2e/check-screen.spec.ts` | the not-found link's self-test and pin entry deleted | its V1-exempt row is gone (the link is 48 px now) |
| new | `packages/api/src/implemented.test.ts`; `clock.test.ts` and `client.test.ts` blocks | AC 2–4 |

## Self-review
- Server is right, idempotency, money: no screen changed what it shows; MSW decides joins on its clock; no santim
  maths added. The gate refuses before sending, so a refused write consumed no key on the server.
- Clock: `newDeadline` stays the only deadline maths (core-ts); the sim calls it without the cap.
- Static export, boundaries: no route, `next.config` or package boundary change; `packages/api` takes no new
  dependency (plan D3).
- Privacy: no phone number shown; MSW's handle and OTP answers carry no number.
- Copy: none added (the V1 claim screen's empty-name fallback adds no string).
- Docs: plan Files/D9 and the split match the commits.

## Review findings
Panel on `4c15f41`: security, money PASS; spec, quality, contract, live-clock FAIL (1 BLOCKER, 8 MAJOR). Fixes in
`5f1b89a` (api) and `3ed2b04` (live), each proven red then green; not re-reviewed (C1's confirmation by contract-keeper
re-run on that finding alone: **CONFIRMED**, 27 Nov; 1159 tests in `contract.test.ts`).

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| C1 | contract | BLOCKER | ALREADY_JOINED listed as a join 409 (it is a 200) | fixed `5f1b89a`; coverage test fails with it back |
| C2 | contract | MAJOR | a joined user's repeat got JOIN_CLOSED before ALREADY_JOINED | fixed `5f1b89a`; new PAUSED repeat case |
| S1 = Q3 | spec, quality | MAJOR | the gate's enum-value path untested | fixed `5f1b89a`: `implemented-values.test.ts` (query and body values) |
| Q1 = L2 | quality, live-clock | MAJOR | lifecycle-only never live; stale flicker at the 5 s cadence | fixed `3ed2b04` |
| L1 | live-clock | MAJOR | 6 s replace vs 5 s pings on 3G jitter | fixed `3ed2b04`; jitter test |
| L3 | live-clock | MAJOR | the lobby read an older pause's remainingMs; stale ticks | fixed `3ed2b04` |
| Q2 | quality | MAJOR | `stopped: "noSession"` has no screen | rejected here: the V1 rooms are F23a's (split); added to F23a's scope |
| SEC1, M1, Q4, Q5, Q7, L4, S4, S5 | various | MINOR | redaction, a comment, a test bound, `moved`, gate order, ended status, D9, ADR wording | fixed |
| S2 | spec | MINOR | no caller passes lifecycleOnly | F23a's scope |
| S3 = C3 | spec, contract | MINOR | drop-backend main moved to 0.13.3 after the sync | the PM/owner: re-sync before the merge or accept 0.13.2 |
| S6, S7, M2, C4, C5, Q6, L5, L6, L7 | various | MINOR | board rows; screens section; a use-join gate test; visibility ping spacing; gate blind spots; nested bodies; flip pings; session watch; MSW phase maths | follow-ups |

## Gaps
- `GET /config`, OTP, sign-up, handles, notifications, winners, my drops and by-code answer stateless defaults; their
  screen tasks (F25, F30–F33) make them stateful.
- The lobby on today's fakes and rooms is F23a's: until then e2e doesn't exercise `lobby` end to end (unit tests do).
- F22c's AC 2 cross-check against drop-backend's `contract_marks` wasn't re-run by hand (BACKLOG F22c row).
- One background e2e run of the live specs took 1.1 h with 30 failures (timeouts, `locator.click` 60 s); re-run on the
  same code, 186/186 in 2.4 min: load from another lane or a sleeping machine, not the code. Watch the final verify.
- A signed-out session's live client sends at most one ticket (the one that waited for the session to settle, a 401),
  then waits for a session: by design (identity.test.tsx), noted for the security review.

## What changed
- `contracts: sync 0.13.2` (from 0.12.1) and ADR-F12 (proposed): a postponed drop moves its start; no funding gate.
- Live mode never sends what the real server hasn't built (`NOT_AVAILABLE_YET`, the contract's marks, F22c C1).
- MSW plays 0.13: the 14 new operations, joins while LIVE, no ticket without a session, the bid log for players.
- The live client follows 0.13's socket rules (lobby, lifecycle-only, moved start, `remainingMs`, cadenced pings
  with two missed pongs, no ticket without a session); core-ts never clamps without `maxDurationS`.
- Split: F23a takes the fakes, the sim, today's rooms (lobby, `lifecycleOnly`, `noSession`) and the lobby e2e.

## For F23a, F25 and F33 (the PM, 27 Nov)
drop-backend's main is at 0.13.4 now; F23 stays on 0.13.2 as reviewed, and F23a starts with the 0.13.4 sync and its
own contract-keeper pass. From 0.13.3–0.13.4 (drop-backend's CHANGELOG): OTP request, verify and logout are served,
then sign-up and the handle check/suggest; `flags.otpLogin` true; verify's `Idempotency-Key` must be a v4 UUID; the
OTP routes answer 404 when phone login isn't served; `RATE_LIMITED` and `OTP_LOCKED` (with `lockedUntil`) on the OTP
routes; sessions slide 30 days with a 90-day cap; sign-up's demo credit is still `x-pending` (B16a). F33 builds the
screens on them; F25 reads `/config`.

## Deviations from the design
None: no screen changed (the not-found link's height only).

## Contract requests
None. The request statuses (001–020) are the PM's to update (BACKLOG).

## Follow-ups
- F23a (split): the fakes, the sim, today's rooms, the lobby e2e.
- The owner: accept ADR-F12 (proposed) at the merge.
- `.prettierignore` doesn't list `packages/api/src/schema.d.ts`: a `prettier --write` over `src` reformats it and
  `--check-generated` then fails (found here; regenerated with `CONTRACTS_SRC=contracts pnpm contract:sync`).
