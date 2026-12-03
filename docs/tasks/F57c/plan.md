# F57c plan: a join in ≤ 2 calls

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "start F57c now on its own branch from main (it doesn't
need F64)"). Branch `task/F57c-join-in-two-calls` from local main 3fb03ff. No project-lead scope in lane mode (the PM
keeps the board), as F57b. main's contract copy is 0.13.34 (F64's sync isn't merged yet): F57c uses nothing 0.13.35
changed, and takes it when main is merged in before the final verify.

## Understanding
After F57b a join reads about eight things after Detail has loaded: the join's refetches on Detail (wallet, the drop),
You're in's "answered here" reads (`/drops/{id}/me`, `/wallet`) and `/me`, and the waiting room's money-M1 reads
(`/drops/{id}/me`, `/wallet`) again. The join's 201 already says the user is in, the entry paid and the balance after
(`JoinResult.entryFeeSantim`, `balanceAfterSantim`), and the waiting room's `sub` brings the socket's `you`. This task
lets those answers stand in: the `POST`, and at most one other read.

## Doc conflicts and decisions
- **D1 Detail after a 201** (scope 1): `useJoin(dropId, { leavesOnSuccess: true })` from V2 Detail (it moves on at
  once): on a 200/201 nothing is re-read. The wallet's balance is written from `balanceAfterSantim` (the server's
  number, the owner's "use those numbers"; an older read in flight is cancelled first, so it can't land over it) and
  the wallet is marked stale for its next reader (today's spend and the rest come from its next read). The lists, the
  drop, its `/me` and My drops are marked stale (`refetchType: "none"`). Only for the identity that tapped (a
  hand-over removed its cache). A refusal or an unknown outcome reads as today (the unconfirmed join's re-read needs
  it). V1's unrouted Detail stays on the page after its 201: it keeps reading what is on screen (no option).
- **D2 You're in from this page load's join** (scope 2): the join mutation is keyed (`joinMutationKey(dropId)`); You're
  in takes the latest successful one of this page load, sent as the identity still on screen, at its first render
  (latched). Then "Entry paid" is the answer's `entryFeeSantim` (for ALREADY_JOINED, the existing registration's, as
  the contract says), and "Balance now" the wallet's cache if it was written at or after the answer (the join's own
  write, or a newer read or write), else the answer's `balanceAfterSantim`; `/drops/{id}/me` and `/wallet` aren't read.
  Opened any other way (a reload, a link, a mutation gone after its 5 min), it reads as today (its D2).
- **D3 The drop on You're in and in the waiting room** is read on mount only without one or past its lifetime, not
  because a join marked it (`readOnMountPastLifetime`, lib/use-read-here.ts): the socket holds its live fields there,
  and both re-read it when the socket disagrees. Detail re-reads it (Back from the waiting room shows it joined).
- **D4 The waiting room waits for the `you`** (scope 3): its REST reads (`/drops/{id}/me`, `/wallet`, in WaitGate and
  `useRoomUser`) go out only when the `you` doesn't come: `YOU_WAIT_MS` (1 s) after the socket answered the `sub`
  with a snapshot; at once on the lobby, an offline socket or a stop; after `ANSWER_WAIT_MS` (2 s after the panel; 3 s at first) with no answer at
  all (an unregistered user's scheduled drop gets no snapshot). Latched once due. Money M1 holds unchanged: the card's
  numbers are the `you`'s, or REST's once answered for this page. The live store's own rule (a snapshot without a
  `you` reads REST) is unchanged; the room passes `readRest: true` (unchanged).
- **D5 `/me`** stays marked by the join (`onboarding.dropJoined`) and is read by its next reader (You're in's SMS
  line, the handle): the one read besides the `POST`.
- No contract change, no copy, nothing a user sees changes.
- **After the panel** (review fixes): a 200/201 that may be the server's stored answer (`JoinAnswer.mayBeReplay`: a kept
  key, or an earlier send of the action) never writes the wallet and You're in reads `/wallet` for it (M1, the PM's
  OK); Detail "leaves" only if still mounted when the answer lands (Q2); the waiting room's 1 s counts from a snapshot
  newer than the one held when the `you` was cleared (L1), REST at once after a non-player's snapshot (C2/Q1),
  `ANSWER_WAIT_MS` 2 s under the client's 5 s snapshot wait (L2), the last `you`'s entry kept (L3). Outside `owns`:
  the mock's comment in `packages/api/src/mocks/areas/join/handlers.ts` (C3).

## Design
- `features/join/use-join.ts`: `joinMutationKey`, `JoinAnswer` (`JoinResult` + `answeredAt`), `leavesOnSuccess`,
  the success path's writes (`writeJoinAnswer`).
- `features/join/joined-screen.tsx`: `useJoinAnswer(id, session)`; the reads behind it; the drop's mount rule.
- `features/wait/wait-screen.tsx`: `useRestDue(live)`; the drop's mount rule; `readRest` to `useRoomUser`.
- `features/live/use-room-user.ts`: `readRest` (default true) gates `/drops/{id}/me` and `/wallet`.
- `lib/use-read-here.ts`: `readOnMountPastLifetime(lifetimeMs)`.
- `features/drop/drop-detail.tsx` (outside `owns`): passes `leavesOnSuccess` to `useJoin`.

## Screens and states
None change (the same numbers from the server's answers).

## Files
- The five above; `features/drop/drop-detail.tsx` (outside `owns`: one option).
- Tests: `join/use-join.test.tsx`, `join/joined-screen.test.tsx`, `wait/wait-room.test.tsx` (co-located, outside the
  `owns` list, which names source files).
- `e2e/api-calls.spec.ts`: journey (c)'s budget after Detail has loaded.
- `docs/tasks/F57c/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/api-calls.spec.ts` (c): after Detail has loaded, `POST …/registrations` and at most one other call |
| 2 | `joined-screen.test.tsx` "after this page load's join: reads nothing, shows the join's entry and balance"; "opened without it (a reload): reads /drops/{id}/me and /wallet as before"; `wait-room.test.tsx` "a `you` within 1 s of the sub: no REST read"; "no `you`: both read"; `use-join.test.tsx` "a 201 on a Detail that leaves: the wallet written from balanceAfterSantim, nothing re-read". Each red first |
| 3 | money and live tests green; money-reviewer, live-clock-reviewer |
| 4 | `pnpm verify`, the smoke; the panel: quality, spec, money, live-clock, contract-keeper |

## Risks
- **Money:** a balance from the join's answer: the server's number, written only for the tapping identity, after
  cancelling older reads; You're in prefers a newer wallet write or read. Today's spend is re-read by the wallet's
  next reader. No number before the server's (M1, D2).
- **Live:** the waiting room's REST reads wait up to 1 s after the snapshot (3 s without an answer): the card waits
  that long without a `you` (a spinner, as today while REST is out).
- **Joined shown wrong:** You're in trusts a 200/201 of this page load (the server's); a later cancel goes by the
  socket (its status), as today.

## Out of scope
Everything else in F57's stance (F57b's); F64's token-less reads (merged before this task's final verify).

## Sub-tasks
None.
