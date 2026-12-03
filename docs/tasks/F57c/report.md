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
(filled after the lean gate)

## Call budget (AC 1)
| journey | F57b | F57c |
|---|---|---|
| (c) Detail → join → You're in → waiting room, whole | 14 | 8 |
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
(filled at the end)

## Review findings
(filled after the panel)

## Gaps
- The smoke (AC 4) waits for the PM's release (drop-backend's migration window), as F64's does.

## Contract requests
None.

## Follow-ups (for the PM)
