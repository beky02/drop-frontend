# F03c — report

## Review brief

- **What changed:** the rest of the F03 kit in `packages/ui` — `Tabs` (WAI-ARIA, arrow keys), `BottomNav` (floating,
  `Link` and `hrefs` injected), `DropCard` (fee on the button, "Join · Free" at 0), `LedgerRow` (signed amounts),
  `Stepper`, and one `States` component for G1–G7 (`src/states/States.tsx`); `Button` gains `secondary`; 8 icons.
- **Clock:** core-ts `countdownParts` (`packages/core-ts/src/clock.ts`) and G6's countdown (`remainingMs` + the
  shared `useNow(1000)`, offset from the caller).
- **Copy:** 7 new keys + `home.joined` grouped + `states.breakBody` without `{duration}` (`packages/i18n/src/messages`);
  `scripts/check-i18n.mjs` now accepts a message of only a sign and placeholders (`wallet.credit` "+{amount}").
- **Harness:** `COVERAGE`/`STATE` rows for 30 new stories (`src/stories.test.tsx`); Chromium checks for G1's shimmer,
  tabs keys and the floating nav (`e2e/stories.spec.ts`); `@next/next/no-img-element` off for `packages/ui` only.
- **Risk:** money on DropCard/LedgerRow/G4 (santim → `formatEtb`); G6's offset and long-break format; G7 shows the
  caller's masked number only; the i18n checker change; no frames exported, so every visual value is chosen.
- **User's decisions (plan gate):** G6 drops the duration; G4 retry "Try again · ETB 100"; contract sync left for its
  own PR; the copy drafts.
- **Not done:** wiring into screens (F04/F07/F09/F10); a server offset for G6 outside the live room (F10).

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), Vitest, golden, i18n key check, contract types, Prettier, static-export source | PASS | `pnpm check` |
| static export build (live) | PASS | `pnpm build` |
| size budget | PASS — **229.33–229.53 kB** of 300 kB per route | `pnpm size` |
| Playwright `live` / `static` / `dev` / `stories` | PASS — 14 / 74 / 2 / 102 | `pnpm verify` |
| Storybook build | PASS | `pnpm storybook:build` |

`pnpm verify` → exit 0 on the first run, no retries. Vitest: ui 183, core-ts 136 (golden rows included), api 332,
config 44, miniapp 49, live 16, i18n 15, telebirr 15, scripts 93. The `dev` project reused your running `pnpm dev`
(it answered 200). **Size for the next perf review: 229.33–229.53 kB** (F03a on main: 228.73–228.94, +0.6 kB —
CSS for the new components' utilities, which `styles.css` scans from `packages/ui/src`, and the new copy; no
component JS reaches an app yet).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 every state in Storybook, am + en, with a screenshot | PASS | `stories.test.tsx` › "every state in the coverage table has a story" + 60 "renders in am/en" for the new stories (183 passed); 50 PNGs (Screens) |
| 2 axe zero violations | PASS | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › "no axe violations" — 102 passed |
| 3 targets ≥ 48 px; Amharic ≥ 13 px, line-height ≥ 1.5 | PASS | same tests › "touch targets…", "Amharic text…", "nothing is wider than the 360 px screen" |
| 4 amounts from santim; G6 counts down with the shared ticker | PASS | `DropCard.test.tsx` (Join · ETB 10, Join · Free, ETB 10.50), `LedgerRow.test.tsx` (−ETB 8, +ETB 100), `States.test.tsx` › "G4 shows the top-up amount…", "G6 counts down to breakUntil in server time…", "two countdowns share one interval…", `clock.test.ts` › "countdownParts …" |
| 5 G7 shows only the phone string given | PASS | `States.test.tsx` › "G7 shows the phone string it is given and no other number (rule 9)" (every digit on screen is the given string's) |

## Self-review

- **Server is right:** no state shows an outcome itself — "Joined" is the caller's `action`; every async button
  (`DropCard.busy`, G2 `alertsBusy`, G3/G4 `retryBusy`, G7 `callBusy`) locks with `aria-busy`, and G4's sheet can't be
  dismissed while retrying. Nothing is patched locally: no data in `packages/ui`.
- **Money:** santim props only (`entryFeeSantim`, `amountSantim`), formatted with `useFormatEtb()` at render; no
  `/ 100`, `toFixed`, `parseFloat` or `Math.round` in the components (grep); 0 → "Join · Free"; the credit's `+` comes
  from `wallet.credit`; no amount literal outside stories and tests.
- **Clock:** G6 is the only timer — core-ts `remainingMs` (with the caller's `serverOffsetMs`) + `countdownParts` on
  `useNow(1000)`; no `setInterval`, `setTimeout` or `Date.now` in the new components (grep; `Date.now` only in a
  story's sample `breakUntil`); `countdownParts` is pure (integer ms in, no clock).
- **Idempotency:** not applicable — the parts create no actions; every button is the caller's callback, so the key
  stays with the caller's mutation.
- **New values:** DropCard's button reads `entryFeeSantim` (not a balance); G4's row and button read the same
  `amountSantim`; LedgerRow's sign follows `amountSantim` (credit > 0, zero unsigned); G6 reads `breakUntil`.
- **Async tests:** G6 advances fake timers inside `act` and asserts after each tick; no test asserts on something
  already on screen before its change (the G1 status region is captured before `slow`, then compared).
- **Static export:** `packages/ui` imports no Next (`BottomNav` takes the app's `Link`); `check-static-export` passes.
- **Boundaries and privacy:** `packages/practice` untouched; G7 renders only `phoneMasked` as given (a test checks every
  digit on screen is that string's); `packages/ui` never masks a number.
- **Copy:** every string through `useT()` in am and en (`pnpm check` key check OK); no banned word in the new copy
  (grep); seven new Amharic drafts listed in `packages/i18n/README.md` for the copywriter; no `TODO(am)` on screen.
- **Screens:** 25 states × am/en = 50 screenshots taken and looked at (Screens below).
- **Docs:** plan Files and AC → tests updated to the code (the `wallet.credit` key, the i18n checker, the eslint
  override, `index.test.ts`, the Chromium checks as written).

## Tests proven

Each new test was seen to fail against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `clock.test.ts` › "countdownParts › from a day on, whole days and the rest as h:mm:ss, hours always shown" (+ "rounds up … across the day boundary too") | days > 0 formatted with `formatCountdown` (so 6 days + 5 min read `5:00`) |
| `check-i18n.test.mjs` › "allows a message with no words at all…" (+ "passes the real messages…") | run before the rule existed: `wallet.credit` "+{amount}" was refused |
| `Tabs.test.tsx` › "arrow keys, Home and End move focus and select, wrapping at the ends" | → on the last tab stayed put (no wrap) |
| `Tabs.test.tsx` › "a named tablist; the selected tab is aria-selected and the only one in the Tab order" | every tab `tabIndex={0}` |
| `Tabs.test.tsx` › "a tap selects; the panel is labelled by the selected tab…" | panel labelled by the first tab |
| `BottomNav.test.tsx` › "the current item is aria-current=page…" (+ Amharic, app Link) | `aria-current` never set |
| `BottomNav.test.tsx` › "the current item is aria-current=page with its label shown; the others are named links" | inactive labels `hidden` instead of `sr-only` (unnamed links) |
| `Button.test.tsx` › "secondary: the quiet look…" | `secondary` mapped to the dark look |
| `DropCard.test.tsx` › "an entry of 0 is Join · Free, never ETB 0" (+ Amharic) | the free branch never taken (`entryFeeSantim < 0`) |
| `DropCard.test.tsx` › "the fee is formatted, never rounded…" | fee rounded to whole birr before `formatEtb` |
| `DropCard.test.tsx` › "busy locks the button with aria-busy; a tap does nothing" | `busy` not passed to the button |
| `DropCard.test.tsx` › "the name heads the card, the image is decorative…" | `alt={name}` (the name read twice) |
| `LedgerRow.test.tsx` › "a debit reads −ETB 8 and a credit +ETB 100…" (+ cents, Amharic) | credit shown without `wallet.credit` |
| `LedgerRow.test.tsx` › "cents and grouping come from formatEtb; zero has no sign" | `amountSantim >= 0` counted as a credit (`+ETB 0`) |
| `Stepper.test.tsx` › "an ordered list: done steps say Done…" (+ first step current) | the current step counted as done |
| `Stepper.test.tsx` › "…done steps say Done…" / "…Done is read in Amharic" | the sr-only "Done" emptied |
| `States.test.tsx` › "G1 … the shimmer only where motion is allowed" | `animate-pulse` without `motion-safe:` |
| `States.test.tsx` › "G1 … the slow-network note appears in a status region that was there before it" | the status region mounted only with the note |
| `States.test.tsx` › "G2 … while alerts are saving both buttons lock…" | "Try a practice drop" left enabled while saving |
| `States.test.tsx` › "G3 … Try again … locks while busy…" | `retryBusy` not passed |
| `States.test.tsx` › "G4 … can't be closed while the retry waits for telebirr" | `busy` not passed to the sheet's primary |
| `States.test.tsx` › "G4 shows the top-up amount in its row and on the retry button, from santim" | amount off by 100 santim |
| `States.test.tsx` › "G5 … its title and body…" | title from the wrong key |
| `States.test.tsx` › "G6 counts down to breakUntil in server time, on the shared ticker" | the server offset ignored |
| `States.test.tsx` › "G6 shows days for a long break…" (+ "one day left reads 1 day…") | days dropped |
| `States.test.tsx` › "G6 … two countdowns share one interval…" | G6 with its own `setInterval` instead of `useNow` |
| `States.test.tsx` › "G7 shows the phone string it is given and no other number (rule 9)" | a full number appended to the masked one |
| `States.test.tsx` › "G7 keeps the number on one line (no-break spaces)…" | spaces kept as plain spaces |
| `States.test.tsx` › "G7 Call me again locks while busy…" | "Change phone number" left enabled while calling |
| `e2e/stories.spec.ts` › "G1 skeleton shimmer with prefers-reduced-motion: reduce" | `animate-pulse` without `motion-safe:` (Storybook rebuilt) |
| `e2e/stories.spec.ts` › "BottomNav floats fully on screen in am / en" | the nav pushed below the screen (`-bottom-10`) |

## Screens

Frames not exported: each state compared with design-spec §3–§4 (and the §8 corrections). Files are
`e2e/screenshots/DesignSystem-<component>-<state>-{am,en}.png`, 360 × 800, from `pnpm screens`.

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| DesignSystem | Tabs › live, results | ✓ | ✓ | yes — three segments fit at 360 in both languages; selected = white segment |
| DesignSystem | BottomNav › drops, wallet, settings | ✓ | ✓ | yes — floating, active indigo pill with label (inactive icon-only: Deviations) |
| DesignSystem | DropCard › join, join-free, enter, joined, busy | ✓ | ✓ | yes — "Join · ETB 10", "Join · Free", "Enter live" with the live dot, "Joined" with a check, busy spinner; "2,140 joined" grouped |
| DesignSystem | LedgerRow › history | ✓ | ✓ | yes — `−ETB 8`, `−ETB 10`, `+ETB 100` (green) |
| DesignSystem | Stepper › first, middle, done | ✓ | ✓ | yes — Amharic s3 wraps to two lines cleanly |
| DesignSystem | Button › secondary | ✓ | ✓ | yes |
| States | G1 loading, G1 slow | ✓ | ✓ | yes — card-shaped skeletons; slow note under them |
| States | G2 empty | ✓ | ✓ | yes — "Turn on drop alerts" + "Try a practice drop" |
| States | G3 offline | ✓ | ✓ | yes |
| States | G4 payment failed, retrying | ✓ | ✓ | yes — sheet, "Top-up ETB 100" row, "Try again · ETB 100"; retrying locks both buttons |
| States | G5 joining closed | ✓ | ✓ | yes — title repeats the body's first sentence (approved, Q4) |
| States | G6 on a break (hours), (days) | ✓ | ✓ | yes — "5:14:00"; "6 days · 23:59:59" / "6 ቀን · 23:59:59" |
| States | G7 couldn't reach you | ✓ | ✓ | yes — the masked number stays on one line in both languages |

## Deviations from the design

The DesignSystem, DesignSystem2 and States frames are not exported, so these values were chosen from design-spec
§2–§4 alone (as approved for F03a, F03 plan C1); `design-match` re-checks once the frames are exported.

- **BottomNav:** inactive items show only their icon (named by their label); white floating bar, 16 px from the
  sides, `shadow-sheet`, full radius. design-spec §3 says only "active = indigo pill with label".
- **Tabs:** `surface` track, the selected segment white with indigo bold text, others `text-2`; 48 px segments.
- **DropCard:** white card (`rounded-card`, 12 px padding), 160 px photo well (`rounded-btn`), the badge a white pill
  top-left with a clock icon (upcoming) or a red `phase-4` dot (live), a 52 px button; "Enter live" is mint like
  "Join", "Joined" the new quiet `secondary` look with a check.
- **LedgerRow:** credits in `leading` green, debits indigo; the time line 12 px (13 px in Amharic).
- **Stepper:** 32 px markers — done mint with a check, current indigo with its number, to-do outlined; the connector
  is `line` (faint on the page colour).
- **States:** a centred layout with a 64 px icon circle per state (G2/G5 surface, G3 offline grey, G4 danger, G6
  practice purple, G7 outbid amber); G4 puts that icon in the sheet's title; G6's countdown sits in a white card at
  Display size.
- **Icons:** `DropsIcon`, `SettingsIcon`, `ClockIcon`, `BellIcon`, `LockIcon`, `PauseIcon`, `PhoneMissedIcon`,
  `AlertIcon` drawn for F03c.
- **Copy decided at the gate:** G6's body names no duration (Q1); G4's retry reads "Try again · ETB 100" (Q2, rule
  7); G5's title, the "Joined" button, G6's countdown label and days format, and the Stepper's "Done" are drafts
  (Q4).
