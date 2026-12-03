# F66a plan: the QA fixes and the gate's fail-closed paths

Auto-approved (chain mode; the PM, 3 Dec 2026). F66 measured 6–7 h at the lead's scope, past its own ~6 h split line,
so it is split as its spec allows: F66a = items 1–6 (here), F66b = items 7–9 (`docs/tasks/F66b/spec.md`).

## Understanding
Six fixes from the PM's QA run and F60's kept pieces: log out lands on plain Welcome; a double-tapped "Pay ETB 10 &
join" behaves as one tap (one registration, You're in, Back to Detail without the sheet); the claim shows the user's own
number the own way (E1 grouped, Confirm reachable over the keyboard, E3 `+251 9•• ••• 142`); a cancel that refunded ETB 0
says "Cancelled"; the waiting room shows it's offline; and the gate fails closed on encoded and dot segments.

## Doc conflicts and decisions
- **D1, log out** (item 1): the `next` comes from the gate (an anonymous user on protected `/me` → `welcomeFor`). Me's
  Log out marks the sign-out as the user's own (`beginLogOut()` in `session-gate.tsx`), and the gate's next redirect to
  Welcome then carries no `next`; a session that ends by itself (a refused refresh) keeps it, so the user comes back.
- **D2, the double tap** (item 2): reproduced first in a unit test; fixed in `drop-detail.tsx` with a "going on" latch
  that keeps the sheet and the bar busy from the 201 until the route changes (not in `use-join.ts`: lane B's F57c).
- **D3, E3's format** (item 3; the PM accepted it, 3 Dec): `+251 9•• ••• 142`, the contract's `phoneMaskedOwn`
  form (the spec's "… 142" is its shorthand), on the user's own screen: E3's timeline and contact line, and G7 (the PM:
  never another person's mask). G7's rule-9 guard in `packages/ui` (`States.tsx`) admits seven digits, the own form's,
  and still refuses a full number. A number in another form shows none. The contact number may not be the login
  number (H4 lets them type another).
- **D4, the ETB 0 chip** (item 4): the approved `home.cancelled` ("Cancelled" / "ተሰርዟል"); the link stays the
  refunds list. No new copy.
- **D5, the waiting room offline** (item 5): F43b has no waiting-room rule; Home's pattern (the offline banner with
  `states.offTitle`, the clock dimmed) as the spec says. For the PM to confirm.
- **D6, F60's pieces** (item 6): `liveTicket` cherry-picked (ff642846); the rest rebuilt on main's short protected list
  (the fail-closed regex first in `isProtected`, the route table over `PROTECTED`/`PROTECTED_TREES`, the `next` cases in
  `safeNext`'s table, `SIGN_IN_PAGES` in a new `lib/sign-in-pages.ts`, the bid log's live warning and the result's
  non-player test).
- **D7, the split:** at the lead's 6–7 h, past the spec's ~6 h line.

## Design and files
- `features/me/me-screen.tsx`, `lib/session-gate.tsx` (+ test): `beginLogOut`, the gate's redirect without `next`.
- `features/drop/drop-detail.tsx` (+ `detail-sheet-back.test.tsx` / `drop-detail.test.tsx`): the going-on latch.
- `features/claim/{confirm-screen,status-screen}.tsx` (+ `claim.test.tsx`): grouping, scroll into view, own mask.
- `features/my-drops/my-drops-screen.tsx` (+ test): the chip by `refundedSantim > 0`.
- `features/wait/` (a new `wait-offline.tsx` + a few lines in `wait-screen.tsx`, + `wait-room.test.tsx`).
- `lib/sign-in-pages.ts` (new), `lib/session-gate.tsx`, `lib/back.tsx` (+ tests): item 6.
- `features/{bid-log,result}/*.test.tsx`, `e2e/live-backend.smoke.ts`: item 6.
- e2e: `auth.spec.ts` (no `next` after log out), `claim.spec.ts`, `wait-room.spec.ts`, `my-drops.spec.ts` as needed;
  `back.spec.ts` and `live-demo.spec.ts` (outside the first owns, found by the gate): their journeys wait out You're in's
  tap latch before Go to waiting room, as a person reads You're in first.

## Acceptance criteria → tests
| item | test | how |
|---|---|---|
| 1 | `session-gate.test.tsx` "Log out → Welcome without next; a session that ends by itself keeps it"; `e2e/auth.spec.ts` Log out | the URL |
| 2 | `detail-sheet-back.test.tsx` "a double-tapped Pay: one registration, You're in, Back → Detail without the sheet" | the requests and history |
| 3 | `claim.test.tsx` "E1 groups the own number"; "E3 shows +251 9•• ••• 142"; "Confirm scrolls into view on focus" | text, scrollIntoView |
| 4 | `my-drops.test.tsx` "an ETB 0 cancel says Cancelled" | the chip |
| 5 | `wait-room.test.tsx` "offline: the banner and the clock dimmed" | the banner |
| 6 | `session-gate.test.tsx` the route table and the encoded/dot paths; the `next` cases; `bid-log.test.tsx`, `result.test.tsx` | |

## Screens and states
| frame | state | test | screenshot |
|---|---|---|---|
| E1Confirm | the own number grouped | `e2e/claim.spec.ts` | `claim-confirm-*` (existing state) |
| E3Status | the own-screen mask | `e2e/claim.spec.ts` | `claim-status-*` |
| V2MyDrops | an ETB 0 cancel | `e2e/my-drops.spec.ts` (review D3) | `my-drops-finished-cancel-zero-{en,am}` |
| V2Waiting | went offline | `e2e/wait-room.spec.ts` | `wait-went-offline-{en,am}` |

## Risks
Money (one registration on a double tap; the latch never blocks a retry after a failure); privacy (rule 9: E3's own
format, E1 only on the user's own screen); security (the regex fails closed; `next` unchanged otherwise); lane B's F57c
(`wait-screen.tsx`: a few lines; merge second keeps both).

## Out of scope
Items 7–9 (F66b); the owner's open QA questions; phase 2.

## For F66b (the lead's map, 3 Dec 2026)
- 7: `packages/live/src/client.ts` — the stale timer armed in `heard()` ~:315, the replace timer in `onFrame` ~:377
  and `onopen` ~:654, both from `cadenceSlackMs()` ~:313; the cadence changes in `ping()` ~:726 and `quickenPing()`
  ~:738; `onVisibility` calls `ping()` ~:786, which replaces when `unanswered >= pongsMissedDead` (reproduce first).
  e2e: `api-calls.spec.ts` (its visibility helper ~:173).
- 8: the sign-in tests already use fake timers with `shouldAdvanceTime`; their cost is advancing 10–60 min tick by tick
  (`login-screen.test.tsx` ~:190–208, `code-screen.test.tsx` ~:191–242): `vi.setSystemTime` + a short advance.
  Acceptance: `e2e/acceptance.spec.ts` ~:62 (`setTimeout(300_000)`), ~:122 (150 s for LAST), ~:130; the sim's
  `SIM_PHASES.fast` (`lib/live-demo/sim.ts` ~:39) needs a test clock. The claim screens: `flake-triager` names them.
- 9: `packages/api/src/queries/drops.ts` `DROP_STALE_MS` (10 min) ~:57 → 60 s for a non-final drop; `queries.test.ts`
  ~:82, ~:389 pin it; invalidations exist only on mounted Detail (`drop-detail.tsx` ~:186) and the waiting room
  (`wait-screen.tsx` ~:236); `lib/live.tsx`'s `refetchUserState` never touches the drop's cache; nothing compares My drops
  or the lists with it.
