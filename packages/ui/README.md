# @drop/ui

The design system: `tokens.css` (design-spec §2), `styles.css` (Tailwind v4 entry: the tokens as the only theme
colours, type, radii, motion) and the components from design-spec §3, each with a Storybook story per state and a
behaviour test.

**Built in:** F01a (Tailwind entry, font stacks, Storybook setup); F03a (tokens, harness, primitives); F02c
(`Checkbox`, `ToggleGroup`); F03c (navigation, cards, rows and the G1–G7 states). F03b adds the live-room kit.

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
| `Button` | `primary` (mint) · `dark` · `secondary` (quiet: surface fill, a card's "Joined") · `text`; `lg` 56 / `md` 52; `busy` (spinner, `aria-busy`, optional `busyLabel` read to screen readers); `disabled`. Not clickable = `aria-disabled` (keeps focus). A tap latches for 500 ms however fast the server answers, so a double tap is one action; set `busy` within that time. A blocked tap cancels the click, so `type="submit"` never submits while busy, disabled or latched. The caller puts the price in the label (rule 7); `className` is for layout only |
| `BalanceChip`, `FreeBidsChip`, `TagChip`, `AmountChips` | balance (`ETB 85`, read "Balance ETB 85"; a button with `onClick`) · "2 free bids" / "1 free bid" · the one yellow tag · amount toggles (`aria-pressed`, amounts from the caller in santim; `disabled` while a top-up is in flight keeps the chosen amount) |
| `Switch` | a labelled `role="switch"` row; shows the saved value (`checked`) and asks through `onChange`; `busy` while saving |
| `Checkbox` | a native checkbox inside its label (the row is the ≥ 48 px target); shows `checked` and asks through `onChange`; `disabled` keeps value and focus (`aria-disabled`) and ignores taps. Drawn in F02c for A1's 18+ box (not in design-spec §3) |
| `ToggleGroup` | a named `group` of `aria-pressed` buttons, each ≥ 48 × 48 px, the selected one an indigo pill; an option's visible label is its name (no hidden label) and may carry its `lang` (the language switch "አማርኛ \| English", names from `LOCALE_NAMES`); a tap on the selected option does nothing; `disabled` like `Checkbox`. Drawn in F02c (A1; F2 reuses it) |
| `Sheet`, `SheetRows` | native `<dialog>` + `showModal()`: focus stays in, Escape and the scrim call `onClose`, opens on its title, returns focus to its opener (also when unmounted open); nothing dismisses it while `primary.busy`; renders its content only while open. `SheetRows` is the summary card (values arrive formatted; `tone: "strong"` for the row the user decides on) |
| `Toast`, `ToastSlot` | dark toast (`info` / `success`) inside an always-mounted polite `status` region that reads only the new toast |
| `Banner` | `phase` (orange, `role="alert"`, `onTimeout` after 3 s; give it a `key` per phase) · `reconnecting` (render it inside an always-mounted live region to have it read) · `practice` (own copy) |
| `Tabs` | segmented WAI-ARIA tabs (`items`, `value`, `onChange`, `label` names the list); ← / → (wrapping), Home / End select as they move; one panel holds `children`, labelled by the selected tab |
| `BottomNav` | floating Drops · Wallet · Settings; `current` is the indigo pill with its label (`aria-current="page"`), the others icon-only and named; `hrefs` (internal paths) and `Link` (`next/link`) come from the app; three equal slots; give the page `BOTTOM_NAV_SPACE` so nothing hides behind it |
| `DropCard` | photo + time badge (`badge` is the caller's node; `live` adds the red dot), name, "2,140 joined", one button: `join` "Join · ETB 10" from `entryFeeSantim` ("Join · Free" at 0) · `enter` "Enter live" · `joined` "Joined"; `busy` (announced); the button is described by the name; only `https:`/`data:` photos load, with no referrer; `priority` for the first card; a ticking badge must be its own component |
| `LedgerRow` | an `<li>`: the API's label, an optional time line, the signed amount (`−ETB 8`; a credit `+ETB 100` in green via `wallet.credit`) |
| `Stepper` | an `<ol>` of steps; before `current` done (check, "Done" for screen readers), `current` is `aria-current="step"`, after it to do; `current = steps.length` is all done |
| `States` | G1–G7 by `state`: `loading` (card skeletons, `slow` note in a status region, no shimmer under reduced motion) · `empty` · `offline` (`retryAmountSantim` puts a charge's price on "Try again") · `paymentFailed` (a sheet, only for a `FAILED` top-up; the amount on the retry button) · `joinClosed` · `onBreak` (counts down to `breakUntil` with a real `serverOffsetMs`, days + `h:mm:ss`, on the 250 ms ticker; no countdown when `null`; `onEnded` once) · `unreachable` (shows `phoneMasked` exactly as given — `maskMsisdn(claim.contactPhone)`; a string with more digits than a masked number is never shown). Every button a callback; `…Busy` flags lock the async ones and read "Please wait…" to screen readers |
| `useNow(ms)` | the one shared ticker: one `setInterval` per interval for every subscriber, paused while the page is hidden and caught up when it returns; returns client `Date.now()`, never older than one interval — turn it into server time with core-ts. A countdown also needs `tabular-nums` (`text-clock` sets size and weight only) |
| `useReducedMotion()` | `prefers-reduced-motion` for logic that must branch |
| icons | `WalletIcon`, `TicketIcon`, `CheckIcon`, `InfoIcon`, `WifiOffIcon`, `DropsIcon`, `SettingsIcon`, `ClockIcon`, `BellIcon`, `LockIcon`, `PauseIcon`, `PhoneMissedIcon`, `AlertIcon`, `Spinner` — decorative (`aria-hidden`) |

**Rules:** presentational only — props in, no data fetching, no `@drop/api` or `@drop/live` (lint). Fixed copy comes
from `@drop/i18n`; content comes in as props. Money arrives in santim and is formatted with `useFormatEtb()` at
render; no amount literals here. Colours, radii and type come from the tokens, never a hex. Touch targets ≥ 48 px;
Amharic text ≥ 13 px with line-height ≥ 1.5.

## Stories and checks

Stories live next to their component (`<name>/<Name>.stories.tsx`), titled `DesignSystem/<Component>` and named after
the state; a new one goes into `COVERAGE` in `src/stories.test.tsx` (and a `STATE` check for what makes it that state). The toolbar switches am / en.

```bash
pnpm storybook                 # http://localhost:6006
pnpm storybook:build           # → packages/ui/storybook-static (git-ignored)
E2E_STORIES=1 pnpm exec playwright test --project=stories   # axe, 48 px, Amharic, 360 px width — every story, am + en
pnpm screens --grep DesignSystem                            # → e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png
```

`pnpm verify` builds Storybook and runs the `stories` project; `pnpm check` runs the Vitest tests (jsdom has no
`<dialog>` methods or media queries: `src/test/setup.ts` stubs them, and Chromium checks the real thing).
