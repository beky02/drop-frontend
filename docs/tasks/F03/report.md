# F03 — report (F03a on `task/F03-ui-kit`) — F03a done; F03b and F03c next

**F03 done (21 Nov 2026):** all three sub-tasks are verified — F03a (this report), F03c
(`docs/tasks/F03c/report.md`) and F03b (`docs/tasks/F03b/report.md`, the live-room kit). F03a's L2 and P2 follow-ups
were settled at F03b's plan gate (`useNow` is `null` in the exported HTML; feed ages on a 1 s ticker).

## Review brief

F03a (split from F03 at the plan gate) — `git diff main...HEAD`, ~2,250 code lines, about half tests and stories.
- **Tokens/theme:** `packages/ui/tokens.css` (design-spec §2 names, 1:1) → `styles.css` `@theme` with Tailwind's
  default palette removed; type with Amharic 13/20 for small/timestamps (rule 8); `src/tokens.test.ts` diffs §2.
- **Primitives** (`packages/ui/src/*`): `Button` (busy/disabled via `aria-disabled`, double-tap latch), chips
  (santim → `useFormatEtb`), `Switch` (shows the saved value), `Sheet` (native `<dialog>`, opens on its title, not
  dismissible while the primary is busy), `Toast`/`ToastSlot`, `Banner`, `useNow` (one shared interval), icons.
- **Harness:** Storybook am/en toolbar; `e2e/stories.spec.ts` (axe, 48 px, Amharic, 360 px, Sheet focus) and
  `e2e/story-screens.spec.ts` on the built Storybook; `src/stories.test.tsx` state coverage; `pnpm verify`/`screens`.
- **Outside ui:** two app files' slate classes → tokens (`RoutePlaceholder`, `session-gate`, classes only);
  `home.balanceChip` (am draft); new dev deps (Testing Library, user-event, jsdom, `@fontsource-variable/inter`).
- **Risk:** the money guards in `Button`/`Sheet` (latch, busy), `useNow` correctness, contrast choices made without boards.
- **User's decisions:** split into F03a/b/c with downstream `depends_on` narrowed; build against design-spec without
  boards, listing chosen values (Deviations); design-spec §2's status colours over TDD §9.
- **Not done:** F03b/F03c components; no app screen uses the kit yet; no boards to compare pixels with.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests | PASS — ui 92, api 327, core-ts 132, config 44, mini-app 49, i18n 15, live 16, telebirr 15, repo scripts 92 | `pnpm check` |
| i18n key check, contract types, Prettier, static-export source | PASS (5 `TODO(am)` strings listed, unchanged from main) | `pnpm check` |
| static export build (live), size budget | PASS — **228.73–228.94 kB** of 300 kB per route | `pnpm build && pnpm size` |
| e2e live / static / dev | PASS — 14 / 74 / 2 | `playwright test --project=live|static|dev` |
| Storybook build + stories (axe, 48 px, Amharic, 360 px, Sheet focus, chips one line, reduced motion) | PASS — 46 (20 stories × am/en + 6) | `pnpm storybook:build && E2E_STORIES=1 playwright test --project=stories` |
| screenshots | 72 written (40 DesignSystem + 32 app, incl. the session screens after the token classes) | `pnpm screens` |

Final run after review round 1 (commit e36dc74): `pnpm verify` → exit 0, nothing flaky (no retries used); `pnpm screens`
→ exit 0. **Size for the next perf review: 228.73–228.94 kB** (F02b:
226.76–226.97, +2 kB): all CSS — `styles.css` scans `packages/ui/src` (F01a), so the kit's utilities ship in the apps'
stylesheet (4.8 kB gzipped) even before a screen uses a component. No component JS reaches an app yet.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F03a #1 tokens = design-spec §2; theme has only token colours | PASS | `tokens.test.ts` (5 tests) — §2 table parsed, 24 tokens; `--color-*: initial`; every `--color-*` is `var(--c-…)` |
| F03a #2 every state has a story, am + en, screenshots | PASS (pixel match vs boards: gap) | `stories.test.tsx` coverage + 40 renders; 40 screenshots (Screens below) |
| F03a #3 axe zero violations, every story, am + en | PASS | `e2e/stories.spec.ts` step "no axe violations" × 40 |
| F03a #4 targets ≥ 48 px; Amharic ≥ 13 px, line-height ≥ 1.5 | PASS | same tests, steps "touch targets…", "Amharic text…", "nothing is wider than…"; "Amount chips keep each amount on one line" × 2 |
| F03a #5 behaviours | PASS | `Button.test.tsx` (6), `Sheet.test.tsx` (6), `Switch.test.tsx` (3), `Chip.test.tsx` (5), `Toast.test.tsx` (2), `Banner.test.tsx` (4), `use-now.test.tsx` (4), `use-reduced-motion.test.tsx` (1); "Sheet keeps focus off the page…" × 2 in Chromium |

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `tokens.test.ts` › every design-spec §2 token is in tokens.css with its value | `--c-mint` set to `#22ddb1` → "expected '#22ddb1' to be '#22ddb0'" |
| `tokens.test.ts` › the theme has no colour but the tokens | removed `--color-*: initial` and mapped `--color-tag` to a raw hex → fails on the missing reset |
| `use-now.test.tsx` › subscribers share one interval and it stops with the last | started an interval per subscriber → "called 2 times"; never cleared → "clearInterval … 0 times" |
| `use-reduced-motion.test.tsx` › follows prefers-reduced-motion, including a change while mounted | stopped listening for `change` → "Unable to find … reduce" |
| `Button.test.tsx` › two taps before the caller turns busy charge once | removed the latch check → "called 2 times" |
| `Button.test.tsx` › busy: aria-busy, keeps focus, a second tap does nothing | let a busy button call `onClick` (latch only) → 2 calls; native `disabled` instead of `aria-disabled` → focus lost |
| `Button.test.tsx` › taps work again as soon as the server has answered | stopped releasing the latch when `busy` changes → second tap ignored |
| `Chip.test.tsx` › BalanceChip reads Balance ETB 85 from santim | formatted `balanceSantim / 100` → "ETB 0.85" |
| `Chip.test.tsx` › AmountChips: one pressed, amounts as ETB, a tap picks another | pressed every chip once a value is set → `aria-pressed` all true |
| `Switch.test.tsx` › saving keeps the current value, is busy and ignores taps | removed the busy guard → `onChange` called while saving |
| `Sheet.test.tsx` › it can't be dismissed while the primary is busy | Escape closes regardless of busy → `onClose` called |
| `Sheet.test.tsx` › Escape and the scrim close it | any tap on the dialog closes → a tap inside the sheet closed it |
| `Sheet.test.tsx` › follows `open` … gives focus back to the opener | removed the focus restore → **stayed green** (fireEvent never moved focus); rewrote it to focus the sheet's button first, then it failed as it should |
| `Sheet.test.tsx` › a browser close while busy … reopens it | removed the reopen → dialog stays closed |
| `Sheet.test.tsx` › opens with focus on its title, not on the paid action | written first; failed until the title is focused after `showModal()` |
| `Toast.test.tsx` › toasts render inside a polite live region that is always mounted | dropped `role`/`aria-live` from the slot → no `status` region |
| `Banner.test.tsx` › phase banner times out after 3 s, once, even if the parent re-renders | timer keyed on the callback → restarted, fired late |
| `Banner.test.tsx` › slides down, but not under reduced motion | always added the animation class → present under reduced motion |
| `stories.test.tsx` › every state in the coverage table has a story | renamed the Switch `Saving` story → "expected [Off, On, Pending] … Saving" |
| `e2e/stories.spec.ts` › no axe violations | toast body in `text-text-2` on the dark toast → `color-contrast` on both toasts, am + en |
| `e2e/stories.spec.ts` › touch targets are at least 48 × 48 px | balance chip button `min-h-10` → "is 103.7×40" |
| `e2e/stories.spec.ts` › Amharic text is at least 13 px … | free-bids chip at 12 px → `"2 ነፃ ቢድ" is 12px` |
| `e2e/stories.spec.ts` › Sheet keeps focus off the page … | `show()` instead of `showModal()` → Tab reached the page's button ("page") |
| `e2e/stories.spec.ts` › Amount chips keep each amount on one line at 360 px | written after the screenshots showed "ETB 500" wrapping; fails with the old `px-2` and no `nowrap` (2 lines) |

| `Button.test.tsx` › as a submit button it never submits its form while busy, disabled or latched (M1) | written first (failed: "called 2 times"); later removed the `preventDefault()` line → fails again |
| `Button.test.tsx` › a fast answer inside a double tap doesn't make the second tap a new action (M2) | written first; re-added the latch release on busy change → fails |
| `Button.test.tsx` › busy with a busyLabel tells screen readers it is sending (A4) | written first; failed until the sr-only label (and its word space) existed |
| `Chip.test.tsx` › AmountChips disabled … ignores taps (M3) | written first; removed the guard → `onChange` called |
| `Chip.test.tsx` › FreeBidsChip says one free bid in the singular (A6) | written first; failed on "1 free bids" until the ICU plural |
| `Sheet.test.tsx` › unmounting an open sheet still gives focus back to the opener (A1/Q3) | written first; removed the cleanup → fails |
| `Sheet.test.tsx` › reopened after a forced close while busy, it starts on its title again (Q4) | written first; reopen with bare `showModal()` → fails |
| `Sheet.test.tsx` › if the parent keeps it open after a forced close, it shows again (Q4) | written first; removed the re-run → fails |
| `Sheet.test.tsx` › a closed sheet renders no content (Q5/P6) | written first; always render the panel → fails |
| `Toast.test.tsx` › … aria-atomic false (A2) | written first; failed on `"true"` |
| `use-now.test.tsx` › a render that was thrown away doesn't leave an old time (L1/Q2) | written first; removed the idle refresh → fails |
| `use-now.test.tsx` › pauses while the page is hidden and catches up (L3/P1) | written first; removed the catch-up tick → fails; never stop on hidden → fails |
| `use-now.test.tsx` › a clock mounted while the page is hidden waits for it to be visible | start regardless of visibility → fails (added when that break stayed green) |
| `use-now.test.tsx` › refuses an interval that isn't a positive whole number (L5) | written first; removed the guard → fails |
| `stories.test.tsx` state checks (Q7) | rendered the `Busy` sheet story without `busy` → "Sheet › Busy renders in am/en" fail |
| `e2e/stories.spec.ts` › Phase banner animation with prefers-reduced-motion: reduce (Q8) | `animate-banner-in` without `motion-safe:` → "Expected none, Received banner-in" |
**Found while proving:** the axe run once flagged the phase banner mid-fade (contrast measured at partial opacity);
`openStory` now waits for finite animations before checking. 88/88 story checks then passed twice with no retries.

## Self-review

- **Server is right:** `Switch` shows `checked` (the saved value) while saving; `Sheet` can't be dismissed while
  `primary.busy`; `Button` ignores taps while busy. No live status shown anywhere yet.
- **Money:** `BalanceChip`/`AmountChips` take santim and format with `useFormatEtb()`; no `/ 100`, `toFixed`,
  `parseFloat` in `packages/ui` (grep); no amount literal in a component (stories use labelled sample santim).
- **Clock:** `useNow` is the only interval in `packages/ui` (grep); `Banner`'s 3 s is a one-shot timeout; core-ts untouched.
- **Idempotency:** no API calls here; `Button`'s latch stops a double tap from becoming two actions (two keys).
- **New values:** `home.balanceChip` used only by `BalanceChip`; every `--c-*` token maps to a utility (tokens test).
- **Async tests:** component tests render synchronously or with fake timers; Playwright waits for `<html lang>`,
  fonts and finite animations before checking.
- **Static export:** no app route or `next.config` change; `check-static-export --source` OK.
- **Boundaries and privacy:** `packages/ui` imports `@drop/i18n` and `@drop/core-ts` only (allowed); no phone numbers.
- **Copy:** component copy via `useT` (am + en); stories use real keys; token names in the board are `lang="en"`
  identifiers; no banned words (grep).
- **Screens:** 20 states × am/en = 40 screenshots, looked at (table below).
- **Docs:** plan Files and AC → tests updated to the code (`cx.ts`, `test/render.tsx`, `.test.tsx` names, test names).

## Review findings

Panel (8, in parallel): spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer (the shared ticker),
security-reviewer (deps, session-gate classes), design-match, a11y-i18n, perf-budget. contract-keeper not run: no API,
MSW or live-type change. Verdicts: PASS × 6; money FAIL (M1), quality FAIL (Q1) — the same defect.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| M1 | money (BLOCKER); quality Q1 (MAJOR); security SEC1 (MINOR) | BLOCKER | A busy, disabled or latched `<Button type="submit">` still submitted its form (tap returned without `preventDefault`; `aria-disabled` doesn't stop activation; Enter too) — a second charge with a new key | fixed in e36dc74: blocked taps cancel the click; test "as a submit button it never submits its form…" (fails without the line). **Re-check: CONFIRMED** by money-reviewer (its probe: busy 2 → 0 submits, double tap 2 → 1, disabled 1 → 0) |
| M2 | money | MINOR | The latch released on busy → false, so a server answer inside a double tap made the second tap a new action | fixed in e36dc74: the latch lasts 500 ms from the tap; test "a fast answer inside a double tap…" |
| M3 | money | MINOR | `AmountChips` couldn't be locked while a top-up is in flight | fixed in e36dc74: `disabled` keeps the chosen amount, ignores taps; test "AmountChips disabled…" |
| Q2 / L1 | quality, live-clock | MINOR | An idle ticker left by a thrown-away render painted an arbitrarily old time for one frame | fixed in e36dc74: idle tickers refresh on read (≤ one interval old); `watch` no longer overwrites; test "a render that was thrown away…" |
| L3 / P1 | live-clock, perf | MINOR | The interval ran while the page was hidden and the time was stale on return | fixed in e36dc74: pause on hidden, catch up and restart on visible; tests "pauses while the page is hidden…", "a clock mounted while the page is hidden…" |
| L5 | live-clock | MINOR | Any interval accepted (0/NaN → a busy loop) | fixed in e36dc74: `RangeError`; test "refuses an interval…" |
| L6 | live-clock | MINOR | No tests for StrictMode, an interval change, … | fixed in e36dc74: StrictMode and interval-change tests (green before and after: guards) |
| L2 | live-clock | MINOR | Server snapshot `0` reads as a time (`489900:00:00` if a clock were prerendered) | follow-up: F03b's plan gate (null + placeholder), noted in its spec |
| L4 | live-clock | MINOR | The phase banner's 3 s restart only on remount (needs a `key` per phase) | documented in the JSDoc; F06 test noted in its spec |
| Q3 / A1 | quality, a11y | MINOR | Unmounting an open Sheet lost focus to `<body>` | fixed in e36dc74: cleanup returns focus when the node is detached; test "unmounting an open sheet…" |
| Q4 | quality | MINOR | A forced close while busy reopened without focusing the title; a parent declining `onClose` left the dialog closed while `open` | fixed in e36dc74: one `show()` (showModal + title focus); a browser close re-runs the open effect; tests "reopened after a forced close…", "if the parent keeps it open…" |
| Q5 / P6 | quality, perf | MINOR | A closed Sheet still rendered (and ran) its content | fixed in e36dc74: content only while open; test "a closed sheet renders no content…" |
| Q6 | quality | MINOR | Any Playwright run without `--project` threw on a checkout without a Storybook build | fixed in e36dc74: stories only with `E2E_STORIES`; the standalone story tests register only when their story exists (`playwright test --list` without a build: 0 story tests) |
| Q7 | quality | MINOR | Coverage checked story names only | fixed in e36dc74: a state check per state (busy, disabled, pressed, open…); proven by an un-busy `Busy` story failing |
| Q8 / P3 | quality, perf | MINOR | Reduced motion decided twice (CSS + JS just for jsdom); `matchMedia` per render | fixed in e36dc74: Banner uses `motion-safe:` only, checked in Chromium ("Phase banner animation…" × 2, fails without `motion-safe:`); `useReducedMotion` keeps one MediaQueryList. The Toast icon-colour test is kept (it guards the contrast decision) |
| Q9 | quality | MINOR | A caller's `className` colour would fight the state colours | fixed in e36dc74: documented layout-only |
| A2 | a11y | MINOR | `aria-atomic` re-read every toast in the slot | fixed in e36dc74: `aria-atomic="false"`; test asserts it |
| A3 | a11y | MINOR | The reconnecting banner's `status` region arrives with its text (often not read) | fixed in e36dc74 as documented: no own region; F06 renders it inside an always-mounted one (noted in F06's spec) |
| A4 | a11y | MINOR | Busy wasn't announced (TalkBack ignores `aria-busy`) | fixed in e36dc74: `busyLabel` (sr-only, price kept); test "busy with a busyLabel…" |
| A5 / D10 | a11y, design-match | MINOR | Tailwind's default type and radius scales still compile (`text-sm` is 14/20) | follow-up: resetting them touches admin and `not-found.tsx` (outside this task) — a small task of its own |
| A6 | a11y | MINOR | "1 free bids" | fixed in e36dc74: ICU plural (am `other` only); test "FreeBidsChip says one free bid…" |
| A7 | a11y | MINOR | Stories model a bare "→" and a string `seconds` | follow-up: F04 (A4 copy keys, noted in its spec); F06 formats `lateByMs` |
| P2 | perf | MINOR | 250 ms re-renders for a seconds display | follow-up: F03b (derived seconds or 1000 ms for feed rows, noted in its spec) |
| P4 | perf | MINOR | `:lang(am)` declared the variables on every element | fixed in e36dc74: `[lang|="am"]` / `[lang|="en"]` (also fixes English inside an Amharic page) |
| P5 | perf | MINOR | Test files fed the apps' CSS (`.container`, `.table`) | fixed in e36dc74: `@source not` tests and `src/test` |
| S1 | spec | MINOR | Parent F03 set to `verifying` while F03b/F03c are `todo` | fixed: F03 back to `in_progress` (the F02 precedent); only F03a moves on |
| S2 | spec | MINOR | user-event added but unused | fixed in e36dc74: the submit test uses it |
| S3 | spec | MINOR | plan row said setup.ts has project annotations | fixed in e36dc74 |
| S4 / D7 | spec, design-match | MINOR | Narrowing `--c-offline` to non-text not in Deviations | fixed: Deviations line below; F03b spec note |
| S5 | spec | MINOR | "disabled: … still focusable" never asserted focus | fixed in e36dc74: asserts focus |
| D1 | design-match | MINOR | Switch label touched the card edge | fixed in e36dc74: `py-3` |
| D2 | design-match | MINOR | The saving spinner reflowed the text | fixed in e36dc74: a fixed spinner slot |
| D3 | design-match | MINOR | The phase banner orphaned "sec." in English | fixed in e36dc74: `text-balance`; report line corrected |
| D4 | design-match | MINOR | The busy label shifts ~14 px when the spinner appears | rejected: an absolutely placed spinner overlaps long Amharic labels at 360 px; the shift is the price of never overlapping |
| D5 | design-match | MINOR | "ETB 500" chips leave ~4 px and would spill at a large font scale | follow-up: F07 checks the row at 1.3× and wraps 2 × 2 (noted in its spec) |
| D6 | design-match | MINOR | Token board samples had no captions | fixed in e36dc74 |
| D8 | design-match | MINOR | `text-clock` has no tabular figures | follow-up: F03b's ClockCapsule adds `tabular-nums` (README + spec note) |
| D9 | design-match | MINOR | No story for a strong summary row; the emphasis barely read | fixed in e36dc74: label bold indigo too; the Summary story shows "Most this drop can cost" |
| SEC2 | security | MINOR | `storybook dev` fetched the "what's new" feed | fixed in e36dc74: `disableWhatsNewNotifications` + `--no-version-updates` |

Notes (no decision needed): the latch is a fallback — callers set `busy` within 500 ms (`mutation.isPending` or the
tap's own state); the app CSS grows ~2–4 kB more as F03b/F03c add components; admin-only components must stay out of
`packages/ui/src` (their utilities would ship to the mini-app); the first app import of `@drop/ui` should be checked
for tree-shaking (`sideEffects`); `home.balanceChip` is an Amharic draft not flagged by `pnpm check` (listed in the
i18n README); `@drop/core-ts` is a dependency used only by the token story until F03b.

**Fix proofs** (each fails without its fix, passes with it): see the round-1 rows under Tests proven.

## Screens

Frame DesignSystem (not exported): compared with design-spec §2–§3. Files `e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png`, 360 × 800 (full page).

| Component | State | am | en | Matches design-spec? |
| --- | --- | --- | --- | --- |
| Tokens | board | ✓ | ✓ | yes — §2 colours, type scale, radii, elevation; Amharic small/micro at 13/20 |
| Button | primary | ✓ | ✓ | yes — mint, indigo text, 56 px, price in the label |
| Button | busy | ✓ | ✓ | yes — mint-busy + spinner, label kept |
| Button | dark | ✓ | ✓ | yes — indigo, white text |
| Button | text | ✓ | ✓ | yes — link colour, 52 px |
| Button | disabled | ✓ | ✓ | yes — line fill, text-2 |
| Chip | balance | ✓ | ✓ | yes — wallet icon + `ETB 85`; static 40 px and button 48 px |
| Chip | free-bids | ✓ | ✓ | yes — ticket icon + "2 free bids" |
| Chip | tag | ✓ | ✓ | yes — yellow, the one tag |
| Chip | amounts | ✓ | ✓ | yes — 50/100/200/500, 100 with the indigo 2 px border, one line each (fixed after the first screenshots) |
| Switch | off / on / saving | ✓ | ✓ | yes — label + description; saving keeps the value with a spinner |
| Sheet | summary / busy | ✓ | ✓ | yes — scrim, 24 px radius, grabber, rows card, note, primary + text; busy keeps the label with a spinner; no focus ring on the pay button (opens on the title) |
| Toast | info / success | ✓ | ✓ | yes — dark, amber info icon / green check, title + body |
| Banner | phase / reconnecting / practice | ✓ | ✓ | yes — orange with indigo text (2 balanced lines in am and en at 360 px); grey with wifi-off; purple practice |

## Deviations from the design

The DesignSystem boards aren't exported (C1, the user's choice: proceed and list). Values chosen where design-spec
§2–§3 gives a range or nothing — each to re-check when the boards arrive:
- Radii `chip` 12 · `btn` 16 · `card` 20 · `sheet` 24 (spec: buttons 14–16, cards 16–20); buttons 56 (`lg`) / 52 (`md`).
- Chip heights: 40 px when static, 48 px when tappable; free-bids chip white with a `line` border (spec names only its icon).
- Switch: on = indigo track + white knob, off = `line` track with a `text-2` border and knob (spec gives no colours).
- Reconnecting banner: `line` background, `text-3` text, `text-2` icon (spec: "grey"); phase banner text indigo
  (white on `phase-3` is 2.9:1).
- Toast icons `phase-2` (amber) and `phase-1` (green): the status colours don't read on `--c-toast`.
- Icons and the spinner are drawn here; button labels 15 px bold (`text-body`).
- Sheet opens with focus on its title (not in the spec; a money-safety and a11y choice, plan decision 6).
- Amharic `text-small` / timestamps 13/20 instead of 13/18 / 12 px (CLAUDE.md rule 8 over design-spec §2).
- `--c-offline` is used for the clock, icons and bars, not text (§2 says "offline clock/text"; 3.3:1 on white fails AA
  for body text): offline text is `text-2`. F03b's StatusLine and ClockCapsule follow it.

## Gaps

- **No design-system boards:** pixel match (F03 #1 "screenshots match the boards") is checked against design-spec only;
  the values above are guesses until the boards are exported — then `design-match` re-checks and a follow-up corrects
  tokens.
- **Fonts:** screenshots use Inter (fontsource) and the Mac's Ethiopic font; Android renders Noto Sans Ethiopic (ADR-F07).
- **`::backdrop` tokens on old WebViews** (Chromium < 122) are covered by declaring the tokens on `::backdrop` too,
  but not tested on such a WebView (F12's device run).
- **jsdom stubs:** `<dialog>` and `matchMedia` are stubbed for Vitest; the real dialog behaviour is checked in Chromium only.

## What changed

- `packages/ui/tokens.css` holds design-spec §2's tokens 1:1; `styles.css` makes them the only Tailwind colours, with
  the type scale (Amharic 13/20 for small text and timestamps), radii, elevation and reduced-motion-safe animations.
- Shared primitives with every state in Storybook: `Button` (busy/disabled without losing focus, double-tap latch,
  submit-safe), chips (santim formatted at render), `Switch` (shows the saved value), `Sheet` (native dialog, opens
  on its title, can't be dismissed while paying), `Toast`/`ToastSlot`, `Banner`, plus `useNow` — the one shared ticker,
  paused in the background — and `useReducedMotion`.
- A design-system harness: every story is checked in Chromium in am and en (axe, 48 px targets, Amharic size and
  line-height, 360 px width) by `pnpm verify`, screenshotted by `pnpm screens`, and covered state by state in Vitest.
- F03 split into F03a (done here), F03b (live-room kit) and F03c (navigation, cards, rows, G1–G7); F02c, F04, F06 and
  F11 now wait only for the sub-task they use.

## Contract requests

None (no API call in this task).

## Follow-ups

- **Export the design-system boards** into `docs/design/frames/`, then a small task: `design-match` against them and
  correct the chosen values listed under Deviations.
- **Reset Tailwind's default type and radius scales** (`--text-*`, `--radius-*: initial`) and move the four app files
  that use `text-sm`/`text-2xl`/`text-base`/`rounded-2xl` (incl. admin's sign-in placeholder and `not-found.tsx`) onto
  the design scale (A5/D10).
- F03b: `useNow` server snapshot (`null`?), seconds-derived reads for feed rows, `tabular-nums` in ClockCapsule, a fresh
  `Date.now()` on tap, `--c-offline` text rule (noted in its spec).
- F06: render the reconnecting banner inside an always-mounted live region; key the phase banner per phase (noted).
- F07: lock `AmountChips` while a top-up runs; check the chip row at 1.3× font scale (noted).
- F04: copy keys for the A4 arrow row and the "Each bid ETB 2–40" row (noted).
- Contract sync 0.1.0 → 0.1.1 as its own PR (`contracts: sync 0.1.1`), before F02c/F04.
