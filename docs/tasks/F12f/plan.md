# F12f plan: the second combined re-review

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Run `/task F12f auto`"). Branch `task/F12f-rereview-2`
from local main 7e10cb4. F12e (lane A) is open: its files are read-only here; its row joins when it merges.

## Understanding
The owner's rule: fixes merged without a second look get one combined review pass before real users. F12a and F12c
covered BACKLOG §1 through F40. This pass covers the seven rows after it (F12a, F12c, F12d, F30e, F41, F39, F42), then
F12e's: each row's original BLOCKERs and MAJORs and the fixes after its panel are re-read on main's current code by the
reviewers its "Re-review:" names. Each verdict (still fixed / regressed → fixed / moot / code gone) gets file:line on
the review commit and its guarding test. A finding a reviewer raises now is fixed only in its row's files, proven red
then green.

## Doc conflicts and decisions
- **D1 Two unreviewed fixes outside the rows' "Re-review:" lines (the lead):** F12a's a5c83f5 SEC1 (`lib/session-gate.tsx`'s
  `safeNext` on `/.//`) goes to security's lane; F30e's 3b61ce6 (the sample user as a phone account, after its panel)
  to contract's.
- **D2 Design-match stays on the panel** for F39's row (G4, G6, the kit's Skeleton) though `touches_ui: false`; the flag
  flips only if a fix changes a screen.
- **D3 F12e's files are read-only** while it's open: `e2e/live-backend.smoke.ts`, `e2e/smoke.spec.ts`,
  `scripts/api-mode.mjs` (+ test), `scripts/nginx-syntax*`, `scripts/lighthouse*`, `playwright*.config.ts`, its new
  e2e files, `package.json`. A `render.mjs` fix here would change what F12e's nginx syntax script reads: lane A is told.
- **D4 The table** follows F12c's columns: row | finding | verdict | file:line | guarding test | reviewer.
- **D5 F40's row was never re-reviewed (spec review S1, MAJOR):** F12c's spec (line 46) left F40's back controls out,
  its review commit 2edc59c predates F40's merge, and no F12a/c/d report has an F40 row; BACKLOG §1's "through F40" is
  wrong (the PM told). F40's row joins this pass: quality and security on `lib/back*`, the kit's `BackBar`,
  `e2e/back.spec.ts` (fixes up to dee40fc). Also added (S2, S3, S5): quality on F30e's `me/components/smart-button-link.tsx`
  and `me/smart-button*` (7c20ef4's Q6/Q7); contract on `mocks/areas/awards/**` (3b61ce6); the test-only fixes after
  each panel get a table row each ("test-only, still green"). D3's list also covers `lighthouserc*`,
  `docs/tasks/F12b/spec.md` and `config/env*`; F30e's smoke fixes (SEC1, S2) are F12e's row's (its file).
- **D6 Live-clock L1 fixed here (the PM, 30 Nov 2026):** the resync counter resets when a lobby spell ends
  (`features/live/room-screen.tsx`, F12a's row file); a test proves a second spell gets the whole ladder.

## Design
One read-only pass on main 7e10cb4 (+ this plan), seven reviewers in parallel, each on its rows' globs:
- **live-clock:** F12a L1/L1′ (`features/live/room-screen.tsx`, the resync after a second lobby answer, through F12d's
  and F41's later edits); F12d's silent-socket "ended" latch and L1/L2/L3 (`live/room-state.ts`, `my-drops/use-overdue.ts`);
  F41's exits by the page's own code (`lib/use-drop-id.ts`, room, waiting room, You're in, bid log, claim, result).
- **quality:** F12a Q1 (`config/**`, ConfigGate's write read back); F12d's per-part boundaries (`live/components/room-bar.tsx`,
  `room-screen.tsx`; 89f4c57's `components/drop-lookup-error.tsx`); F30e Q1/Q5 (`me/components/handle-sheet*`); F39
  Q1–Q3 and F42 Q1–Q5 (`e2e/check-screen*`; the 3 s busy tests).
- **money:** F12c M1/M4/M5 (free entry at the server's exact 0: `join/{entry-label,join-sheet,joined-screen}`,
  `drop/{detail-bar,drop-detail}`, `wait/components/get-ready`, `result/**`, the messages vs money-copy.md); F41's
  `resendKeyedWrite` callers (one resend, the same key); F42 M1 (G5's vouched body: its callers) and M3/S5 (the plurals).
- **security:** F41 SEC1/SEC2/Q7 (`lib/use-drop-id.ts`, `lib/links.ts`, `drops/drop-card-action.ts`, `e2e/old-links.spec.ts`);
  F39 SEC1/SEC2/SEC4 and F42 SEC1 + `style-src-attr 'none'` (`deploy/nginx/**`, `scripts/nginx-conf.test.mjs`,
  `e2e/live-build.spec.ts`); F12a's `safeNext` (D1).
- **contract:** F30e's mock "me" area (`packages/api/src/mocks/areas/me/**`, `auth/handlers.ts`, `wallet/fixtures.ts`,
  `mocks/contract.test.ts`, `scripts/sync-contracts.test.mjs`, `respond.ts`'s `ctx.before`), the sample user (D1).
- **design-match:** F39 D1–D4 (`packages/ui/src/states/States.tsx`, `kit/skeleton/Skeleton.tsx`, `topup/topup-sheet.tsx`)
  from fresh screenshots (`topup-failed`, `limits-on-break`, `limits-excluded`, `home-loading`, `home-slow`, en and am).
- **spec-verifier:** AC 1's table against every row and each report's BLOCKER/MAJOR list; AC 2, AC 3.

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| States G4 | top-up sheet | payment failed | `e2e/topup.ts` `failed` | `topup-failed-{en,am}` |
| States G6 | My limits | on a break, excluded | `e2e/settings.ts` | `limits-on-break-{en,am}`, `limits-excluded-{en,am}` |
| States G1 card | Home | loading, slow | `e2e/home.spec.ts` | `home-loading-{en,am}`, `home-slow-{en,am}` |

## Files
- `docs/tasks/F12f/**`: the plan, the verdict table, the findings.
- A finding's fix only, in its row's files (listed above), with its test; e2e test fixes only (never F12e's files).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | the report's "Every row" table: each row's findings with verdict, file:line on the review commit, guarding test, reviewer |
| 2 | the panel's findings triaged (no BLOCKER or MAJOR open); the final `pnpm verify` under the lock |
| 3 | F12e's row: reviewed after its merge (main merged first), or named as the one row still open |

## Risks
- Money: a resend minting a new key, a free or G5 line without the server's word (money's lane).
- Live: `room-screen.tsx` took five later edits on top of F12a's resync fix (6ee217f F40, 2e562a8, 457707e, 439bb59, a199017; live-clock's lane).
- Security: a too-strict CSP or render refusal blanks production (security's lane; F12e's syntax script reads it).
- Disk: 27 GB free; checked again before the final verify (≥ 10 GB, else the PM).

## Out of scope
New features; BACKLOG §4's follow-ups unless raised as BLOCKER or MAJOR; F12e's files while open; `apps/admin`;
`packages/core-ts` without the PM's word; contract syncs.

## Sub-tasks
None (one read-only pass; a split would run two final verifies).
