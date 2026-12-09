# F101 plan — How it works and Fairness, the new mix

**Auto-approved** (`/task F101 auto`, lane B, started by the PM). Conflicts below are settled by the spec's "Decided"
section, design-spec §2 and CLAUDE.md; the few assumptions are listed for the PM.

## Understanding
The owner's "new mix" (9 Dec 2026) rewrites How it works and Fairness on both layouts. How it works now treats prices as
a product example: the 4 steps carry the ladder as chips and the clock's resets as a coloured bar, and a cost card
("Example: a phone drop") shows the climb chart and a numbers box, every figure from `/config` `defaultDrop`. Fairness
becomes the pledge, how the winner is decided, every bid on record (the 3 latest finished drops from
`GET /drops?status=results`, each with its bid log, plus the daily code) and the rules that protect you (Limits only with
safer play). The phone gets the boards' paper pages with back + title; the desktop keeps F99's side menu with an 880 px
article. One body per page serves both layouts, so the numbers are computed once.

## Doc conflicts and decisions
- **D1 One body per page, both layouts.** `how-body.tsx` and `fairness-body.tsx` render the content; the phone page and
  the desktop chunk wrap them (`layout="phone" | "desk"`). The desktop chunk stays lazy (F99 D1) and only adds the side
  menu. Styles in CSS modules (`how.module.css`, `fairness.module.css`), not new Tailwind utilities, which would grow the
  stylesheet every route loads (route-gate lessons).
- **D2 Copy.** Every new line is the board's, en and am, generated from the board's own `T` object by script (no retyped
  Amharic). Numbers become ICU placeholders: `{entry}`, `{maxBids}`, `{minutes}`, `{max}`. Kept as they are because
  other pages read them: `howItWorks.costEntry/costBids/costMax` (the practice tour), `fairness.bids/noBids/showMore/
  moreFailed` (Winners, the bid log). The board's "Most this drop can cost you" is a new key (`costMaxThis`).
  The Amharic `{maxBids}ሩም` / `{maxBids}ሩንም` suffix follows F99's pattern (right for the default 10; F99's owner ask).
- **D3 "It starts at 1 minute".** The board's phases are a sample (1:00 · 0:45 · 0:30 · 0:20 · 0:10); the real default
  is 5:00 · 3:00 · 1:00 · 0:30 · 0:10. The line says `{minutes}` from the first phase's reset when it is whole minutes;
  otherwise it falls back to today's approved line (no number), F99 D4's way.
- **D4 The clock bar's colours, keyed on `Phase.kind` (design-spec §2.5's first line), never on the index:** WARMUP and
  HEATING grey, HOT amber, FINAL orange, LAST red; a null kind grey. That is the board's 5 colours for the default 5
  phases. §2.5's "red in FINAL and LAST" is about the clock panel; this is a legend of the phases.
- **D5 Two board colours have no token:** amber `#F2B33D` and the tag's ink `#3B3DBF`; orange `#F27A1A` exists only as
  `--c-avatar-1`. Added to `packages/ui/tokens.css` as `--c-amber`, `--c-orange`, `--c-indigo-ink` (with the theme and
  tests), as F77/F90 added theirs. The tag's fill uses `--c-indigo-tint`; the practice card's line `--c-mint-soft-line`;
  the numbers box's rule `--c-line` (the board's near-identical greys).
- **D6 Recent drops.** `GET /drops?status=results`, the first page only (a new `recentResultsQuery` in
  `packages/api/src/queries/drops.ts`, the house order; `dropsQuery("results")` reads up to 10 pages). Rows say only what
  the board's two forms can say: a drop won (AWARDED, FULFILLED, FORFEITED with a `winnerHandle`): "won by {name} · {day}";
  CANCELLED: "cancelled · all refunded" (true: drop-backend's PM). NO_WINNER (nobody bid), CLOSED (still settling) and
  POSTPONED are skipped. The 3 latest that qualify. `DropSummary` has no end time, so `{day}` is the Addis day of its
  `deadlineAt` (the last join moment, nearest the end; the lead's brief), else its start ("today", "yesterday", else "Dec 6" / Ethiopian date in am, as `useAddisDate`). Nothing to list, or a failed
  read: today's approved "See recent drops ›" link to Winners instead.
- **D7 `lib/result-href.ts`:** `resultHref({ code })` → today's bid log page `/drop/bids/?code=…` (via `dropHref`); F103
  repoints it. Each "Bid log" link is described by its row's prize name (`aria-describedby`): three same-named links.
- **D8 The daily code row keeps today's approved label** "For experts: the daily verification code", not the board's
  "today's": the row shows yesterday's code, the latest that can be published (the owner, 29 Nov). Listed as a deviation
  and an owner ask. Now on desktop too (F99 follow-up).
- **D9 The cap rule** is the board's line with `{max}` = `defaultDrop.maxSpendSantim` (skeleton while read, left out
  without an answer, F99's rule). "At most N bids" (Decided) is step 2's "up to {maxBids} bids", N from the ladder.
- **D10 The chart's last bar, the line and the numbers box's max show the server's `maxSpendSantim`** (F99 M2: one
  source for "the most"); the other bars are the running totals (`cumulativeSpend`), "All N bids" core-ts's (equal by
  contract). The Amharic entry label ("መግቢያ", 13 px) is wider than a phone bar: the entry
  column takes its label's width, the others share the rest.
- **D11 Desktop cost panel:** chart and numbers box side by side from 1280 px; under 1280 the box goes under the chart
  (at 1024 px the side-by-side chart would be 12 px a bar).
- **D12 Desktop article up to 880 px** (the board) for all three help pages: one line in `info.module.css` (outside
  owns). F99's How/Fairness-only classes there become unused and are removed.
- **D13 Phone:** the boards' paper page, the BackBar (back → Me, as today), no bottom nav (none today on these routes);
  "Fairness ›" / "How it works ›" at the end (48 px targets).
- Assumption: the board's step-1 title drops the amount ("Pay the entry fee to join"); the amount moves into its line.

## Scope brief (project-lead, 9 Dec)
READY TO PLAN yes; M (~2 h). Taken: F99 M2 (D10), F13 M2 (`{maxBids}` for the literal 10s), the daily code on desktop
(D8), F99 Q4's Fairness half (the rules wait for `/config`), skeletons in the new shape (simple, no HTML skeleton). Left:
F99 Q2 (InfoSwitch, F102's), M1 (copy), Help's rows, F10b's bid log rows. Spec fix: `touches_api` → true (a new read),
so contract-keeper joins the panel. `e2e/live-build.spec.ts` may need the new read stubbed (checked at the gate).

## Design
- **Data:** `useDefaultDrop(api)` (`/config`, one query) → entry, ladder, phases, max. `useConfig(api).flags.saferPlay`
  (same query; fallback off while loading). `recentResultsQuery(api)` → key `["drops","recent",false]` (spectator, no
  token, `DROPS_STALE_MS`), one `GET /drops?status=results`. `dailyRootQuery` as today, read only once opened.
- **MSW:** existing handlers. Mock results: NO_WINNER (skipped), CANCELLED, AWARDED Abel_77, AWARDED Selam_42.
- **Money:** all santim from `/config`; `formatEtb` at render; bids total = `cumulativeSpend(all) − entry`; chips and
  bar values are the formatter's amount without "ETB ". No literal amounts.
- **Error states:** How: `/config` pending → skeleton; NETWORK → offline G-state; else GenericError (as today). Fairness:
  recent list pending → skeleton rows; failed/empty → "See recent drops ›". Daily code as today.
- **i18n:** namespaces `howItWorks`, `fairness` (en + am), board copy. Removed: keys only the old pages used.
- **No idempotency keys, no live state, no clock maths beyond `formatCountdown`.**

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Final · How it works (new mix) | /how-it-works (360) | default, loading, offline | e2e `how-fairness.spec.ts` (held request; `config:NETWORK`) | how-default/loading/offline-{en,am} |
| Final · Fairness (new mix) | /fairness (360) | default (3 rows), experts found, pending, failed | e2e; `dailyHash:*` scenarios | fairness-default/found/pending/failed-{en,am} |
| Desktop · How it works (guest, signed in) | /how-it-works (1440/1280/1024) | loaded, loading | `desktop-info.spec.ts` | desk-how-{signed,guest}-{w}-{en,am}, desk-how-loading-1440 |
| Desktop · Fairness (guest, signed in) | /fairness (1440/1280/1024) | loaded | `desktop-info.spec.ts` | desk-fair-{signed,guest}-{w}-{en,am} |
| Both | /how-it-works, /fairness (768) | phone page centred | `desktop-info.spec.ts` | desk-{how,fair}-768-{en,am} |

## Files
- `apps/miniapp/src/features/how/how-body.tsx` (new): the steps, clock bar, cost card, practice; loading/error.
- `apps/miniapp/src/features/how/how.module.css` (new): phone styles, `.desk` overrides.
- `apps/miniapp/src/features/how/how-screen.tsx`: phone page = BackBar + body + "Fairness ›".
- `apps/miniapp/src/features/how/desktop-how.tsx`: InfoLayout + InfoHead + body (desk).
- `apps/miniapp/src/features/how/how.test.tsx`, `desktop-how.test.tsx`: rewritten (AC2).
- `apps/miniapp/src/features/fairness/fairness-body.tsx` (new): pledge, decide, record (recent + daily code), rules.
- `apps/miniapp/src/features/fairness/recent-results.ts` (new): the rows from the results page.
- `apps/miniapp/src/features/fairness/fairness.module.css` (new).
- `apps/miniapp/src/features/fairness/fairness-screen.tsx`, `desktop-fairness.tsx`: wrappers.
- `apps/miniapp/src/features/fairness/fairness.test.tsx`, `desktop-fairness.test.tsx`: rewritten (AC3, AC4 units).
- `apps/miniapp/src/lib/result-href.ts` (+ `result-href.test.ts`) (new).
- `packages/i18n/src/messages/{howItWorks,fairness}/{en,am}.json`: the board's copy.
- `e2e/how-fairness.spec.ts` (new): the phone states, moved out of `info.spec.ts`, + AC4's rows and links.
- `e2e/desktop-info.spec.ts`: the new How/Fairness checks, 880 px article.
- Outside owns (with reason):
  - `packages/api/src/queries/drops.ts` + `queries.test.ts` + `queries/drops.test.ts`: `recentResultsQuery` (house order; D6).
  - `packages/ui/tokens.css`, `packages/ui/styles.css`, `packages/ui/src/tokens.test.ts`, `src/contrast.test.ts`: D5's tokens.
  - `apps/miniapp/src/features/info-desktop/info.module.css`: the 880 px article; F99's How/Fairness classes removed (D12).
  - `e2e/info.spec.ts`: its How/Fairness tests move to `how-fairness.spec.ts` (Help's stay).
  - `docs/v2/money-copy.md` (added at review, money M1): §16 records the board's money and claim lines (copied by
    script), §12's replaced rows marked.
  - `e2e/live-backend.smoke.ts` (added in Phase 2): its I1/I2 step read the old box line ("Most a drop can cost you",
    "Max N bids (ETB):"), so the PM's push smoke would go red; it now reads the new box, bars and phases, and Fairness's
    results read (no token, ≤ 3 rows, each a served code). Not run by the task (small tests; the PM's smoke on main).

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `e2e/how-fairness.spec.ts` (phone states, en+am, `checkScreen`); `e2e/desktop-info.spec.ts` `desk-{how,fair}-*-{1440,1280,1024}-{en,am}` | the boards at every width and language, no clipped Amharic |
| 2 | `how.test.tsx` "follows another default drop: chips, chart, numbers box, clock bar" (+ desktop) | changed entry, ladder and phases change every number |
| 3 | `fairness.test.tsx` "Limits only with safer play" (on/off), desktop too | the flag gates the rule |
| 4 | `e2e/how-fairness.spec.ts` "AC4: the 3 latest finished drops, bid-log links, cancelled row"; units in `fairness.test.tsx` | rows, links, cancelled copy, skipped statuses |
| 5 | the task gate (report.md) | check-changed, touched Vitest, build:mock, area e2e, size |

## Risks
- **Money:** every figure from `defaultDrop`; a unit test swaps the config (AC2). money-reviewer.
- **Bundle:** CSS modules for both layouts (only these routes); the new query and 3 tokens land on every route (~0.1 kB).
  `/` and `/drops` are at ~298.5. Measured with `pnpm size`; F102 (lane A) trims in parallel.
- **Merge with F102:** it may touch `how-screen.tsx` / `fairness-screen.tsx` imports; I merge main before the final gate.
- **Privacy:** only `winnerHandle` (nickname), never a phone.
- **a11y:** the chart keeps its screen-reader list; the three "Bid log" links are described by their rows.

## Out of scope
The winner page (F103); any backend change; `GET /v1/config/game` and `/v1/fairness/recent`; skeletons in the HTML
(F98-style) for these pages; Help's content.

## Sub-tasks
None: about 1,000 changed lines, one area.
