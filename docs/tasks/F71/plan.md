# F71 plan: sync 0.13.38; a lifecycle event's own fields win over a re-read

Auto-approved (chain mode; the PM, 4 Dec 2026: "run /task F71 auto"; L3/L5 folded in, spec c64bab69).

## Understanding
drop-backend's 0.13.38 (B31a, request 025) ends a drop's shared copies about a second after a change, up to 5 s while
it can't hear changes. The sync is descriptions only. The real work: a lifecycle event's own fields must win over a
re-read that still has the old values. Today (F66b) an event only marks the drop's read stale; Detail and You're in
draw the REST drop, so in the degraded case they show the old start or status until a fresher read lands (Detail's F64
late looks: up to ~12 s). With it, F66b's L3 (a read in flight clears the stale mark with its older answer) and L5 (a
resync's snapshot or lobby with a new status tells the app nothing).

## Doc conflicts and decisions
- **D1, F66b doesn't cover it** (checked 4 Dec): `drop-detail.tsx` and `detail-stage.tsx` draw `drop.status` and
  `drop.startAt` (REST); the socket's `moved`/`status` only trigger re-reads. So the change is needed, not just a test.
- **D2, the cache takes the event's fields** (the spec: "the cached drop takes …"), one place for every screen that
  reads the drop (Detail, You're in, the waiting room's REST fallback), rather than an overlay per screen:
  - the live client tells the app the drop's new facts: `onDropChanged(dropId, facts)` replaces F66b's
    `onLifecycle(dropId, type)` (the message's facts, not just its type);
  - `lib/live.tsx`'s `markDropChanged` writes them into the cached `GET /drops/{id}` (only where it differs), records
    them, and marks the read stale as before;
  - for `EVENT_WINS_MS` (6 s: B31a's ≤ 5 s lag and a second) a drop read that contradicts them gets them back and is
    marked stale again (L3: the next reader reads afresh). Past that, the read stands (every later change has its own
    event, which records new facts).
- **D3, the facts per event** (the WS schema): `started` → LIVE; `paused` → PAUSED; `resumed` → LIVE; `closed` → AWARDED
  with a winner, else NO_WINNER (the contract: a drop that ends goes straight to one of them; CLOSED is reserved);
  `cancelled` → CANCELLED; `postponed` → its `startAt` and `postponedFromStartAt` (an old gate postpone without them:
  no facts, only the stale mark). Not taken: `started`/`resumed`'s `deadlineAt` (it moves with every bid and the
  contract says never to count down from a shared one) and `closed`'s `winnerHandle` (no screen reads it from the drop's
  read) (reviews S3, C3). A kept AWARDED is met by a later FULFILLED or FORFEITED (review C2).
- **D2's limits (reviews C1, S2, L3):** the 6 s run from when the event reaches the phone to when a read's answer does;
  an answer sent from a pre-change copy that arrives more than 6 s after the event (a slow 3G download, or a read sent
  before the event and answered late) stands, and Detail's late looks recover it. Anchoring on when the read was sent
  is a follow-up.
- **D4, L5:** a resync's snapshot or lobby whose status (or a snapshot's start) differs from what the channel held
  tells the app the same way. A channel's first one isn't a change (Detail's F64 re-read handles a first disagreement).
  The facts are written keeping the read's age (`updatedAt`), so a patched read doesn't count as freshly read.
- **D5, files outside the first owns:** `e2e/live-backend.smoke.ts` (scope 3's comment naming B31a);
  `packages/live/src/client.ts` beyond L5 (the callback's facts: the smallest way for the app to know what changed).
- **Out of the spec's reach (PM):** BACKLOG §3's 0.13.38 row (the PM's file in lane mode).

## Design
- `packages/live/src/client.ts`: `DropFacts` (`status?`, `startAt?`, `postponedFromStartAt?`); `factsOf(message)`;
  `onDropChanged` told before applying a lifecycle message (as F66b's), and after a snapshot/lobby that changed the
  channel's facts (L5).
- `apps/miniapp/src/lib/live.tsx`: `markDropChanged(queryClient)(dropId, facts)` (write, record, stale-mark) and the
  guard: one query-cache subscription per QueryClient that re-applies recent facts to a contradicting drop read.
- No API call added; no copy; no screen change beyond what the cache now says.

## Screens and states
None new. Detail and You're in show the event's start or status at once (existing states).

## Files
- `contracts/**`, `packages/api/src/schema.d.ts`, `packages/live/src/ws-types.ts`, `implemented.gen.ts`: the sync (done).
- `packages/live/src/client.ts` (+ `client.test.ts`): `onDropChanged` and its facts; L5.
- `apps/miniapp/src/lib/live.tsx` (+ `live.test.tsx`): the cache takes the facts; the guard (L3).
- `apps/miniapp/src/features/drop/drop-detail.test.tsx`: the spec's two ACs on Detail; F64's two start tests now pin the
  event's status (shown at once, kept over a re-read of the old copy), their fake answering a re-sub after the start with
  the live lobby as drop-backend does.
- `apps/miniapp/src/features/join/joined-screen.test.tsx` (outside the first owns, test only): its start test pins the
  event's status in the drop's read instead of a re-read (no longer needed).
- `e2e/live-backend.smoke.ts`: the 6 s wait's comment names B31a.
- `docs/contract-requests/025-shared-copy-dropped-on-admin-change.md`: → synced.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| a `postponed` moves Detail's start; a later re-read with the old start doesn't move it back | `drop-detail.test.tsx` | the server's copy unchanged (degraded): "Moved to" stays after the re-read |
| a `cancelled`'s status survives a re-read that still says SCHEDULED | `drop-detail.test.tsx` | the stage/bar stay ended after the re-read |
| facts per event; L5's resync | `client.test.ts` | `onDropChanged` calls |
| the cache takes the facts; a contradicting read within 6 s gets them back and is stale (L3); past it, the read stands | `live.test.tsx` | QueryClient state |
| the smoke at 0.13.38 | `pnpm smoke` | relevant (a contract sync) |

## Risks
- Live: the guard must never keep an old value past the window or over a newer event (tests); `setQueryData` from a cache
  event mustn't loop (it re-applies only on a contradiction).
- Bundle: `/drop/live` has 1.08 kB left; the change is a few hundred bytes (size-limit checked).
- Server is right: the event is the server's word (the WS schema's rule); nothing is guessed.

## Out of scope
A prize's end and a winner's handle sooner; `started` outside the room changing the live view (the view keeps its rules;
only the cache takes LIVE).

## Sub-tasks
None (XS–S, ~1.5 h with L3/L5).
