# F57c report: a join in ≤ 2 calls

## Review brief
- **The join's 201 on Detail** (`features/join/use-join.ts`; `drop-detail.tsx` passes `leavesOnSuccess`): the
  mutation is keyed (`joinMutationKey`) and returns `JoinAnswer` (`JoinResult` + `answeredAt`). On a 200/201 for a
  page that moves on, `writeJoinAnswer` cancels any wallet read in flight, writes `balanceAfterSantim` into the
  wallet's cache (stamped with the answer's time), and marks the wallet stale. The lists, the drop, its `/me` and My
  drops are marked stale (`refetchType: "none"`). This is only for the identity that tapped. A refusal or an unknown
  outcome reads as before. V1's unrouted Detail is unchanged.
- **You're in** (`joined-screen.tsx`): `useJoinAnswer` takes this page load's newest successful join from the mutation
  cache, latched at the first render, while its tapper is still on screen. "Entry paid" is the answer's
  `entryFeeSantim`. "Balance now" is the wallet cache if it was written at or after the answer, else the answer's
  `balanceAfterSantim`. `/drops/{id}/me` and `/wallet` aren't read. Opened any other way, it reads as before (D2).
- **The waiting room** (`wait-screen.tsx`, `live/use-room-user.ts`'s `readRest`): `useRestDue` holds
  `/drops/{id}/me` and `/wallet` until the socket's `you` fails to come:
  - 1 s after a snapshot (`YOU_WAIT_MS`);
  - at once on the lobby, an offline socket or a stop;
  - after 3 s with no answer at all.

  Money M1 is unchanged.
- **The drop** on You're in and in the waiting room is read on mount only without one or past its lifetime
  (`readOnMountPastLifetime`, `lib/use-read-here.ts`). A join marks it stale for Detail's Back.
- **Risk:**
  - money: a balance taken from the join's answer, the write's race and identity, today's spend left stale until the
    next read;
  - live: the card waits up to 1 s for the `you` before REST;
  - the `/me` that the join marks is the one read besides the `POST`.
- Outside `owns`: `drop-detail.tsx` (one option); co-located tests.

## Automated gate
| check | command | result |
|---|---|---|
| lean gate, first | `pnpm check`, build, size, mock build, area e2e | stopped twice for F64's smoke (the PM's priority); the touched areas' unit tests green (627, then 640 after the review fixes) |
| lean gate, after main (F64, F63) merged | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, e2e api-calls, detail, drop-code, wait-room, live-room, back, session, connection-screens, topup, acceptance, my-drops, home, drops | **PASS**: unit miniapp 2,021, api 1,737, root 385; e2e 346 passed, none flaky; the largest route `/drop/live` 287.31 kB (F64: 286.53 kB, F63's code in between) |
| final, attempt 1 | `pnpm verify` under `final-verify.lock`, on battery (99 %) with `caffeinate -i` | stopped by me: the disk fell to 3 GB free (lane A's e2e alongside); check, build, size and e2e live 100 had passed. The PM cleared the Turbo cache and this worktree's `test-results` (the owner's OK): 12 GB free |
| final, attempt 2 | the same, cold build, on battery (90 %) | **PASS**: unit miniapp 2,021, api 1,737, root 385; e2e live 100, static 1,000, dev 2, no flakes; build; size |
| smoke | `make seed-drop`, `make seed-drop MINUTES=45`, `SMOKE_ADMIN_TOKENS`; `caffeinate -i pnpm smoke` under `smoke.lock` (`DROP_PORT_BASE=4173`), on battery (80 %) | **41 passed, 1 skipped**: F32b (the seed's winner's claim) found no seeded award on `GET /winners`' pages, which tonight's smoke wins pushed off (a known drop-backend dev quirk; F57c touches neither winners nor claims) |

## Call budget (AC 1)
| journey | F57b | F57c |
|---|---|---|
| (c) Detail → join → You're in → waiting room, whole | 14 (F64: 16) | 9 (F64's `/me/drops` on Detail's cold open) |
| (c) after Detail has loaded | 8: wallet ×3, `/drops/{id}/me` ×2, drop, `/me`, the POST | **2: the POST and `/me`** |

## Tests proven
| test | broken to see it fail |
|---|---|
| `use-join.test.tsx` "the wallet's balance from balanceAfterSantim, the rest marked stale, nothing re-read" | `answered` false (as before): the wallet re-read, no write |
| `joined-screen.test.tsx` "reads nothing: You're in, the entry and the balance after it, from the join's answer" | `useJoinAnswer` returning null: the reads went out, the server's entry shown |
| `joined-screen.test.tsx` "a wallet read or write newer than the join's answer wins for the balance" | the answer's balance always: ETB 61 over the newer ETB 59 |
| `joined-screen.test.tsx` "opened without it (a reload, a link): reads /drops/{id}/me and /wallet as before" | both reads disabled: none went out |
| `joined-screen.test.tsx` "a join another identity tapped (a hand-over since) doesn't count: the page reads" | the identity check dropped: the other identity's answer used |
| `wait-room.test.tsx` "a you within 1 s of the sub: no REST read, the card from the you" | REST due at once; `useRoomUser` ungated: reads went out |
| `wait-room.test.tsx` "no you within 1 s of the snapshot: both read, then the card from REST" | never due: no read, no card; due at once: read before the wait |

| `use-join.test.tsx` "a 201 after a lost answer may be the server's stored one: the balance now (higher / lower than its 7500) is read, never overwritten" (review M1) | `mayBeReplay` always false: the stored 7500 written over 17500 and 5000, failed |
| `use-join.test.tsx` "a kept key's 201 (a reload's open join) may be the stored one too" (M1) | `mayBeReplay` from `earlier` only: written, failed |
| `use-join.test.tsx` "a wallet read from before the answer, still out, can't land over the server's balance" (M3) | no cancel: the late ETB 85 landed over 7500, failed |
| `use-join.test.tsx` "the identity that tapped has gone when the answer lands: nothing written" (M3, S2) | no identity check: written, failed |
| `use-join.test.tsx` "a refusal with leavesOnSuccess reads as before" (M3, S2) | the wallet marked stale only: no re-read, failed |
| `joined-screen.test.tsx` "an answer that may be the server's stored one … the balance read here (higher / lower than its)" (M1) | the replay's balance trusted: ETB 75 shown, failed |
| `joined-screen.test.tsx` "reads nothing … (not Detail's cached wallet)" (S1) | the date check dropped: Detail's ETB 85 shown, failed |
| `wait-room.test.tsx` "a resubscribe keeps the old snapshot: the 1 s counts from the fresh one…" (L1, L3) | the held snapshot counted as an answer: REST read, failed; the entry latch dropped: the row gone in the gap, failed |
| `wait-room.test.tsx` "no answer to the sub at all: REST only after ANSWER_WAIT_MS" (Q3) | the wait 0: read at once, failed |
| `wait-room.test.tsx` "the lobby (not in the room): REST at once" (Q3) | the lobby not at once: no read at 100 ms, failed |
| `wait-room.test.tsx` the three registration tests back to their old waits (C2/Q1) | the non-player's snapshot not at once: all three failed |

The e2e budget (c) pins AC 1: a regression of any of the above shows as a call over it (not separately broken: each
mechanism's unit test was).

## Self-review
- **Server is right:** every number is the server's: the join's 200/201 (`entryFeeSantim`, `balanceAfterSantim`), a
  `you`, or a read made for this page. Nothing is shown joined before a 200/201 or the server's read.
- **Money:** integer santim; the wallet write takes the server's balance as it is, with no arithmetic. A newer read or
  write wins on You're in. Today's spend comes from the wallet's next read (it is marked stale).
- **Clock:** untouched. The waiting room's wait uses the live store's `YOU_WAIT_MS`.
- **Idempotency:** untouched. The mutation key is not the idempotency key.
- **Async tests:** each runs the fake clock past the wait it asserts.
- **Static export, privacy, copy:** unchanged; no copy.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | `e2e/api-calls.spec.ts` (c): after Detail has loaded, `POST …/registrations` and `GET /me` (2); the whole journey 9 (with F64's `/me/drops`) |
| 2 | MET | the tests in "Tests proven", each red first: You're in after its own join reads nothing and shows the join's numbers; a reload reads as before; the waiting room with a `you` within 1 s reads no REST, without one both |
| 3 | MET | every number is the join's 200/201 (a fresh one only, review M1), a `you`, or a read for this page; money-reviewer's BLOCKER and live-clock's MAJOR fixed with tests (not re-reviewed) |
| 4 | MET | `pnpm verify` attempt 2 green; the smoke 41 passed (F32b skipped on the seed's award, unrelated); the panel ran (quality, spec, money, live-clock, contract-keeper); no BLOCKER or MAJOR open |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money (contract C1) | BLOCKER | a replayed 200/201 (same key) carries the original `balanceAfterSantim`, stamped "now", written over a newer wallet | fixed: `mayBeReplay` (a kept key, or an earlier send): no write, the wallet re-read; You're in reads `/wallet` for it (the PM's OK); tests with the balance now higher and lower |
| L1 | live-clock | MAJOR | the waiting room's 1 s started at the re-`sub` (the old snapshot kept), not at the fresh snapshot: a slow resubscribe read REST | fixed: the snapshot held when the `you` was cleared doesn't count; test |
| C2/Q1 | contract-keeper, quality | MINOR | a non-player's snapshot waited 1 s for a `you` that never comes | fixed: REST at once; the three registration tests back to their old waits prove it |
| Q2 | quality | MINOR | "leaves" was fixed at the hook's build: a Back before the 201 left the lists only marked stale | fixed: decided when the answer lands (the host still mounted) |
| L2 | live-clock | MINOR | REST at 3 s near the client's 5 s snapshot wait: a slow `/me` on 3G could replace the socket | fixed: `ANSWER_WAIT_MS` 2 s |
| L3 | live-clock | MINOR | "Entry paid" vanished while a resubscribe cleared the `you` | fixed: the last `you`'s entry kept on the page; asserted in L1's test |
| M3/Q4/S2 | money, quality, spec | MINOR | the write's guards (cancel, identity, refusal) untested | fixed: three tests |
| S1 | spec | MINOR | You're in's newer-wallet rule untested against a pre-join cache | fixed: the main test seeds Detail's older wallet |
| Q3/L4 | quality, live-clock | MINOR | the no-answer and lobby branches of the REST wait untested | fixed: two tests (offline and stop: not added) |
| Q5 | quality | MINOR | WaitGate's JSDoc above the new constant; two stacked drop comments | fixed |
| C3 | contract-keeper | MINOR | the mock's comment said screens never take `balanceAfterSantim` | fixed (outside `owns`: a comment) |
| M2 | money | MINOR | the written wallet keeps the pre-join `todaySpentSantim` and `topupRoomSantim` until its next read | accepted: marked stale, so every new reader reads it; the brief pre-read render errs on the safe side |
| M4 | money | MINOR | the waiting room's "answered here" counts the join's own write as an answer | accepted (a join landing while the waiting room is open by a link): the balance is the server's; noted |

Notes: the docblock's "never patched" is reworded (money note). The waiting room's drop shows Detail's copy until the
socket answers (D3, spec note). A cancel after You're in latched its answer goes by the socket's status, as before.

## What changed
- A join on V2 Detail costs the `POST` and `/me` after Detail has loaded (was 8 reads): the 201's answer stands in.
- The wallet takes the join's `balanceAfterSantim` only from a fresh answer; a possible replay re-reads it.
- You're in quotes this page load's join (entry, balance); opened any other way it reads as before.
- The waiting room reads REST only when the socket's `you` doesn't come (1 s after a fresh snapshot, at once for the
  lobby or a non-player, 2 s with no answer).

## Deviations from the design
None (nothing a user sees changes; the waiting room's card can wait up to 1 s, or 2 s, for the `you` before REST).

## Gaps
- Fixes after the panel (M1, L1 and the MINORs) were not re-reviewed; M1 is a money BLOCKER fix: F57c's row goes into
  F12h's scope (the PM, 3 Dec 2026).
- F32b's smoke step skipped (the seed's award off `/winners`' pages), as above.
- The REST wait's offline and stop branches have no test (the lobby, no answer and the non-player's snapshot do).

## Contract requests
None.

## Follow-ups (for the PM)
- F12h: add F57c's row (review M1, a money BLOCKER fix, and L1) and F64's (C1, S1, L1), the PM's instruction.
- M4: the waiting room's "answered here" counts a write (the join's) as an answer: count only fetches, if it matters.
