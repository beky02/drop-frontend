# F35 — report

## Review brief
- **Engine** (`packages/practice/src/{engine,random,index}.ts`): a local round on core-ts (`newDeadline`, `phaseIndex`,
  `resetSeconds`), seeded bots "Bot_1"… that bid only when not leading, before 0:00, within the ladder's length; an
  injected clock (no timer, no network; imports core-ts only).
- **B3** (`features/practice/tour-screen.tsx`, `app/practice/{page,quiz/page,done/page}.tsx`): watch, quiz, done from
  the handoff's copy. **B3b** (`practice-room.tsx`, `use-practice-round.ts`, `practice-terms.ts`, `app/practice/live`):
  the room's own RoomBar, LeaderBlock, BidFeed and BidBar, driven from the shared `useNow` ticker; new **optional**
  props in `features/live/components/*` (bid label, note, back link, sub-line, heading, a row's/leader's name and
  note); `Room` is untouched. **B2** (`features/story/{story-screen,stories}.ts(x)`, `app/story`): "how" only.
- **Entry points:** `/practice`'s heading lights Me, My drops, How it works; Welcome's link and Home's Get started step
  2 added; Home's stories row filters to the stories that ship.
- **Risk:** live/clock (the engine and the hook's advance-in-render), privacy (bots never "number hidden"), money (none
  may show: no balance, fee, spend, top-up), the live components' defaults (the real room must not change).
- **The owner's/PM's calls:** one task, no split; consent view's V2 lines (waiting on the PM's version answer); copy
  questions 1–8 to the PM (plan). Not done: the not-won lines, the spend line, the result's real-drop amounts,
  `hintPractice`, prices/claim stories, the waiting room's "Practise once more" (never built).

## Self-review
- Server is right: practice has no server; the real room's paths keep their defaults (every new prop is optional).
- Money: no amount renders in practice (the button's fee is replaced by "Bid · practice"; RoomBar gets no balance;
  no spend, hint or top-up); tests assert no "ETB" on every practice state.
- Clock: `remainingMs` from core-ts, the shared `useNow(250)` ticker; no `setInterval`, no `Date.now()` in the
  package (times are passed in); the hook reads `Date.now()` only at a tap.
- Idempotency: nothing is sent (AC 2 test: no request, no socket, no fetch).
- New values: the room's `heading`, `sub`, `backHref`, `bidLabel`, `note`, `name`, `note` are read only where passed.
- Async tests: the room test runs on fake timers and waits for each state's text before asserting the next.
- Static export: `/story` reads `?id=` with `useSearchParams` inside `<Suspense>`; no dynamic segment.
- Boundaries and privacy: `packages/practice` imports core-ts only; bots read "Practice bot"; the user's own practice
  row has no phone line.
- Copy: every string from `packages/i18n`, copied by script from the handoff (`practice`, `story`, `auth.practice`,
  `home.gs2/gs2s`); "You"/"እርስዎ" pending the PM (question 7).
- Screens: every state in en and am (below).

## Tests proven
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| engine › phases follow core-ts for the phases given | a fixed 30 s reset instead of core-ts's `newDeadline` |
| engine › seed %i: bots never bid … while leading … | the leader allowed to bid again |
| engine › seed %i: bots never bid after 0:00 … | bots scheduled up to 5 s past the deadline and played there |
| engine › seed 0: … the round ends | no stopping chance and no ladder limit (the round never ends) |
| engine › seed %i, a ladder of one bid: each bot bids at most once | the ladder limit removed |
| engine › the same seed gives the same round | `Math.random` instead of the seeded source |
| engine › your bid resets the clock … and makes you the leader | your bid accepted while you lead |
| practice room › A5Intro … no money anywhere (AC 4) | RoomBar given a balance (the wallet chip shows) |
| practice room › (3 tests) … banner | the banner removed |
| practice room › opens no socket and sends no request (AC 2) | a `fetch` on each bid; then a `new WebSocket` on each bid |
| practice room › outbid by a bot … the bot labelled | the bot's leader line left to MaskedPhone ("Verified · number hidden") |
| practice room › your bid leads at once … | the leading state dropped from the player's state |
| practice room › … you win (seed 3) | the result always "not won" |
| story › how: … the other language under it, the real Hot reset | the subtitle in the screen's own language; Final's reset in place of Hot's |
| story › ?id=%s opens how | an unknown id kept as it is; "prices" added to the row |
| story › Next on the last story, Skip and × close it | close always going Home; Next on the last story doing nothing |
| story › opened straight from a link … close goes Home | (the same "always Home" break, from the other side: back used) |
| story › the right half moves on … | the halves swapped |
| welcome › signed out: Try a free practice first › (AC 6) · get-started › … step 2 the practice link, 1 of 2 done · how › Try a practice drop links to /practice · me › … the Practice row links to /practice · my-drops › empty … (the practice link) | `/practice`'s `headingKey` removed from routes.ts (all five red) |
| home › returning: … the stories (prices and claim absent) | the stories row's filter removed |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Practice | watch | practice-watch-am.png | practice-watch-en.png | yes |
| V2PracticeQuiz | right, wrong | practice-quiz-right/-wrong-am.png | …-en.png | yes; the wrong-tap line waits on the PM (3) |
| V2PracticeDone | done | practice-done-am.png | practice-done-en.png | yes, without the starter button (O2) and the "In a real drop" summary (money lines pending) |
| A5Intro | intro | practice-live-intro-am.png | …-en.png | yes (the kit's Sheet; its title is the board's tag) |
| A5Practice | leading, outbid | practice-live-leading/-outbid-am.png | …-en.png | yes, without the spend line and hint (PM 8) |
| A5Result | won, not won | practice-result-won/-lost-am.png | …-en.png | won: yes, without the real-drop amounts; not won: the tag only (PM 6) |
| V2Story | how | story-how-am.png | story-how-en.png | yes; Hot reads 1:00 (the contract), "Sara bids" without "· ETB 3", "1 of 1" |

## Gaps
- The intro's × and Escape leave to `/` like "Not now" (the board has no ×).
- The practice round re-renders the room on each tick (4 Hz); the round is small, so the bar isn't split out as the
  real room's ClockedBar is.

## Follow-ups
- packages/ui's V1 practice variants (`Banner variant="practice"`, `StatusLine status="practice"`,
  `BidButton state="practice"`) and `live.practiceBanner`/`practiceStatus` go with V1's removal (F36/F38).
- The waiting room's "Practise once more · 1 min" (never built; `waitingRoom.practice`).
- The prices story (money-copy.md), the claim story (copy), the not-won result, the spend line, the result's
  real-drop rows, the quiz's wrong-tap line: each once its copy is approved.

## Tests proven (after the owner's answers)
| test | what was broken |
|---|---|
| consent view › V2's lines only (F35): A1's title and two facts, A4's 18+ tick | a third line added to the facts |
| consent view › sends the version /config names (request 009) | the old bundled "2026-11-19" sent in place of config's version |
