# F12d — plan (the MINORs: fix the real bugs and test gaps, close the rest)

**Auto-approved** (chain and lane mode, lane A; the PM's brief, 29 Nov 2026: "Keep it lean: fix the MINORs that are
real bugs or test gaps, and close the rest with a reason"). Scoped by the lead at F12c's plan (F12d split there).

## Understanding
F12a's and F12c's review passes left ~45 MINORs and notes. Before real users, the ones a user could hit (a stuck
screen, a wrong word wrap in Amharic, a mock answering what the server never would) and the tests that wouldn't catch a
regression get fixed, each proven red then green. The rest are closed here with their reason, so §1 and the backlog
end clean.

## Doc conflicts and decisions
- **Lane B:** F30e owns `features/me/**`, the mocks' me area and the 0.13.26 sync; F39 owns `checkScreen`, nginx and
  the G-states. Nothing here touches them (F12a's G-state size note is F39's).
- **No new copy:** every fix reuses existing strings (the offline state, the generic error with Try again).
- **One review pass** at the end (quality, live-clock, contract, spec), fixes after it proven, not re-reviewed.

## Design — the triage
| id (source) | what | decision |
|---|---|---|
| F12a L2 | a REST drop read that fails for good leaves the room loading | **fix**: the room's offline/error state with Try again |
| F12a Q6 | a visitor's failed by-code read on Help shows no error | close (decided while building): F25b's review chose no fees answer without its numbers, and a test pins it |
| F12a Q2 | an offline code lookup (`?code=`) shows the generic error, not G3 | **fix**: `useDropId` keeps the code; pages show offline |
| F12c L1 | a silent socket's held deadline: the room says "result coming", My drops drops Bid back | **fix**: off before ended in the room; `useOverdue` trusts the socket's clock only while live |
| F12c Q1 | RoomBar and PrizeCard outside any RoomBoundary | **fix**: wrapped, a test that a throwing part leaves the clock and Bid |
| F12c D1, D2; free-entry design | Amharic splits: a time from its day part, a count from its noun; "max" from its amount | **fix**: no-break spaces |
| free-entry design | the join sheet's last cost row has ~4 px bottom padding | **fix**: the rows' own padding |
| free-entry money M3 | the waiting room's REST fallback isn't gated on `isRegistered` | close (decided while building): unreachable, the gate leaves the waiting room first |
| F12c C1 | `/winners?q=` doesn't normalise the code (mock) | **fix**: `normalizeDropCode` |
| F12c C5 | the mock's sign-up credits demo money with `money.demo` off | **fix** |
| F12c SEC2 | the live-build check misses `ws://localhost`, `ws://[::1]` | **fix** |
| F12a Q4, Q7, M2, L3; weak guards (F26a D5, D2; F27b D4); F12c money M1, C7 | test gaps | **fix**: the tests, each proven by a break |
| F12c Q3, Q4 | dead fairness helpers; a misleading lint message | **fix** (cleanup) |
| F12a Q3 | `useV1DropId` serves only the unrouted V1 Detail | close: F04g deletes the V1 Detail and its helper |
| F12a Q5 | `useAnsweredHere` reads `dataUpdateCount` without its own subscription | close: correct today (its re-render comes from `useRoomUser`'s subscription) |
| F12a M3 | ladder sums by hand in the winners mock and the waiting room | close: both match golden rows (F12a's worked checks); a mock can't import core-ts by the boundaries |
| F12a L4 | Detail's offset is 0 before the first pong | close for now: the server decides on the tap; kept as a backlog row (F27b L6) |
| F12a C2 | the mock answers 401 to an expired token on `security: []` operations | close: mock-only (the server ignores Authorization there); the app refreshes and goes on |
| F12a C3, F12c C2, C3, C4 | the support-case body checks; top-up replay payload, top-ups' FLAG_OFF; limits' FLAG_OFF | close: phase 2 or flags off in phase 1 (top-ups F04g, safer play hidden); no screen reaches them |
| F12a C4, F12c C6 | the winners clamp; the sim's `winningBid.seq` vs `totalBids` | close: only staged or simulated data reaches them |
| F12a D5 latch | the waiting room asks again once | close: a LIVE drop goes to the room, whose resync F12a fixed |
| F12c SEC1 | a failed cache clear leaves the old `/me` owner | close: needs `removeQueries` to throw; the next identity change clears it |
| F12c L2, L3 | a `phase.soon` during a gap resync; the fallback offset from one answer | close: banner only, and it never decides "ended"; backlog |
| F12c Q2 | `openScreen` defaults to every namespace | close: route tests mount their page's strict set; component tests are lenient on purpose |
| free-entry money M2 | How it works if the default drop were free | close: `/config`'s default drop is set by operations, and a free one would need the owner's lines |
| free-entry design | screenshots for the four free variants without one | close: unit tests in en and am cover their text |
| notes | Help's "today", the inbox's first-frame "now" on the phone's clock; stale screenshots; wait-replaced's copy; the G-states' size | close: day words only (no money, no countdown); the PM; a copy call; F39 |

## Screens and states
No new state. The fixes that change a screen (Amharic splits, the sheet's padding, the room's and Help's error states)
are seen in their existing e2e states' screenshots.

## Files
As built: `features/live/{room-screen.tsx,room-state.ts,components/room-bar.tsx}`, `lib/use-drop-id.ts`, the new
`components/drop-lookup-error.tsx` and the seven pages that read a lookup (room, wait, result, bid-log, claim, Detail,
You're in), `features/my-drops/use-overdue.ts`, `features/notifications/components/notification-row.tsx`,
`features/join/join-sheet.tsx`, `features/fairness/{fairness-screen.tsx}` (the `fairness-view.ts` shim deleted, its test
moved to `lib/addis-date.test.ts`), `packages/i18n/src/messages/{dropDetail,join,waitingRoom}` (a no-break space each),
`packages/api/src/mocks/areas/{winners,auth}/**`, `packages/api/src/mocks/contract.test.ts`, `scripts/api-mode.mjs`,
`packages/config/eslint.mjs`, their tests, and `e2e/home.spec.ts` (a weak guard and its hold).

## Acceptance criteria → tests
| AC | evidence |
|---|---|
| 1 | report.md "Fixed" (test names, each red then green) and "Closed" (the reasons above) |
| 2 | the final `pnpm verify`; `git diff --name-only main...HEAD` |

## Risks
- **Live:** the room's state order (off before ended) and `useOverdue`'s gate: the room and My drops suites run.
- **Scope:** anything past ~20 min is closed with its reason rather than grown here.

## Out of scope
Lane B's files; new copy; F12b.

## Sub-tasks
None.
