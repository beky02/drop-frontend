# F03b — report

## Review brief

- **What changed** (`packages/ui`, presentational, every state a story in am + en): `ClockCapsule` (core-ts
  `remainingMs` + `formatCountdown` on the shared `useNow(250)`, server offset, paused/offline/ended, final ≤ 10 s with a
  reduced-motion-safe pulse); `PhaseBar` / `PhaseBadge` (`phase/`); `BidButton` (10 states, price on `ready` / `back` /
  `topup`, one action per tap via the latch moved into `button/use-tap-latch.ts`); `StatusLine` (only outbid announced,
  assertively); `SpendBar` (integer thresholds); `FeedRow` / `LeaderRow` + `phone-mask.ts` (the API's mask only if it
  looks masked); `haptics.ts`. Shared: `useNow` → `number | null` (G6 adjusted), core-ts `agoParts`, three icons, the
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
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static-export source | PASS — 30/30 turbo tasks; `@drop/ui` 27 files / 369 tests, `@drop/core-ts` 140, miniapp 69, scripts 93 | `pnpm check` |
| static export build (live) | PASS — one HTML per route, no MSW in `out/` | `pnpm run build` |
| size budget | PASS — **232.79–233.00 kB** per route, **236.10 kB** `/welcome`, of 300 kB | `pnpm size` |
| e2e live / static / dev | PASS — 14 / 84 / 2 (dev reused the running `pnpm dev`, which answered 200) | `playwright test --project=live/static/dev` |
| stories (axe, 48 px, Amharic, 360 px; Sheet, chips, banner, G1, tabs, nav, **clock pulse**) | PASS — 200 (82 new story runs + 2 pulse checks) | `E2E_STORIES=1 playwright test --project=stories` |

`pnpm verify` → exit 0 on the first run; no test passed only on retry. Size for the next perf review: **232.79–233.00
kB** per route, **236.10 kB** `/welcome` (F02c's report: 231.54–231.75 / 234.94 → +1.2 kB; main's own figure after
the F02c/F03c merges wasn't measured). No app imports the kit yet: the growth is CSS — Tailwind scans
`packages/ui/src`, so the new utilities (rings, `clock-pulse`, sizes) ship — and the 9 copy keys in both catalogues.
The earlier `pnpm check` flake is under Gaps.

## Acceptance criteria

(filled after the gate)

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

## Screens

82 screenshots (41 stories × am/en) at 360 × 800, `e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png`,
looked at in contact sheets against design-spec §3/§5 (no frames exported).

| Frame | Component › states | am | en | Matches? |
| --- | --- | --- | --- | --- |
| DesignSystem2 | ClockCapsule › live, phases, final, offline, paused, ended | ✓ | ✓ | yes — indigo pill, phase-coloured ring, white tabular digits; red final; grey offline/paused/ended. The final's pale-pink ring barely shows on the white bar (Deviations) |
| DesignSystem2 | PhaseBar › warm-up, heating, hot, final, offline | ✓ | ✓ | yes — current wider, past faded, next empty; offline all grey |
| DesignSystem2 | PhaseBadge › all | ✓ | ✓ | yes — "Hot · 1:00" / "ሞቃት · 1:00" with the phase dot |
| DesignSystem2 | BidButton › ready, back, sending, leading, topup, topup-paused, all-used, daily, off, ended, practice | ✓ | ✓ | yes — "Bid · ETB 2", "Bid back · ETB 10", "Top up ETB 100 to bid"; green outline leading; grey locked states with lock/refresh icons; one line each in Amharic |
| DesignSystem2 | StatusLine › not-yet, practice, leading, outbid, topup, all-used, daily, ended, offline | ✓ | ✓ | yes — amber outbid pill with arrow, green leading pill; neutral lines wrap to two lines in Amharic cleanly |
| DesignSystem2 | SpendBar › start, midway, maxed, near-limit, at-limit | ✓ | ✓ | yes — "Spent ETB 28 / ETB 168" (the max with "ETB": Deviations); amber bar at max; amber / red today line |
| DesignSystem2 | FeedRow › feed, bots | ✓ | ✓ | yes after a Phase 2 fix — `#seq · age` moved to the handle's line so "number hidden" fits one line (it wrapped to three in Amharic); rows ≈ 46–48 px |
| DesignSystem2 | LeaderRow › other, you | ✓ | ✓ | yes — green when you; the Amharic "number hidden" wraps to two lines (row grows past 64 px) |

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

(after the panel)

## What changed

(Phase 4)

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
- **Feed row**: `#seq` and the age on the handle's line, the phone line below at full width (one or two lines); the
  "(you)" row in `--c-practice-bg`. **Leader row** shows the mask under the handle and grows past 64 px when it wraps.
- **Status line**: tinted pills for outbid/leading, no fill for neutral/offline; `text-body` bold.
- **Haptics**: 30 ms; outbid 30–80–30 ms (no durations in the design).
- **Icons** `ArrowUpIcon`, `RefreshIcon`, `PlusIcon` drawn like F03a's.

## Contract requests

None. (Possible follow-up: `phases` `maxItems: 4` — the design names four phases; the contract doesn't bound them.)

## Gaps

- No frames exported: every visual value above is unverified against the boards.
- Flaky, not F03b's: the first `pnpm check` run failed `apps/miniapp/src/lib/session-gate.test.tsx` › "moves focus to
  the error's heading when it appears, and back to it when a retry fails" (focus asserted right after `aria-busy`
  turns false); it passed alone 3× and on the next full run. No F03b file is imported by it.
- TalkBack itself not run: the assertive outbid region and `aria-busy` are checked in jsdom and axe in Chromium.
- `navigator.vibrate` on a real telebirr WebView not tried (stubbed in tests).

## Follow-ups

(Phase 4)
