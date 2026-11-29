# F35 — plan (practice and stories; one task, no split: the owner, 29 Nov 2026)

**Auto-approved** (chain mode, lane A). Scoped by the lead (L, ~4.5 h). Four parts wait on the owner's answers, asked
of the PM on 29 Nov (below); the rest is built meanwhile.

## Understanding
Anyone, signed in or not, learns a drop in about a minute: a watched round, a quiz, then a practice round on the real
live screen against labelled bots, with no money, no prize and no network; plus the "how" story. A local engine in
`packages/practice` runs the round on core-ts's clock rules; the app composes the live room's presentational
components with it. The practice entry points light up when `/practice` gets its `headingKey`. The consent view drops
V1's rules for V2's approved lines (the owner).

## Doc conflicts and decisions
- **Asked (the PM, 29 Nov):** (1) the consent version — the new consent text breaks `consent-version.test`
  (recommended: `/me/consent` sends `config.consent.currentVersion`, as A4 and the contract do); whether
  `welcome.subtitle`/`privacy`/`accept` go too; (2) the practice lines about money (the handoff's
  `liveRoomEdgeCases.*Practice*`, `resultStates.p*`; money-copy.md has no practice rows) — fallback: no amounts;
  (3) the quiz's wrong-tap line (new copy); (4) the claim and prices stories (default: out of the row) and "how"'s
  "Sara bids · ETB 3" (default: drop the amount); (5) the lead's spec fixes (owns, AC 6's waiting-room link is a
  follow-up, AC 7 = F08b, touches_money).
- **Engine:** the round starts at the Final phase's `fromS` (0:30 resets) so it lasts about a minute; bots bid only
  when not leading, before the deadline, within the ladder's length each (the real rules), at seeded random times;
  the app drives it from the shared ticker (`advance(now)`), so the package has no timer.
- **The room:** `Room` (room-screen.tsx) stays as it is; `features/practice/practice-room.tsx` composes LeaderBlock,
  BidFeed, PhaseLine, BidBar and RoomBar with new optional props in `features/live/**` only where needed (a label and
  hint override, `backHref`, a bot label instead of "Verified · number hidden"); no `packages/live` runtime import.

## Design
- `packages/practice/src/{engine.ts,random.ts,index.ts}`: `createPracticeRound({ phases, maxBids, botCount, seed })`
  → `{ start(now), bid(now), advance(now), state }`; state = phase (`intro|running|ended`), deadline, leader, the
  last bids (handle, bot), my bids left, won.
- `features/practice/`: `watch-screen.tsx` (B3 step 1), `quiz-screen.tsx` (step 2), `done-screen.tsx` (step 3),
  `practice-room.tsx` + `use-practice-round.ts` (B3b), `practice-result.tsx`; `features/story/story-screen.tsx` (B2).
- Routes: `/practice`, `/practice/quiz`, `/practice/done`, `/practice/live`, `/story?id=` (read after mount).
- Copy: `practice`, `story`, `liveRoomEdgeCases`/`resultStates` keys from the handoff by script; money lines only once
  approved.

## Screens and states
| frame | route | state | screenshot |
|---|---|---|---|
| V2Practice | `/practice` | watch | practice-watch |
| V2PracticeQuiz | `/practice/quiz` | right, wrong | practice-quiz-right, -wrong |
| V2PracticeDone | `/practice/done` | done | practice-done |
| A5Intro | `/practice/live` | intro | practice-live-intro |
| A5Practice | `/practice/live` | leading, outbid | practice-live-leading, -outbid |
| A5Result | `/practice/live` | won, not won | practice-result-won, -lost |
| V2Story | `/story?id=how` | each slide | story-how-1..3 |

## Files
`packages/practice/**`; `apps/miniapp/app/practice/{page,quiz/page,done/page,live/page}.tsx`, `app/story/page.tsx`;
`features/practice/**`, `features/story/**`; `features/live/**` (props only); `features/auth/{consent-view,
welcome-screen}.tsx` + tests (the lead: the owns paths), `features/home/{get-started,stories-row}.tsx` (entry
points), `features/welcome/**`; `packages/i18n/src/messages/{practice,story,welcome}/*`; `routes.ts` (rows);
`lib/page-messages.ts`; `e2e/practice.spec.ts`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `packages/practice/src/engine.test.ts` | reset per phase, phases per core-ts, bots' limits, always ends, same seed same round |
| 2 | boundaries lint; `practice-room.test.tsx` | no socket, no request on `/practice/live` |
| 3 | `e2e/practice.spec.ts` | each state, en + am, offline, reduced motion in am |
| 4 | `practice-room.test.tsx` | no balance, fee, wallet chip, top-up; the banner always |
| 5 | `story.test.tsx` | Next, Skip, halves, close; unknown id → how; prices absent |
| 6 | entry-point tests | each link to `/practice`, signed out |
| 7 | gate | plan §4; F08b closes |

## Risks
Live/clock: core-ts only, injected clock, no timer in the package. Rule 6: the package imports core-ts, ui, i18n
only (lint). Privacy: bots never read "Verified · number hidden". Money: no balance or fee in practice; amounts only
once approved. a11y: the quiz shake only without reduced motion. Bundle: `/practice/live` under budget.

## Out of scope
The starter drop (O2); a leaderboard; the waiting room's "Practise once more" (never built: a follow-up).
