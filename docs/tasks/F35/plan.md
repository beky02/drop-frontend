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
- **Asked (the PM, 29 Nov, second message):** (6) the not-won practice result has no copy (the handoff has the win
  only): until answered it shows the tag, See real drops and Practice again; (7) the user's name in practice (signed
  out there is no handle and practice calls no API): building with en "You", am "እርስዎ" (the file's `live.you`
  without brackets); (8) the spend line's literal 10 → `{maxBids}`: until answered, no spend line. Held: the result's
  `pRealEntry`/`pRealBids`/`pRealMax` (amounts) and `hintPractice`.
- **Answered (the owner via the PM, 29 Nov; money-copy.md at main b2c9d3c/adafc0f):** (1) consent: `/me/consent`
  sends `config.consent.currentVersion` (request 009), the app-side fingerprint retires, the view keeps V2's lines
  (A1's title and two facts, A4's 18+ tick); `welcome.title/subtitle/rulesTitle/rules/privacy/accept` go
  (`welcome.adult` stays for a V1 Storybook story, F38). (2) The practice lines as written; `spendPractice`'s 10 →
  `{maxBids}` by script; Done's "In a real drop" = How it works' `costEntry/costBids/costMax` with `config.defaultDrop`;
  the result's `pRealEntry/pRealBids/pRealMax` from `config.defaultDrop`; `touches_money: true`. (3) The quiz's wrong
  tap: en approved, am drafted (TODO(am-review)). (4) Only "how"; "Sara bids" (`practice.w2`). (5) Spec fixes as
  asked. (6) The bot-won result: en approved, am drafted (TODO(am-review)). (7) "You" · "እርስዎ". (8) The spend line.
- **Amounts only from `/config`:** the room's result reads a held `/config` answer (a disabled observer: never a
  request) and shows no rows without one; Done reads it through How it works' `useDefaultDrop` (the shell's same
  query). The bundled terms carry phases and a ladder length only, never an amount.
- **Terms without a request:** `useConfig()` strips `defaultDrop` and the shell already reads `/config`, so the round
  reads `defaultDrop` from the query cache when the app holds it, else the contract's defaults bundled in
  `practice-terms.ts` (five phases, a ladder of 10) — offline works, and practice itself sends nothing (AC 2: the
  shell's own `/config` read isn't practice's). Read once per round, at Start.
- **The intro sheet:** A5Intro is the kit's Sheet over the room (the board draws a dialog). Rule 7's "no sheet in the
  live room" is about the real room's money; practice has none. × and Escape leave like "Not now" (to `/`).
- **Seeds:** drawn at Start (and Practice again), so e2e can fix one with a one-shot `Math.random`; no test hook in
  the app.
- **The room:** `Room` (room-screen.tsx) stays as it is; `features/practice/practice-room.tsx` composes LeaderBlock,
  BidFeed, PhaseLine, BidBar and RoomBar with new optional props in `features/live/**` only where needed (a label and
  hint override, `backHref`, a bot label instead of "Verified · number hidden"); no `packages/live` runtime import.

## Design
- `packages/practice/src/{engine.ts,random.ts,index.ts}`: `createPracticeRound({ phases, maxBids, botCount, seed })`
  → `{ start(now), bid(now), advance(now), state }`; state = phase (`intro|running|ended`), deadline, leader, the
  last bids (handle, bot), my bids left, won.
- `features/practice/`: `tour-screen.tsx` (B3's three steps), `practice-room.tsx` (B3b, the result inside it) +
  `use-practice-round.ts` + `practice-terms.ts`; `features/story/{story-screen.tsx,stories.ts}` (B2).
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
| V2Story | `/story?id=how` | how ("1 of 1": only "how" ships) | story-how |

## Files
Outside the spec's `owns` (for the PM to check against lane B): `apps/miniapp/package.json` + `pnpm-lock.yaml` (the
app's `@drop/practice` workspace dependency, 3 lockfile lines); `features/home/{get-started,stories-row}.tsx` +
`home-screen.test.tsx`, `get-started.test.tsx` (step 2 and the row's filter); `features/auth/welcome-screen.tsx` +
test (the practice link); `how.test.tsx`, `me.test.tsx`, `my-drops.test.tsx` (their "hidden now" assertions turned
into links); `packages/i18n/src/messages/{home,auth}/*` (`gs2`/`gs2s`, approved in money-copy; `auth.practice` from
the handoff); `lib/page-messages.ts` (`practiceLive`, `story`). The consent view (the owner's ask): `features/auth/consent-view.tsx` + test,
`features/welcome/use-accept-consent.ts` (sends `config.consent.currentVersion`), `features/welcome/consent-version.ts`
+ its fingerprint test deleted; `e2e/{welcome.ts,welcome.spec.ts,session.spec.ts}` (the consent view's h1 and tick are
A1's and A4's now; the version from the mock's fixtures), `e2e/routes.ts` (a comment). None is in `features/help/**` or
support (F34c).

`packages/practice/**`; `apps/miniapp/app/practice/{page,quiz/page,done/page,live/page}.tsx`, `app/story/page.tsx`;
`features/practice/**` (tour-screen, practice-room, use-practice-round, practice-terms), `features/story/**`
(story-screen, stories); `features/live/components/{bid-bar,bid-button,bid-feed,leader-block,room-bar}.tsx` (optional
props only); `features/auth/{consent-view,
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
| 5 | `story.test.tsx`; `home-screen.test.tsx` | Next, Skip, halves, close; unknown id → how; prices and claim absent from the row |
| 3, 4 | `tour-screen.test.tsx` | the quiz's wrong-tap line and shake; Done's real-drop rows from `/config`, none without it |
| owner | `consent-view.test.tsx` | V2's lines only; the version `/config` names is sent |
| 6 | entry-point tests | each link to `/practice`, signed out |
| 7 | gate | plan §4; F08b closes |

## Risks
Live/clock: core-ts only, injected clock, no timer in the package. Rule 6: the package imports core-ts, ui, i18n
only (lint). Privacy: bots never read "Verified · number hidden". Money: no balance or fee in practice; amounts only
once approved. a11y: the quiz shake only without reduced motion. Bundle: `/practice/live` under budget.

## Out of scope
The starter drop (O2); a leaderboard; the waiting room's "Practise once more" (never built: a follow-up).
