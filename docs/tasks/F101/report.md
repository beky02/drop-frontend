# F101 — Report

## Review brief
- **What:** How it works and Fairness as the owner's new mix (9 Dec 2026), from one body per page for the phone (360) and the desktop chunk (≥ 1024) (plan D1). The boards: "Final · How it works / Fairness (new mix)" and "Desktop · How it works / Fairness".
- **How it works:** `features/how/how-body.tsx` (the 4 steps with the bid-price chips, the clock bar keyed by phase `kind` (D4), the cost card: tag, line, 11-bar chart, numbers box, refund line; practice) and `how.module.css` (phone, `.desk`, `:lang(am)`). It's wrapped by `how-screen.tsx` (phone: BackBar → Me, intro, "Fairness ›") and `desktop-how.tsx` (InfoLayout).
- **Fairness:** `features/fairness/fairness-body.tsx` (pledge, decide, every bid on record: `recent-results.ts`'s 3 rows + the daily code; rules: cap, Limits only with `flags.saferPlay`, cancelled) and `fairness.module.css`. It's wrapped by `fairness-screen.tsx` and `desktop-fairness.tsx`.
- **Data (no new API):** `/config` `defaultDrop` (every number; the last bar, the line and the box show the server's `maxSpendSantim`, D10); a new `recentResultsQuery` in `packages/api/src/queries/drops.ts` (`GET /drops?status=results`, first page, no token, key `["drops","recent",false]`); `/public/hash/daily/{date}` as before.
- **Links:** `lib/result-href.ts` → `/drop/bids/?code=…` through `dropHref` (F103 repoints it).
- **Copy:** `howItWorks` and `fairness` messages regenerated from the board's T object (en + am literally; approved lines asserted equal). The old `desk.*` keys are gone; keys other pages use are kept.
- **Outside owns:** `packages/api` (query + tests), `packages/ui` tokens (`--c-amber`, `--c-orange`, `--c-indigo-ink`), `info-desktop/info.module.css` (880 px article, F99's How/Fairness classes removed), `e2e/info.spec.ts` (How/Fairness moved out), `e2e/live-backend.smoke.ts` (I1/I2 step reads the new page; not run here), `docs/v2/money-copy.md` (§16, at review).
- **Risk:** money copy and figures (money-reviewer); the chart's layout (a real-browser bug the unit tests can't see; fixed and covered by `checkScreen`'s overflow check); `/` and `/drops` at 298.56 and 298.80 of 300.
- **Decisions:** auto-approved plan (D1–D13); the PM's Decided list in the spec (no new API, honest claims, board copy).
- **Not done:** the winner page (F103); HTML skeletons for these pages; Help's content; the designer's `/v1/config/game` and `/v1/fairness/recent`.

## Automated gate
Before review, the task gate (the owner, 9 Dec 2026: small tests per task):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; warnings only in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files (+ Help, info-desktop, practice: they share the namespaces and stylesheet) | PASS: miniapp 129/129 (13 files), api 98/98 (2), ui 29/29 (2), i18n 37/37 | `npx vitest run …` per package |
| i18n key check | PASS (47 namespaces, am has every en key with the same placeholders) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `npx prettier --check …` |
| mock build | PASS | `pnpm build:mock` |
| area e2e + every spec the diff touches | PASS, 81/81: `how-fairness` 15, `desktop-info` 54, `info` 12 | `pnpm exec playwright test e2e/how-fairness.spec.ts e2e/desktop-info.spec.ts e2e/info.spec.ts --project=static` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F100's figures in brackets): `/drops` 298.8 (298.68) · `/` 298.56 (298.43) · `/drop` 297.12 (296.99) · `/drop/live` 294.59 · `/drop/wait` 293.3 · `/me` 292.11 · `/drop/result` 290.64 · `/practice/live` 288.93 · `/drop/joined` 288.53 · `/drop/bids` 287.28 · `/me/drops` 287.11 · `/winners` 284.73 · `/legal/terms` 284.72 · `/how-it-works` 284.08 (279.78) · `/claim` 283.46 · `/claim/status` 282.49 · `/help` 282.24 · `/legal/privacy` 281.99 · `/fairness` 281.2 (276.29) · `/me/notifications` 280.82 · `/claim/called` 280.75 · `/me/transactions` 280.48 · `/me/wallet` 279.73 · `/me/limits` 279.42 · `/practice` 278.34 · `/practice/quiz` 278.32 · `/practice/done` 278.01 · `/story` 276.29 · `/welcome` 275.56 · `/drop/joining` 272.65 · `/login/code` 269.97 · `/login` 269.95 · `/signup` 269.95. Every route +~0.13 kB (the query and the tokens); `/how-it-works` +4.3 and `/fairness` +4.9 (the phone pages now carry the whole new content in their own chunks).

Final, after the review fixes and `git merge main` (F102 at `777dd3a6`):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors) | `pnpm check-changed` |
| the touched Vitest files | PASS: miniapp 131/131 (13 files), api 98/98, ui 29/29; i18n key check OK | `npx vitest run …` per package; `node scripts/check-i18n.mjs` |
| mock build | PASS | `pnpm build:mock` |
| area e2e + F102's `desktop-off-phone` (it covers these pages' desktop chunks) | PASS, 91/91, no flakes | `pnpm exec playwright test e2e/how-fairness.spec.ts e2e/desktop-info.spec.ts e2e/info.spec.ts e2e/desktop-off-phone.spec.ts --project=static` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit, final (kB gzipped, with F102's trim): `/` 296.79 · `/drop` 295.07 · `/drops` 294.01 · `/drop/live` 291.83 · `/drop/wait` 290.54 · `/me` 289.34 · `/drop/result` 287.9 · `/practice/live` 286.16 · `/drop/joined` 285.76 · `/drop/bids` 284.51 · `/me/drops` 284.35 · `/winners` 282.56 · `/legal/terms` 282.2 · `/claim` 280.7 · `/how-it-works` 279.82 · `/claim/status` 279.72 · `/legal/privacy` 279.55 · `/help` 279.48 · `/me/notifications` 278.06 · `/claim/called` 277.99 · `/me/transactions` 277.71 · `/me/wallet` 276.97 · `/me/limits` 276.65 · `/fairness` 276.56 · `/practice` 275.58 · `/practice/quiz` 275.56 · `/practice/done` 275.25 · `/story` 273.52 · `/welcome` 272.79 · `/drop/joining` 269.88 · `/login/code` 267.2 · `/login` 267.18 · `/signup` 267.18.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Eight boards at 360 and 1440/1280/1024, en + am; `checkScreen()`; no Amharic clipping | MET | e2e `how-{default,loading,offline}-{en,am}`, `fairness-{default,found,pending,failed}-{en,am}` (360) and `desk-{how,fair}-{signed,guest}-{1440,1280,1024}-{en,am}`, `desk-how-loading-1440-*`, `desk-{how,fair}-768-*`: all PASS with `checkScreen` (overflow, touch targets, Amharic ≥ 13 px / 1.5, contrast); screenshots compared with the boards (Screens below) |
| 2 Another `defaultDrop`: chips, chart, box and clock follow; nothing hard-coded | MET | unit "another default drop, other numbers everywhere: nothing on the page is a literal (AC2)" (phone) and "another ladder: the chart, the box and the text version follow (AC2)" (desktop) PASS, mutation-proven |
| 3 Limits only with `flags.saferPlay` on (both states) | MET | unit "the rules: the cap with the default drop's max; Limits only with safer play on (AC3)" and the desktop article test PASS, mutation-proven; e2e: 2 rules in the mock (phase 1) |
| 4 The 3 latest finished drops with working bid-log links; cancelled reads "cancelled · all refunded"; e2e on the mock | MET | e2e "AC4: the 3 latest finished drops, each with its bid log; the cancelled one all refunded" (clicks through to the lost drop's log) and desktop "F101 AC4: each of the 3 latest results opens its bid log" PASS; units in `fairness.test.tsx` and `recent-results.test.ts` PASS, mutation-proven |
| 5 The task gate green; every route < 300 kB | MET | Automated gate above |

## Tests proven
Each broken once in the source, the test seen failing, the source restored (script: break, run, restore).
- AC3 rules tests (phone + desktop): Limits shown whatever `flags.saferPlay` says → 2 failed.
- AC4 rows (`fairness.test.tsx`, `recent-results.test.ts`): the CANCELLED branch dropped → 4 failed.
- AC4 skips: any non-cancelled status listed as won (NO_WINNER, CLOSED, a winner without a handle) → 5 failed.
- AC4 at most 3 rows: the cap raised to 9 → 1 failed.
- AC4 links: `resultHref` pointed at `/drop/result` → 2 failed.
- AC4 read without the token: `asSpectator` removed from `recentResultsQuery` → 1 failed.
- Today / yesterday (Addis days): the yesterday branch removed → 1 failed.
- AC2 bids from the ladder: `maxBids` hard-coded to 10 → 2 failed.
- D10 the server's max: the last total left as entry + ladder → 1 failed.
- D3 "It starts at N minutes": `startMinutes` always null → 3 failed.
- D4 tones by kind: FINAL drawn red → 1 failed.
- After the review: Q2 "a failed read (offline): See recent drops ›…": the card left empty on an error → 1 failed; D10's own test "the most a drop can cost is the server's figure…": the last total left as entry + ladder → 1 failed; Q3 the list's day ticker: the yesterday branch removed → 1 failed.

## Screens
| Frame | State | en | am | Matches? |
|---|---|---|---|---|
| Final · How it works (new mix) | default (full page), loading, offline | how-*-en | how-*-am | yes, with the numbers `/config` serves (deviation 3) and deviation 2 (am chart label) |
| Final · Fairness (new mix) | default (full page), found, pending, failed | fairness-*-en | fairness-*-am | yes, with deviations 1 and 4 |
| Desktop · How it works | signed, guest × 1440/1280/1024; loading 1440 | desk-how-* | desk-how-* | yes (numbers box 340 px as the board) |
| Desktop · Fairness | signed, guest × 1440/1280/1024 | desk-fair-* | desk-fair-* | yes; 2 rule cards in phase 1 (no Limits, AC3) |
| Both | 768: the phone page centred, paper | desk-*-768-en | desk-*-768-am | yes |

Found while looking (fixed before the review): at 360 the chart's entry column took the SVG's default 300 px width (`min-width: max-content`), so the other ten bars collapsed and the page scrolled sideways; Amharic chart labels at 13 px ran together; the tag and refund line were 12 px in Amharic; the Bid log links were 43 px wide; the intro sat 10 px under the back bar; the desktop box wrapped its last line at 300 px.

## Review
Panel (in parallel): spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper. **All PASS; no BLOCKER or MAJOR.** (security-reviewer not launched: the only href built from data is `resultHref`, a one-line wrapper on the existing `dropHref`, which normalises the code through `URLSearchParams`.)
| # | Finding | Severity | Outcome |
|---|---|---|---|
| D1 | Amharic entry label wider than its column (360 and desktop) | MINOR | fixed: the entry column flex-grow 2 (phone), 1.3 (desktop) |
| D2 | Amharic box's last line wraps at 340 px | NIT | fixed: 380 px in Amharic at ≥ 1280 |
| D3 | the practice button's play icon filled, 15 px; the board's is outlined, 14 px | NIT | fixed |
| D4 | the "›" next link sits ~14 px lower than the board (the 48 px target) | NIT | kept: the touch target wins |
| Q1 | `recentResultsQuery` cached bare items under `["drops"]`, where every entry is a page | MINOR | fixed: the page is cached; `select: recentRowsOf` |
| Q2 | the failed-read fallback had no test | MINOR | fixed: unit "a failed read (offline)…", mutation-proven |
| Q3 | every row ticked each minute for a day word | NIT | fixed: one `useNowSelect` per list, re-rendering only when the Addis day turns |
| Q4 | `useBare` strips "ETB " from `formatEtb`'s output | NIT | kept (the am chip test would catch a change); follow-up |
| C1 | the comment called CLOSED "still settling" (the contract: reserved, never produced) | MINOR | fixed |
| C2 | the mock sorts the results tab by end time; the contract says newest start first (main's, not this diff) | MINOR | follow-up (same list with today's fixtures) |
| C3 | test stubs spread a `DropDetail` into a `DropSummary` | MINOR | fixed: summaries built from `DropSummary`'s own keys |
| C4 | "won by" names the current handle, the bid log the hashed one | NIT | noted in the comment |
| C5 | contracts 0.13.45 vs drop-backend 0.13.46 (B37 only; nothing F101 reads) | MINOR | follow-up: the sync waits for the owner's go on B37 |
| M1 | the new money lines had no rows in money-copy.md; §12's `s1`/`s2b` stale | MINOR | fixed: §16 (copied by script), §12 rows marked replaced |
| M2 | the AC2 fixture's max ≠ entry + ladder, so the box didn't add up | MINOR | fixed: AC2 uses a consistent max (ETB 27.50); D10 has its own test |
| M3 | a free default entry would read "ETB 0" | MINOR | owner ask 4 (no copy invented) |
| M4 | Amharic `{maxBids}ሩም` right only for 10 | NIT | owner ask 3 |
| S1 | the spec's "the cap says at most N bids" vs the board's cap line | MINOR | owner ask 6 (the count is in step 2) |
| S2 | `logToday` ("today" / "ዛሬ") isn't on the board | NIT | noted: the board's pattern for a drop that ended today (not money copy) |

These fixes were not re-reviewed (the owner's rule: one review pass); each code fix has a test that was seen failing.

## Deviations
1. **The daily code row's label** stays the approved "For experts: the daily verification code", not the board's "today's": the row shows yesterday's code, the latest that can be published (plan D8). Owner ask below.
2. **Amharic chart labels:** the entry label "መግቢያ" is 13 px (rule 8; the board draws it at 9 px), in a column 1.6× as wide on the phone; the digit labels keep the board's size; all labels share one line height so the bars line up.
3. **The numbers are the server's:** the clock bar reads drop-backend's `defaultDrop` phases (5:00, 3:00, 1:00, 0:30, 0:10 in the mock), not the board's sample (1:00, 0:45, 0:30, 0:20, 0:10) (AC2).
4. **Phone header:** the house BackBar (white bar, back → Me), as today (plan D13), not the board's arrow on paper.

## Gaps
- `e2e/live-backend.smoke.ts`'s I1/I2 step was updated for the new page (the box's new last line, the bars, the phases; Fairness's results read without the token, ≤ 3 rows, each a served code) but not run: the PM's smoke on main runs it.
- The perf-budget rule (a route +3 kB) is met by `/how-it-works` and `/fairness`; per the owner (26 Nov) size-limit replaces that reviewer, and both routes are ~16 kB under the limit.

## Follow-ups
- F103 repoints `resultHref()` to the winner page (one line).
- The mock's results tab sorted by start time, as the contract says (C2; main's mock).
- `contracts: sync 0.13.46` once the owner gives B37 the go (C5).
- An amount-only formatter beside `formatEtb` in `@drop/i18n` for chips and bars (Q4).

## Asks for the owner
1. The daily code row: keep "the daily verification code" (it shows yesterday's code), or the board's "today's"?
2. The default drop's phases: the handover's 1:00 → 0:10 or drop-backend's `/config` 5:00 → 0:10? (A drop-backend setting; the page shows whatever `/config` serves.)
3. The Amharic `{maxBids}ሩም` / `ሩንም` ending is right for the default 10 bids; other counts need the copywriter's form (F99's ask, still open).
4. Copy for edge drops the board doesn't cover: a free entry ("entry ETB 0") and a flat ladder ("each bid adds a little" / "costs a little more than your last").
5. F99's "for free" ask is closed: "Try it free first" is the board's line.
6. The cap rule keeps the board's line (the max, no bid count); the count "up to N bids" is in How it works' step 2 (plan D9). The spec's Decided list said "the cap says at most N bids": keep it this way?
7. A FORFEITED drop reads "won by {name}" (the board's form); contract 0.13.46 says a forfeited prize "reached nobody". Keep, or leave forfeited drops out?
8. Old POSTPONED drops (every entry refunded) are left out of the 3 latest; list them as refunded instead?
