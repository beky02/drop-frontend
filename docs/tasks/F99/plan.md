# F99 plan — How it works, Fairness and Help on desktop

**auto-approved** (chain + lane mode, lane B; started by the PM, 8 Dec 2026). Branch `task/F99-desktop-help-pages` from
main `28ceea59`.

## Understanding
At 1024 px and wider, `/how-it-works`, `/fairness` and `/help` get the owner's desktop boards (`DkInfo.dc.html`): under
the shell's guest or signed-in top bar and above its footer, a sticky 260 px side menu (How it works · Fairness · Help &
support, the current one ink) beside an article up to 820 px. How it works has 4 step cards, an 11-bar cost chart and the
practice card; Fairness 6 rule cards and "See a real bid log ›"; Help the FAQ accordion and the Telegram card. Every
number is `/config` `defaultDrop`'s (santim → `formatEtb()`, sums by `core-ts`), phase-1 flags override the board's
copy, and below 1024 px the phone pages are untouched. No new API: `/config` and `/winners`' first page, both already
read elsewhere with their lifetimes.

## Doc conflicts and decisions
Settled by the spec's "Decided" (8 Dec, the PM): no `GET /v1/config/game` (`/config` `defaultDrop`); phase 1 wins over
the board's copy; board strings copied literally in en and am; the designer's strings zip isn't in the repo.

Decisions I make (PM may overrule at merge; none is a money rule):
- **D1 Mount.** Each phone screen picks its layout with `useDesktopLayout()` (the drops/drop pattern): from 1024 px a
  lazy desktop chunk inside `LazyBoundary` (fallback: the phone page; holding: the 1024 px hold); below, the phone page,
  hidden `lg:` until the width is known (no phone flash on a wide screen). One tiny shared switch,
  `features/info-desktop/info-switch.tsx`, does this for the three. The routes' `page.tsx` files don't change.
- **D2 Shared layout** `features/info-desktop/info-layout.tsx` + `info.module.css` (in the lazy chunks only): F95's
  `.wrap` (1200 max, 48 px sides under 1280), 40 px top, a 280 px outer menu (260 + 10 padding, as the board) sticky at
  100 px (under the 76 px bar), 48 px gap, the article `flex: 1; max-width: 820px`. The menu's rows are links,
  `aria-current="page"` on the current one, inside `<nav aria-label="Help pages">`. It stops before the footer because its
  flex row ends there.
- **D3 Copy location.** New desktop keys in each page's namespace under `desk` (spec owns). The menu's three labels and
  its landmark name live in `help.desk.menu*` and the chunk adds `help`'s `desk` group (and `howItWorks`/`fairness`
  titles aren't needed); a page that already has `help` keeps its own whole namespace (with-messages merge).
- **D4 How it works numbers** (all from `defaultDrop`, `cumulativeSpend` from `core-ts`):
  - step 1 "Join for {entry}" (the board's title); its line is the board's ("… you top up with telebirr") only while
    `flags.topup` is on. In phase 1 it is the phone's approved `s1b` (the spec's Decided: reuse the phone's phase-1
    keys; the lead's scope);
  - step 2 the board's line, "{first}, then {rest}… Up to {maxBids} bids", from the ladder's first four rungs (the list
    separator is a message: en ", ", am "፣ "). A one-rung ladder can't say "then": the phone's approved `s2b` with its
    chips instead (the backlog's F13 M2: no bid count as a literal);
  - step 3 the board's line, `{hot}` = the HOT phase's reset and `{final}` = the last phase's (by `kind`, never by
    index; `formatCountdown` as the phone). The Amharic "በመጨረሻው ምዕራፍ" is "in the last phase", so with today's five
    phases the line reads 1:00 and 0:10 (the board drew four phases: 0:30). Without a HOT phase: the phone's approved
    `s3b` and its phase row (FINAL/LAST red);
  - step 4 the board's title "Last bid wins" over the phone's approved `s4b` ("Our team calls you to deliver it."):
    the board's "we deliver the prize for free" is a promise no approved line makes (the lead's default; an owner ask);
  - the chart: Entry then the running totals after each bid (11 bars on the default), heights proportional to the last
    total, the last bar mint, values above ("ETB 10" for the entry, then the amounts without "ETB"), "Entry" / "+{fee}"
    below, the legend "Spent so far" and the mint `maxSpendSantim`. The last bar is `cumulativeSpend` of every bid; a
    test pins it to `maxSpendSantim` on the mock. Bars are SVG rects (height attributes, no `style`, CSP). `ladderSub`
    and the legend read `maxSpendSantim` (the phone's cost box does the same). The chart is `aria-hidden`; an sr-only
    list reads "Entry: ETB 10", then "Bid N: ETB 2. Spent so far: ETB 12.", built from the board's own words (`entryL`,
    `bidL`, `spentL`), no new vocabulary (an owner check in the report);
  - loading: the title, intro and practice card at once, the cards and chart as skeletons (`aria-busy`); a failed read
    the phone's G-state (offline / generic) in the article. No numbers without an answer.
- **D5 Fairness.** The board's six rules; rule 4 ({maxBids}, {max}) only once `defaultDrop` answers (a skeleton line
  while it loads, left out if it fails); rule 5 "Limits you control" only with `flags.saferPlay` (phase 1: five cards).
  "See a real bid log ›" opens the first `/winners` row's public result, `/drop/result?id=&code=` (the spec, the
  board's target and Winners' row link), where its bid log opens; hidden while loading, on an error and with no
  winners. Five cards in phase 1 leave the grid's last cell empty, as the board's grid would. The phone's "For
  experts" daily code isn't on the board: left off desktop (follow-up for the owner).
- **D6 Help.** Kept from the phone: all of HelpScreen's state (the report row's drop, the sheet, the form, the send), so
  the desktop body only renders. The board has no Report row, but the desktop drop page's "Problem with this drop?"
  opens `/help/?code=` (F95), so **the phone's Report row stays on desktop** under the intro (the report sheet as the
  centred pop-up, the kit Sheet's `modal`). No search and no Call us (the board). The FAQ is the phone's (`faq.ts`, its
  rules: the fees answer from the opened drop or the default, demo money only with `money.demo`, the lost-phone
  answer's Report link) drawn as the board's accordion (+ / −, first open, one at a time, `aria-expanded`), plus the
  board's "How do I take a break?" only with `flags.saferPlay`. The logic moves into `use-faq.ts`, shared by both; the
  phone's markup doesn't change. The Telegram card shows only for an `https:` t.me / telegram.me `support.chatUrl`
  (F95's rule, written again as `telegramHref` in `support-links.ts` with its test: `detail-more.tsx` is outside
  owns, a follow-up points it here). The intro's "Still stuck? We answer on Telegram, every day 8 AM – 10 PM." shows
  only with that card (else "Quick answers first.", a literal split); the hours aren't in `/config`, an owner ask.
- **D7 Shell.** Only three entries appended to `DESKTOP_PAGES` (`"everyone"`); the top bar already links How it works
  and Fairness for guests and marks the current pill by path.
- **D8 Hover.** Text links underline on hover; the two buttons (Start a free practice, Open Telegram) darken their ring;
  the pointer cursor. The board draws no lifted cards on these pages, so none lift.

## The lead's scope (8 Dec)
READY TO PLAN yes; M (~2 h); no split. Takes BACKLOG "From F10b" F13 M2 (no "10 bids" literal: `{maxBids}`). Leaves the
§1 re-review rows on these features (F12's pass), F97 Q3 / F95 D9 / F94 L4 (F98's shell) and F95 Q2/Q3 (features/drop).
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, and security-reviewer (the new `telegramHref`).
Owner asks with safe defaults: free delivery (default: the phone's line), the support hours (shown only with the
Telegram card), the board's step 3 against five phases.

## Design
- Data: `useDefaultDrop` (`configQuery`, shared cache), `useConfig` for `flags.topup` / `flags.saferPlay` /
  `money.demo` / `support.chatUrl`, `winnersQuery` (Home's first page, 10 min) for the bid-log link. No new query, MSW
  handler or fixture.
- Feature modules: `features/info-desktop/{info-switch.tsx, info-layout.tsx, info.module.css}`;
  `features/how/desktop-how{,-lazy}.tsx`; `features/fairness/desktop-fairness{,-lazy}.tsx`;
  `features/help/desktop-help{,-lazy}.tsx`, `use-faq.ts`; `support-links.ts` gains `telegramHref`.
- ETB amounts: entry, ladder rungs, running totals, max spend: all `formatEtb()` of santim from `defaultDrop`; the help
  fees answer from the opened drop or `defaultDrop` (unchanged rule).
- Idempotency: the report's send is unchanged (`use-report.ts`, one key per report).
- i18n keys added (en + am): `howItWorks.desk.*`, `fairness.desk.*`, `help.desk.*` (listed in the report).

## Screens and states
| Frame | Route | State | How reached | Screenshot |
|---|---|---|---|---|
| Desktop · How it works | `/how-it-works/` | guest, signed in × 1440/1280/1024 × en/am | e2e `desktop-info.spec.ts` (bridge outside for guest) | `desk-how-{guest,signed}-{w}-{loc}` |
| Desktop · How it works | `/how-it-works/` | loading | requests held | `desk-how-loading` |
| Desktop · Fairness | `/fairness/` | guest, signed in × widths × locales | e2e | `desk-fair-*` |
| Desktop · Help & support | `/help/` | guest, signed in × widths × locales; an answer opened by keyboard | e2e | `desk-help-*` |
| (phone, unchanged) | the three | 768 phone-centred; 360 untouched | e2e 768 + `info.spec.ts` as is | `desk-*-768` |

## Files
- `apps/miniapp/src/features/info-desktop/info-switch.tsx` — the shared desktop/phone switch (first load, tiny).
- `apps/miniapp/src/features/info-desktop/info-layout.tsx`, `info.module.css` — side menu + article.
- `apps/miniapp/src/features/how/desktop-how.tsx`, `desktop-how-lazy.tsx`, `desktop-how.test.tsx`; `how-screen.tsx`
  (mounts the switch).
- `apps/miniapp/src/features/fairness/desktop-fairness.tsx`, `desktop-fairness-lazy.tsx`, `desktop-fairness.test.tsx`;
  `fairness-screen.tsx` (switch).
- `apps/miniapp/src/features/help/desktop-help.tsx`, `desktop-help-lazy.tsx`, `desktop-help.test.tsx`, `use-faq.ts`;
  `help-screen.tsx` (switch, Questions on `use-faq`, ReportRow exported, the sheet's `modal`); `report-sheet.tsx`
  (`modal` passed to Sheet); `support-links.ts` (+ `telegramHref`, test).
- `apps/miniapp/src/shell/desktop-pages.ts` — append the three routes (and its test's list, if it pins it).
- `packages/i18n/src/messages/{howItWorks,fairness,help}/{en,am}.json` — `desk` keys.
- `e2e/desktop-info.spec.ts` — new.
- `apps/miniapp/src/shell/app-shell.test.tsx` — **outside owns (lane A's shell/), one token:** its "phone layout in the
  column" list used `/fairness/` as a page without a desktop layout; now `/practice/` (as `desktop-pages.test.ts`). F98's
  branch doesn't touch that line.
- `docs/tasks/F99/{plan,report}.md`, spec status.

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `e2e/desktop-info.spec.ts` "the board's page" per page × width × session × locale | the layout at 1440/1280/1024, `checkScreen()` (no clipped Amharic at 1024) |
| 2 | `desktop-how.test.tsx` "the chart follows the ladder" | another ladder → other bars, labels, heights, max; the sr list's last line reads the total |
| 3 | `desktop-how.test.tsx` "step 1 and topup"; `desktop-fairness.test.tsx` "Limits with saferPlay"; `desktop-help.test.tsx` "break answer with saferPlay" | both flag states each |
| 4 | `info-layout` unit "menu marks the page"; e2e "sticky menu" and "FAQ by keyboard" | aria-current, links, stays in view on scroll, Enter/Space toggle |
| 5 | `desktop-fairness.test.tsx` "bid log link" (first row / none / error) + e2e click | href from `/winners`' first row, hidden without |
| 6 | `info.spec.ts` untouched at 360 + e2e 768 per page | phone pages unchanged |
| 7 | `pnpm size` | every route < 300 kB |
| 8 | `pnpm verify` | green |

## Risks
- **Money:** every figure from `defaultDrop` via `formatEtb`/`cumulativeSpend`; no literal; the ladder test changes it.
  money-reviewer on the panel.
- **Copy:** board copy literal by script (no retyped Amharic); the trims and the sr lines are named above.
- **Bundle:** each route's first load gains the switch only; the desktop bodies and CSS are lazy. Measured against
  main (`/drops` 294.58 largest).
- **Phone regressions:** the phone markup unchanged; `info.spec.ts` and `help.test.tsx` stay green untouched.
- **Shell conflict with F98:** one append in `desktop-pages.ts`; rebase on main if F98 lands first.

## Out of scope
Winners (F100); the public result page on desktop; the handover's narrow-screen chips; the backend's fairness promises;
the daily code, search and Call us on desktop (follow-ups).

## Sub-tasks
None (M).
