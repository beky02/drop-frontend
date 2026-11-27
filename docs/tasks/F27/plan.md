# F27 — plan (the gate: split)

**Auto-approved** (chain + lane mode, lane B; the owner's answers of 27 Nov 2026 given up front by the PM).

## Understanding
A player opens a drop by its code, sees the worst case before anything else, and joins with one tap (before the start
or while live), paying the entry fee once with the server deciding every step; a live join lands in the room. The
project lead sized it at L, ~5–6 h (11 ACs, ~22 states × en/am, four screens, the join's money logic, ~2,700 lines of
V1 removed): past the owner's ~4 h line, so it is split.

## Doc conflicts and decisions
- **D1 — split** (the owner's rule, past ~4 h): [F27a](../F27a/spec.md) the join's money logic, no screen (AC 2, 5's
  logic, 6, 9, 4's body half; plan in `F27a/plan.md`); [F27b](../F27b/spec.md) the screens and the V1 removal (AC 1, 3,
  4's screen half, 5's views, 7, 8, 10, 11).
- **D2 — F25a's join half moves to F27a** (the lead's proposal): F27 owns the join mock, F25a is still `todo`, and F27's
  tests need the tick and the 409 order. F25a keeps safer-play hiding (a note in its spec; the PM trims its `owns`).
- **D3 — `touches_live: true`** (the lead): the monotonic deadline, the Retry-After hold, C4's server-offset countdown,
  the lobby clock; live-clock-reviewer joins the panel, as the PM expected.
- **D4 — the owner's questions for F27b** go in its spec's Notes, not here: they are about the screens (refusal copy,
  the tick before B20, which preference means drop alerts, V1 Detail as the top-up tests' host, F14's closing-line row,
  links by `?code=`). F27a doesn't wait on them.

## Backlog rows (the lead's brief)
Taken by F27a: F04f's "Try again waits for `Retry-After`" (`F04b C3`, `F04 C7`), F04f A4 (monotonic deadlines), request
019's open points (0.13.5 answers them: open while LIVE before `deadlineAt`, JOIN_CLOSED at 0:00 under the lock, closed
while PAUSED). Taken by F27b: the `pastLatch` sleeps of `join.test.tsx` / `money-actions.test.tsx` (they go with the V1
files), one `isDropId` (Detail off the list), `useJoinFlow`'s join half. Left: kept-order's `waitFor` polling and the
topup tests' sleeps (→ F04g), the wallet re-read on a route change, F04e A1 (the owner's), `join.toWaiting`'s Amharic,
the kit's Switch id, the FLAG_OFF request.

## Sub-tasks
F27a (now, this branch), then F27b.
