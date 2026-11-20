# F03 — plan

Branch `task/F03-ui-kit`. F03 is split (see **Sub-tasks**): this branch builds **F03a**; F03b and F03c get
their own branches once F03a is merged.

**Plan gate (20 Nov 2026): approved** as written — the split (F03a now; F03b, F03c after) with downstream
`depends_on` narrowed; C1: proceed against design-spec §2–§3 and list every chosen value under Deviations
(design-match re-checks once the boards are exported); C2: design-spec §2's status colours. Contract drift
(0.1.0 → 0.1.1) left for its own `contracts: sync` PR (Phase 0 answer: F03 calls no API).

## Understanding

F03 turns the design system into `packages/ui`: the design-spec §2 tokens as CSS variables behind Tailwind v4's
`@theme`, and every §3 component in every listed state, each with a Storybook story and a behaviour test, so the
screen tasks (F02c, F04, F06–F10) compose screens instead of styling them. The whole kit is ~20 components plus
the token layer and a story harness — over 4,000 lines — so it is split into three sub-tasks. **F03a** (this
branch) lays the foundation every screen needs first: tokens and type, icons, the shared `useNow` ticker, the
Storybook harness that runs axe, the 48 px target check and the Amharic text check over every story in both
languages, and the shared primitives — `Button`, `Chip`, `Switch`, `Sheet`, `Toast`, `Banner`. Components stay
presentational: props in, no data; their own fixed copy comes from `packages/i18n`, amounts arrive in santim and
are formatted with `useFormatEtb()` at render.

## Doc conflicts and decisions

**Conflicts between sources (to answer at the gate):**

- **C1 — No design-system boards.** `docs/design/frames/` isn't exported, so F03 #1 ("screenshots match the
  design-system boards") can only be checked against design-spec §2–§3. Several values the spec leaves open have to
  be chosen without the boards: the final clock's "pink ring" (F03b), the "grey" of disabled bid states (F03b), the
  reconnecting banner's grey, exact radii inside the ranges (buttons 14–16, cards 16–20), chip heights, the spinner
  and every icon's drawing. **Proposal:** proceed; list each chosen value under "Deviations" in report.md; when
  the boards are exported, `design-match` re-checks the stories and a small follow-up corrects tokens. Alternative:
  export the boards (docs/design/README.md) first and I wait.
- **C2 — Status colours.** TDD §9 lists leading `#1FB66B` on `#E3F7EC` and outbid `#F5A524`; design-spec §2 lists
  leading `#11793F` / `#E3F7EC` and outbid `#8A5A00` / `#FFF3DC`. TDD's pair fails AA for text (`#1FB66B` on
  `#E3F7EC` ≈ 2.6:1); design-spec's passes (≈ 5:1 and ≈ 5.6:1). **Proposal:** design-spec §2 (CLAUDE.md calls it
  the UI source of truth); TDD §9's phase colours are the `--c-phase-*` tokens, unchanged.

**Settled by a higher source (no question):**

- TDD §9 says `packages/ui/tokens.ts` + a Tailwind preset; ADR-F06 and CLAUDE.md (Tailwind v4, CSS-first, no
  `tailwind.config.js`) win: `packages/ui/tokens.css` + `@theme` in `styles.css`.
- **Amharic line-height (CLAUDE.md rule 8 vs design-spec §2).** Small is 13/18 (1.38) and timestamps are 12 px;
  rule 8 needs Amharic body text ≥ 13 px at line-height ≥ 1.5. Under `<html lang="am">`, `text-small` becomes 13/20
  and `text-micro` (timestamps) 13/20; English keeps 13/18 and 12/16. Rule 8 says *body* text: headings (Display
  26/34, Title 18/24) keep the design's line-heights in both languages, and the Amharic check (AC 4) applies to text
  of 16 px and below.
- **Contrast (F03 #2, zero axe violations).** Some pairs in the spec fail AA for normal text, so text never uses them:
  `--c-offline` (`#8C8BA8`, 3.3:1 on white) colours icons, the large offline clock and bars only — offline *text* is
  `--c-text-2`; the orange phase banner (`--c-phase-3`) carries indigo text (white is 2.9:1); the dark toast's icons
  use `--c-phase-2` (amber) and `--c-phase-1` (green), which read on `--c-toast` where `--c-outbid`/`--c-leading` don't.
  Mint buttons carry indigo text.

**Decisions and assumptions (F03a):**

1. **Tokens file = the spec's names.** `tokens.css` declares `:root { --c-indigo: #1B1A3A; … }` with exactly the §2
   names and values, so a designer's change is copied 1:1 (ADR-F06). `styles.css` maps them with `@theme inline`
   (`--color-indigo: var(--c-indigo)` → `bg-indigo`, `text-indigo`). Additions not in §2, each named in a comment:
   `--c-white` (sheets, cards and the bottom bar are white in the spec's words), `--c-scrim` (§3 Sheet
   `rgba(16,17,42,.6)`), the two §2 elevations as `--shadow-sheet` / `--shadow-toast`.
2. **Tailwind's default palette is removed** (`--color-*: initial`), so `bg-slate-900` produces nothing and only
   token colours exist — "never a raw hex" becomes "never an off-palette colour". The three classes the apps use
   today (`RoutePlaceholder`, `session-gate`) move to tokens.
3. **Type utilities:** `text-display` 26/34/700, `text-title` 18/24/700, `text-body` 15/24/400, `text-small` 13/18
   (am 13/20), `text-micro` 12/16 (am 13/20), `text-clock` 56 px / 800 / −1 px (used by F03b with `tabular-nums`).
   Radii: `rounded-chip` 12, `rounded-btn` 16, `rounded-card` 20, `rounded-sheet` 24. Button heights 56 (`lg`, the
   one big button) and 52 (`md`).
4. **`Button` is added** though §3 doesn't list it: Sheet's "primary + text button", the States' buttons and every
   screen's "one big button" need one shared primitive. Variants `primary` (mint, indigo text), `dark` (indigo,
   white text), `text` (link colour, no fill); `busy` (mint-busy fill, spinner, `aria-busy`); `disabled`. The label
   is the caller's (rule 7: a chargeable button's caller passes "Pay ETB 10 & join"). BidButton (F03b) has its own
   states.
5. **Not clickable = `aria-disabled`, not `disabled`.** A busy or disabled `Button` keeps focus and its accessible
   name (a native `disabled` drops focus to `<body>` mid-request) and ignores clicks itself, cancelling the click so
   a `type="submit"` never submits its form (review M1). A tap latches for 500 ms however fast the server answers,
   so a double tap is one action (review M2). `busyLabel` tells screen readers it is sending.
6. **`Sheet` is a native `<dialog>` opened with `showModal()`**: the browser keeps focus off the page (inert), handles
   `Esc` and puts it in the top layer (above the pinned bottom bar); it opens with focus on its **title**, not its
   first button (often the paid action: one Enter must not pay), and focus returns to the opener on close. The scrim is
   `::backdrop`. `Esc` and a scrim tap call `onClose` (the parent owns `open`) — **except while the primary action is
   busy**: a sheet waiting for the server can't be dismissed, so its outcome is never hidden (rule 2). jsdom has no
   `showModal`: the Vitest setup stubs it, and the real trap and `Esc` are checked in Chromium (`e2e/stories.spec.ts`).
   `SheetRows` renders the summary card as a `<dl>` of label/value pairs; values arrive formatted.
7. **Chips:** `BalanceChip({ balanceSantim })` (wallet icon, `ETB 85`, accessible name "Balance ETB 85"),
   `FreeBidsChip({ count })` (ticket icon, "2 free bids"), `TagChip()` (the one yellow "Winner takes it home" tag —
   owns its copy so the yellow can't be reused), `AmountChips({ amountsSantim, value, onChange, label })` (toggle
   buttons with `aria-pressed` in a labelled group, selected = indigo 2 px border). The amounts are the caller's
   (F07 decides where 50/100/200/500 come from); nothing in `packages/ui` holds an amount.
8. **`Switch`**: `<button role="switch" aria-checked>` labelled by its visible label (+ optional description), the
   row ≥ 48 px. A `busy` prop (a preference being saved) keeps showing the *current* value with `aria-busy` until the
   server answers — never the requested value first (rule 2).
9. **`Toast` + `ToastSlot`**: `ToastSlot` is the always-mounted `role="status"` polite live region (a region added
   with its text isn't announced; `aria-atomic="false"` so only the new toast is read), `Toast` is the dark card
   inside it: `info` (amber icon) or `success` (green check), title + optional body.
10. **`Banner`**: `phase` (orange, indigo text, slides down, `role="alert"` — TDD §9 announces phase changes
    assertively — and calls `onTimeout` after `durationMs`, default 3 000), `reconnecting` (grey `--c-line`, own copy
    `live.offBanner`; no live region of its own — one added with its text isn't read, so F06 renders it inside an
    always-mounted one), `practice` (purple `--c-practice-bg`, `--c-indigo-2` text, 40 px, own copy
    `live.practiceBanner`, no live region — it is always there). `phase` takes its text as children.
11. **Motion**: slide-in keyframes are theme animations used only behind `motion-safe:` (checked in Chromium with
    `emulateMedia`); `useReducedMotion()` (matchMedia) is exported for logic that must branch (F03b's pulse). Under
    reduced motion nothing slides or pulses.
12. **`useNow(intervalMs)`** (foundation for F03b's clock, F03b's "6 s ago" and F03c's G6 countdown): one shared
    `setInterval` per interval for every subscriber (`useSyncExternalStore`), started by the first and stopped by
    the last; paused while the page is hidden and caught up when it is visible; an idle ticker refreshes on read, so a
    first paint is never more than one interval old. Returns `Date.now()` client time; callers turn it into server
    time with core-ts `serverNowMs`.
13. **Copy**: components that own fixed copy read it with `useT()`; content (titles, rows, labels) comes in as
    props. New key: `home.balanceChip` ("Balance {amount}" / "ቀሪ ሂሳብ {amount}", reusing `wallet.balance`'s word) —
    an Amharic draft, listed for the native copywriter in `packages/i18n/README.md`. No `TODO(am)` text on screen.
14. **Storybook**: a locale toolbar (am default, en) wrapping every story in `I18nProvider locale=…`; the page is
    `--c-paper`; Inter for Storybook only from `@fontsource-variable/inter` (dev dependency, imported only by
    `.storybook/`, so the apps never ship it); `core.disableTelemetry`. Stories are titled `DesignSystem/<Component>`
    and named after the state. Story files keep CSF's `export default meta` (the one default export besides Next
    pages, as F01a's setup story did).
15. **The harness** runs on the built Storybook (`storybook build` → `packages/ui/storybook-static`, served by
    `scripts/serve-static.mjs` on :6007 when `E2E_STORIES=1`): `e2e/stories.spec.ts` (project `stories`, in `pnpm
    verify`) runs axe, the 48 px target check and the Amharic check on every story in am and en, plus the Sheet's
    focus trap and `Esc` in Chromium; `e2e/story-screens.spec.ts` (project `story-screens`, in `pnpm screens`)
    writes `e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png` at 360 × 800. `src/stories.test.tsx`
    (Vitest, in `pnpm check`) renders every story in both locales and fails if a state from the coverage table
    (design-spec §3 plus decisions 4–10) has no story.
16. `packages/ui` gets `"sideEffects": ["*.css"]` so an app bundles only the components it imports.

## Design

No API, no live socket, no idempotency keys in F03a: `packages/ui` is presentational (lint bans fetch and data
libraries there). No query keys, no error codes handled.

- **Tokens → utilities:** `tokens.css` (`:root` variables, §2 names) → `styles.css` `@theme inline` → `bg-mint`,
  `text-text-2`, `border-line`, `bg-scrim`, `shadow-sheet`, `rounded-sheet`, `text-body`, `animate-sheet-in`…
- **Components** (`packages/ui/src/<name>/`), exported from `src/index.ts`:
  `Button`, `BalanceChip`, `FreeBidsChip`, `TagChip`, `AmountChips`, `Switch`, `Sheet`, `SheetRows`, `Toast`,
  `ToastSlot`, `Banner`; hooks `useNow`, `useReducedMotion`; `icons` (Wallet, Ticket, Check, Info, WifiOff,
  Spinner — each `aria-hidden`, `currentColor`).
- **ETB amounts shown:** `BalanceChip` → `etb(balanceSantim)`; `AmountChips` → `etb(amount)` per chip. Both from
  props in santim, formatted with `useFormatEtb()` (core-ts `formatEtb`). Stories pass sample santim values.
- **i18n keys used:** `home.balanceChip` (new), `home.freeBids`, `detail.tag`, `live.offBanner`,
  `live.practiceBanner`.

## Screens and states

Frame **DesignSystem** (not exported; checked against design-spec §2–§3). Reached by the story; screenshot
`e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png`.

| Frame | Story | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| DesignSystem | Button | primary | `designsystem-button--primary` | `DesignSystem-button-primary-{am,en}` |
| DesignSystem | Button | busy | `--busy` | `DesignSystem-button-busy-{am,en}` |
| DesignSystem | Button | dark | `--dark` | `DesignSystem-button-dark-{am,en}` |
| DesignSystem | Button | text | `--text` | `DesignSystem-button-text-{am,en}` |
| DesignSystem | Button | disabled | `--disabled` | `DesignSystem-button-disabled-{am,en}` |
| DesignSystem | Chip | balance | `designsystem-chip--balance` | `DesignSystem-chip-balance-{am,en}` |
| DesignSystem | Chip | free bids | `--free-bids` | `DesignSystem-chip-free-bids-{am,en}` |
| DesignSystem | Chip | tag | `--tag` | `DesignSystem-chip-tag-{am,en}` |
| DesignSystem | Chip | amounts (100 selected) | `--amounts` | `DesignSystem-chip-amounts-{am,en}` |
| DesignSystem | Switch | off | `designsystem-switch--off` | `DesignSystem-switch-off-{am,en}` |
| DesignSystem | Switch | on | `--on` | `DesignSystem-switch-on-{am,en}` |
| DesignSystem | Switch | saving | `--saving` | `DesignSystem-switch-saving-{am,en}` |
| DesignSystem | Sheet | summary (rows, primary + text) | `designsystem-sheet--summary` | `DesignSystem-sheet-summary-{am,en}` |
| DesignSystem | Sheet | busy (primary sending) | `--busy` | `DesignSystem-sheet-busy-{am,en}` |
| DesignSystem | Toast | info | `designsystem-toast--info` | `DesignSystem-toast-info-{am,en}` |
| DesignSystem | Toast | success | `--success` | `DesignSystem-toast-success-{am,en}` |
| DesignSystem | Banner | phase | `designsystem-banner--phase` | `DesignSystem-banner-phase-{am,en}` |
| DesignSystem | Banner | reconnecting | `--reconnecting` | `DesignSystem-banner-reconnecting-{am,en}` |
| DesignSystem | Banner | practice | `--practice` | `DesignSystem-banner-practice-{am,en}` |
| DesignSystem | Tokens | colours, type, radii, elevation | `designsystem-tokens--board` | `DesignSystem-tokens-board-{am,en}` |

Story copy uses real keys (`live.sheetTitle`, `join.payBtn`, `live.toastTitle`, `live.placedTitle`…) with sample
amounts, so the screenshots show real Amharic.

## Files

| File | Why |
| --- | --- |
| `packages/ui/tokens.css` | new: the §2 tokens as `:root` variables (+ decision 1 additions) |
| `packages/ui/styles.css` | import tokens; `@theme` palette reset and mapping, type, radii, shadows, animations, am line-heights |
| `packages/ui/package.json` | deps `@drop/i18n`, `@drop/core-ts`; dev deps Testing Library, user-event, jsdom, `@fontsource-variable/inter`; `sideEffects` |
| `packages/ui/vitest.config.ts` | new: shared jsdom preset + the ui setup |
| `packages/ui/src/test/setup.ts` | new: `showModal`/`close` and `matchMedia` stubs for jsdom |
| `packages/ui/.storybook/main.ts` | telemetry off |
| `packages/ui/.storybook/preview.tsx` | replaces `preview.ts`: locale toolbar + `I18nProvider` decorator, paper page, Inter |
| `packages/ui/.storybook/storybook.css` | new: Inter Variable as `--font-inter` in Storybook only |
| `packages/ui/src/setup.stories.tsx` | delete: F01a's wiring story, replaced by the real ones |
| `packages/ui/src/index.ts` | exports |
| `packages/ui/src/icons.tsx` | new: inline SVG icons |
| `packages/ui/src/cx.ts` | new: joins the class names that are set |
| `packages/ui/src/test/render.tsx` | new: `renderIntl` — render inside `I18nProvider` for component tests |
| `packages/ui/src/hooks/use-now.ts` + `.test.tsx` | new: the shared ticker |
| `packages/ui/src/hooks/use-reduced-motion.ts` + `.test.tsx` | new: matchMedia hook |
| `packages/ui/src/button/Button.tsx` + `.stories.tsx` + `.test.tsx` | new |
| `packages/ui/src/chip/Chip.tsx` + `.stories.tsx` + `.test.tsx` | new: Balance, FreeBids, Tag, AmountChips |
| `packages/ui/src/switch/Switch.tsx` + `.stories.tsx` + `.test.tsx` | new |
| `packages/ui/src/sheet/Sheet.tsx` + `.stories.tsx` + `.test.tsx` | new: Sheet, SheetRows |
| `packages/ui/src/toast/Toast.tsx` + `.stories.tsx` + `.test.tsx` | new: Toast, ToastSlot |
| `packages/ui/src/banner/Banner.tsx` + `.stories.tsx` + `.test.tsx` | new |
| `packages/ui/src/tokens/Tokens.stories.tsx` | new: the token board (colours, type, radii, elevation) |
| `packages/ui/src/tokens.test.ts` | new: tokens.css = design-spec §2; the theme maps only tokens |
| `packages/ui/src/stories.test.tsx` | new: state coverage + every story renders in am and en |
| `packages/ui/README.md` | what's built, the utilities, the rules |
| `packages/i18n/src/messages/en.json`, `am.json` | `home.balanceChip` |
| `packages/i18n/README.md` | the new Amharic draft for the copywriter |
| `apps/miniapp/src/components/RoutePlaceholder.tsx` | `text-slate-600` → `text-text-2` (palette reset) |
| `apps/miniapp/src/lib/session-gate.tsx` | slate/white classes → tokens (palette reset); no logic change |
| `e2e/stories.ts` | new: reads `storybook-static/index.json`, story URL and screenshot name helpers |
| `e2e/stories.spec.ts` | new: axe, 48 px targets, Amharic text, 360 px width — every story, am + en; the Sheet's focus and Esc; amount chips on one line |
| `e2e/story-screens.spec.ts` | new: story screenshots at 360 × 800 |
| `playwright.config.ts` | projects `stories`, `story-screens`; the Storybook server when `E2E_STORIES=1` |
| `package.json` | `storybook:build`; `verify` and `screens` build Storybook and run the story projects |
| `turbo.json` | `docs/design/design-spec.md` as a global dependency (the tokens test reads it) |
| `pnpm-lock.yaml` | the new dev dependencies |
| `.claude/skills/frontend-patterns/SKILL.md` | "Strings, tokens, layout": the real utilities and components (asks first) |
| `docs/tasks/F03a/spec.md`, `F03b/spec.md`, `F03c/spec.md`, `docs/tasks/README.md` | the split |
| `docs/tasks/F02c/spec.md`, `F04`, `F06`, `F11` | `depends_on` narrowed to the sub-task they need (see Sub-tasks) |
| `docs/tasks/F03/plan.md`, `report.md` | this plan; the report |

## Acceptance criteria → tests

F03a's criteria (its spec) cover F03 #1–#3 for its components.

| AC | Test | How it proves it |
| --- | --- | --- |
| F03a #1 tokens | `packages/ui/src/tokens.test.ts` › "every design-spec §2 token is in tokens.css with its value" | parses the §2 table and `tokens.css`; any missing or different value fails |
| F03a #1 tokens | `tokens.test.ts` › "the theme has no colour but the tokens" | `styles.css` resets `--color-*` and every `--color-*` is `var(--c-…)` |
| F03a #2 every state | `packages/ui/src/stories.test.tsx` › "every state in the coverage table has a story" | the table lists §3/decision states per component; a missing story fails |
| F03a #2 every state | `stories.test.tsx` › "<story> renders in am / en" | composes each story with the preview decorators; a render error or a `TODO(am)` on screen fails |
| F03a #2 screenshots | `e2e/story-screens.spec.ts` → `DesignSystem-*-{am,en}.png` | looked at against design-spec §2–§3 (Screens table in report.md) |
| F03a #3 axe | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › step "no axe violations" | WCAG 2.2 A/AA tags, real Chromium (contrast included), after entrance animations finish |
| F03a #4 targets | same test › step "touch targets are at least 48 × 48 px" | every visible button, link, switch and input box ≥ 48 × 48 |
| F03a #4 Amharic | same test › step "Amharic text is at least 13 px, line-height at least 1.5 up to 16 px" (am) | every element with Ethiopic text: computed size ≥ 13; ≤ 16 px → line-height ≥ 1.5 × size |
| F03a #4 (360 px) | same test › step "nothing is wider than the 360 px screen"; › "Amount chips keep each amount on one line at 360 px in <locale>" | no element past the right edge; each chip's text on one line |
| F03a #5 Button | `Button.test.tsx` › "busy: aria-busy, keeps focus, a second tap does nothing" / "two taps before the caller turns busy charge once" / "disabled: no click, still focusable and named" | clicks twice, asserts one call; asserts focus and attributes |
| F03a #5 Sheet | `Sheet.test.tsx` › "Escape and the scrim close it" / "it can't be dismissed while the primary is busy" / "opens with focus on its title, not on the paid action" / "follows `open` … gives focus back to the opener"; `e2e/stories.spec.ts` › "Sheet keeps focus off the page, closes on Escape and returns focus to its opener in <locale>" | cancel event and backdrop click → `onClose`; busy → none; Tab never reaches the page (Chromium lets it out to the browser UI, not the page), focus returns |
| F03a #5 Switch | `Switch.test.tsx` › "role switch toggles through onChange; the value follows the prop, not the tap" / "saving keeps the current value, is busy and ignores taps" | `aria-checked` follows the prop, not the tap |
| F03a #5 Chips | `Chip.test.tsx` › "BalanceChip reads Balance ETB 85 from santim" / "AmountChips: one pressed, amounts as ETB, a tap picks another" | exact amounts from santim props |
| F03a #5 Toast | `Toast.test.tsx` › "toasts render inside a polite live region that is always mounted" | region present before the toast; `aria-atomic="false"` |
| F03a #5 Banner | `Banner.test.tsx` › "phase banner times out after 3 s, once, even if the parent re-renders" / "practice and reconnecting own their copy"; `e2e/stories.spec.ts` › "Phase banner animation with prefers-reduced-motion: no-preference / reduce" | fake timers; `animation-name` in Chromium under `emulateMedia` |
| F03a #5 useNow | `use-now.test.tsx` › "subscribers share one interval and it stops with the last" / lifecycle (hidden page, thrown-away render, StrictMode, interval change, bad interval) | fake timers, `getTimerCount`, `visibilitychange` |
| Review fixes | `Button.test.tsx` › "as a submit button it never submits its form…" / "a fast answer inside a double tap…" / "busy with a busyLabel…"; `Chip.test.tsx` › "AmountChips disabled…" / "FreeBidsChip says one free bid…"; `Sheet.test.tsx` › "unmounting an open sheet…" / "reopened after a forced close…" / "if the parent keeps it open…" / "a closed sheet renders no content…"; `stories.test.tsx` state checks | see report › Review findings |

## Risks

- **Money:** chips render santim only through `useFormatEtb()`; no amount literals in `packages/ui` (presets are the
  caller's); tests assert exact `ETB 85` / `ETB 100`. `money-reviewer` reviews (`touches_money`).
- **Live/clock:** `useNow` is the one ticker (a test counts intervals); core-ts untouched. Clock rendering is F03b.
- **Privacy/security:** no phone numbers, storage or network in F03a. New dev dependencies (Testing Library,
  user-event, jsdom, `@fontsource-variable/inter`) only; Storybook telemetry off; `storybook-static/` is git-ignored
  and never served by the apps. `security-reviewer` runs (package.json, lockfile, session-gate classes).
- **Accessibility:** native dialog for the trap; `aria-disabled` keeps focus; contrast pairs chosen to pass (axe in
  Chromium checks them); reduced motion; live regions mounted before content.
- **Bundle:** no component is used by an app yet; `sideEffects` keeps unused components out. (Predicted the CSS
  would shrink; it grew ~2 kB because `styles.css` scans `packages/ui/src`, so the kit's utilities ship before any
  screen uses them — report › Automated gate.) Last figure 226.76–226.97 kB of 300 kB (F02b); `pnpm size` records the
  new one.
- **Gate time:** `pnpm verify` gains a Storybook build (~30 s) and ~80 story checks.

## Out of scope

F03b and F03c components (below); A1's 18+ checkbox (F02c builds it on these tokens); using any component in an
app screen; visual-regression baselines (nothing to compare with until the boards are exported); Storybook's
test-runner and a11y addons (Playwright + axe already cover it, without new dependencies in the apps' path).

## Sub-tasks

F03 is ~20 components with every state, the token layer and a harness: well over ~1,500 lines. Split by what the
next tasks need, so the screen tasks can start in parallel:

| Sub-task | Scope | ACs | Depends on |
| --- | --- | --- | --- |
| [F03a](../F03a/spec.md) | tokens, type, icons, `useNow`, Storybook harness (axe, 48 px, Amharic, screenshots); `Button`, `Chip`, `Switch`, `Sheet`, `Toast`, `Banner` | F03 #1–#3 for these | F01 |
| [F03b](../F03b/spec.md) | live-room kit: `ClockCapsule`, `PhaseBar`, `PhaseBadge`, `BidButton`, `StatusLine`, `SpendBar`, `FeedRow`, `LeaderRow`, haptics | F03 #1–#3 for these | F03a |
| [F03c](../F03c/spec.md) | navigation, cards and edge states: `Tabs`, `BottomNav`, `DropCard`, `LedgerRow`, `Stepper`, `States` G1–G7 | F03 #1–#3 for these | F03a |

F03b and F03c can run in parallel after F03a. F03 is done when all three are. **Downstream `depends_on`** narrows to
what each task uses, so it can start earlier: F02c → F03a (tokens, Button, Sheet); F04 → F03a + F03c (cards, tabs,
nav, G1–G3/G5); F06 → F03a + F03b; F11 → F03a. The others keep `F03`.
