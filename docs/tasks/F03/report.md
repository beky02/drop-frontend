# F03 — report (F03a on `task/F03-ui-kit`)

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
| typecheck, lint (boundaries), unit tests | PASS — ui 78, api 327, core-ts 132, config 44, mini-app 49, i18n 15, live 16, telebirr 15, repo scripts 92 | `pnpm check` |
| i18n key check, contract types, Prettier, static-export source | PASS (5 `TODO(am)` strings listed, unchanged from main) | `pnpm check` |
| static export build (live), size budget | PASS — **228.74–228.95 kB** of 300 kB per route | `pnpm build && pnpm size` |
| e2e live / static / dev | PASS — 14 / 74 / 2 | `playwright test --project=live|static|dev` |
| Storybook build + stories (axe, 48 px, Amharic, 360 px, Sheet focus, chips one line) | PASS — 44 (20 stories × am/en + 4) | `pnpm storybook:build && E2E_STORIES=1 playwright test --project=stories` |
| story screenshots | 40 written | `pnpm screens --grep DesignSystem` |

`pnpm verify` → exit 0, nothing flaky (no retries used). **Size for the next perf review: 228.74–228.95 kB** (F02b:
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
| Banner | phase / reconnecting / practice | ✓ | ✓ | yes — orange with indigo text (wraps to 2 lines in am); grey with wifi-off; purple practice |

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

## Gaps

- **No design-system boards:** pixel match (F03 #1 "screenshots match the boards") is checked against design-spec only;
  the values above are guesses until the boards are exported — then `design-match` re-checks and a follow-up corrects
  tokens.
- **Fonts:** screenshots use Inter (fontsource) and the Mac's Ethiopic font; Android renders Noto Sans Ethiopic (ADR-F07).
- **`::backdrop` tokens on old WebViews** (Chromium < 122) are covered by declaring the tokens on `::backdrop` too,
  but not tested on such a WebView (F12's device run).
- **jsdom stubs:** `<dialog>` and `matchMedia` are stubbed for Vitest; the real dialog behaviour is checked in Chromium only.
