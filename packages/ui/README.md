# @drop/ui

The design system: `tokens.css` (the V2 handoff's `docs/handoff/tokens/tokens.css`, F21a), `styles.css` (Tailwind v4
entry: the tokens as the only theme colours, type, radii, shadows, spacing, motion) and the components, each with a test
per state (in am and en) and a behaviour test. Two entries: **`@drop/ui/kit`**, the V2 kit (F24a; `src/kit/README.md`),
and **`@drop/ui`**, what is left of the older set (below): the shared hooks, icons and helpers, and the components only
the code that stays behind a flag or unrouted still uses (safer play, top-ups, the unrouted V1 Detail that hosts the
join and top-up money tests until F04g). F36 deleted the rest of V1.

**Built in:** F01a (Tailwind entry, font stacks); F03a (tokens, harness, primitives); F02c (`Checkbox`); F03c (the
G1–G7 states); F03b (haptics); F04b (`FeeTable`, `ActionBar`, `ProductPhoto`); F24a (the kit). F36 removed V1's
components, tokens and names.

## Tokens → utilities

`tokens.css` is the handoff's file as written (`--c-stage`, `--r-pill`, `--t-h1`…) with three deviations: 48 px taps,
the self-hosted Inter, Amharic text at line-height 1.5. `styles.css` maps every token to a utility under its own
name and removes Tailwind's default palette, type sizes and radii (`bg-slate-900` produces nothing).
`src/tokens.test.ts` fails when `tokens.css` and the handoff disagree, or when a source file uses one of V1's deleted
names (F36); `src/contrast.test.ts` when a text colour drops under AA on a surface it may sit on.

**Every file uses the handoff's names:**

| Kind | Utilities |
| --- | --- |
| Colour | `bg-` / `text-` / `border-` / `fill-`… + `indigo(-2, -tint)`, `mint(-pressed)`, `link`, `white`, `paper`, `stage`, `line(-soft, -strong)`, `text`, `text-2` (body secondary #3d3d5c), `text-3` (captions #55557a), `muted` (icons on white or paper only; placeholders: the owner's call, 3.3:1), `disabled-bg`, `disabled-text`, `handle`, `overlay`, `red(-text, -tint)`, `green-tint`, `green-text`, `amber-tint`, `amber-text`, `yellow-tint`, `yellow-text`, `yellow-strong`, `avatar-1…4(-fg)` |
| Type | `text-clock-live` 60/64/800/−1 px · `text-clock-card` 30/34/800 · `text-h1` 26/33 · `text-h2` 22/28 · `text-h3` 20/26 · **`text-v2-title`** 18/24 · `text-body-l` 16/22 (all 700) · **`text-v2-body`** 15/20 (rows; paragraphs want 22: F24) · `text-body-s` 14/20 · `text-caption` 13/18 · `text-micro` 12/16. Amharic (line-height ≥ 1.5, design-spec §2.2): H1 26/39, H2 22/33, H3 20/30, Title 18/27, Body L 16/24, Body 15/23, Body S 14/21, Caption 13/20, Micro 13/20; the clocks keep theirs |
| Shape | `rounded-xs` 4 · `rounded-sm` 8 · `rounded-md` 12 · `rounded-box` 14 · **`rounded-v2-card`** 16 · **`rounded-v2-btn`** 18 · `rounded-lg` 20 · `rounded-sheet` 24 · `rounded-pill` |
| Elevation | `shadow-1` · `shadow-card` · `shadow-float` · `shadow-sheet` (sheets, toasts, sticky bars) · `inset-shadow-ring-1` / `-ring-focus` / `-ring-error` (stack with a shadow) |
| Spacing, sizes | `p-s-1…s-10` (4, 6, 8, 10, 12, 14, 16, 20, 24, 32) · `px-page-x` / `px-page-x-auth` · `h-header-h`, `h-backbar-h`, `h-bottomnav-h`, `h-btn-h` (56), `h-btn-h-2` (48), `min-h-tap-min` (48), `h-field-h`, `h-phone-field-h`, `h-otp-box-h`, `h-chip-h`, `h-pill-h`, `max-w-frame-w`. Tailwind's numeric scale stays (`p-4` is 16) |
| Motion | `duration-fast` 150 ms · `duration-base` 250 ms (0 under reduced motion) · `ease-standard` |

The four **bold** names differ from the handoff's (`--r-card`, `--r-btn`, `--t-body`, `--t-title`): they took the
`v2-` prefix while V1 held the plain names, and keep it (F36). `text-v2-para` is Body at the paragraph line, 15/22
(Amharic 15/23). Weights are Tailwind's `font-normal`,
`font-semibold`, `font-bold`, `font-extrabold` (clock digits and the prize amounts the boards show at 800,
design-spec §2.3). Tailwind's default shadows, inset shadows, drop shadows and `leading-*` are off, like its palette.

Motion: `motion-safe:animate-sheet-in` · `motion-safe:animate-banner-in` · `motion-safe:animate-clock-pulse`
(1 → 1.06 each second), always behind `motion-safe:`. Under
reduced motion `duration-fast`/`-base` are 0 ms, so no `transitionend` fires: never wait on it.

Contrast (`src/contrast.test.ts`): `muted` is for icons, bars and the large clock only (3.3:1 on white, under 3:1 on
every other light surface). Mint buttons carry `indigo` text.
Open for the owner before F24: white initials on `avatar-2` and `avatar-4` (AA only as large text), `muted`
placeholders (under AA), the focus ring on indigo surfaces (1:1).

## Components

| Export | What |
| --- | --- |
| `Button` | `primary` (mint) · `dark` · `secondary` (quiet: surface fill, a card's "Joined") · `text`; `lg` 56 / `md` 52; `busy` (spinner, `aria-busy`, optional `busyLabel` read to screen readers); `disabled`. Not clickable = `aria-disabled` (keeps focus). A tap latches for 500 ms however fast the server answers, so a double tap is one action; set `busy` within that time. A blocked tap cancels the click, so `type="submit"` never submits while busy, disabled or latched. The caller puts the price in the label (rule 7); `className` is for layout only |
| `AmountChips` | amount toggles (`aria-pressed`, amounts from the caller in santim; `disabled` while a top-up is in flight keeps the chosen amount) |
| `Switch` | a labelled `role="switch"` row; shows the saved value (`checked`) and asks through `onChange`; `busy` while saving |
| `Checkbox` | a native checkbox inside its label (the row is the ≥ 48 px target); shows `checked` and asks through `onChange`; `disabled` keeps value and focus (`aria-disabled`) and ignores taps. Drawn in F02c for A1's 18+ box (not in design-spec §3) |
| `Sheet`, `SheetRows` | native `<dialog>` + `showModal()`: focus stays in, Escape and the scrim call `onClose`, opens on its title, returns focus to its opener (also when unmounted open); nothing dismisses it while `primary.busy`; renders its content only while open; `step` (F04b) names a flow's step in one open sheet — a new step moves focus to its new title; `returnFocus` is where focus goes on close when the opener is gone (removed, or the sheet opened with focus on the page); the title is focused without scrolling. `SheetRows` is the summary card (values arrive formatted; `tone: "strong"` for the row the user decides on) |
| `Toast`, `ToastSlot` | dark toast (`info` / `success`) inside an always-mounted polite `status` region that reads only the new toast |
| `FeeTable` | A3's "What it can cost (max ETB 168)" (F04b): the entry fee (left out at 0, §8.5) and each bid of the API's ladder with the running total (core-ts `cumulativeSpend`), the last total red; a real `<table>` (caption, column headers, row headers); amounts in santim |
| `ActionBar`, `ACTION_BAR_SPACE` | the pinned white bottom bar (24 px top radius, sheet shadow, safe-area padding) for a screen's one big button and its line (A3's sticky join; F04b); give the page `ACTION_BAR_SPACE` |
| `ProductPhoto` | A3's image well (F04b): the product photo loaded at once (https/data only, no referrer, decorative), the yellow tag in its corner with `tag` |
| `States` | G1–G7 by `state`: `loading` (card skeletons, `slow` note in a status region, no shimmer under reduced motion) · `empty` · `offline` (`retryAmountSantim` puts a charge's price on "Try again") · `paymentFailed` (a sheet, only for a `FAILED` top-up; the amount on the retry button) · `joinClosed` · `onBreak` (counts down to `breakUntil` with a real `serverOffsetMs`, days + `h:mm:ss`, on the 250 ms ticker; no countdown when `null`; `onEnded` once) · `unreachable` (shows `phoneMasked` exactly as given — `maskMsisdn(claim.contactPhone)`; a string with more digits than a masked number is never shown). Every button a callback; `…Busy` flags lock the async ones and read "Please wait…" to screen readers |
| `PhaseBadge` | V1 Detail's "Hot · 1:00" (`phaseIndex`, `resetS`). Four phases by position (PRD §4.3): any other count or index throws |
| `noBreak(amount)` | a formatted amount that never splits across lines ("ETB 10", never "ETB" / "10"): for amounts inside wrapping text (F04b exported it for Detail's stats and the join sheets) |
| `haptic(kind)` | `placed` one short pulse · `outbid` two — only where `navigator.vibrate` exists; never throws. Call it on the server's answer, not the tap |
| `useNow(ms)` | the one shared ticker: one `setInterval` per interval for every subscriber, paused while the page is hidden and caught up when it returns; returns client `Date.now()`, never older than one interval — turn it into server time with core-ts. `null` in the exported HTML and the hydration render: show `NO_TIME` (`–:––`), never a countdown from 0. A countdown also needs `tabular-nums` (`text-clock` sets size and weight only) |
| `useReducedMotion()` | `prefers-reduced-motion` for logic that must branch |
| icons | `AlertIcon`, `ArrowUpIcon`, `BellIcon`, `CheckIcon`, `ChevronLeftIcon`, `ChevronRightIcon`, `ClockIcon`, `InfoIcon`, `LockIcon`, `ShareIcon`, `Spinner`, `WifiOffIcon` — decorative (`aria-hidden`; the kit and `States` use a few more internally) |

**Rules:** presentational only — props in, no data fetching, no `@drop/api` or `@drop/live` (lint). Fixed copy comes
from `@drop/i18n`; content comes in as props. Money arrives in santim and is formatted with `useFormatEtb()` at
render; no amount literals here. Colours, radii and type come from the tokens, never a hex. Touch targets ≥ 48 px;
Amharic text ≥ 13 px with line-height ≥ 1.5.

## States and checks

Each component's test file ends with its states (`describe("<Component>'s states …")`, F38): one case per state, named
after it, rendered in am and en by `itRendersEachState` (`src/test/states.tsx`) — some text unless it shows none by
design, no `TODO(am)`, and a check of what makes it that state in the DOM. A new state adds a case there.
`pnpm check` runs them (jsdom has no `<dialog>` methods or media queries: `src/test/setup.ts` stubs them); the routes'
e2e checks (`checkScreen()`) cover axe, 48 px and Amharic on the real screens.
