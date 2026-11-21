# F03b — report

## Review brief

- **What changed** (`packages/ui`, presentational, every state a story in am + en): `ClockCapsule` (core-ts
  `remainingMs` + `formatCountdown` on the shared `useNow(250)`, server offset, paused/offline/ended, final ≤ 10 s with a
  reduced-motion-safe pulse); `PhaseBar` / `PhaseBadge` (`phase/`); `BidButton` (10 states, price on `ready` / `back` /
  `topup`, one action per tap via the latch moved into `button/use-tap-latch.ts`); `StatusLine` (only becoming outbid
  announced, assertively); `SpendBar` (integer thresholds); `FeedRow` / `LeaderRow` + `phone-mask.ts` (the API's mask
  only if it looks masked); `haptics.ts`. Shared: `useNow` → `number | null` (G6 adjusted), core-ts `agoParts`, three icons, the
  `clock-pulse` animation, 9 copy keys (3 rephrased around `{count}`), coverage/STATE rows, one e2e pulse check.
- **Risk:** money labels (fee/amount props → `useFormatEtb`, no literals); the tap latch across state changes; the
  clock's offset, `0:00` boundary and single ticker; the mask guard (rule 9); `useNow`'s type change touching G6.
- **User's decisions** (plan gate): "Top up ETB 100 to bid"; `{count}` from the ladder; existing tokens for the pink
  ring / greys; F03a review notes settled as recommended (null server snapshot, 1 s ticker for the feed, tap-at-0 rule
  in F06). Phase 0: `.claude/launch.json` left uncommitted; contract sync (0.3.0) left for its own PR.
- **Not done:** wiring to `useLiveDrop`, the bar's layout, hint line, C1 sheet (F06); the practice engine (F08).

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static-export source | PASS — 30/30 turbo tasks; `@drop/ui` 28 files / 383 tests, `@drop/core-ts` 140, miniapp 69, scripts 93 | `pnpm check` |
| static export build (live) | PASS — one HTML per route, no MSW in `out/` | `pnpm run build` |
| size budget | PASS — **232.85–233.06 kB** per route, **236.17 kB** `/welcome`, of 300 kB | `pnpm size` |
| e2e live / static / dev | PASS — 14 / 84 / 2 (dev reused the running `pnpm dev`, which answered 200) | `playwright test --project=live/static/dev` |
| stories (axe, 48 px, Amharic, 360 px; Sheet, chips, banner, G1, tabs, nav, **clock pulse**) | PASS — 202 (84 new story runs + 2 pulse checks) | `E2E_STORIES=1 playwright test --project=stories` |

`pnpm verify` → exit 0 before review and again after the fixes (final run above); no test passed only on retry. Size
for the next perf review: **232.85–233.06 kB** per route, **236.17 kB** `/welcome` (before review 232.79–233.00 /
236.10; F02c's report 231.54–231.75 / 234.94; perf-budget estimates main after the F02c/F03c merges at ≈ 232.2 kB, so
F03b's own share ≈ +0.6 kB). No app imports the kit yet: the growth is CSS — Tailwind scans `packages/ui/src`, so the
new utilities (rings, `clock-pulse`, sizes) ship — and the copy keys in both catalogues. The earlier `pnpm check` flake
is under Gaps.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 every state in Storybook, am + en, screenshots | MET | `stories.test.tsx` › coverage + 42 new stories × am/en render + `STATE` checks (201 in the file); 84 PNGs `e2e/screenshots/DesignSystem-{clockcapsule,phasebar,phasebadge,bidbutton,statusline,spendbar,feedrow,leaderrow}-*` (Screens) |
| 2 axe zero violations, am + en | MET | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › "no axe violations": 84/84 new story runs PASS (final `pnpm verify`) |
| 3 targets ≥ 48 px, Amharic ≥ 13 px / 1.5 | MET | same test › "touch targets…", "Amharic text…", "nothing is wider than the 360 px screen": PASS |
| 4 server time, one ticker, `0:00` only at the deadline, no pulse under reduced motion | MET | `ClockCapsule.test.tsx` (14 tests: offset `0:49`→`0:48`; `0:01` with 1 ms left; one 250 ms interval; final at 10 000 not 10 001; paused / paused without a time / live→paused→live; offline; placeholder in the exported HTML); e2e "Clock pulse with prefers-reduced-motion: no-preference / reduce" PASS |
| 5 `ETB x` on every chargeable state, `aria-busy`, never `onBid` twice | MET | `BidButton.test.tsx` (16 tests: "Bid · ETB 2", "Bid back · ETB 10", "Bid · ETB 15.50", "Top up ETB 100 to bid", Amharic; sending `aria-busy` + focus; double tap → 1 call; ready→sending→leading→back inside the latch → 1 call; the latch survives `<Activity>`) |
| 6 amounts from santim; FeedRow shows only API masks | MET | `SpendBar.test.tsx` (8), `StatusLine.test.tsx` (17) exact strings at the integer boundaries; `FeedRow.test.tsx` + `phone-mask.test.ts`: unmasked, badly placed or other-script numbers → "number hidden"; the row's only digits are mask + seq + age; LeaderRow has no phone line |

## Tests proven

Each new acceptance test went green, then the behaviour it guards was broken once and the test failed; restored after.

- `clock.test.ts` › agoParts › "whole seconds since a server time, with the offset applied" / "from a minute on…" —
  `Math.floor` → `Math.ceil`: both failed; dropped the server offset (`clientNow − at`): "with the offset applied" failed
- `use-now.test.tsx` › "is null in the exported HTML…" and `States.test.tsx` › "G6 … in the exported HTML it shows a
  placeholder…" — server snapshot back to `0`: both failed (`0`, and a countdown from 0)
- `ClockCapsule.test.tsx` › "shows the server's time left: the offset is applied" — `serverOffsetMs: 0` passed to
  `remainingMs`: failed
- `ClockCapsule.test.tsx` › "final from 10 s left, not at 10.001 s…" — `<= FINAL_MS` → `<`: failed; the pulse class
  without `motion-safe:`: failed
- `ClockCapsule.test.tsx` › "clocks share the one 250 ms ticker" — offline read `useNow(1000)`: failed (2 timers)
- `ClockCapsule.test.tsx` › "paused stands still…" — paused routed to the ticking clock: failed
- `ClockCapsule.test.tsx` › "renders a placeholder, not a huge time, from the server snapshot" — `now ?? 0`: failed
- `Phase.test.tsx` › "one segment per phase: past at 40 %…" — dropped `opacity-40`: failed; › "refuses a phase count…"
  — allowed up to 9 phases: failed
- `BidButton.test.tsx` › "every chargeable state shows its amount from santim…" — the fee dropped from the label: failed
- `BidButton.test.tsx` › "two taps before the state changes call onBid once" / "after the answer, a tap is a new
  action — but not the second half of a double tap" — removed the latch: both failed
- `BidButton.test.tsx` › "sending: aria-busy, locked, keeps focus…" — no `aria-busy`: failed; a `key` per state (the
  `<button>` remounts): failed (focus lost)
- `BidButton.test.tsx` › "leading: … locked, focusable, no ETB" — leading not `aria-disabled`: failed
- `StatusLine.test.tsx` › "outbid is announced once, assertively; nothing else is" — the region always filled: failed
- `StatusLine.test.tsx` › "topup and daily read their amounts from santim…" — balance read from the fee prop: failed
- `StatusLine.test.tsx` › "offline text is text-2…" — neutral text in the offline grey: failed
- `SpendBar.test.tsx` › "the today line: hidden at 79 %, amber at 80 %, red at 100 %" — `>` for 80 %: failed; `>`
  for 100 %: failed
- `SpendBar.test.tsx` › "amber bar at max, not a santim before" — `>` for the max: failed
- `phone-mask.test.ts` › "anything that isn't masked is null…" — dropped the digit count: failed
- `FeedRow.test.tsx` › "a mask that isn't masked is hidden, never shown" (+ "the initial, the handle, the API's
  mask…") — the row used `phoneMask` without the guard: failed
- `FeedRow.test.tsx` › LeaderRow › "a mask that isn't masked is hidden…" — LeaderRow without the guard: failed
- `FeedRow.test.tsx` › "the server offset is applied…" — `agoParts` with offset 0: failed
- `FeedRow.test.tsx` › "rows share one 1 s ticker" — the age on `useNow(250)`: failed
- `haptics.test.ts` › "one short pulse when a bid is placed, two when outbid" — one pulse for outbid: failed
- `e2e/stories.spec.ts` › "Clock pulse with prefers-reduced-motion: reduce" — the pulse class without `motion-safe:`
  (Storybook rebuilt): failed (`animation-name` `clock-pulse`, expected `none`)
- `Button.test.tsx` (all 9, unchanged) stayed green after the latch moved into `useTapLatch` (regression guard).

Review fixes (each test failed without its fix, passed with it):

- L1 `ClockCapsule.test.tsx` › "paused with no pause time…" — without the `null` branch (a "now" in place of the
  pause): failed; L5 › "live → paused → live on one clock…" — paused routed to the ticking clock: failed (with "paused
  stands still")
- A1 `StatusLine.test.tsx` › "a new leader while you're still outbid isn't announced again" / "outbid → offline →
  outbid…" / "mounted already outbid…" / "becoming outbid is announced once…" — the old rule (region = text while
  outbid): all four failed
- D2 `StatusLine.test.tsx` (4 tests) and `SpendBar.test.tsx` (4 tests) — amounts without `noBreak`: failed
- M1/A3 `StatusLine.test.tsx` › "topup and daily…" (`maxBids={1}` → "your 1 bid") — the English `one` branch removed:
  failed; `FeedRow.test.tsx` › LeaderRow › "the first bid reads 1 bid, not 1 bids" — a fixed count: failed;
  `BidButton.test.tsx` › "all used counts the drop's own ladder… one bid is singular" (written with the fix)
- M2 `SpendBar.test.tsx` › "amber when no bids are left, even under the max" — `done = atMax` only: failed
- Q1 `BidButton.test.tsx` › "a latch cut short by hiding (React Activity)…" — the latch not reset in the cleanup:
  failed
- P2/Q4 `FeedRow.render.test.tsx` › "a new bid above it doesn't re-render a row…" — `FeedRow` not memoised: failed;
  › "a tick re-renders only the age, not the row" — `useNow(1000)` read in the row: failed
- SEC1 `phone-mask.test.ts` › "anything that isn't masked…" (Ethiopic, superscript) — `\p{Nd}`: failed; SEC2 › "the
  digits must be where a mask keeps them…" — any position: failed
- D1 `FeedRow.test.tsx` › LeaderRow › "two lines of text and no phone line…" (written with the fix; the screenshot
  shows the row at 64 px)
- Not test-driven (visual or type-only): D6 lock icon (screenshot), D7 phase sample times (screenshot), Q2 exhaustive
  switch (typecheck), Q7 `phaseIndex` only on `live` (typecheck), Q8 exported prop types, Q9 doc, Q10 story re-arm,
  P1 cached `Intl.NumberFormat`, P3 memoised clock face.

## Screens

84 screenshots (42 stories × am/en) at 360 × 800, `e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png`,
looked at in contact sheets against design-spec §3/§5 (no frames exported); the touched ones re-taken after the review
fixes.

| Frame | Component › states | am | en | Matches? |
| --- | --- | --- | --- | --- |
| DesignSystem2 | ClockCapsule › live, phases, final, offline, paused, paused-no-time, ended | ✓ | ✓ | yes — indigo pill, phase-coloured ring, white tabular digits; red final; grey offline/paused/ended; `–:––` with no pause time; phase samples 4:12 / 2:40 / 0:52 / 0:24. The final's pale-pink ring barely shows on the white bar (Deviations) |
| DesignSystem2 | PhaseBar › warm-up, heating, hot, final, offline | ✓ | ✓ | yes — current wider, past faded, next empty; offline all grey |
| DesignSystem2 | PhaseBadge › all | ✓ | ✓ | yes — "Hot · 1:00" / "ሞቃት · 1:00" with the phase dot |
| DesignSystem2 | BidButton › ready, back, sending, leading, topup, topup-paused, all-used, daily, off, ended, practice | ✓ | ✓ | yes — "Bid · ETB 2", "Bid back · ETB 10", "Top up ETB 100 to bid"; green outline leading; grey locked states with lock/refresh icons (paused top-up now a lock); one line each in Amharic |
| DesignSystem2 | StatusLine › not-yet, practice, leading, outbid, topup, all-used, daily, ended, offline | ✓ | ✓ | yes — amber outbid pill, green leading pill; Amharic top-up wraps as "… ቀጣዩ ቢድ / ETB 10" (the amount no longer splits) |
| DesignSystem2 | SpendBar › start, midway, maxed, near-limit, at-limit | ✓ | ✓ | yes — "Spent ETB 28 / ETB 168" (the max with "ETB": Deviations); amber bar at max; amber / red today line |
| DesignSystem2 | FeedRow › feed, bots | ✓ | ✓ | yes — `#seq · age` on the handle's line so "number hidden" fits one line; rows 48 px en / 52 px am (Deviations) |
| DesignSystem2 | LeaderRow › other, you | ✓ | ✓ | yes after review D1 — two text lines, 64 px in both languages; "214 bids"; green when you |

## Self-review

- **Server is right:** every look comes from props; `leading`, the green leader row and the outbid line only from the
  caller (the server); the button stays `sending` until the caller changes it; no optimistic text in the kit.
- **Money:** santim props → `useFormatEtb()` at render; no `/ 100`, `toFixed`, `parseFloat` or fee/max literal in
  `packages/ui` (grep); thresholds `today × 5 ≥ limit × 4`, `today ≥ limit`, `spent ≥ max`; the bar width is the one
  display ratio; max spend is the API's.
- **Clock:** core-ts `remainingMs`, `formatCountdown`, new `agoParts`; no `setInterval` outside `useNow`; no
  `Date.now()` in core-ts; paused freezes at the pause's server time; `null` before hydration.
- **Idempotency:** none in the kit (presentational); the latch stops a double tap becoming a second action (a second
  key); F06 creates the key at the tap.
- **New values:** `feeSantim` only on ready/back; `amountSantim` only on topup; `maxBids` on the all-used button and
  status; `balanceSantim` / `nextFeeSantim` in the topup status — each asserted by an exact-string test.
- **Async tests:** fake timers; every assertion after `act(advanceTimersByTime)` on the value it checks.
- **Static export:** no app code changed; `useNow` is `null` in the exported HTML.
- **Boundaries and privacy:** `packages/practice` untouched; masks only from the API through `shownMask`, otherwise
  `live.verified`.
- **Copy:** every string via `packages/i18n` (am + en); no banned word (grep); no `TODO(am)` added.
- **Screens:** every state has am and en screenshots (above).
- **Docs:** plan.md Files and AC→tests updated to the code (stories file names, feed layout, the e2e scope).

## Review findings

Panel (round 1): spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer, security-reviewer, design-match,
a11y-i18n, perf-budget (contract-keeper not run: no API, MSW or live types in the diff). Verdicts: 5 PASS; live-clock
FAIL (L1), a11y-i18n FAIL (A1), design-match FAIL (D1, D2). Fixes in `a7bb673`; each MAJOR has a test that fails
without it (Tests proven). No BLOCKER, so no re-review.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| L1 | live-clock | MAJOR | A PAUSED snapshot has no pause time (CR 005), so `paused` had no correct input: a wrong frozen value or `0:00` "ended" | fixed in a7bb673: `pausedAt: string \| null`, null → no digits, grey, no ticker; F06 note |
| A1 | a11y-i18n (+ quality note) | MAJOR | The assertive region re-spoke "outbid by …" on every new leader, and on outbid → offline → outbid | fixed in a7bb673: announce only on becoming outbid (last non-offline status), clear after 3 s, the line never `aria-hidden` |
| D1 | design-match | MAJOR | LeaderRow 76–100 px, not 64 (three text lines) | fixed in a7bb673: no phone line (§3 gives none; the leader's bid is the newest feed row with its mask); also makes SEC4 moot |
| D2 | design-match | MAJOR | Amharic C9a split "ETB" / "10" across lines | fixed in a7bb673: `noBreak()` on amounts in StatusLine and SpendBar; a repo-wide no-break in `useFormatEtb` is a follow-up |
| M1 / A3 | money, a11y-i18n | MINOR | `{count}` copy said "1 bids"; LeaderRow "1" over "bids" | fixed: `{count, plural, …}` (en `one`, am `other`), `live.bidsLabel` too |
| A4 | a11y-i18n | MINOR | am `allUsedBtn` used nominative ሁሉም | fixed: ሁሉንም (for the copywriter) |
| M2 | money | MINOR | Bar not amber when every bid is used under the max (free bid) | fixed: amber with no bids left |
| M3 | money | MINOR | `feeSantim={0}` would read "Bid · ETB 0" | follow-up: F06 note (typed free-bid state once the copy exists) |
| M4 / D6 | money, design-match | MINOR | Paused top-up kept "+" and an imperative label | icon fixed (lock); the label (approved) → F06 note |
| SEC1 | security | MINOR | Ethiopic/superscript numerals not counted | fixed: `\p{N}` |
| SEC2 | security | MINOR | Digits counted anywhere: a mask keeping 6 national digits passed | fixed: at most 3 numerals after the country code |
| SEC3 | security | MINOR | `topup` has no busy look; a second tap after 500 ms could start a second top-up | rejected for the kit: the C9a tap opens the top-up sheet (F06 spec, F07), whose pay button locks while pending; F06 note if the tap ever pays directly |
| SEC4 | security | MINOR | F06 note paired the `bid` event's mask with `leaderHandle` unchecked | moot: LeaderRow has no phone line (D1); note rewritten |
| L2 | live-clock | MINOR | `sending` vs other states while a POST is in flight | follow-up: F06 note ("`sending` wins…") |
| L3 | live-clock | MINOR | A `.5` offset throws in core-ts | fixed: prop docs say whole ms; F06 note (`useLiveDrop` rounds) |
| L4 | live-clock (+ quality, spec notes) | MINOR | > 4 phases throws in the pinned bar | follow-up: F06 note (error boundary); contract follow-up `phases` `maxItems: 4` |
| L5 | live-clock | MINOR | No live → paused → live / final → live test | fixed: two rerender tests |
| Q1 | quality | MINOR | Latch stuck after `<Activity>` hide inside 500 ms | fixed: reset in the cleanup + test |
| Q2 | quality | MINOR | BidButton switch not exhaustive | fixed: `never` default |
| Q3 | quality | MINOR | `onBid` not-called assertion in the locked loop couldn't fail | fixed: removed (the lock is tested at the latch level) |
| Q4 | quality | MINOR | No render-scope test for the feed row | fixed: `FeedRow.render.test.tsx` |
| Q5 | quality | MINOR | `you`/`bot` flags allowed impossible rows | fixed: `kind: "bidder" \| "bot"` |
| Q6 | quality | MINOR | Two independent optionals for the today line | fixed: `today={{ spentSantim, limitSantim }}` |
| Q7 | quality | MINOR | `phaseIndex` required (and asserted) where no ring is drawn | fixed: only on `live` |
| Q8 | quality | MINOR | Some prop types not exported | fixed |
| Q9 | quality | MINOR | `useNow` doc said every running time reads 250 ms | fixed: 250 ms clocks, 1 s ages |
| Q10 | quality | MINOR | Live story turned final after ~42 s | fixed: live stories re-arm before the final 10 s |
| P1 | perf | MINOR | New `Intl.NumberFormat` per render | fixed: memoised per locale |
| P2 | perf | MINOR | Feed rows not memoised | fixed: `memo(FeedRow)` + test; F06 note (key by `seq`) |
| P3 | perf | MINOR | Clock face re-rendered on identical ticks | fixed: memoised `Face` |
| D3 | design-match | MINOR | Feed rows 48/52 px, not 46 | recorded under Deviations |
| D4 | design-match | MINOR | Long handle + "(you)" + age could squeeze the handle line in am | follow-up: check with real handles in F06 (the handle truncates, nothing overflows) |
| D5 | design-match | MINOR | Pink ring barely visible | approved at the gate (Q3); Deviations + F06 note |
| D7 | design-match | MINOR | Phases story showed 2:01 in Final | fixed: 4:12 / 2:40 / 0:52 / 0:24 |
| A2 | a11y-i18n | MINOR | TalkBack silent while sending | follow-up: F06 note (the toasts are the audible result) |
| A5 | a11y-i18n | MINOR | Phase bar/badge sr text lacks "phase", "of 4", what 1:00 is | follow-up: new copy for the copywriter |
| A6 | a11y-i18n | MINOR | "ETB 28 slash ETB 168" read aloud | follow-up: a worded key ("of") for the copywriter |
| A7 | a11y-i18n | MINOR | Bid count formatted outside `packages/i18n` | follow-up: a `useFormatNumber` in `packages/i18n` |
| S1 | spec | MINOR | plan.md AC→tests named a missing `LeaderRow.test.tsx`, paraphrased names | fixed: real file and test names |
| S2 | spec | MINOR | F03 status not yet set | Phase 4: F03 → done with F03b |

Notes (no decision needed): the 500 ms latch also drops a deliberate "Bid back" after a sub-500 ms `409` (the safe
side, live-clock); the 1 s and 250 ms tickers aren't phase-aligned (accepted at the gate); F03b's own size share is
≈ +0.55 kB (perf, against main's estimated 232.2 kB); `handle` has no pattern in the contract, so the server must keep
numbers out of handles (security); "በMeron_19" / "ከETB 300" run Amharic prefixes into Latin text (copywriter);
`live.finalTopupPaused` is still `TODO(am)` and F06 renders it.

## What changed

- **Clock and phases** (`clock-capsule/`, `phase/`): `ClockCapsule` shows the server's time left from core-ts on the
  one shared 250 ms ticker — live with the phase ring, final ≤ 10 s red and pulsing (not under reduced motion), grey
  offline / paused / ended, no digits when a pause time is unknown or before hydration; `PhaseBar` and `PhaseBadge`.
- **Bid button** (`bid-button/`, `button/use-tap-latch.ts`): 10 states with the price on `ready` / `back` / `topup`,
  `aria-busy` while sending, one action per tap through the latch now shared with `Button`.
- **Where you stand** (`status-line/`, `spend-bar/`): `StatusLine` (announces only becoming outbid) and `SpendBar`
  (integer thresholds, amber at the max or with no bids left); amounts never split from their "ETB".
- **Feed** (`feed-row/`, `phone-mask.ts`): memoised `FeedRow` (bidder or bot, age on a shared 1 s ticker) and a 64 px
  `LeaderRow`; other users' numbers only as the API's mask, behind a guard that hides anything not masked.
- **Shared**: `useNow` is `null` in the exported HTML (G6 adjusted); core-ts `agoParts`; `haptic()`; three icons; the
  `clock-pulse` animation; 6 new and 4 pluralised copy keys (Amharic drafts listed for the copywriter); F06's spec
  notes on wiring the kit.

## Deviations from the design

Chosen without the DesignSystem boards (approved approach, F03 C1; plan gate Q3) — `design-match` re-checks once
exported:

- **Final ring** = `--c-danger-bg` `#FDECEC` (approved). Seen in the screenshots: on the white bar it is nearly
  invisible; a stronger pink would need a new token (F06 spec note).
- **Disabled bid states** = F03a's disabled Button (`--c-line` fill, `--c-text-2` text); **grey capsule** =
  `--c-offline` fill, white digits (3.3:1, passes for 56 px bold).
- **Live ring** 3 px; capsule a pill, min 196 × 76; digits 56 px (`text-clock`). Pulse: 1 → 1.06 → 1 over 1 s, not
  phase-locked to the digit change.
- **Clock at 0** turns grey (the clock has run out; C8's grey `0:00`), before the server's answer.
- **Paused** looks grey (stood still) — the design has no paused capsule.
- **"Spent ETB 28 / ETB 168"**: the max carries "ETB" (one formatter for every amount); the design writes "/ 168".
- **Phase bar** 6 px, 4 px gaps, rounded; **phase badge** a surface pill, 8 px dot.
- **Feed row**: `#seq` and the age on the handle's line, the phone line below at full width; the "(you)" row in
  `--c-practice-bg`; rows 48 px (en) / 52 px (am, the 13/20 type rule 8 needs), not 46 — F06 plans the scroll area for
  it. **Leader row**: no phone line (design-spec §3 lists none; it kept the row at 64 px), "Leading now" + handle.
- **Paused top-up**: grey with a lock icon and the approved "Top up to bid" label; F06 shows why beside it.
- **Paused with no pause time**: `–:––`, grey (a PAUSED snapshot has no pause time until contract request 005).
- **Status line**: tinted pills for outbid/leading, no fill for neutral/offline; `text-body` bold.
- **Haptics**: 30 ms; outbid 30–80–30 ms (no durations in the design).
- **Icons** `ArrowUpIcon`, `RefreshIcon`, `PlusIcon` drawn like F03a's.

## Contract requests

None new. Contract request 005 (pause time, already open) is what lets a paused clock show its digits after a
reconnect. Possible follow-up: `phases` `maxItems: 4` — the design names four phases; the contract doesn't bound them.

## Gaps

- No frames exported: every visual value above is unverified against the boards.
- Flaky, not F03b's: the first `pnpm check` run failed `apps/miniapp/src/lib/session-gate.test.tsx` › "moves focus to
  the error's heading when it appears, and back to it when a retry fails" (focus asserted right after `aria-busy`
  turns false); it passed alone 3× and on the next full run. No F03b file is imported by it.
- TalkBack itself not run: the assertive outbid region and `aria-busy` are checked in jsdom and axe in Chromium.
- `navigator.vibrate` on a real telebirr WebView not tried (stubbed in tests).

## Follow-ups

- **F06** (spec notes written): the tap-at-0 fresh `Date.now()` check; `sending` wins until the answer; set `sending`
  on the tap; PAUSED snapshot → `pausedAt={null}`; whole-ms offset; key feed rows by `seq`; an error boundary around
  the bar and feed; a free-bid label (M3) and what "max" means after a free bid; the paused top-up's label (M4); a
  "syncing" state after a snapshot; the toasts as the audible result (A2); `LIMIT_REACHED_MONTHLY`; the C9a default
  amount; check long handles + "(you)" in the feed (D4).
- **Copy** (native copywriter): the F03b drafts in `packages/i18n/README.md`; worded sr text for the phase bar/badge
  (A5) and "ETB 28 of ETB 168" (A6); "በMeron_19" / "ከETB 300" prefixes before Latin text.
- **i18n**: no-break space between "ETB" and the number in `useFormatEtb` for every caller (D2 is fixed locally), and a
  `useFormatNumber` (A7).
- **Design**: the final ring's pink and the disabled greys once DesignSystem/DesignSystem2 are exported.
- **Contract** (drop-backend): `phases` `maxItems: 4` if they agree; CR 005 (pause time) unblocks the paused digits.
- **Contracts sync** 0.2.0 → 0.3.0 (its own PR, left at Phase 0).
