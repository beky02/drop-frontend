# @drop/ui

The design system: `tokens.css` (design-spec §2), `styles.css` (Tailwind v4 entry: the tokens as the only theme
colours, type, radii, motion) and the components from design-spec §3, each with a Storybook story per state and a
behaviour test.

**Built in:** F01a (Tailwind entry, font stacks, Storybook setup); F03a (tokens, harness, primitives); F02c
(`Checkbox`, `ToggleGroup`). F03b adds
the live-room kit, F03c navigation, cards, rows and the G1–G7 states.

## Tokens → utilities

`tokens.css` declares the spec's names (`--c-indigo`, `--c-phase-3`…); `styles.css` maps each to a utility and
removes Tailwind's default palette, so only token colours exist (`bg-slate-900` produces nothing).
`src/tokens.test.ts` fails when `tokens.css` and design-spec §2 disagree.

| Kind | Utilities |
| --- | --- |
| Colour | `bg-` / `text-` / `border-` + `indigo`, `indigo-2`, `mint`, `mint-busy`, `link`, `paper`, `surface`, `line`, `text-2`, `text-3`, `tag`, `phase-1…4`, `final-bg`, `leading(-bg)`, `outbid(-bg)`, `offline`, `danger-bg`, `practice-bg`, `toast`, `white`, `scrim` |
| Type | `text-display` 26/34/700 · `text-title` 18/24/700 · `text-body` 15/24 · `text-small` 13/18 (Amharic 13/20) · `text-micro` timestamps 12/16 (Amharic 13/20) · `text-clock` 56/800/−1 px (+ `tabular-nums`) |
| Shape | `rounded-chip` 12 · `rounded-btn` 16 · `rounded-card` 20 · `rounded-sheet` 24 · `min-h-14` (56, the big button) / `min-h-13` (52) / `min-h-12` (48, the minimum target) |
| Elevation | `shadow-sheet` (sheets, the bottom bar) · `shadow-toast` |
| Motion | `motion-safe:animate-sheet-in` · `motion-safe:animate-banner-in` — always behind `motion-safe:` |

Contrast: `offline` is for icons, bars and the large clock only (3.3:1); offline text is `text-2`. Mint buttons
carry `indigo` text.

## Components

| Export | What |
| --- | --- |
| `Button` | `primary` (mint) · `dark` · `text`; `lg` 56 / `md` 52; `busy` (spinner, `aria-busy`, optional `busyLabel` read to screen readers); `disabled`. Not clickable = `aria-disabled` (keeps focus). A tap latches for 500 ms however fast the server answers, so a double tap is one action; set `busy` within that time. A blocked tap cancels the click, so `type="submit"` never submits while busy, disabled or latched. The caller puts the price in the label (rule 7); `className` is for layout only |
| `BalanceChip`, `FreeBidsChip`, `TagChip`, `AmountChips` | balance (`ETB 85`, read "Balance ETB 85"; a button with `onClick`) · "2 free bids" / "1 free bid" · the one yellow tag · amount toggles (`aria-pressed`, amounts from the caller in santim; `disabled` while a top-up is in flight keeps the chosen amount) |
| `Switch` | a labelled `role="switch"` row; shows the saved value (`checked`) and asks through `onChange`; `busy` while saving |
| `Checkbox` | a native checkbox inside its label (the row is the ≥ 48 px target); shows `checked` and asks through `onChange`; `disabled` keeps value and focus (`aria-disabled`) and ignores taps. Drawn in F02c for A1's 18+ box (not in design-spec §3) |
| `ToggleGroup` | a named `group` of `aria-pressed` buttons, each ≥ 48 × 48 px, the selected one an indigo pill; an option's visible label is its name (no hidden label) and may carry its `lang` (the language switch "አማርኛ \| English", names from `LOCALE_NAMES`); a tap on the selected option does nothing; `disabled` like `Checkbox`. Drawn in F02c (A1; F2 reuses it) |
| `Sheet`, `SheetRows` | native `<dialog>` + `showModal()`: focus stays in, Escape and the scrim call `onClose`, opens on its title, returns focus to its opener (also when unmounted open); nothing dismisses it while `primary.busy`; renders its content only while open. `SheetRows` is the summary card (values arrive formatted; `tone: "strong"` for the row the user decides on) |
| `Toast`, `ToastSlot` | dark toast (`info` / `success`) inside an always-mounted polite `status` region that reads only the new toast |
| `Banner` | `phase` (orange, `role="alert"`, `onTimeout` after 3 s; give it a `key` per phase) · `reconnecting` (render it inside an always-mounted live region to have it read) · `practice` (own copy) |
| `useNow(ms)` | the one shared ticker: one `setInterval` per interval for every subscriber, paused while the page is hidden and caught up when it returns; returns client `Date.now()`, never older than one interval — turn it into server time with core-ts. A countdown also needs `tabular-nums` (`text-clock` sets size and weight only) |
| `useReducedMotion()` | `prefers-reduced-motion` for logic that must branch |
| icons | `WalletIcon`, `TicketIcon`, `CheckIcon`, `InfoIcon`, `WifiOffIcon`, `Spinner` — decorative (`aria-hidden`) |

**Rules:** presentational only — props in, no data fetching, no `@drop/api` or `@drop/live` (lint). Fixed copy comes
from `@drop/i18n`; content comes in as props. Money arrives in santim and is formatted with `useFormatEtb()` at
render; no amount literals here. Colours, radii and type come from the tokens, never a hex. Touch targets ≥ 48 px;
Amharic text ≥ 13 px with line-height ≥ 1.5.

## Stories and checks

Stories live next to their component (`<name>/<Name>.stories.tsx`), titled `DesignSystem/<Component>` and named after
the state; a new one goes into `COVERAGE` in `src/stories.test.tsx`. The toolbar switches am / en.

```bash
pnpm storybook                 # http://localhost:6006
pnpm storybook:build           # → packages/ui/storybook-static (git-ignored)
E2E_STORIES=1 pnpm exec playwright test --project=stories   # axe, 48 px, Amharic, 360 px width — every story, am + en
pnpm screens --grep DesignSystem                            # → e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png
```

`pnpm verify` builds Storybook and runs the `stories` project; `pnpm check` runs the Vitest tests (jsdom has no
`<dialog>` methods or media queries: `src/test/setup.ts` stubs them, and Chromium checks the real thing).
