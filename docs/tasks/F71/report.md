# F71 report: sync 0.13.38; a lifecycle event's own fields win over a re-read

## Review brief
- **The sync** (54969ee8): `pnpm contract:sync` 0.13.37 → 0.13.38 (B31a, request 025): descriptions only; the generated
  files change in comments and doc text. Request 025 → `synced`.
- **The event's own fields win** (plan D1–D3): F66b only marked the drop stale, and Detail drew the REST copy, so in
  B31a's ≤ 5 s degraded case it showed the old start or status. Now:
  - `packages/live/src/client.ts`: `onDropChanged(dropId, facts)` replaces F66b's `onLifecycle(dropId, type)`: a start
    or resume → LIVE, a pause → PAUSED, a close → AWARDED or NO_WINNER, a cancel → CANCELLED, a postpone → its
    `startAt`/`postponedFromStartAt`; a resync's snapshot or lobby with a new status (F66b L5; a new start only marks the
    drop stale, since a snapshot has no `postponedFromStartAt`).
  - `apps/miniapp/src/lib/live.tsx`: `markDropChanged(queryClient)(dropId, facts)` writes the facts into the cached
    `GET /drops/{id}` (keeping the read's age) and, for `EVENT_WINS_MS` (6 s), a drop read that still says otherwise gets
    them back and is marked stale again (F66b L3: a read already on its way when the event came).
- **Tests:** Detail's postpone and cancel ACs; F64's two start tests and You're in's start test now pin the event's
  status (their re-reads aren't needed any more).
- **Risk:** live (the guard's window, no loop, a newer event's facts replace an older one's), bundle (`/drop/live`).
- **Not done:** `started` outside the room still changes nothing in the live view (only the cache takes LIVE).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `drop-detail.test.tsx` "a postpone moves Detail's start at once, and the re-reads … don't move it back" | main (the REST copy drawn) / the guard off | red / red |
| `drop-detail.test.tsx` "a cancel's status survives the re-reads that still say SCHEDULED" | main / the guard off | red / red |
| `drop-detail.test.tsx` "the start's re-reads are the shared copy …: the stage stays live" | the guard off | red |
| `client.test.ts` the three `onDropChanged` tests (facts per event; pause/resume/repeat while awaiting; L5's resync) | main's `onLifecycle` (types only, no resync) | red, 3 |
| `live.test.tsx` the facts in the cache; a read within 6 s gets them back (past 6 s it stands); a read in flight (L3) | main's `markDropChanged` (stale mark only) / the guard off | red, 4 / red, 2 |

## Self-review
- Server is right: the facts are the server's own (the WS schema: an event's fields win); nothing guessed; a read past
  6 s stands.
- Money: not touched.
- Clock: no countdown change; `EVENT_WINS_MS` is a cache window, not a clock.
- Idempotency: not touched.
- New values: `DropFacts` only from `lifecycleFacts`/`heldFacts`; written only into `queryKeys.drop(id)` (not the user's
  `/me`); `updatedAt` kept, so a patched read doesn't count as freshly read.
- Async tests: the Detail tests count the re-reads before asserting the screen.
- Static export, boundaries, copy: unchanged; no copy added.

## Automated gate
| check | result | command |
|---|---|---|
| lean gate | PASS: check, build, size, mock build; e2e detail, wait-room, api-calls, connection-screens, back, live-demo green. Two mixed runs at load 6–8 each lost a different cluster (live-demo's panel tests once; connection-screens' outage scenarios and api-calls (j) once), each green alone right after (live-demo 16/16 on 3 workers, connection-screens 20/20, api-calls 16/16): load, not the code | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, `npx playwright test --project=static …` |
| size-limit | PASS: `/drop/live` 289.37 kB (F66b: 288.92 kB, +0.45 kB; 0.63 kB left of 290) | `pnpm size` |
| the call budget | "e-hidden-home" 0, every other row as before | `e2e/api-calls.spec.ts` |
