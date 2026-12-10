# F107 plan — the waiting room and the result on desktop

**Auto-approved** (chain mode, lane B; started by the PM, 10 Dec 2026). Scope 3 (the kit's You're in pop-up) is split
into **F107b** (decision S1 below); this plan builds the waiting room and the result.

## Understanding
From 1024 px, `/drop/wait` and `/drop/result` draw the owner's Desktop row 4 boards in the shell's desktop chrome (the
signed-in top bar, the footer), with the phone pages unchanged below 1024 px. Both pages keep their phone logic: the
waiting room's gate (who waits, the move to the live room, the moved banner, the user's numbers from `you` or REST) and
the result's reads (the drop, the result, the polling while undecided). Only the layout changes: each page gets a desktop
body in its own lazy chunk (F100/F103's way) fed the same values as the phone body, and a CSS-decided desktop skeleton in
the first load (F98). Every number stays the server's: the countdown on core-ts with the pong offset, the ladder, max
spend, the phases, what you spent and the balance.

## Doc conflicts and decisions
- **S1 Scope 3 split into F107b** (the lead's scope, 10 Dec; the task skill's Sub-tasks rule, the owner's ~4 h split
  line). The spec assumes a done step inside F95's join pop-up; there is none: F95's plan C10 sends a join to the
  `/drop/joined` page (the phone page in the 480 px column on desktop). Drawing the kit board means a new pop-up step that
  takes `joined-screen.tsx`'s money rules with it (the join answer's numbers, a fresh balance read after a possible
  replay) and covers F95's DeskJoinDone board too, or kit and non-kit joins would land on different flows. The kit board
  also changes the button (See my drops, not the waiting room) and adds a reminder promise. F107b's spec
  (`docs/tasks/F107b/spec.md`) carries those questions; the PM adds its board row. With the pages alone the lead sizes
  F107 at ~3.5 h.
- **D1 What happens now (won):** the owner's answer to F99's copy question (10 Dec 2026, relayed by the PM: the PM asked
  "Use the final boards' delivery wording on the result and claim pages?", the owner said "Yes, use it"), replacing the
  spec's Decided line that kept the phone's claim steps. 1 the phone's `claimConfirm.heading` "Check your name and phone"
  (no sub: the board's step 1 isn't delivery wording, and the PM said nothing else changes); 2 the board's "We call you
  within 24 hours" / "To agree on the address and time."; 3 the board's "Free delivery" / "In Addis Ababa. Outside Addis
  by courier, also free." (`resultStates.desk.callT/callB/deliveryT/deliveryB`, en and am copied by script from
  DkResult.dc.html and compared character by character). The button "Confirm delivery details" (board) opens the claim
  (`/claim?code=`) while AWARDED; once delivered or forfeited it is the phone's "See prize status" (`claim.status`) to
  `/claim/status`, and the steps are not drawn (they would describe a claim that is over). The desktop chunk brings
  `claimConfirm` itself (`WithMessages add`, F95's way), so `page-messages.ts` is untouched.
- **D2 The fee line under the won tiles** ("ETB 10 entry + 5 bids (2, 3, 5, 8, 10)", board copy): `DropResult.mine` has
  only `bidsUsed` and `spentSantim`. The fees are the drop's ladder's first `bidsUsed` entries, shown only when core-ts's
  running total for them (`cumulativeSpend`) equals the server's `spentSantim`; otherwise no line (never a made-up
  figure). Built on F103's own rule and copy: `useSpentNote` / `spendLine` (features/winner) fed `mine`'s numbers, and
  `winner.spentNote` / `feeSep`, so a free entry shows no line (F103's rule: no approved free line). Nothing is summed for
  display: "You spent" is `mine.spentSantim`. (Implementation: my own `fee-line.ts` and `resultStates.desk.spentNote*` /
  `feeSep` / `players` / `find` were dropped for the Winner page's identical ones.)
- **D3 Didn't win:** "<handle> won <product>" and "<handle> made the last bid at 0:00 and spent ETB X in total." (only
  with `winnerSpentSantim`; without it no sub-line). Tiles: You spent (`mine.spentSantim`) and Your bids (`mine.bidsUsed`
  as a number: no `maxBids` is served on the result, so not the board's "5 of 10"). No "You led for" tile (not served:
  the spec's Decided). The balance line "Nothing else is charged. Your balance is ETB X." from the wallet's cached
  server answer (the top bar's same read: no extra read; no line until it is known). Shown only to a player (`mine`).
- **D4 Take it easy** (lost): drawn only while `flags.saferPlay` is on, to `/me/limits/` (phase 1: never).
- **D5 Your next chance:** F95's Coming up next way: `dropsQuery(api, "upcoming")` (the cached list when fresh; one read
  on a cold open, after the result's own reads), the next 4 SCHEDULED drops other than this one, F94's `WeekTile` (no
  bell, ✓ when joined: the owner's standing call), 4 across from 1200 px, 3 below.
- **D6 Players tile** (won): the drop's `registeredCount` behind launch mode's `useShowsCount` (F103's tile); Prize worth:
  `product.referencePriceSantim` when sent.
- **D7 See every bid of this drop ›:** `resultHref` (the spec): the public Winner page `/winner/?code=` (the desktop
  Winner page has every bid). **Share your win:** the Winner page's copy-link share (`useShare`: the drop's share page,
  copied with a toast), only with a share link.
- **D8 Waiting room counts:** "N players are in" (the snapshot's `registeredCount`, else REST's) and "· N joined in the
  last hour" (`DropDetail.joinedLastHour`, served since 0.13.45: spec fix 2) with content.ts's `joinedLastHour()` rule;
  both behind launch mode's `useShowsCount` (F95/F103's rule; the phone's waiting room line predates it and stays).
- **D9 Before it starts:** today's Get ready rows that the board keeps: the entry paid (`waitingRoom.c.0` / `entryFree`),
  the cover line (`waitingRoom.c.1`, `readiness`; amber when short; checking and failed states; the demo-low line in
  phase 1). Their am is the approved keys', not the board's re-wording. No Reminder / SMS line (spec). Top up › only while
  `flags.topup` (it opens today's top-up sheet).
- **D10 What your bids cost:** "Your first bid is ETB X, then a little more each time. Never more than ETB Y for this
  drop." (board money copy) with the first fee and `maxSpendSantim` (snapshot, else REST), and the ladder as chips (the
  first `maxBids` fees).
- **D11 How the clock works:** one row per phase of the drop's own `phases` (snapshot, else REST), its `resetS` as m:ss
  (core-ts `formatCountdown`), the dot coloured by `kind` (HOT amber, FINAL orange, LAST red, others grey: design-spec
  §2.5 keyed on kind) and the board's words by position: first "at the start, each bid puts the clock back to …", last
  "at the end, back to …", second "later, back to …", the rest "then back to …". No phases → no card.
- **D12 Sound on/off:** a switch over the stage (`role="switch"`, `aria-checked`) bound to the device preference Me's
  "Sound effects" writes (`useDevicePrefs.sound`: the live room's tones). "Sound off" am "ድምፅ ጠፍቷል" is not on the board
  (its "on" is): flagged for native review.
- **D13 Practice while you wait** → `/practice/`; **Leave the waiting room** → `/drops/` (the board's link; Drops is the
  page's section in the top bar).
- **D14 The top bar:** Drops is the waiting room's section, My drops the result's (the boards): `SECTION_OF` in
  `shell/desktop/top-bar.tsx` (outside `owns`, two entries; lane A may add `/drop/live` beside them).
- **D15 States on desktop:** loading = the desktop skeleton by CSS from the first paint and as the chunk's holding; the
  moved banner and the offline sign at the top of the stage column; the read errors, not found, no session and 4409 keep
  the phone's state in its column (the app's, as F103/F104); the result's cancelled, no-winner and pending states are the
  phone's content (its photo, the state and its button) in a card in the left column, the support row in the right; the
  support row stays under the actions on won and lost too (a carry-over the board omits). Both desktop skeletons carry
  the page's sr-only h1 (F98's skeletons do).
- **D16 Leaving for the live room** on desktop shows this page's skeleton (not the phone's), with the live room's sr-only
  heading as today.
- Copy rule: new en strings from the boards, am copied from the board files by script (never retyped); reused keys keep
  their approved am.

## Design
No new API. Reads stay the phone's: `dropQuery`, `dropMeQuery`, `walletQuery`, `meQuery`, `useLiveDrop`, `useRoomUser`,
`resultQuery`, `latestBidsQuery`; new on desktop only `dropsQuery(api, "upcoming")` (cached; the lost view) and the cached
`/config` (`useConfig`) for flags and the share host.

- **Waiting room:** `WaitingRoom` keeps its state (the entry latch, the top-up sheet, the live room prefetch) and builds
  one `WaitModel` (startAt, moved, count, joinedLastHour, rules, maxBids, entryPaidSantim, the cover state, stale,
  serverOffsetMs, the product). Below 1024 px the phone body (unchanged markup); from 1024 px `LazyDesktopWait` inside
  `LazyBoundary` (fallback: the phone body; holding: `WaitSkeleton`; `onFail` → `reportDesktopFailure`). The gate
  (`WaitGate`) is untouched: leaving, the socket and the reads stay above the switch, so the chunk never delays the move
  to the live room and no second live client starts. The countdown: `useToStart` (core-ts `remainingMs` +
  `countdownParts`, the pong offset, the shared `useNow(250)`), drawn big ("4:12", days first from one day), dimmed when
  stale.
- **Result:** `ResultScreen` keeps its reads and view; from 1024 px `LazyDesktopResult` gets `{view, drop, result,
  latest, api, session}` and draws won / lost / cancelled / no winner / pending; the phone `Outcome` below.
- **Skeletons:** `features/wait/desktop/wait-skeleton.tsx`, `features/result/desktop/result-skeleton.tsx` with their CSS
  modules, F98's shapes (`shell/desktop/skeleton-shapes`); in the first load; the loading states draw them by CSS from
  1024 px (`useDesktopLoading`).
- **Shell:** `DESKTOP_PAGES` gains `/drop/wait` and `/drop/result` ("everyone"); the result's nav-only tab is unchanged
  (no BottomNav on these pages today).
- **i18n:** new keys under `wait.desk.*` (only the wait page reads `wait`) and `resultStates.desk.*` (the result page;
  `/winner` takes only `noTitle`). The result's desktop chunk adds its own copy with `WithMessages` (F95's way):
  `claimConfirm`, `winner` (players, spentNote, feeSep, find: the Winner page's approved lines), and F94
  tile's `drops` and `dropCard`. Keys: wait.desk {soundOn, soundOff, players, joinedHour, keep, beforeT, priceT,
  priceSub, clockT, phaseFirst, phaseSecond, phaseThen, phaseLast, practice, leave}; resultStates.desk {wonTag, wonT,
  wonSub, nextT, callT, callB, deliveryT, deliveryB, confirm, share, log, lostT, lostSub, lostNote, nextDrops, lowT,
  lowB}.
- **Money shown:** entry paid (`you`/MyDropState), balance and cover (`readiness` on the server's numbers), first fee,
  ladder chips and max spend (snapshot/REST), prize price and worth (`referencePriceSantim`), you spent
  (`mine.spentSantim`), winner spent (`winnerSpentSantim`), balance after (wallet), refund (`refundedSantim`); all
  `formatEtb` at render.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| Desktop · Waiting room · 4 min to go | `/drop/wait?code=` | ready (TV, ETB 75 covers N of 10) | `openWait` (fake live: scheduled + you) at 1440 | `desk-wait-ready-{1440,1280,1024}-{en,am}` |
| (state) | same | short (amber cover, no Top up in phase 1) | `openWait` default (ETB 75) | `desk-wait-short-1440-{en,am}` |
| (state) | same | none covered (the demo line) | `openWait` with ETB 1 | `desk-wait-none-1440-{en,am}` |
| (state) | same | top-ups on (phase 2): Top up › opens the sheet | `openWait({ topups: true })` | `desk-wait-topup-1440-{en,am}` |
| (state) | same | days to go | `openWait({ startInMs: 2 d 5 h })` | `desk-wait-days-1440-{en,am}` |
| (state) | same | moved banner | a `postponed` pushed | `desk-wait-moved-1440-{en,am}` |
| (state) | same | offline (the sign, the clock dimmed) | offline + the socket dropped | `desk-wait-offline-1440-{en,am}` |
| (state) | same | loading (skeleton) | the drop's read stalled | `desk-wait-loading-1440-{en,am}` |
| Desktop · Result · you won | `/drop/result?code=` | won, AWARDED | the won fixture | `desk-result-won-{1440,1280,1024}-{en,am}` |
| (state) | same | won, the prize delivered (See prize status, no steps) | FULFILLED set while the result is held | `desk-result-won-claimed-1440-{en,am}` |
| Desktop · Result · didn't win | same | lost with mine | the lost fixture | `desk-result-lost-{1440,1280,1024}-{en,am}` |
| (state) | same | lost with safer play on (Take it easy) | `/config` flags.saferPlay forced | `desk-result-lost-safer-1440-{en,am}` |
| (state) | same | cancelled | the cancelled fixture | `desk-result-cancelled-1440-{en,am}` |
| (state) | same | no winner | the no-winner fixture | `desk-result-no-winner-1440-{en,am}` |
| (state) | same | pending | the live Galaxy | `desk-result-pending-1440-{en,am}` |
| (state) | same | loading | the result's read held | `desk-result-loading-1440-{en,am}` |
| phone 360 | both | every phone state | the existing `wait-room.spec`, `result.spec` | unchanged |

## Files
- `apps/miniapp/src/features/wait/wait-screen.tsx` — the model, the switch, the desktop loading/leaving skeletons.
- `apps/miniapp/src/features/wait/desktop/desktop-wait.tsx`, `desktop-wait-lazy.tsx`, `desktop.module.css` — the board.
- `apps/miniapp/src/features/wait/desktop/wait-skeleton.tsx`, `skeleton.module.css` — first-load shapes.
- `apps/miniapp/src/features/wait/desktop/clock-steps.ts` (+ test) — phases → rows (position word, m:ss, tone).
- `apps/miniapp/src/features/wait/desktop/desktop-wait.test.tsx` — unit tests (clock, money, flags).
- `apps/miniapp/src/features/result/result-screen.tsx` — the switch, desktop loading skeleton.
- `apps/miniapp/src/features/result/desktop/desktop-result.tsx`, `desktop-result-lazy.tsx`, `desktop.module.css`.
- `apps/miniapp/src/features/result/desktop/result-skeleton.tsx`, `skeleton.module.css`.
- `apps/miniapp/src/features/result/desktop/desktop-result.test.tsx` — unit tests.
- `apps/miniapp/src/features/wait/cover.ts` — the cover state (`readiness`) shared by the phone's Get ready and the
  desktop's Before it starts.
- `apps/miniapp/src/shell/desktop-pages.ts` (+ `desktop-pages.test.ts`) — the two routes.
- `packages/i18n/src/messages/wait/{en,am}.json`, `resultStates/{en,am}.json` — new strings.
- `e2e/desktop-wait.spec.ts`, `e2e/desktop-result.spec.ts` — boards at 3 widths, en/am, states, links.
- Outside `owns` (named for the PM): `apps/miniapp/src/shell/desktop/top-bar.tsx` (+ `top-bar.test.tsx`; D14, two
  `SECTION_OF` entries); `e2e/desktop-off-phone.spec.ts` (the two visits every desktop page needs, the waiting room
  through `openWait`; lane A's F106 adds its live room the same way: keep both); `docs/tasks/F107b/spec.md` and its
  moved boards (the split, S1). Not needed in the end: `page-messages.ts` (the chunk brings its copy).

## Acceptance criteria → tests
| AC | Test | How |
| --- | --- | --- |
| 1 boards at 1440/1280/1024, en/am, checkScreen | `e2e/desktop-wait.spec.ts` `desk-wait-ready-{w}-{lang}`; `e2e/desktop-result.spec.ts` `desk-result-{won,lost}-{w}-{lang}` | full page at each width, checkScreen, copy and links asserted |
| 2 clock | `desktop-wait.test.tsx` "from 1024 px the board: the countdown on the server's clock…", "How the clock works…"; `clock-steps.test.ts` | a pong offset moves the digits; rows from the drop's phases (5, 3, 1, kinds) |
| 3 money | `desktop-wait.test.tsx` "the server's money: the entry paid, the cover line, the first fee, the most the drop can cost and the ladder"; `desktop-result.test.tsx` "the dark card: the server's prize worth, the user's own spend…", "no entry + bids line when the ladder doesn't add up…", "the winner and their spend, the user's own spend and bids, and the balance from the server's wallet" | the server's values through formatEtb; the fee line hidden when it doesn't add up |
| 4 phase 1 | `desktop-wait.test.tsx` "phase 1: no Top up, no reminder line, nothing that charges…", "phase 2 (top-ups on)…"; `desktop-result.test.tsx` "the ways on… phase 1: no Take it easy", "with safer play on: Take it easy…" | flags off/on |
| 5 phone unchanged | `e2e/wait-room.spec.ts`, `e2e/result.spec.ts` (+ unit `wait-room.test.tsx`, `result.test.tsx`) | stay green |
| 6 < 300 kB | `pnpm size` | figures in report.md |
| 7 gate | check-changed, Vitest files, build:mock, e2e (wait-room, result, desktop-wait, desktop-result, desktop-off-phone, desktop-loading), size | report.md |

## Risks
- **Money:** every figure from the server; the fee line is checked against `spentSantim` (D2); the cover line is
  `readiness`; tests feed odd amounts.
- **Live/clock:** the desktop body mounts below the gate: leaving, the socket and the reads are the phone's; one ticker;
  the stale dim kept. The lazy chunk's holding is the skeleton, its failure the phone body.
- **Privacy:** handles only (winner handle); no phone numbers on these boards.
- **Bundle:** `/` is 298.16 kB. New first-load code is the two skeletons and the switches; the boards are lazy. If any
  route would pass 300 kB, stop and tell the PM (AC6).
- **Lanes:** `desktop-pages.ts` (+ test) and `top-bar.tsx` `SECTION_OF` also change in lane A (F106): keep both sides.

## Out of scope
The kit You're in pop-up (F107b); the bid log page; a per-drop reminder; "You led for"; the phone pages' content.

## Sub-tasks
F107b — the desktop You're in pop-up (both of F95's DeskJoinDone boards), split here (S1).
