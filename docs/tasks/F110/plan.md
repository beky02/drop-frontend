# F110 plan — the practice drop, phone row 13 and Desktop row 7

**auto-approved** (chain mode, lane A; the PM's brief of 10 Dec 2026 is the gate's answers).

## Understanding
The four practice steps get the owner's final boards: on the phone (row 13, `V3Practice.dc.html`) and, from 1024 px,
the desktop layout (row 7, `DkPractice.dc.html`) inside the shell's desktop chrome. The boards also change the order:
watch a round (step 1) → who wins? (step 2) → a free round on the live screen (step 3) → done, which is now the free
round's result ("You've got it!", the round's chips, "In a real drop", Practice again). Practice stays client-only
(rule 6): `packages/practice` keeps importing only core-ts, ui and i18n, nothing is charged, nothing is sent. The
starter drop stays parked: its card isn't drawn; today's next step ("See real drops") takes its place.

## Doc conflicts and decisions
- **D1 The clock note's sample (board vs contract).** The board's "In a real drop the clock starts at 1:00 … 0:45,
  0:30, 0:20, then 0:10" and the 4th real-drop fact "The clock starts at 1:00 …" are a sample: the contract's
  `defaultDrop` is 5:00 · 3:00 · 1:00 · 0:30 · 0:10 (golden `phase_cases.csv`). Settled the same way as F101 D3: the
  lines read `/config`'s default drop (`{first}`, `{rest}`, `{last}` as m:ss through core-ts `formatCountdown`), and
  without an answer (or with phases that don't shrink) a line with no number, cut from the board's own words. The
  spec's "the note's rules win only where they match core-ts's golden cases" says the same.
- **D2 The free round's phase, and the lessons agree with it.** The engine is unchanged (F35): the round starts at the
  default drop's FINAL phase, whose golden reset is 0:30, so the phase line reads "Final · each bid puts the clock
  back to 0:30", not the board's sample 0:10. "Final", not the board's "Final phase": the line is the real room's
  `usePhaseText` (common `phaseFinal`), kept the same in both rooms as F106 did over DkLive's "Final phase" (review D1,
  a deviation for the PM). The lessons take the board's beats (0:06/0:04/0:03) and words, with the
  reset as a placeholder from the same terms the free round is made with (`practiceTerms`: `/config`'s held answer,
  else the contract's default drop): "each bid puts the clock back to {reset}", "→ {reset}", "Nobody bids for
  {seconds} seconds", so the sample always agrees with the round that follows (the lead's spec fix 1).
- **D3 Flow.** Done follows the free round, as the boards. At the round's end the page draws Done in place, with
  the round's figures (changed after review L1/Q1: the first build replaced the page with
  `/practice/done/?r=…&bids=…&s=…`, whose code isn't on the round's page, so the end needed the network and the room
  stayed on screen with a live-looking button until it loaded). The URL stays `/practice/live/`; nothing is read from a
  URL. Practice again starts a new round there (its intro), so Back still leaves the rounds. `/practice/done/` opened
  on its own shows the title alone (no result line, no chips); its Practice again replaces to the round. Skip (steps 1–2) goes to the free round (the board's `A5Practice`), no longer to Done. The live page's Back
  falls back to the quiz (board), the intro's "Not now" stays Home.
- **D4 Done's lost round.** The board draws only a win. A bot's win keeps today's approved lines (`lostTitle`,
  `lostBody`, F35) in the same layout, the clock icon on paper in place of the check.
- **D5 The starter card** (spec 4, the PM): not drawn. In its place "See real drops" (`/drops/`, today's) as the main
  button and "Practice again" as the board's secondary button. Practice again starts a new round (today's behaviour,
  `/practice/live/` with its intro), not the board's link back to step 1.
- **D6 The intro sheet stays** (A5Intro, F35), though the boards don't draw it: the round needs a start moment, the
  engine's "a bot always opens" rule needs a start before the first bid, and it is how a round's seed is drawn (the e2e
  seeds it there). From 1024 px it is the kit Sheet's centred modal (`modal`, F95's pop-up). O38's "no sheet in the live
  room" is the real room's rule.
- **D7 Own row (rule 9, spec 5).** Signed in: "{nickname} (you)" with `Me.phoneMaskedOwn` (read with `/me`'s own
  query, `enabled: signedIn`, as Home's `useMe`; `ME_STALE_MS` means no new read on a visit). Guests: "You", no line.
  The board's "+251 9•• ••• •42" is a sample; design-spec §2.12 (own screens show the last 3 from `phoneMaskedOwn`).
- **D8 The red clock** (design-spec §2.5): pink with red digits (the board's, as F106's desktop stage) only in FINAL and
  LAST; otherwise paper with indigo digits. Practice draws its own clock face (the kit's ClockPanel is red/white and
  belongs to the real room).
- **D9 Colours without tokens.** The note and banner's #EEF0FF/#2E2F7A use `indigo-tint`/`indigo` (the kit Banner's
  info tone, F101 D5's near-identical rule); bots' grey avatars use `line-strong` with indigo letters (contrast); the
  people in the lessons take fixed colours from the avatar palette, the boards' (`FACE_COLOUR`; changed while building:
  the kit's nickname hash gave the quiz's three one colour). The boards' green (#2FA84F, S and Y) isn't in the palette:
  they take its mint, with a dark letter, as the orange (M) does: the palette's contrast pairs (review D2). The guest's
  own avatar in the room is mint too, as the board's own row (D7). The board's radii 22/18 px are written as arbitrary values.
- **D10 "Practice round · Samsung Galaxy A17"** is the board's copy (the PM: new strings from the boards); the room's
  header draws the board's phone illustration as its thumbnail. The page's h1 stays the hidden "Practice drop"
  (routes.ts' heading key).
- **D11 Copy.** A key changes only where its English changes; then en and am both come from the board's `T`, by script
  (no retyped Amharic). New lines without a board source (the no-number fallbacks, the chips' plurals, the seconds
  form) are drafted from the board's words, for the native review. The "In a real drop" facts 1–3 match today's How it
  works (non-refundable entry, bid prices by product shown before joining, every drop shows its maximum); fact 4 is D1.
  Removed keys nothing reads any more (the old Done card, the old result's rows).
- **D12 Desktop as its own lazy chunk** (`data-desktop-practice`), the phone page as its fallback, with a CSS-shown
  first-paint skeleton (F98/F109's way), so a phone downloads no desktop code (`desktop-off-phone.spec.ts`). The step
  state (the quiz's pick, the round, the result) lives above the layout switch, so a resize across 1024 px keeps it.

## Design
- **No API, no live socket.** Reads: `/config` (`useDefaultDrop`, the query the shell already holds) on the lesson and
  Done pages for D1's numbers; the live page keeps reading it from the cache only (`practiceTerms`). `/me` for D7.
  No error codes, no idempotency keys, no money amounts but Done's "ETB 0" chip (`formatEtb(0)`: nothing was spent).
- **Engine:** `packages/practice` unchanged. `use-practice-round.ts` records the real start time at Start, and exposes
  the round's result (won, my bids, seconds) once ended.
- **Result:** `practice-result.ts` — the `RoundResult` type; `use-practice-round.ts`' `resultOf` makes it from the
  engine (won, bids used, seconds from Start to the engine's deadline), and `again()` makes a new round in place.
- **Clock lines:** `clock-steps.ts` — `phases → {first, rest[], last} | null` (≥ 3 phases, each reset shorter) for the
  note, `phases → first | null` (≥ 2, shrinking) for fact 4.
- **Phone:** `tour-screen.tsx` (steps 1, 2, Done; the step bar; the round card, outcomes, note, quiz) and
  `practice-room.tsx` (the room's header with the thumbnail, the band, Leading now, Last bids, the bottom bar: clock,
  phase line, the two lines, the 60 px button "Bid · practice (free)" with the hand, the free line). The button's
  states come from the live room's `useBidLabel`/`useBidTap` (shared for this, F106). The phase line from
  `usePhaseText`. Ages through the live feed's `Age` (core-ts `agoParts`, offset 0).
- **Desktop:** `desktop/desktop-practice.tsx` (lessons: the left column with kicker, title, sub, note/answer, CTA; the
  right with the round card and the outcomes/choices; Done: the main column and the "In a real drop" aside; the room:
  the stage card and the aside's bid card and Last bids) with `desktop.module.css`; `desktop/practice-skeleton.tsx`
  (first paint) with `skeleton.module.css`; `desktop/desktop-practice-lazy.tsx`.
- **Shell:** `/practice`, `/practice/quiz`, `/practice/live`, `/practice/done` appended to `DESKTOP_PAGES` (no section is
  current in the top bar, as the boards).
- **i18n (practice namespace, en + am):** changed `wSub`, `wHead`, `w4`, `wNext`, `qSub`, `qHead`, `qRight`, `qNext`,
  `bid`, `spend`, `hint`, `status`→`oneBid`, `bot`; new `clockNote`, `clockNoteAny`, `leave`, `pName`, `pChip`,
  `pWho`, `leadL`, `bidsL`, `recentL`, `dResult`, `dBids`, `dMinutes`, `dSeconds`, `real1`–`real4`, `real4Any`;
  removed `dTag`, `dCard`, `dCardSub`, `dChip1`, `dChip2`, `dGo`, `roomSub`, `resultTag`, `wonTitle`, `wonBody`,
  `realEntry`, `realBids`, `realMax`.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| Final · Practice · 1 | `/practice/` | watch (with `/config`'s numbers) | goto | `practice-watch-{en,am}` |
| Final · Practice · 2 | `/practice/quiz/` | right answer | tap Meron | `practice-quiz-right-{en,am}` |
| (F35 state) | `/practice/quiz/` | wrong answer | tap Hana | `practice-quiz-wrong-{en,am}` |
| (A5Intro) | `/practice/live/` | intro sheet | goto | `practice-live-intro-{en,am}` |
| Final · Practice · 3 | `/practice/live/` | leading | seed 2, bid | `practice-live-leading-{en,am}` |
| Final · Practice · 3 | `/practice/live/` | outbid by a bot (the board's state) | seed 3, bid, 6 s | `practice-live-outbid-{en,am}` |
| Final · Practice · done | `/practice/done/` | won (after a round) | seed 2, bid, 31 s | `practice-done-won-{en,am}` |
| (D4) | `/practice/done/` | lost (after a round) | seed 3, bid, 60 s | `practice-done-lost-{en,am}` |
| (D3) | `/practice/done/` | opened bare | goto | `practice-done-{en,am}` |
| Desktop · Practice ×4 | the four routes | watch, quiz right, live outbid (signed in), done won | as above at 1440, 1280, 1024 | `desk-practice-{state}-{1440,1280,1024}-{en,am}` |

## Files
- `docs/tasks/F110/{plan,report}.md` — this plan, the report.
- `packages/i18n/src/messages/practice/{en,am}.json` — D11.
- `apps/miniapp/src/features/practice/tour-screen.tsx` — steps 1 and 2 restyled, the bare Done page; the layout switch.
- `apps/miniapp/src/features/practice/lesson-parts.tsx` — the lessons' pieces both layouts draw (step bar, face, answer,
  outcome tones, clock note, the choices' look) and `LessonModel` (review Q4: the desktop chunk no longer imports the
  phone page).
- `apps/miniapp/src/features/practice/done-parts.tsx` — Done for both layouts' models (chips, heading, the real-drop
  facts, Practice again) and the phone Done.
- `apps/miniapp/src/features/practice/practice-room.tsx` — the free round restyled; at its end Done in place; the
  layout switch.
- `apps/miniapp/src/features/practice/use-practice-round.ts` — the real start time, the round's result, `again`.
- `apps/miniapp/src/features/practice/practice-result.ts` — the result's type only (its URL code and test removed).
- `apps/miniapp/src/features/practice/round-result.test.ts` — `resultOf` with exact times, `playerOf` after the end.
- `apps/miniapp/src/features/practice/clock-steps.ts` (+ test) — D1.
- `apps/miniapp/src/features/practice/lesson-data.ts` — the scripted beats and steps, shared by both layouts.
- `apps/miniapp/src/features/practice/round-parts.tsx` — the room's pieces shared by both layouts (header thumbnail,
  clock face, bid button, own/bot rows).
- `apps/miniapp/src/features/practice/use-pick.ts` — the quiz's pick (`QuizPick`) and its shake, shared by both layouts
  (the group's ref is created in `LessonPage` and passed to both, not returned inside the hook's object: the React
  Compiler's refs rule).
- `apps/miniapp/src/features/practice/practice-icons.tsx` — the boards' small line icons (people, clock, info, check).
- `apps/miniapp/src/features/practice/practice-terms.ts` — `roundTerms(drop)`, the one fallback guard both pages use
  (review L4); `useHeldDefaultDrop` also feeds Done in the room (no read).
- `apps/miniapp/src/features/practice/desktop/*` — the desktop chunk, its CSS, the first-paint skeleton (+ test);
  `desktop-practice-lazy.tsx`' `PracticeLayout` is the one layout switch the three pages use.
- `apps/miniapp/src/features/practice/{tour-screen,practice-room}.test.tsx` — updated to the new flow and copy.
- `apps/miniapp/src/shell/desktop-pages.ts` — the four routes (owns: appending only).
- **Outside owns:** `apps/miniapp/src/shell/desktop-pages.test.ts` and `apps/miniapp/src/shell/app-shell.test.tsx`
  (their "phone column" example was `/practice/`; swapped as 44ce2f15 did); `apps/miniapp/src/routes.ts` (the four
  routes' `frames` named after the final boards: documentation only); `e2e/desktop-off-phone.spec.ts` (the four
  practice visits: its "every desktop page is opened here" test requires them; F111 appends to the same list: merged,
  both kept); `packages/i18n/src/messages/howItWorks/{en,am}.json` (`costMax` removed: only the old practice Done read
  it, and the i18n check fails on an unused key); `docs/v2/routes.md` (the two practice rows' boards and Done's query,
  as F111 did for its rows).
- **Added while building:** the six scripted people take fixed avatar-palette colours
  (`FACE_COLOUR`, the boards' blue/mint/purple and blue/mint/orange): a nickname's hash gave the quiz's three one colour.
  After review: Done in place (D3), the button off once the round has ended (L1), the lessons' reset through core-ts
  `resetSeconds` (L2), the lesson and Done pieces in their own modules (Q4), `ScriptedName` typing the faces (Q7).
- `e2e/practice.spec.ts` — the phone states above; `e2e/desktop-practice.spec.ts` — the desktop states.

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 boards at 360 and 1440/1280/1024, en + am, checkScreen | `e2e/practice.spec.ts` every phone state; `e2e/desktop-practice.spec.ts` every desktop state | screenshots in both locales ending in `checkScreen()` (axe, 48 px targets, Amharic sizes, no overflow) |
| 1 (flow) | `tour-screen.test.tsx` "step 1: … Skip goes to the free round", "a win: You've got it! …", "a bot's win: …", "/practice/done opened bare: the title alone …"; `practice-room.test.tsx` "a guest: … Done shows in place (seed 2); Practice again starts over", "outbid by a bot (seed 3): … Done lost in place"; `desktop-practice.test.tsx` "signed in: … at the end Done in place, then Practice again"; `round-result.test.ts` | the board's order, Done's chips from the round, no page change, the button off at the end |
| 1 (D1) | `clock-steps.test.ts`; `tour-screen.test.tsx` "the note and the samples read /config's phases", "no answer from /config: the note without numbers" | numbers only from the server's phases |
| 1 (spec 5, D7) | `practice-room.test.tsx` "signed in: your own row and the leader are '{handle} (you)' with your own mask …", "a guest: … (You, no line) …"; `desktop-practice.test.tsx` "signed in: …" | rule 9 |
| 1 (spec 4) | `tour-screen.test.tsx` "a win: … no starter card"; `desktop-practice.test.tsx` "opened bare: … no starter card" | no "starter", no ETB above 0 |
| 1 (practice labels, desktop) | `desktop-practice.test.tsx` "signed in: the stage card labelled practice …", "outbid (seed 3): the bot labelled practice bot …" | the band, PRACTICE and "practice bot" from 1024 px |
| 2 boundaries | `pnpm check-changed` (eslint boundaries; `packages/practice` unchanged) | the lint |
| 3 no real drop, no money | `practice-room.test.tsx` "A5Intro: … no money anywhere", "opens no socket and sends no request, start to end (AC 2)" (Done included); e2e practice plays the round offline to Done | no money state, no network |
| 4 size | `pnpm size` on the live build | every route < 300 kB |
| 5 gate | report.md § Automated gate | the commands and counts |

## Risks
- **Live/clock:** the engine and its ticker are unchanged; the round's clock keeps reading core-ts (`remainingMs`,
  offset 0) on the one shared ticker; the duration comes from the engine's own end (`deadlineMs`), not a second timer.
- **The round's end:** Done drawn in place (no navigation, nothing to load); `markPracticeDone()` once the round has
  ended; the button off from the first tick that sees the end.
- **Privacy:** only `Me.phoneMaskedOwn` for the own row, signed in; nothing else shows a number.
- **Bundle:** the desktop layout is a lazy chunk; the first load gains the skeleton and the phone restyle only. `/practice/live`
  is 286.93 kB today; stop if any route nears 300.
- **Accessibility:** the quiz stays buttons with `aria-pressed` and a `status` answer; the step bar stays decorative
  with the "step N of 3" kicker; the room's outbid line stays in its live region; Amharic line heights via the
  tokens and `:lang(am)` in the desktop CSS.

## Out of scope
- The starter drop (parked, O2); a practice round longer or shorter than today's; changing `packages/practice`.
- The real room's `BidBar` `practice` prop, now unused by practice (a follow-up: remove it in a live-room task).
- `lib/page-messages.ts`' `howItWorks` on the practice routes: dropped while building (nothing reads it).

## The lead's scope (10 Dec 2026)
- READY TO PLAN yes; size L (~4–5 h). Its split (F110 phone, F110b desktop) is not taken: the desktop is the phone's
  parts in two columns (its own condition for one task), the PM assigned both halves, and screen tasks split only past
  ~4 h (the owner, 26 Nov).
- Backlog taken: none to build. At close (the PM's, lane mode): F35 D5 (Done's mini-phone art) is gone with the new Done
  board; F35's §1 row (unreviewed fixes: the 0:31/Hot flash after a tap, rounds with no bot bid) goes to the
  live-clock reviewer to confirm. Left: F35 Q7, Q8 (one `defaultDrop` hook with a no-fetch option), Q9, L4, D10, Q3
  (the room's 4 Hz re-render: not cheap here), F42's `/practice/live` +2.24 kB, the A5/B3 rows of other tasks.
- Its spec fixes, decided: 1 → D1/D2; 2 (drop the intro) → kept, D6; 3 → D3 (query params, bare fallback); 4 → D4, the
  used-up and wrong-answer states stay as today; 5 → D10; 6 → D7.

## Sub-tasks
None: one area (practice), about 1,500 changed lines with the desktop chunk and tests.
