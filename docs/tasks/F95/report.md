# F95 report — the drop and business-kit page on desktop, and the join pop-up

## Review brief
- **What changed.** From 1024 px `/drop` renders a desktop body in its own lazy chunk
  (`apps/miniapp/src/features/drop/desktop/*`) from Detail's own values (plan D1–D2): breadcrumb; gallery with a
  full-screen `<dialog>` viewer (`gallery.tsx`); In the kit, About the prize (key facts as they come, highlights, specs),
  How to win and Fair play (`content.tsx`); the sticky decision panel (`panel.tsx`, `when-box.tsx`, `panel-action.ts`,
  `last-taps.ts`, `use-sticky-top.ts`); Coming up next (`desktop-detail.tsx`). Below 1024 px, or after a failed chunk,
  the phone page as before. The shell lists `/drop` (`shell/desktop-pages.ts`), marks Drops as its section
  (`top-bar.tsx`, `aria-current="true"`) and lets the page fill the height (`app-shell.tsx`).
- **Money.** Cost tiles from `entryFeeSantim`, the ladder's least/most and `maxSpendSantim`; the cover line from F90's
  `bidsCovered` (member) or the room's `you` (`maxBids − bidsUsed`, joined and running); the button's price from F27a's
  bar via `panelAction` (a guest sees the member's priced Join, which opens sign-in with `next` = this drop's join sheet).
  The join is Detail's `useJoin` (one key per tap), shown as a centred 480 px modal from 1024 px (kit `Sheet` `modal`).
- **Live/clock.** Starts-in boxes, the live clock and last taps' ages all on core-ts with the server offset and the
  shared ticker; a `started` event swaps upcoming → live without a reload (e2e).
- **Security/privacy.** Share menu (`share/share-menu.tsx`): Telegram/WhatsApp/Facebook links from F90's
  `shareTargets`, `target=_blank rel="noopener noreferrer"`; Copy link via `copyDropLink`. Last taps show handles only.
- **Owner's calls (8 Dec):** count only (no joiners' faces); no Condition/Warranty/Delivery. Standing: no Remind me, no
  guest clock, phase-1 copy, no Share on a live drop.
- **Outside `owns`:** `packages/ui/src/kit/sheet/Sheet.tsx` (+ test, D10), `packages/ui/src/kit/link.tsx`
  (`aria-current` may be `"true"`), `shell/desktop/top-bar.tsx`, `chrome.module.css` (+ test, D14),
  `shell/app-shell.tsx` (+ test, F94 D6).

## Automated gate
| Check | Command | Result |
|---|---|---|
| check | `pnpm check` | PASS after two fixes: the kit motion test (the pop-up's fade names `lg:duration-base`) and the am key check (`agoS`/`agoM` take the live room's Amharic) |
| build | `pnpm build` | PASS (live build, static export) |
| size | `pnpm size` | PASS: `/drop` 290.81 kB (was 291.81 at the plan: −1.0), `/` 292.99, `/drops` 294.58 (F94: 293.83, +0.75 from the shared Sheet/shell lines); every route < 300 kB |
| area e2e | `playwright test --project=static` desktop-detail, detail-mix, detail, desktop-drops, desktop-home | PASS, 178 passed (before the review fixes; re-run below) |
| area e2e after the fixes | inside the full verify below | PASS: every desktop-detail, detail, detail-mix, desktop-drops, desktop-home test passed at 4c063c8c |
| full verify | `pnpm verify` at 4c063c8c | **RED by a pre-existing flake only**: check, build, size PASS; live project 106 passed; static 1215 passed, 3 failed, all in `e2e/back.spec.ts` (F58 "a card's Join → the join sheet → Back…", "Forward after Back…", "a reload on the sheet's entry…"), each timing out on `a[href*="sheet=join"]:visible` on phone `/drops/` |
| real-backend smoke | `DROP_PORT_BASE=4173 pnpm smoke` at 4c063c8c against local drop-backend (0.13.45, `make seed-drop`: SCHEDULED DR-0KGE3, LIVE DR-8ANB8) | PASS: 43 passed, 3 skipped, exit 0. The drop page's steps passed: F90b Detail ×2 (product content, business kit), F27c join from Detail, F52 live Detail not joined, F12e join live and the win. The 3 skips need dev admin tokens (`SMOKE_ADMIN_TOKENS` not set): F54 postponed, F12e cancelled, F50 delivered |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 boards at 1440/1280/1024, en/am, no clipped Amharic | PASS | `e2e/desktop-detail.spec.ts` `desktop-detail-{guest,upcoming,kit,live}-{1440,1280,1024}-{en,am}` (24 tests, `checkScreen()` full page at each width); joined/ended/cancelled at 1440 in en and am |
| 2 768 centred, 360 unchanged | PASS | `desktop-detail-768-{en,am}` (480 px column at x 144); `detail-mix.spec.ts`, `detail.spec.ts` (area run) |
| 3 sticky panel stops before Coming up next | PASS | e2e "the panel sticks under the top bar and stops before Coming up next (AC3)" |
| 4 button per state; guest carries on | PASS | `panel-action.test.ts` (8); `desktop-detail.test.tsx` "a member who can join…", "a guest: the member's priced Join…", "the live clock, the last three taps…"; e2e "a guest's Join · ETB 10 opens sign-in, then this drop's join (AC4)", `desktop-detail-joined-1440-*` |
| 5 code chip, share menu, viewer | PASS | `desktop-detail.test.tsx` "the code chip copies…"; `share-menu.test.tsx` (4); e2e "the code chip copies and says so; the share menu and the viewer work from the keyboard (AC5)" |
| 6 no faces/CWD/Remind me/guest clock; last taps only joined | PASS | `desktop-detail.test.tsx` "no Remind me, no Condition…"; `last-taps.test.ts` (5); e2e "no joiners' avatars, no Condition/Warranty/Delivery, no Remind me, no guest clock (AC6)" |
| 7 `started` without a reload | PASS | e2e "the start reaches the page without a reload: LIVE, the clock and Join live (AC7)" |
| 8 modal at 1440, sheet at 360, focus kept, one key | PASS | `Sheet.test.tsx` "modal (F95)…"; `desktop-detail.test.tsx` "Join opens the join sheet as the centred pop-up"; e2e "the join pop-up: centred, focus kept inside, Esc closes, one key per Pay (AC8)", `desktop-join-1440-am`, `desktop-join-sheet-360-en` |
| 9 routes < 300 KB | PASS | `pnpm size`: `/drop` 290.81, the largest `/drops` 294.58 |
| 10 `pnpm verify` green | PASS except a pre-existing time-of-day flake | 1215 + 106 passed; the 3 `back.spec.ts` failures are the mock TV drop starting after midnight when the run is past ~19:30 Addis, so phone `/drops/` shows no Join card. Proof: the same 3 tests with `page.clock.install` pinned to 09:00Z → 7/7 passed on this branch (file restored, not committed); F95's diff touches nothing under `features/drops`, `features/home` or the phone `/drops` page |

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| `panel-action.test.ts` "gives a guest the member's priced Join…" | `signIn` forced false |
| `last-taps.test.ts` "marks the user's own taps" | `you` true for any handle |
| `top-bar.test.tsx` "on a drop's page: Drops is its section…" | `currentOf` gave nothing on `/drop` |
| `app-shell.test.tsx` "a drop's page, %s…" | the page box's `lg:flex-1` removed |
| `desktop-pages.test.ts` "/drop for everyone (F95)…" | the `/drop` entry removed |
| `Sheet.test.tsx` "modal (F95)…" | the modal classes not applied |
| `desktop-detail.test.tsx` "a desktop chunk that failed…" | the boundary's fallback the hold and no failure report (each alone still lands on the phone page by the other) |
| `desktop-detail.test.tsx` "Join opens the join sheet as the centred pop-up (AC8)" | `JoinSheet` `modal={false}` |
| `desktop-detail.test.tsx` "the code chip copies…" | the chip never marked copied |
| `desktop-detail.test.tsx` "the live clock, the last three taps…" | `ownHandle` null (no "(you)") |
| `desktop-detail.test.tsx` "a guest: the member's priced Join…" | sign-in's `next` the waiting room |
| `share-menu.test.tsx` "the keys…" | Esc kept focus in the menu; ↓/↑ clamped instead of wrapping |
| `share-menu.test.tsx` "Tab and a press outside close it" | any press closed it, inside too |
| `share-menu.test.tsx` "Copy link copies…" | the copy never counted as copied |
| `desktop-detail.test.tsx` "a silent socket: … held and dimmed…" (L2, L4) | the photo chip without `data-stale` |
| `desktop-detail.test.tsx` "before the drop runs: Share alone, no See all…" (S2) | See all in every state |
| `desktop-detail.test.tsx` "the live clock, the last three taps…" (D5) | no not-refunded line on the joined-live panel |
| `desktop-detail.test.tsx` "cancelled: the photo's chip says Cancelled…; ended with no winner: no when box" (D8, Q7) | the chip's word back to Ended; then `banner ?? <WhenBox>` back |
| `last-taps.test.ts` "ages on the server's clock…" (L1) | `agoParts` given offset 0 |

## Screens
All in `e2e/screenshots/` (not committed), full page at the width.

| Frame | State | en | am | Matches? |
|---|---|---|---|---|
| Desktop · Drop detail · guest | 1440 / 1280 / 1024 | `desktop-detail-guest-{w}-en` | `…-am` | yes, with the deviations below |
| Desktop · Drop detail · upcoming | 1440 / 1280 / 1024 | `desktop-detail-upcoming-{w}-en` | `…-am` | yes |
| Desktop · Business kit detail | 1440 / 1280 / 1024 | `desktop-detail-kit-{w}-en` | `…-am` | yes |
| Desktop · Drop detail · live (you're in) | 1440 / 1280 / 1024 | `desktop-detail-live-{w}-en` | `…-am` | yes |
| (state) joined upcoming, ended, cancelled | 1440 | `desktop-detail-{joined,ended,cancelled}-1440-en` | `…-am` | no board; panel per plan D3 |
| Desktop · Join · confirm | 1440 | `desktop-join-1440-en` | `desktop-join-1440-am` | today's sheet, centred (C10) |
| share menu, viewer | 1440 | `desktop-detail-share-1440-en`, `desktop-detail-viewer-1440-en` | — | yes |
| 768 | phone centred | `desktop-detail-768-en` | `…-am` | F93's rule |

### Deviations (all decided in plan.md)
- No joiners' avatars (C1, owner), no Condition/Warranty/Delivery tiles (C2, owner), no Remind me (C3), no Share on a live
  drop (C5), last taps without "· clock back to 1:00" (C11), "Back to the live drop" for the board's "Back to the live
  room" (C8), the not-refunded line is `join.sheet.consent` (C7), the join pop-up keeps today's approved copy (C10).
- At 1024 px the code chip goes under the price and the cost amounts are 15 px, so nothing leaves the 380 px panel.

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer, security-reviewer (contract-keeper
not run: no API, MSW or live-type change; perf-budget not run: no route grew > 3 kB, the gate is 300 kB since 7 Dec).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | BLOCKER | last taps' ages by hand, not core-ts | fixed: `lastTaps` calls `agoParts` with the client's now and the server offset |
| L2 | live-clock | MAJOR | the photo's live chip not dimmed when the socket is silent | fixed: `data-stale` on the chip, dimmed; test "a silent socket…" |
| S1 | spec-verifier | MAJOR | AC6 tests could not fail (upcoming drop only; `[data-avatar]` never rendered) | fixed: guest and not-joined live drops (unit + e2e), avatars by `role=img` |
| S2 | spec-verifier (D3 design-match) | MAJOR | See all in every state; spec §6.9 puts it beside the live row only | fixed: See all only while the drop runs (plan C13), unit + e2e per state |
| D1 | design-match | MAJOR | the share screenshot was taken after Esc closed the menu | fixed: screenshot with the menu open |
| D2 | design-match | MAJOR | raw `#eaf0f7` on the stage | fixed: `var(--c-stage)` (the token for the product stage) |
| L3 | live-clock (Q1 quality) | MINOR | the hold/stale rule copied from the phone | fixed: `use-held-clock.ts`, one hook for the phone's LobbyClock and the desktop |
| L4 | live-clock | MINOR | last taps at full strength while stale | fixed: dimmed with the clock |
| L5 | live-clock (Q6 quality) | MINOR | the clock test only checked presence | fixed: counts down 2 s on the server's time, chip and panel agree; paused left to the phone's tests (same hook) |
| D5 | design-match | MINOR | no not-refunded line on the joined-live panel | fixed: `join.sheet.consent` (approved), as the board |
| D7 | design-match | MINOR | a wrapped am label lifts its amount out of line | fixed: tiles as columns, amounts on one baseline |
| D8 | design-match | MINOR | cancelled photo chip said Ended | fixed: `home.cancelled` |
| D10 | design-match | MINOR | Start your business with the rocket | fixed: the board's briefcase |
| Q4 | quality | MINOR | Gallery re-rendered every second | fixed: `memo` |
| Q5 | quality | MINOR | the pop-up test never clicked Join | fixed: a click test (the URL's sheet) and the URL test (the modal) |
| Q7 | quality | MINOR | an ended drop with no winner fell into an empty when box; won banner unasserted | fixed: nothing there; e2e asserts "Won by Selam_42" |
| Q8 | quality | MINOR | AC3's end check passes without sticky | fixed: the panel's foot on the row's foot at the end |
| S7 | spec-verifier | MINOR | AC7 matched the status chip, not the timer chip | fixed |
| M1 | money | MINOR | no desktop test for a free drop | fixed: Join · Free, the Free tile, no note |
| M2 | money | MINOR | How to win's amounts unasserted | fixed: step 1 ETB 10, step 2 ETB 2, 3, 5 (kit row values: F90b's `kitRow`, asserted on the phone) |
| S4, S5 | spec-verifier | MINOR | report figures; plan's keys, files, screenshot | fixed |
| S3 | spec-verifier | MINOR | README row still `todo` | close-out (the PM's board) |
| D4 | design-match | MINOR | the live date line should read "Live now · started {time}" | follow-up: new copy and a time-only format, both languages on the board |
| D6 | design-match | MINOR | last taps' initials all one colour | follow-up: the kit Avatar's colour by handle (tokens have the palette) |
| D9 | design-match | MINOR | ~137 px above the footer, board ~72 | follow-up: the desktop footer's spacing across F93–F95 pages |
| Q2 | quality | MINOR | How to win fees, Coming up next's list and the player count derived on both bodies | follow-up: shared pure helpers |
| Q3 | quality | MINOR | the desktop chunk imports icons/FAIR/telegram from the phone's `detail-more` | follow-up: move them to `detail-icons.tsx` / `content.ts` |
| M3 | money | MINOR | bids-left before the room's `you`, and a later `you`, untested | follow-up (the line reads `live.you`, null until it arrives) |
| — | verify | — | `e2e/back.spec.ts` F58 tests depend on the time of day (no Join card on phone `/drops/` after ~19:30 Addis) | follow-up: pin its clock at noon, as F42 did for `wallet.spec` |
| S6 | spec-verifier | MINOR | three screen-reader labels' Amharic not from the board | Gaps: listed for the native review |

Notes: security PASS with no findings (code chip fails silently without a clipboard: a note, as the phone's code
copy). Money PASS (worked checks: max spend 16,800, covers 7 bids, 6 of 10 left, ETB 2–40).

## Gaps
- Mock photos are placeholders; real product photos are checked only on the hosted build.
- Amharic for three screen-reader labels isn't on the board: `dropMore.prevPhoto` "ቀዳሚ ፎቶ", `nextPhoto` "ቀጣይ ፎቶ",
  `viewPhoto` "ፎቶ {n} በሙሉ ገጽ ይመልከቱ" — for the owner's native review. `agoS`/`agoM` reuse the live room's lines.
- A guest's start boxes sit at 00 until the page reads the drop again (no socket), as on the phone page.

## What changed
- `/drop` from 1024 px is the owner's desktop board, in its own lazy chunk: breadcrumb, gallery and full-screen
  viewer, In the kit, About the prize, How to win, Fair play, and Coming up next. The sticky decision panel has the
  when box, the cost tiles, the cover line, one priced button, the Share menu and the help row. Below 1024 px, or
  after a failed chunk, the phone page is as before.
- The join sheet opens as a centred 480 px pop-up from 1024 px (kit `Sheet` `modal`). It keeps one key per Join tap.
  A guest's Join opens sign-in, then this drop's join.
- One held-clock hook (`use-held-clock.ts`) for the phone's lobby clock and the desktop clock, the photo chip and last
  taps: dimmed when the socket goes quiet. Last taps' ages use core-ts `agoParts` with the server offset.
- The shell lists `/drop` as a desktop page and marks Drops as its section. No new API read.

## Contract requests
None.

## Follow-ups
- D4 the live date line "Live now · started {time}" (new copy, both languages on the board).
- D6 last taps' initials coloured by handle.
- D9 the desktop footer's spacing across F93–F95 pages.
- Q2 shared helpers for How to win's fees, Coming up next and the player count (phone and desktop).
- Q3 move icons/FAIR/telegram from `detail-more` into `detail-icons.tsx` / `content.ts`.
- M3 a test for bids-left before the room's `you` arrives, and for a later `you`.
- `e2e/back.spec.ts` F58: pin its clock at noon (as F42 did for `wallet.spec`). After ~19:30 Addis, phone `/drops/`
  has no Join card and three tests fail.
- The three Amharic screen-reader labels in Gaps, for the owner's native review.
