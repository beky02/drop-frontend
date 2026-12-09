# F99 report — How it works, Fairness and Help on desktop

## Review brief
- **What:** `/how-it-works`, `/fairness` and `/help` at ≥ 1024 px as the owner's boards (`design/DkInfo.dc.html`): a
  sticky 280 px side menu (260 + 10 padding) beside an article ≤ 820 px, under the shell's guest or signed-in top bar,
  above its footer. Each page picks its layout with `useDesktopLayout()` through one small switch
  (`features/info-desktop/info-switch.tsx`); the desktop bodies, the layout and its CSS module are lazy chunks.
- **How it works** (`features/how/desktop-how.tsx`): 4 step cards, the 11-bar cost chart (SVG rects, no `style`), an
  sr-only text version, the practice card. Every figure from `/config` `defaultDrop` (santim, `formatEtb()` at render):
  the bars' running totals and the last bar from core-ts `cumulativeSpend`; the chart's line, legend and Fairness's cap
  from `maxSpendSantim` (equal by contract; pinned on the mock; money review M2).
- **Fairness** (`features/fairness/desktop-fairness.tsx`): the board's rules; the cap needs `defaultDrop`, Limits needs
  `flags.saferPlay`; "See a real bid log" = `/winners`' first row → `/drop/result?id=&code=`, hidden without one.
- **Help** (`features/help/desktop-help.tsx`, `use-faq.ts`): the phone's FAQ logic moved into `use-faq.ts` (phone markup
  unchanged), drawn as the board's accordion; the phone's report row and sheet (now `modal` from 1024 px) kept; the
  Telegram card only for an `https:` t.me / telegram.me link (`telegramHref`, new in `support-links.ts`).
- **Shell:** three entries appended to `DESKTOP_PAGES`; outside owns, one token in `app-shell.test.tsx` (its example of a
  page without a desktop layout was `/fairness/`, now `/practice/`). F98 doesn't touch that line.
- **The PM's Fairness check (8 Dec, from drop-backend's PM):** "DROP never bids" reads the phone's approved
  `fairness.pledgeBody` (no staff blocklist is enforced at join, so not the board's "No staff, no bots, no fake
  players"); Limits only with `flags.saferPlay`; the cap "N bids at most" from the ladder's length and `maxSpendSantim`.
- **Risk:** the chart's money (money-reviewer); `telegramHref` builds an `href` from `/config` (security-reviewer).
- **Not done:** search / Call us / the daily code on desktop (not on the boards); "free delivery" and the support hours
  stay owner asks (plan D4, D6).

## What changed
- The three help pages at ≥ 1024 px, as the owner's boards, guest and signed in; below 1024 px the phone pages as before.
- How it works: the step cards and the cost chart read `/config` `defaultDrop` (entry, ladder, max, phases); phase 1
  keeps the phone's approved lines where the board promises top-ups or free delivery.
- Fairness: five rules in phase 1 (Limits with safer play), the bid log link to the latest result.
- Help: the FAQ as an accordion (one open, keyboard), the Telegram card, the report row kept (its sheet centred on
  desktop).
- New keys: `howItWorks.desk.*`, `fairness.desk.*`, `help.desk.*` (en, am copied from the board by script).

## Self-review
- Server is right: no write added; the report's send is the phone's (`use-report.ts`, unchanged).
- Money: santim end to end; `formatEtb()` only at render; the chart's totals from `cumulativeSpend`, the max from
  `maxSpendSantim`, the bar heights a share of the last total (drawing only, never shown); no fee literal outside tests.
- Clock: no clock; the reset times through `formatCountdown` (the phone's).
- Idempotency: no chargeable action on these pages.
- New values: `{max}` reads `maxSpendSantim` in the chart line, legend and Fairness rule; `{entry}` the entry fee;
  `{hot}`/`{final}` the HOT and last phases by `kind`; the bid log link reads `items[0]` (a test pins the first row).
- Async tests: unit tests wait for the chart's bars / the rules / the link from the answered query; e2e waits for the
  page's data markers before `checkScreen()`.
- Static export: no route or server feature added; the routes' `page.tsx` unchanged.
- Privacy: no phone number shown; winners not listed here (only a link by drop id/code).
- Copy: every string via `packages/i18n`, en + am; the Amharic copied by script from the board.
- Screens: the table below. Docs: plan Files and AC → tests match the code.

## Automated gate
Final `pnpm verify`:
- **Attempts 1, 2 and 4** (pre-F98 branch) stopped in the mini-app unit tests on timing failures in files F99 doesn't
  touch, each passing alone:
  - 1: `desktop-home`, `practice-room`, `handle-sheet`, `join`, `kept-order`. Lane A's full Playwright run was running
    at the same time; load average 32.
  - 2: `handle-sheet`, `join`, each 3/3 alone.
  - 4: `me-refetch`, 5/5 alone.
- **Attempt 3:** every test passed; `prettier --check` failed on four files. The Tailwind plugin strips a leading space
  in a class string; fixed in `302e7c6d`.
- **Attempt 5** at `302e7c6d`: exit 0. Unit 2,701 passed; size every route < 300 (`/drops` 294.45); Playwright live 106
  passed, static 1,297 passed + 1 flaky (`connection-screens.spec.ts` scenario 9 `conn-wait-moved-am`, not F99, passed
  on retry), lowend 2 passed.
- **After F98 merged into main** (`4e7d82d3`): main merged in (`fc98a74b`, no conflicts, both lanes' `DESKTOP_PAGES`
  entries kept) and verify re-run. That run is **not valid**: the Mac slept during it (lid closed, on battery at 28%;
  `pmset` shows maintenance sleeps and dark wakes). Static Playwright took 3.5 h: 1,280 passed, 63 flaky, 6 failed on
  30 s timeouts (`live-demo.spec` ×4, `socket-lifetime.spec`, `home-hero.spec` `home-hero-nolive-en`), none in F99's
  area.
- **Final, on the merged branch** at `540d9c72` (9 Dec, Mac awake, `caffeinate -i`): **exit 0**. Unit 2,720 passed;
  golden, i18n, contract types, Prettier, static-export check OK. Size every route < 300 kB: `/drops` 297.42 (main with
  F98 297.14), `/` 297.13, `/drop` 295.73, `/drop/live` 293.21; `/help` 280.85, `/how-it-works` 278.52, `/fairness`
  275.03. Playwright live 106, static 1,349, lowend 2 passed; no flakes.

Lean, before review:
| Check | Result |
|---|---|
| `pnpm check` | first run FAIL: `app-shell.test.tsx` used `/fairness/` as a page without a desktop layout (fixed, one token); after the fix the Fairness, shell, typecheck and i18n checks pass (58 tests) |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/drops` 294.45 (largest), `/` 293.21, `/drop` 290.69, `/drop/live` 290.64; `/help` 278.04, `/how-it-works` 275.69, `/fairness` 272.28; all < 300 |
| `playwright --project=static` `desktop-info.spec.ts` + `info.spec.ts` on `pnpm build:mock` | PASS: 52 + 26 (the first run's Amharic line-heights on the menu, the bid-log link and the two buttons fixed in `8a8325ef`) |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/desktop-info.spec.ts` "desk-{how,fair,help}-{signed,guest}-{1440,1280,1024}-{en,am}" (36 tests): the 1,200 px box (48 px sides under 1280), the 280 px menu, the article 48 px after it and ≤ 820, under the bar, no sideways scroll, `checkScreen()` full page. Amharic at 1024 wraps without clipping (screens below) |
| 2 | PASS | `desktop-how.test.tsx` "another ladder: the chart, its line and its text version follow (AC2)" and "the default drop's numbers …" |
| 3 | PASS | `desktop-how.test.tsx` "phase 1: no telebirr top-up in step 1 …"; `desktop-fairness.test.tsx` "phase 1: five rules …" / "with safer play on …"; `desktop-help.test.tsx` "phase 1: no break question …" |
| 4 | PASS | e2e "AC4: the menu stays in view on scroll and moves between the pages" (sticky at 100 px after a 400 px scroll; `aria-current` follows each click); e2e "AC4: the FAQ opens by keyboard, one answer at a time" (Enter opens and closes the other, Space toggles); unit `desktop-how.test.tsx` "the side menu …", `desktop-help.test.tsx` "one answer open at a time …" |
| 5 | PASS | `desktop-fairness.test.tsx` "See a real bid log opens the latest winner's public result (AC5)", "no winner yet: no bid log link (AC5)", "`/winners` can't be read: no link either"; e2e "AC5: See a real bid log opens the latest result" (the click lands on `/drop/result/?code=`) |
| 6 | PASS | `e2e/info.spec.ts` untouched, 26 passed (the 360 screens); e2e "desk-{how,fair,help}-768-{en,am}": the phone page in the 480 px column, no desktop layout or bar; `help.test.tsx` 80 passed untouched |
| 7 | PASS | `pnpm size`: every route < 300 kB; `/drops` 294.45 the largest; `/help` 278.04, `/how-it-works` 275.69, `/fairness` 272.28 |
| 8 | PASS | the final `pnpm verify` on the merged branch at `540d9c72`: exit 0, no flakes (Automated gate) |

## Tests proven
| Test | What was broken |
|---|---|
| `desktop-how.test.tsx` "the default drop's numbers …", "another ladder … (AC2)", "in Amharic …" | the running total summed one bid fewer (`bidsUsed: i`) → 3 failed |
| `desktop-how.test.tsx` "phase 1: no telebirr top-up in step 1 … (AC3)" | step 1 always the top-up line → failed |
| `desktop-fairness.test.tsx` "phase 1: five rules …", "with safer play on …" (AC3) | the Limits rule flipped (`!flags.saferPlay`) → 2 failed |
| `desktop-fairness.test.tsx` "See a real bid log opens the latest winner's public result (AC5)" | the link read the last row (`items.at(-1)`) → failed |
| `desktop-fairness.test.tsx` "no winner yet: no bid log link (AC5)", "`/winners` can't be read: no link either" | a fallback `/winners/` href instead of no link → 2 failed (a first break that left `href` undefined stayed green: an `<a>` without `href` has no link role; re-proved this way) |
| `desktop-help.test.tsx` "the board's page …", "phase 1: no break question … (AC3)" | the break question always on → 2 failed |
| `support-links.test.ts` telegramHref cases, `desktop-help.test.tsx` "a support link that isn't Telegram …" | `telegramHref` returned any `https:` link → 5 failed |
| `desktop-help.test.tsx` "the report opens as the centred pop-up from 1024 px" | `modal={false}` → failed |
| `desktop-help.test.tsx` "one answer open at a time; a second tap closes it (AC4)" | a tap on the open question kept it open → failed |
| `desktop-fairness.test.tsx` "phase 1: five rules …" (the pledge line) | written first: red with the board's "No staff, no bots, no fake players", green with `pledgeBody` |
| `desktop-pages.test.ts` "the help pages for everyone (F99) …" | (a list assertion; the shell's existing pattern) |
| `how.test.tsx`, `fairness.test.tsx` first tests; `desktop-help.test.tsx` "narrower than 1024 px …" (S1/Q1) | written against the bug: red while `lg:hidden` ran into `bg-white`/`bg-paper`, green with the space |
| e2e "desk-{how,fair,help}-768-{en,am}" (S2) | red against the build with the bug (no `bg-paper` class), green after the rebuild |
| e2e "AC4: the FAQ opens by keyboard …" (D1) | red before the CSS fix (`outlineOffset` 2px; the answer under the question) |
| e2e "desk-*-{w}-{loc}" footer gap (D2) | red before the fix (136 px) |
| `desktop-how.test.tsx` "no /config answer: the offline state …" (Q3) | the NETWORK branch sent to GenericError → failed; a dead Try again → failed |
| `desktop-how.test.tsx` "another failure: the generic error …" (Q3) | every failure drawn offline → failed |

## Screens
All in `e2e/screenshots/` (not committed), from `e2e/desktop-info.spec.ts` on `pnpm build:mock`; each passed `checkScreen()`.

| Board | State | en | am | Matches? |
|---|---|---|---|---|
| Desktop · How it works | signed in 1440 / 1280 / 1024 | `desk-how-signed-{w}-en.png` | `desk-how-signed-{w}-am.png` | yes, with deviations 1–4 |
| Desktop · How it works | guest 1440 / 1280 / 1024 | `desk-how-guest-{w}-en.png` | `desk-how-guest-{w}-am.png` | yes (the guest bar, "How it works" pill current) |
| Desktop · How it works | loading 1440 | `desk-how-loading-1440-en.png` | `desk-how-loading-1440-am.png` | not on the board: title, intro and menu at once, the cards and chart as pulsing blanks |
| Desktop · Fairness | signed in / guest × 3 widths | `desk-fair-{state}-{w}-en.png` | `desk-fair-{state}-{w}-am.png` | yes, five cards in phase 1 (deviation 5) |
| Desktop · Help & support | signed in / guest × 3 widths | `desk-help-{state}-{w}-en.png` | `desk-help-{state}-{w}-am.png` | yes, with the report row and the phone's questions (deviations 6, 7) |
| Desktop · Help & support | an answer opened by keyboard, 1440 | `desk-help-keyboard-1440-en.png` | `desk-help-keyboard-1440-am.png` | yes |
| (phone) | 768, each page | `desk-{how,fair,help}-768-en.png` | `…-am.png` | the phone page centred at 480, unchanged |
| (phone) | 360 | `info.spec.ts`'s screens | | unchanged |

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, security-reviewer.

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| S1 | spec-verifier (also quality Q1 MAJOR, security note, money note) | BLOCKER | the phone pages' class ran into `lg:hidden` (`bg-paperlg:hidden`): below 1024 px Fairness and Help lost their paper, and a wide window could show the phone page before the width was known | fixed in `f655c43e` (unit test per page, red first) |
| S2 | spec-verifier | MAJOR | AC6 was only weakly proven (the 768 check didn't look at the phone page) | fixed in `da94402b`: the 768 e2e asserts the background class, `lg:hidden` and a computed background on the built page (red on the old build) |
| D1 | design-match | MAJOR | the FAQ question's focus ring crossed the open answer's first line and was clipped at the sides | fixed in `da94402b`: no negative margin, the ring inside the button (`outline-offset: -4px`); e2e asserts both |
| D2 | design-match | MINOR | 136 px above the footer, not the board's 72 | fixed in `da94402b` (8 px + the footer's 64); e2e asserts 72 on pages taller than the window |
| Q3 | quality-reviewer | MINOR | How's offline / generic error states untested | fixed in `da94402b`: two unit tests, proven |
| Q5 | quality-reviewer | MINOR | `CostChart` exported but used only in its file | fixed in `da94402b` |
| S3 | spec-verifier | MINOR | README row says `todo`; AC7/AC8 rows empty; deviations misnumbered | AC rows and numbering fixed here; the README row is the PM's in lane mode (not edited) |
| M2 | money-reviewer | MINOR | the brief said the last bar reads `maxSpendSantim`; it reads `cumulativeSpend` (the line and legend read `maxSpendSantim`) | brief corrected; the two are equal by contract (pinned on the mock). Showing only the server's figure when they differ: follow-up |
| M1 | money-reviewer | MINOR | a free default entry would read "Join for ETB 0" and draw an Entry bar (inherited from the phone page) | follow-up with the phone page; the free wording needs approved copy (owner ask) |
| M3 | money-reviewer | MINOR | "each bid costs a little more than the last" is untrue for a flat ladder (board copy, same as the phone) | owner ask |
| Q2 | quality-reviewer | MINOR | the shared switch's chunk-failure path has no unit test of its own (Help's narrow and wide paths go through it) | follow-up |
| Q4 | quality-reviewer | MINOR | Fairness draws its rules from the fallback flags before `/config` answers; Limits would appear late with safer play on | rejected for now: the same visible behaviour as Help's break question (both late with safer play on; nothing in phase 1); follow-up note with Q2 |
| D3 | design-match | MINOR | the kept phone report row isn't restyled to the article's 24 px inset and 15 px type | follow-up (deviation 6 kept) |

Notes:
- Security: `telegramHref`, the bid-log link (through `dropHref` → `normalizeDropCode`) and the report pop-up are safe; no
  phone number on these pages (PASS).
- Rule 0 "who made it": the bid log shows handles (masked by the API), never a phone; no change.
- Quality notes: the Help intro joins two messages with a space (the Telegram line is optional); InfoLayout's `<main>`
  sits inside the shell's page box (one `main` per page; checkScreen passes); the How and Fairness chunks carry the
  Help namespace for the menu's labels (a few hundred bytes, lazy only).
- Design note: the signed-in bar's Drops dot follows the live list (none live in the mock); not this diff.

## Gaps
- The skeleton (How loading) has no board; drawn as pulsing blank cards.
- No real-backend smoke: the spec says nothing new is read (today's `/config` and `/winners`).
- Amharic board copy was copied literally; the "{maxBids}ሩንም" suffix for counts other than 10 needs a native check.

## Deviations
1. **How it works, step 1 in phase 1:** the phone's approved `s1b` ("Join before a drop starts or while it is live…"),
   not the board's "you top up with telebirr" (spec "Decided": phase 1 wins). The board's line returns with
   `flags.topup`.
2. **Step 3:** "{final}" is the last phase's reset: 0:10 with today's five phases (the board drew four: 0:30).
3. **Step 4:** the board's title over the phone's approved line; the board's "we deliver the prize for free" is a promise
   no approved line makes (owner ask).
4. **The chart's text version** reads "Entry: ETB 10", then "Bid N: ETB X. Spent so far: ETB Y.", built from the board's
   own words (Entry, Bid, Spent so far), not the spec's example sentence (owner check).
5. **Fairness in phase 1:** five cards (no "Limits you control" while safer play is off), so the grid's last cell is
   empty.
6. **Help keeps the phone's report row** (the board has none): the desktop drop page's "Problem with this drop?" opens
   `/help/?code=` (F95). Its sheet is the centred pop-up from 1024 px.
7. **Help's questions are the phone's** (`faq.ts`, with its fees, demo money and lost-phone rules), not the board's five
   (whose "How do I pay? … top up with telebirr" breaks phase 1); "How do I take a break?" only with safer play. No
   search, Call us or the daily code on desktop (not on the boards).
8. **Fairness, "DROP never bids":** the board's title over the phone's approved `fairness.pledgeBody` ("DROP and its
   staff never bid in our own drops. No bots in real drops."), not the board's "No staff, no bots, no fake players":
   drop-backend enforces no staff blocklist at join (the PM, 8 Dec, from drop-backend's PM).
9. **Weights and sizes:** the menu rows are 48 px tall (touch target rule; the board's 46), the active row and button
   labels weight 700 (design-spec §2.3: 800 only for headlines).

## Contract requests
None. Only today's `/config` and `/winners`.

## Follow-ups and owner asks
- **Owner asks:** "we deliver the prize for free" on step 4 (today the phone's line); the support hours "every day 8 AM –
  10 PM" (board copy, hard-coded; not in `/config`; shown only with the Telegram card); step 3's "final phase" against
  five phases (0:10); the chart's screen-reader lines; the Amharic "{maxBids}ሩንም" suffix for counts other than 10 (a
  native check); record the board's money lines in `docs/v2/money-copy.md`.
- **Follow-ups:** the daily code ("For experts") on desktop Fairness; Call us / a non-Telegram chat link on desktop Help;
  point `features/drop/detail-more.tsx`'s Telegram check at `telegramHref` (outside owns); tick BACKLOG "From F10b" F13
  M2 (`{maxBids}` replaces the "10 bids" literal on these pages).
- **From the review:** a free default entry on How it works, phone and desktop (M1: `isFreeEntry`, no Entry bar or
  `srEntry` line, approved copy first); the chart showing only the server's max when it differs from entry + ladder
  (M2); a unit test of `InfoSwitch`'s chunk-failure path, and Fairness/Help waiting for the server's flags before
  drawing the flag-gated card (Q2, Q4); the kept report row in the article's style on desktop (D3).
- **Owner ask (money copy, M3):** "each bid costs a little more than the last" is untrue for a flat ladder (board and
  phone copy).
