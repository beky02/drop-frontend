# F94 — report

## Review brief
- **What:** the Drops tab at 1024 px and wider as the owner's two boards (sidebar 280 + main column), and the signed-in
  desktop top bar, from F92's reads only (no new call: `/me/drops?tab=active` is the Joined filter's query).
- **Shell (part A, `d1f1a7a1`):** one list of desktop pages (`shell/desktop-pages.ts`: `/` guests, `/drops` everyone);
  F93's bar and footer moved into the shell's lazy chunk (`shell/desktop/`), with the signed-in variant (Home · Drops ·
  Winners · My drops, bell, wallet pill, avatar + nickname); one `LazyBoundary` (`components/`) and a failure flag that
  turns desktop off for the visit; `useAccountChrome` (one account source); `useDesktop` moved to `shell/`.
- **Drops (part B):** F92's page rules moved into `useDropsView` (`drops-view.ts`); the phone page renders the same
  markup from it. `features/drops/desktop/`: the lazy desktop layout (`desktop-drops.tsx`), `sidebar.tsx` (filter rows,
  trust card, Looking is free), `your-drops.tsx` + pure `your-drop-line.ts`, pure `big-rows.ts`, `desktop-ended.tsx`,
  `desktop.module.css`. `big-card.tsx` gets `inLine` (desktop "· you're in"), `end-card.tsx` gets `desktop`.
- **Risk:** the phone at 360 must not change (F92's screens untouched and green); the route gate (lazy chunks, figures
  below); live: Your drops' running rows follow their drop through the page's live slots (no new socket, no read).
- **Decisions:** auto-approved plan (C1–C6, D1–D22). The owner's standing answers beat the board: no bell, no guest
  clock, the trust card only when true, the end card kept; "Back to the live drop" (the phone's key).
- **Not done:** desktop for other pages (they keep the phone column at 480 px); F95's `/drop` entry.

## Self-review
- Server is right: no chargeable action changed. Your drops' line is the server's numbers only: the room's `you` while
  the row's drop is followed, else the row's `mine` (Home's `rowState`); never a guess, no overdue.
- Money: every amount through `formatEtb` at render (`useFormatEtb`): the trust line's figures from `/config`
  `defaultDrop`, Joins from the card, Just ended's `winnerSpentSantim`, the wallet pill's balance. No `/ 100`, `toFixed`
  or `parseFloat` in the new files; no literal fee.
- Clock: no new countdown. Live now's clock and Tonight's starts-in are F92's cards (shared ticker, server offset);
  Your drops' upcoming line uses `useServerMinute`; guests have no live clock.
- Idempotency: not touched (no join or bid here; the cards' actions are F92's).
- New values: the filter counts are F92's chips (test "All 2 / Phones 1 / TVs 1 / Joined 1"); "you're in" on the live
  card only when joined and running (`inLine && running && joined`); Your drops' rows from `stillToPlay`.
- Async tests: the unit tests advance the fake clock after the reads (`run()`); the e2e waits for the live clock, the
  pictures and the lists (held requests released) before measuring.
- Static export: no Server Actions, cookies, middleware or dynamic segments; the CSS modules come with the lazy chunks,
  no inline style in the exported HTML (CSP); the exported HTML stays the phone's (desktop mounts after `useDesktop`).
- Boundaries and privacy: winners by handle only (no phone); the bar shows `Me.handle`, never a number.
- Copy: every string from `packages/i18n` (drops, common, home); new Amharic copied from the board (`inMeta`
  "ገብተዋል" checked char by char). No banned words.
- Screens: every state below in en and am, each passing `checkScreen()` at its width.
- Docs: plan.md's Files list and D10 updated to the code (`drops.inMeta`, `drops-week.ts`'s `noLive` and room `you`).

## Automated gate
| check | result | command |
|---|---|---|
| typecheck, lint, unit tests, golden, i18n keys, contract types, format, static export (source) | PASS (431 root tests; miniapp 13 files / 149 in drops + shell) | `pnpm check` (format fixed on two part-A files, then `format:check` and the static check re-run green) |
| production build | PASS | `pnpm build` (static export, live build: no MSW, no worker) |
| route gate | PASS, every route under 300 kB | `pnpm size` |
| area e2e | PASS, 115 | `playwright test --project=static e2e/desktop-drops.spec.ts e2e/desktop-home.spec.ts e2e/drops.spec.ts e2e/home-signed-in.spec.ts` (mock build) |
| full gate | PASS: check (431 root tests), build, size, live 106 passed, static 1,178 passed, dev 2 passed; no flaky, no retry. The first final run failed only the new S3 e2e (it looked for a button; the signed-in Join is a link): fixed, proven, re-run green | `pnpm verify` (VERIFY EXIT 0) |

Size-limit (first load, gzipped; main `335942df` before), from the final verify: `/drops` 293.83 (291.34), `/` 292.30
(292.45), `/drop` 291.81, `/drop/live` 290.96, `/drop/wait` 289.64. The desktop board, the sidebar and their stylesheet are a lazy chunk
(`desktop-drops-lazy.tsx`); `/drops` grew 2.44 kB for the view split, the lazy boundary and the desktop switch.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `e2e/desktop-drops.spec.ts` "desk-drops-{signed,guest}-{1440,1280,1100,1024}-{en,am}" and every state at 1440 (11 states × en/am), all through `checkScreen` (Amharic size and line height, targets, cut-off text) |
| 2 | PASS | "desk-drops-768-{en,am}" (nav and main in the centred 480 px column); `e2e/drops.spec.ts` unchanged screens, green |
| 3 | PASS | "AC3: the sidebar sticks under the top bar and stops before the footer" (en, am): at 700 px scrolled its top is 100; at the end its bottom ≤ the footer's top |
| 4 | PASS | `your-drop-line.test.ts` (8): outbid, leading, in with no bids, upcoming, PAUSED, the room's `you` over the row, the rows' order and cap |
| 5 | PASS | `big-rows.test.ts`; `desktop-drops.test.tsx` "side by side" / "a second card tonight"; e2e width tests measure 4 tiles across at 1440 and 1280, 3 at 1100 and 1024 |
| 6 | PASS | `desktop-drops.test.tsx` "one strong button" (signed in) and "a guest: every Join soft…"; e2e AC6 (signed in, guest): mint buttons counted, no Remind, no `[data-digits]` for guests; hover and pointer |
| 7 | PASS | `top-bar.test.tsx` signed-in tests; `desktop-pages.test.ts`; `app-shell.test.tsx`; e2e "AC7: the signed-in top bar on /drops" and "AC7: another page keeps the phone layout in its column" (/winners) |
| 8 | PASS | `pnpm size`: the largest route `/drops` 293.78 kB < 300 |
| 9 | PASS | `pnpm verify` exit 0: live 106, static 1,178, dev 2 passed, no flaky |

## Tests proven
Each was broken once, seen red, and restored.
| test | what was broken |
|---|---|
| big-rows.test "more cards in either: each section its own row" | `today <= 1` → `today <= 2` |
| your-drop-line.test "upcoming: the day and time…" | `!isRunningRow(row)` → `row.status === "SCHEDULED"` (PAUSED then read as soon) |
| your-drop-line.test "followed live, the room's `you` over the row's numbers" | `rowState(row, you)` → `rowState(row, null)` |
| your-drop-line.test "a running drop goes before one due earlier that hasn't started yet" | the running-first sort removed (the first version stayed green: live rows always started earlier; this case added) |
| your-drop-line.test "live first, then the soonest; ended rows out…", "none still to play" | `.filter(stillToPlay)` removed |
| desktop-drops.test "narrower than 1024 px: the phone page", "resized across 1024 px and back" | `useDesktop() && !failed` → `!failed` |
| desktop-drops.test "a desktop chunk that failed: the phone page at every width for the visit" | `onFail={reportDesktopFailure}` removed (the first version reported the failure itself and stayed green; rewritten with a chunk that throws, then a resize back and forth) |
| desktop-drops.test "opened on ?type=tv: TVs pressed, All not…" | `aria-pressed` tied to "all" (the click test alone stayed green: the mocked router never changes the type) |
| desktop-drops.test "the trust card… only when true of every drop in view" | the line shown whenever `/config` answers |
| desktop-drops.test "a followed live row: the room's `you` over the row's numbers" | `followed ? live.you : null` → `null` (added: the signed-in test's line came from `mine` alone) |
| desktop-drops.test "Live now and Tonight side by side… strong… you're in" | `strong={live && i === 0}` → `strong={i === 0}`; separately `inLine={live}` → `inLine={false}` |
| desktop-drops.test "a second card tonight: each section its own row" | `bigRows(…)` → `"paired"` |
| desktop-drops.test "the LIVE pill… scrolls to Live now" | the pill's `onClick` removed |
| desktop-drops.test "Just ended: 2 cards of five…" | `slice(0, DESKTOP_ENDED)` → `slice(0, 3)` (the first version stayed green: the mock has two winners; five now) |
| desktop-drops.test "…the desktop end card's line" | `<EndCard … desktop />` without `desktop` |
| desktop-pages.test "is one list…", "/drops for everyone…" | `"/drops": "everyone"` → `"guests"` |
| drops-screen.test "a list read racing `started`…: the card stays in Live now (F92 L3)" | user-numbers' list-read re-apply of the held facts removed |
| top-bar.test "the bell: its count in its name and the red dot…; none at 0" | `count > 0` → `count >= 0` for the dot |
| top-bar.test "Home · Drops · Winners · My drops, the bell, the wallet pill…" | `topup={flags.topup}` → `topup={true}` (the `+` check added to this test: the only `+` test had top-ups on) |
| top-bar.test signed-in tests (3) | the signed-in branch replaced by the guest actions |
| desktop-home.test "after a desktop chunk failed on this visit…: the phone guest Home with its header" (Q1) | Home's layout read from the width alone |
| desktop-drops.test "a followed live row whose socket goes quiet…" (L1) | the room's `you` used whatever the connection |
| desktop-drops.test "Live now and Tonight side by side…" (D2: no tag) | the tag back whenever joined |
| desktop-drops.test "the LIVE pill counts every type under a filter, and hides with no drop live" (S4) | the pill shown at 0; separately, the count from the filtered week |
| app-shell.test "the chrome's own chunk that throws: reported…" (Q2) | `onFail={reportDesktopFailure}` removed from the chrome's boundaries |
| e2e "AC3: the sidebar sticks…" (en, am) | `.sidebar`'s `position: sticky` → `static` (one mock build with the four below) |
| e2e "desk-drops-{signed,guest}-1440-{en,am}" (4 across) | the `width >= 75rem` 4-column rule removed |
| e2e "AC6: cards lift…" (en, am) | the cards' `:hover` shadow turned to `:active` |
| e2e "AC7: the signed-in top bar on /drops" (en, am) | `"/drops": "everyone"` → `"guests"` |
| e2e "desk-drops-signed-1440-am" (Amharic line height) | `.title:lang(am)` back to 48 px (a second build: the 4-across check failed first in the batch) |
| e2e "AC6: … links underline on hover" (en, am) | `.cardLink:hover` → `:active` (second build) |
| desktop-drops.test "Just ended: 2 cards of five…" exact names (M1) | `etb(winner.winnerSpentSantim)` → `etb(winner.winnerSpentSantim + 100)`: "Won for ETB 64" against 63 |
| desktop-drops.test "resized across 1024 px and back… the same subs" (Q3) | Your drops' row followed with `lifecycleOnly: true`: 2 subs against 1 |
| e2e "AC6: signed in, the live drop not joined: its Join the one strong button" (S3, en, am) | the cards' look forced `"soft"` (a mock build): no mint button against the Join's text. The first version looked for a button; the signed-in Join is a link, so the final verify caught it |

## Screens
All at their width (1440 × 900, 1280 × 900, 1100 × 800, 1024 × 800, 768 × 1024), whole page, in `e2e/screenshots/`,
each passing `checkScreen()`.
| frame | state | en | am | matches the board? |
|---|---|---|---|---|
| All drops (signed in) | 1440 / 1280 / 1100 / 1024 | `desk-drops-signed-{w}-en` | `-am` | yes (deviations below) |
| All drops · guest | 1440 / 1280 / 1100 / 1024 | `desk-drops-guest-{w}-en` | `-am` | yes (deviations below) |
| All drops | the live drop not joined, the TV joined | `desk-drops-notjoined-1440-en` | `-am` | yes |
| All drops | Kits chosen (the filter row pressed) | `desk-drops-kits-1440-en` | `-am` | yes |
| All drops | no live drop, two tonight: stacked rows | `desk-drops-stacked-1440-en` | `-am` | the board's rule (D9) |
| All drops | more than 8 later: one section per day | `desk-drops-days-1440-en` | `-am` | F92's days (D15) |
| All drops | loading | `desk-drops-loading-1440-en` | `-am` | D14 |
| All drops | error / offline | `desk-drops-{error,offline}-1440-en` | `-am` | the phone's G-states, 480 px in the column |
| All drops | nothing under the filter / nothing this week | `desk-drops-{empty,nothing}-1440-en` | `-am` | F92's lines in a card |
| phone, centred | 768 | `desk-drops-768-en` | `-am` | the phone layout in the column |
| Winners (another page) | 1440, signed in | `desk-winners-1440-en` | `-am` | the phone layout in the column, no desktop bar |
| phone | 360 | F92's `drops.spec.ts` screens, untouched | | unchanged |

## Deviations from the board
- No bell on Tonight or the tiles; no live clock for guests; the trust card only when true (the owner's answers).
- "Back to the live drop" for the board's "Back to the live room" (the phone's key, C5).
- The wallet pill has no `+` (phase 1: `flags.topup` off) and the phone header's wallet icon.
- The live clock's chip says F92's "Hot · resets to 1:00" (the English board: "Hot · back to 1:00"; the Amharic matches):
  the phone's key, as C5.
- The tiles are F92's `WeekTile` (name and price together, the kit's parts as chips); the board spaces the price lower
  and lists the parts as a line.
- Amharic lines are 1.5 × their size (rule 8): the head 40/60, the section titles 24/36, the sidebar's lines; Your
  drops' state line is 13 px in Amharic (12 in English, the board's).
- At 1024 px in Amharic the live card's clock bar wraps to two lines over the picture (the card is 296 px wide); nothing
  is cut off (review D1, a follow-up).
- The end card is the phone's (40 px circle, 14/13 px lines; the board: 44, 15 and 14), and short pages (loading, the
  G-states, nothing scheduled) leave the footer mid-window; the loading skeletons are shorter than the cards (review D3,
  D6, D7: follow-ups).

## Review findings
Panel: spec-verifier PASS, design-match PASS, live-clock-reviewer PASS, money-reviewer FAIL (M1), quality-reviewer FAIL
(Q1). Both MAJORs fixed in `e24ca1c5` with a test proven red first.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | MAJOR | Just ended's spent amount had no exact-string test | fixed in `e24ca1c5`: the two cards' exact names ("… Won for ETB 63"); writing it found the parts run together in the link's name ("TVWon by"), fixed with spaces between the flex items |
| Q1 | quality | MAJOR | the guest Home ignored the desktop failure flag: after a failed chunk, the 1440 px page in the 480 px column with no header | fixed in `e24ca1c5`: `useDesktopLayout()` (desktop-wide and no failure) for Home and Drops; test in desktop-home.test |
| L1 | live-clock | MINOR | Your drops kept the last `you`'s "you're leading" while the socket was stale or offline | fixed in `e24ca1c5`: the room's `you` only while live; otherwise "you're in" (test with `fake.silence()`) |
| D2 | design (spec-verifier, live-clock noted) | MINOR | "you're in" twice on the desktop live card (the tag and the meta) | fixed in `e24ca1c5`: no tag when the meta says it (desktop only) |
| D4 | design | MINOR | Just ended's avatar 40 px (board 44, 17/800) | fixed in `e24ca1c5` |
| D5 | design | MINOR | "Later this week" 40 px below the sidebar's top when first in the column | fixed in `e24ca1c5` (`.later:first-child`) |
| Q2 | quality | MINOR | nothing proved the chrome's chunk reports its own failure | fixed in `e24ca1c5`: app-shell test with a chrome chunk that throws |
| Q3 / L2 | quality, live-clock | MINOR | the resize test allowed one extra sub | fixed in `e24ca1c5`: the exact count (`toBe(subs)`) |
| Q4 | quality | MINOR | a negative check on an exact chip name | fixed in `e24ca1c5` (`/^All · /`) |
| Q5 | quality | MINOR | `/me/drops?tab=active`'s options copied in Your drops | fixed in `e24ca1c5`: `myActiveDropsOptions()` in use-joined.ts for both |
| Q6 | quality | MINOR | `failed` beside `view.failed` | fixed in `e24ca1c5` (`desktopFailed`) |
| M2 | money | MINOR | the wallet pill matched by an unanchored regex | fixed in `e24ca1c5`: its exact name "Wallet ETB 85" |
| S2 | spec | MINOR | the plan's screens table named a `joined` state that isn't built | fixed in `e24ca1c5` |
| S3 | spec | MINOR | the signed-in, not-joined strong Join wasn't asserted on desktop | fixed in `e24ca1c5`: e2e AC6 on `notjoined` |
| S4 | spec | MINOR | the LIVE pill's "every type" and "hidden at 0" untested | fixed in `e24ca1c5` |
| S1 | spec | MINOR | README row says planned | fixed at the close (done) |
| M3 | money | MINOR | `useAccountChrome` has no test of its own | rejected: app-shell.test covers it through the phone header (amber, equal not low, hidden never amber, no open drop), `cheapest-fee.test` the rule |
| D1 | design | MINOR | 1024 am: the clock bar wraps over the picture | follow-up (F92's card; a container query on its stage) |
| D3 | design | MINOR | the end card's sizes on desktop | follow-up |
| D6 | design | MINOR | short pages leave the footer mid-window | follow-up (the shell's chrome: a min-height column) |
| D7 | design | MINOR | loading skeletons shorter than the cards; no sidebar skeleton | follow-up |
| L3 | live-clock | MINOR | the sidebar's lines not driven by events (outbid after a newer bid, started, closed) | follow-up (the rules are tested where they live) |
| L4 | live-clock | MINOR | the bar's Drops dot misses a `started` heard by a Tonight card (F88's BottomNav rule) | follow-up |

Notes: the quality reviewer flags `bidding · you're in` and Just ended's `· N players` as joined in code, not one ICU
message (F92's meta joins the same way); the live-clock reviewer notes a running row reads no overdue ("result
coming"), as planned (D11); the money reviewer asks whether "Every drop: …" beside a filtered list reads as intended
(F92's rule, the owner's 7 Dec answer).

## Gaps
- The real-backend smoke wasn't run for this task (no new call; the push smoke covers it, memory "smoke only when
  relevant").

## Contract requests
None.

## What changed
- The Drops tab at 1024 px and wider is the owner's board: a sticky 280 px sidebar (the filter rows with counts, the
  trust card when true, "Looking is free" for guests or Your drops signed in) beside the main column (Live now and
  Tonight side by side, the week's tiles 4 across or 3 under 1200 px, Just ended 2 a row, the end card).
- The shell owns the desktop chrome: one list of desktop pages (`/` for guests, `/drops` for everyone), F93's bar and
  footer in the shell's lazy chunk, and the signed-in bar (Home · Drops · Winners · My drops, the bell, the wallet pill,
  the avatar and nickname). A desktop chunk that fails turns desktop off for the visit, Home included.
- F92's page rules moved into `useDropsView`, read by both layouts; the phone page at 360 is unchanged. No new API read:
  Your drops is the Joined filter's `/me/drops?tab=active`, its running rows follow the room through the page's slots.
- Every route under the 300 kB gate (`/drops` 293.83, +2.49 kB for the view split and the lazy boundary).

## Follow-ups
- D1: at 1024 px in Amharic the live card's clock bar wraps over the picture (F92's card; a container query on its
  stage).
- D3: the end card's sizes on desktop (the board: a 44 px circle, 15/14 px lines).
- D6: short pages (loading, the G-states, nothing scheduled) leave the footer mid-window (a min-height column in the
  shell's chrome).
- D7: the loading skeletons are shorter than the cards; no sidebar skeleton.
- L3: Your drops' lines aren't driven by events (outbid after a newer bid, started, closed): they follow the list reads
  and the room's `you`.
- L4: the bar's Drops dot misses a `started` heard by a Tonight card (F88's BottomNav rule).
- Not re-reviewed: the review fixes `e24ca1c5` and the S3 test fix in `F94: verified`.
