# @drop/ui

The design system: `tokens.css` (design-spec §2), `styles.css` (Tailwind v4 entry: the tokens as the only theme
colours, type, radii, motion) and the components from design-spec §3, each with a Storybook story per state and a
behaviour test.

**Built in:** F01a (Tailwind entry, font stacks, Storybook setup); F03a (tokens, harness, primitives); F02c
(`Checkbox`, `ToggleGroup`); F03c (navigation, cards, rows and the G1–G7 states); F03b (the live-room kit: clock,
phases, bid button, status, spend, feed and leader rows, haptics); F04a (`DropCard` links and `result`, `WinnerRow`,
`buttonClass` for a link that looks like a button); F04b (`FeeTable`, `ActionBar`, `ProductPhoto`, `DropCard`'s
`details`, the share and back icons); F07a (`StartCountdown`).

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
| Motion | `motion-safe:animate-sheet-in` · `motion-safe:animate-banner-in` · `motion-safe:animate-clock-pulse` (1 → 1.06 each second) · `motion-safe:animate-confetti` (one fall, F08a) — always behind `motion-safe:` |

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
| `Sheet`, `SheetRows` | native `<dialog>` + `showModal()`: focus stays in, Escape and the scrim call `onClose`, opens on its title, returns focus to its opener (also when unmounted open); nothing dismisses it while `primary.busy`; renders its content only while open; `step` (F04b) names a flow's step in one open sheet — a new step moves focus to its new title; `returnFocus` is where focus goes on close when the opener is gone (removed, or the sheet opened with focus on the page); the title is focused without scrolling. `SheetRows` is the summary card (values arrive formatted; `tone: "strong"` for the row the user decides on) |
| `Toast`, `ToastSlot` | dark toast (`info` / `success`) inside an always-mounted polite `status` region that reads only the new toast |
| `Banner` | `phase` (orange, `role="alert"`, `onTimeout` after 3 s; give it a `key` per phase) · `reconnecting` (render it inside an always-mounted live region to have it read) · `practice` (own copy) |
| `Tabs` | segmented WAI-ARIA tabs (`items`, `value`, `onChange`, `label` names the list); ← / → (wrapping), Home / End select as they move; one panel holds `children`, labelled by the selected tab |
| `BottomNav` | floating Drops · Wallet · Settings; `current` is the indigo pill with its label (`aria-current="page"`), the others icon-only and named; `hrefs` (internal paths) and `Link` (`next/link`) come from the app; three equal slots; give the page `BOTTOM_NAV_SPACE` (exported) so nothing hides behind it |
| `DropCard` | photo + time badge (`badge` is the caller's node; `live` adds the red dot), name, "2,140 joined", one action: `join` "Join · ETB 10" from `entryFeeSantim` ("Join · Free" at 0) · `enter` "Enter live" · `joined` "Joined" · `result` "See result" (F04a) · `details` "See details" (a postponed drop, F04b; `joined`, `result` and `details` quiet); a button (`onAction`, `busy` announced) or, when it navigates, a link styled as the button (`href`, an internal path only, + the app's `Link`; a11y A6, F04a); the action is described by the name; only `https:`/`data:` photos load, with no referrer; `priority` for the first card; a ticking badge must be its own component |
| `FeeTable` | A3's "What it can cost (max ETB 168)" (F04b): the entry fee (left out at 0, §8.5) and each bid of the API's ladder with the running total (core-ts `cumulativeSpend`), the last total red; a real `<table>` (caption, column headers, row headers); amounts in santim |
| `ActionBar`, `ACTION_BAR_SPACE` | the pinned white bottom bar (24 px top radius, sheet shadow, safe-area padding) for a screen's one big button and its line (A3's sticky join; F04b); give the page `ACTION_BAR_SPACE` |
| `Confetti` | D1's celebration (F08a): a dozen fixed pieces in token colours fall once over the `relative` parent (`motion-safe:animate-confetti`, 1.6 s), then the layer removes itself; `aria-hidden`, no pointer events; nothing at all under `prefers-reduced-motion` |
| `ProductPhoto` | A3's image well (F04b): the product photo loaded at once (https/data only, no referrer, decorative), the yellow tag in its corner with `tag` |
| `ProductRow` | the live room's product row (F06a, 72 px): a small photo (https/data only, no referrer), the name, the caller's line under it |
| `WinnerRow` | an `<li>` of Home's recent winners (F04a): the product photo (https/data only, no referrer), the handle, the product — no phone line, no amount |
| `LedgerRow` | an `<li>`: the API's label, an optional time line, the signed amount (`−ETB 8`; a credit `+ETB 100` in green via `wallet.credit`) |
| `Stepper` | an `<ol>` of steps; before `current` done (check, "Done" for screen readers), `current` is `aria-current="step"`, after it to do; `current = steps.length` is all done |
| `States` | G1–G7 by `state`: `loading` (card skeletons, `slow` note in a status region, no shimmer under reduced motion) · `empty` · `offline` (`retryAmountSantim` puts a charge's price on "Try again") · `paymentFailed` (a sheet, only for a `FAILED` top-up; the amount on the retry button) · `joinClosed` · `onBreak` (counts down to `breakUntil` with a real `serverOffsetMs`, days + `h:mm:ss`, on the 250 ms ticker; no countdown when `null`; `onEnded` once) · `unreachable` (shows `phoneMasked` exactly as given — `maskMsisdn(claim.contactPhone)`; a string with more digits than a masked number is never shown). Every button a callback; `…Busy` flags lock the async ones and read "Please wait…" to screen readers |
| `ClockCapsule` | the live clock by `mode`: `live` (with `phaseIndex`) / `offline` count down to `deadlineAt` on the server's clock (core-ts `remainingMs` with a whole-ms `serverOffsetMs`, `formatCountdown`: `0:00` only at the deadline) on the 250 ms ticker; `paused` stands still at `pausedAt` (the `paused` event's `serverTime`) — `null` when unknown (a PAUSED snapshot): no digits; `ended` reads `0:00`. Indigo with the phase's ring; from `FINAL_MS` (10 s) red, pink ring, digits pulsing (not under reduced motion); grey offline, paused, ended or at 0. `role="timer"`, `aria-live="off"`, an sr-only "Time left"; `–:––` in the exported HTML. The face is memoised: a tick that changes no digit doesn't touch the DOM |
| `StartCountdown` | B1's big countdown to a drop's start (F07a): `startAt` on the server's clock (core-ts `remainingMs` with the socket's whole-ms `serverOffsetMs`) on the 250 ms ticker, days on their own line over `h:mm:ss` (`countdownParts`); `0:00` with "Starting now…" from the start until the caller leaves; `serverOffsetMs` `null` (no pong yet) → the start's date and time in Addis, no timer; `role="timer"` named by its label, `aria-live="off"`; `–:––` in the exported HTML |
| `PhaseBar`, `PhaseBadge` | one 6 px segment per phase (`count` 1–4, `current`): past at 40 %, current wider, next empty, `offline` all grey; an image named by the phase · the app bar's "Hot · 1:00" (`phaseIndex`, `resetS`). Four phases by position (PRD §4.3): any other count or index throws |
| `BidButton` | the live room's big button by `state`: `ready` "Bid · ETB 2" / `back` "Bid back · ETB 10" (`feeSantim`; `free`: "Bid · free bid", F06b) · `sending` (spinner, `aria-busy`, "Placing bid…") · `leading` (green outline) · `topup` "Top up ETB 100 to bid" (`amountSantim`; `paused` in the final phase: locked, no amount) · `allused` (`maxBids`, the ladder's length) · `daily` · `monthly` (F06a) · `off` · `syncing` (a snapshot but no user state yet: spinner, `aria-busy`, "Checking your bids…"; F06a) · `paused` (DROP paused the drop; F06a) · `ended` · `practice` (no ETB); paused top-up shows a lock. One `<button>` throughout: a second tap before the state changes does nothing (the 500 ms latch, then `sending`; the latch drops if React hides the button); not tappable = `aria-disabled` (keeps focus) |
| `StatusLine` | where the user stands by `status`: `outbid` (amber, up arrow, `by`) · `leading` (green, check) · `notYet`, `practice`, `topup` (`balanceSantim`, `nextFeeSantim`), `allUsed` (`maxBids`), `daily` / `monthly` (`limitSantim`; monthly F06a), `ended` (neutral, info), `paused` (pause icon; F06a) · `offline` (wifi-off). Only *becoming* outbid is announced (an assertive region, cleared after `ANNOUNCE_MS`): a new leader while still outbid, a reconnect, or mounting outbid says nothing new. Amounts never split from their "ETB" |
| `SpendBar` | "Bids left 6" · "Spent ETB 28 / ETB 168" (`spentSantim`, `maxSpendSantim` from the API) over a 6 px bar, amber at the max or with no bids left; with `today={{ spentSantim, limitSantim }}`, the today line from 80 % (amber), red at 100 % (integer comparisons) |
| `FeedRow`, `LeaderRow` | a memoised feed `<li>` (key by `seq`): initial, handle, "(you)" (highlighted), `#seq` and "now / 6 s ago / 4 min ago" (core-ts `agoParts`, `serverOffsetMs`, the shared 1 s ticker — only the age re-renders), and for `kind: "bidder"` the API's `phoneMask` or "Verified telebirr user · number hidden"; `kind: "bot"` → "Practice bot" · who leads (64 px): "Leading now", handle, the drop's `bidCount` ("1 bid" / "214 bids"), green when `you`; no phone line |
| `noBreak(amount)` | a formatted amount that never splits across lines ("ETB 10", never "ETB" / "10"): for amounts inside wrapping text (F04b exported it for Detail's stats and the join sheets) |
| `shownMask(phoneMask)` | the API's mask with no-break spaces, or `null` when there is none or it doesn't look masked (no "•", or more than 3 numerals of any script after the country code): rows show "number hidden" then, never the string |
| `haptic(kind)` | `placed` one short pulse · `outbid` two — only where `navigator.vibrate` exists; never throws. Call it on the server's answer, not the tap |
| `useNow(ms)` | the one shared ticker: one `setInterval` per interval for every subscriber, paused while the page is hidden and caught up when it returns; returns client `Date.now()`, never older than one interval — turn it into server time with core-ts. `null` in the exported HTML and the hydration render: show `NO_TIME` (`–:––`), never a countdown from 0. A countdown also needs `tabular-nums` (`text-clock` sets size and weight only) |
| `useReducedMotion()` | `prefers-reduced-motion` for logic that must branch |
| icons | `WalletIcon`, `TicketIcon`, `CheckIcon`, `InfoIcon`, `WifiOffIcon`, `DropsIcon`, `SettingsIcon`, `ClockIcon`, `BellIcon`, `LockIcon`, `PauseIcon`, `PhoneMissedIcon`, `AlertIcon`, `ArrowUpIcon`, `RefreshIcon`, `PlusIcon`, `ShareIcon`, `ChevronLeftIcon`, `Spinner` — decorative (`aria-hidden`) |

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
