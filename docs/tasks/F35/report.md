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
- **The owner's/PM's calls (29 Nov):** one task, no split; the consent view's V2 lines with `config.consent.currentVersion`
  (request 009); the practice money lines as written (`{maxBids}` in the spend line), Done's and the result's real-drop
  rows from `config.defaultDrop`; only the "how" story. Not done: the prices and claim stories (copy), the waiting
  room's "Practise once more" (never built) — follow-ups.

## Automated gate (lean, before review; 29 Nov)
| check | result |
|---|---|
| `pnpm check` | PASS (after Prettier on the bid bar, 2cb494f; tests, lint, golden and i18n green in the same run) |
| `pnpm build` | PASS |
| `pnpm size` | PASS (gzipped first load): `/` 282.26 kB, `/drop/live` 284.07, `/practice` 265.55, `/practice/quiz` 265.59, `/practice/done` 265.38, `/practice/live` 275.09, `/story` 263.72, `/welcome` 266.95 |
| area e2e (`build:mock`, practice, routes, home, welcome, auth, session, me, my-drops, info, live-room, messages) | PASS, 387 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | `packages/practice/src/engine.test.ts` 137/137: reset per phase, phases per core-ts (Last call 0:10), bots never late, never while leading, never past the ladder; always ends; same seed same round; time never goes back; a bot always opens |
| 2 | MET | boundaries lint (`packages/config/eslint.mjs`: practice → core-ts, i18n, ui); `practice-room.test.tsx` "opens no socket and sends no request, start to end" |
| 3 | MET | `e2e/practice.spec.ts` 20/20 in the final verify: watch, quiz right/wrong, done, intro, leading, outbid, won, not won, story — en + am, offline, `checkScreen()`, am with reduced motion |
| 4 | MET | `practice-room.test.tsx` `expectNoMoney()` on intro, leading, outbid and the held-`/config` round; the banner on each |
| 5 | MET | `story.test.tsx` (Next, Skip, ×, halves, unknown/pending ids → how, Hot from `/config`); `home-screen.test.tsx` (no prices or claim tile); e2e story-how en + am |
| 6 | MET | one link test per entry point: welcome (signed out), get-started, me, my-drops, how; the waiting room's link is a follow-up (the PM) |
| 7 | MET | the final `pnpm verify` (below); F08b is superseded by F35 |

## Contract requests
None new. The consent view sends `config.consent.currentVersion` per
[009-consent-version](../../contract-requests/009-consent-version.md) (accepted; in contract 0.13.0).

## Self-review
- Server is right: practice has no server; the real room's paths keep their defaults (every new prop is optional).
- Money: no amount renders in the practice round (the button's fee is replaced by "Bid · practice"; RoomBar gets no
  balance; the spend line has no amount; no top-up); tests assert no "ETB" on every round state. Amounts appear only in
  the real-drop rows (Done, the result), from `/config`'s default drop, never from the bundled terms; none without it.
- Clock: `remainingMs` from core-ts, the shared `useNow(250)` ticker; no `setInterval`, no `Date.now()` in the
  package (times are passed in); the hook reads `Date.now()` only at a tap.
- Idempotency: practice sends nothing (AC 2 test: no request, no socket, no fetch). The consent resend repeats its key
  and its version together (the version is pinned to the pending key).
- New values: the room's `heading`, `sub`, `backHref`, `bidLabel`, `note`, `name`, `note` are read only where passed.
- Async tests: the room test runs on fake timers and waits for each state's text before asserting the next.
- Static export: `/story` reads `?id=` with `useSearchParams` inside `<Suspense>`; no dynamic segment.
- Boundaries and privacy: `packages/practice` imports core-ts only; bots read "Practice bot"; the user's own practice
  row has no phone line.
- Copy: every string from `packages/i18n`, copied by script from the handoff (`practice`, `story`, `auth.practice`,
  `home.gs2/gs2s`, `auth.practice`); the owner's new en lines with drafted am (below, TODO(am-review)).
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
| V2PracticeQuiz | right, wrong | practice-quiz-right/-wrong-am.png | …-en.png | yes; wrong: the owner's new line |
| V2PracticeDone | done | practice-done-am.png | practice-done-en.png | yes, without the starter button (O2); "In a real drop" as How it works' three cost rows (the owner) |
| A5Intro | intro | practice-live-intro-am.png | …-en.png | yes (the kit's Sheet; its title is the board's tag) |
| A5Practice | leading, outbid | practice-live-leading/-outbid-am.png | …-en.png | yes |
| A5Result | won, not won | practice-result-won/-lost-am.png | …-en.png | yes; not won: the owner's new lines, a clock in place of the check |
| V2Story | how | story-how-am.png | story-how-en.png | yes; Hot reads 1:00 (the contract), "Sara bids" without "· ETB 3", "1 of 1" |

## Gaps
- The intro's × and Escape leave to `/` like "Not now" (the board has no ×).
- The practice round re-renders the room on each tick (4 Hz); the round is small, so the bar isn't split out as the
  real room's ClockedBar is.

## Follow-ups
- packages/ui's V1 practice variants (`Banner variant="practice"`, `StatusLine status="practice"`,
  `BidButton state="practice"`) and `live.practiceBanner`/`practiceStatus` go with V1's removal (F36/F38).
- The waiting room's "Practise once more · 1 min" (never built; `waitingRoom.practice`).
- The prices story (money-copy.md) and the claim story (copy), once approved.
- From the panel (MINOR): the room's 4 Hz re-render (stable state objects, the tick inside the bar only, Q3); drop
  `PRACTICE_READY` across Welcome, Get started, Me, My drops and How it works now that `/practice` is built (Q7); one
  `defaultDrop` hook in `config/use-default-drop.ts` with a no-fetch option for the practice result, and its doc to
  name B3/B3b as readers (Q8); the story's close by an in-app `?from=` rather than `history.length` (Q9); a practice
  "too late" notice once there's a line for it (L4); Done's mini-phone art (D5); the am title's wrap on A1 and the
  consent view (D10).
- The three drafted Amharic lines to the native review (TODO(am-review), above).

## Tests proven (after the owner's answers)
| test | what was broken |
|---|---|
| consent view › V2's lines only (F35): A1's title and two facts, A4's 18+ tick | a third line added to the facts |
| consent view › sends the version /config names (request 009) | the old bundled "2026-11-19" sent in place of config's version |

## Copy drafted here (am to the native review)
The owner approved the English (29 Nov); the Amharic is this lane's draft, built from the files' own phrases where
they exist. TODO(am-review):
| key | en | am |
|---|---|---|
| `practice.quizWrong` | Not quite. Meron bid after them, so Meron's bid was the last one before 0:00. | ልክ አይደለም። Meron ከእነሱ በኋላ ተጫረተች፤ ስለዚህ ከ0:00 በፊት የመጨረሻው ቢድ የMeron ነበር። |
| `practice.lostTitle` | A bot won this one | በዚህ ዙር ቦት አሸነፈ |
| `practice.lostBody` | A bot's bid was the last one when the clock hit zero. Bid after the bots to win. | ሰዓቱ ዜሮ ሲደርስ የመጨረሻው ቢድ የቦት ነበር። ለማሸነፍ ከቦቶቹ በኋላ ይጫረቱ። |

## Tests proven (the owner's money lines and results)
| test | what was broken |
|---|---|
| practice room › your bid leads at once … (the spend line) | the spend line given `maxBids` as `left` (never counts down) |
| practice room › your bid leads at once … (no status while leading) | the status shown in every state |
| practice room › with /config held … the result's rows | the held `/config` ignored (rows never shown) |
| practice room › with /config held … its ladder's length | the bundled terms always used |
| practice room › your bid leads … · opens no socket and sends no request (AC 2) | the result's observer enabled (it asks `/config` itself) |
| practice room › outbid by a bot … it wins if you stop | the bot-won result showing the win's title |
| tour › a wrong tap explains why and shakes the answers | the wrong-tap line removed; the shake skipped always |
| tour › How it works' cost rows with /config's default drop | the rows removed |

## Review findings (panel of six, 29 Nov; fixes proven, not re-reviewed)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock (+ quality Q1) | MAJOR | a tap's time ahead of the ticker's: the next render moved the round back (Hot · 1:00, 0:31 for up to a tick) | fixed: the engine's time only moves on (`state.atMs`), the room's clock reads `max(tick, atMs)`; engine "time never goes back", room "a tap between two ticks" |
| L2 | live-clock | MAJOR | ~30% of rounds had no bot bid; the result then named a bot | fixed: the opening bot always bids (no stop chance at the start); engine "seed %i: a round you never bid in…" (60 seeds) |
| D1 | design-match | MAJOR | the watch step's "were outbid" line had the success check | fixed: red ×, green ✓, amber crown and bold, inside the card; tour "each line in the room's own tone" |
| M1 | money | MAJOR | Done's money rows not asserted to the birr | fixed: exact "ETB 10", "ETB 158", "ETB 168" |
| M2 | money (+ live-clock L3, quality Q2) | MINOR | `maxBids` read from the cache each render, not the round's | fixed: kept with the round (`current.maxBids`, `botCount`) |
| M3 | money | MINOR | `feeSantim: 0` hidden only by the label | fixed: a comment tying it to the label and the tests' no-"ETB" checks |
| Q4 | quality | MINOR | the story's Hot reset read the cache once, unsubscribed | fixed: a held, never-fetching observer; story "a /config the app holds sets the Hot reset" |
| Q5 | quality | MINOR | the version pinned to the key wasn't tested | fixed: consent "a resend after a lost answer repeats its key and its version…", "reads the version from /config, not /me" |
| Q6 | quality | MINOR | stubs restored only when a test passes | fixed: `afterEach` restores mocks and globals (`shouldAdvanceTime` stays: the session's start needs it) |
| Q10 | quality | MINOR | Done's focus by a page-wide query; a needless re-export | fixed: a ref; the tests import `./stories` |
| D2–D4 | design-match | MINOR | the wrong pick unmarked; bare answer lines; 0:00 capsule grey; clock header icon | fixed: amber ring, tinted cards, red 0:00, the person icon; per-name avatar colours rejected (the kit's Avatar colours by nickname, as everywhere) |
| D5 | design-match | MINOR | Done's title row, card outline, tag, chips, illustration | fixed but the mini-phone art (follow-up: not in the kit) |
| D6 | design-match | MINOR | the room under the intro sheet empty; facts unboxed | facts boxed; the room stays the real round's start (no invented leader or bids) |
| D7–D9 | design-match | MINOR | inset banner; link-green text actions; story icon and chevron | fixed: full-width banner, navy 48 px text actions, the drop mark, an arrow |
| D10 | design-match | MINOR | the am title's wrap on the consent view | follow-up: A1's own h1 style (F33), shared with Welcome |
| L4 | live-clock | MINOR | a late tap goes straight to the result, no "too late" | follow-up: no approved practice line (the real one speaks of charges) |
| L6 | live-clock | MINOR | `startOf` by `kind` | documented: the contract requires `kind` on every phase |
| Q3 | quality | MINOR | the room re-renders at 4 Hz | follow-up: stable state objects, the tick inside the bar only |
| Q7 | quality | MINOR | `PRACTICE_READY` is always true now (five copies) | follow-up: drop the flag across the five screens |
| Q8 | quality | MINOR | two hooks for `defaultDrop` | follow-up: one hook in `features/how` with a no-fetch option |
| Q9 | quality (+ security note) | MINOR | the story's close by `history.length` can leave the app | follow-up: `?from=` from in-app links |

Notes: security PASS (the consent version's tie to the text is the owner's call, request 009); money: Done's "All 10 bids" and the result's "Each bid ETB 2–40" are both approved lines; spec-verifier: waiting on the user's tool approval when the fixes went in.

## Final verify (under the lock, 29 Nov, HEAD 8c37c601 with main 692e86a merged)
`pnpm verify`: PASS (exit 0) — check, build, size, live e2e 31, `build:mock`, static e2e 873 + 1 flaky
(`live-demo › every next-bid answer…`, passed on its retry), dev e2e 2. Sizes (gzipped first load): `/` 282.37 kB,
`/drop/live` 284.18, `/practice` 266.07, `/practice/quiz` 266.05, `/practice/done` 265.74, `/practice/live` 275.33,
`/story` 264.93, `/welcome` 267.06.
Before it went green: main's F34c had moved `useDefaultDrop` to `config/` (fixed, ca84beb); the smoke check wanted
`/story`'s heading in the exported HTML (fixed: the fallback renders "how", 8c37c601); and two runs at load ~10–13
(another checkout's `pnpm dev` and other work on the machine) timed out in `live-demo` and `live-socket` (the room's
socket never reached the fake live server). Those specs passed alone (54/54) and in the green run.
