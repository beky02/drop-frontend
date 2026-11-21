# F03c — report

## Review brief

- **What changed:** the rest of the F03 kit in `packages/ui` — `Tabs` (WAI-ARIA, arrow keys), `BottomNav` (floating,
  `Link` and `hrefs` injected), `DropCard` (fee on the button, "Join · Free" at 0), `LedgerRow` (signed amounts),
  `Stepper`, and one `States` component for G1–G7 (`src/states/States.tsx`); `Button` gains `secondary`; 8 icons.
- **Clock:** core-ts `countdownParts` (`packages/core-ts/src/clock.ts`) and G6's countdown (`remainingMs` + the
  shared `useNow(250)` — the live clock's ticker, in its own small component — offset from the caller; `onEnded`).
- **Copy:** 9 new keys (incl. `common.busy`, `states.urBodyNoPhone` from review) + `home.joined` grouped + `states.breakBody` without `{duration}` (`packages/i18n/src/messages`);
  `scripts/check-i18n.mjs` now accepts a message of only a sign and placeholders (`wallet.credit` "+{amount}").
- **Harness:** `COVERAGE`/`STATE` rows for 25 new stories (`src/stories.test.tsx`); Chromium checks for G1's shimmer,
  tabs keys and the floating nav (`e2e/stories.spec.ts`); `@next/next/no-img-element` off for `packages/ui` only.
- **Risk:** money on DropCard/LedgerRow/G4 (santim → `formatEtb`); G6's offset and long-break format; G7 shows the
  caller's masked number only; the i18n checker change; no frames exported, so every visual value is chosen.
- **User's decisions (plan gate):** G6 drops the duration; G4 retry "Try again · ETB 100"; contract sync left for its
  own PR; the copy drafts.
- **Review round 1:** 1 MAJOR (TalkBack heard nothing on busy buttons) + 38 MINOR across 8 reviewers; fixes in
  the commit after `4ff7906` (Review findings).
- **Not done:** wiring into screens (F04/F07/F09/F10); a server offset for G6 outside the live room (F10).

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), Vitest, golden, i18n key check, contract types, Prettier, static-export source | PASS | `pnpm check` |
| static export build (live) | PASS | `pnpm build` |
| size budget | PASS — **229.45–229.66 kB** of 300 kB per route (final run) | `pnpm size` |
| Playwright `live` / `static` / `dev` / `stories` | PASS — 14 / 74 / 2 / 106 (final run) | `pnpm verify` |
| Storybook build | PASS | `pnpm storybook:build` |

`pnpm verify` → exit 0 on the first run (before review: stories 102, size 229.33–229.53 kB) and again after the
review fixes (final: stories 106 — the nav-slot check now runs on all three nav stories — no retries in either run).
Vitest (final): ui 197, core-ts 136 (golden rows included), api 332, config 44, miniapp 49, live 16, i18n 15,
telebirr 15, scripts 93. The `dev` project reused your running `pnpm dev` (it answered 200). **Size for the next perf
review: 229.45–229.66 kB** (F03a on main: 228.73–228.94, +0.7 kB — CSS for the new components' utilities, which
`styles.css` scans from `packages/ui/src`, and the new copy; no component JS reaches an app yet).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 every state in Storybook, am + en, with a screenshot | PASS | `stories.test.tsx` › "every state in the coverage table has a story" + 50 "renders in am/en" for the 25 new stories; 50 PNGs (Screens) |
| 2 axe zero violations | PASS | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › "no axe violations" — 106 passed (final run) |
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

| *Review round 1 fixes* | |
| `DropCard.test.tsx` › "busy locks the button with aria-busy; a tap does nothing" (A1) | DropCard's `busyLabel` removed |
| `Sheet.test.tsx` › "a busy primary reads its busyLabel next to the price" + `States.test.tsx` › "G4 … can't be closed while the retry waits for telebirr" (A1) | Sheet no longer passes the primary's `busyLabel` |
| `States.test.tsx` › "G3 … Try again … locks while busy…" / "G7 … Call me again locks while busy…" (A2) | G3's / G7's `busyLabel` removed |
| `States.test.tsx` › "G1 … card skeletons, busy and decorative…" / "… slow-network note … status region…" (A3) | a status region put back inside the busy subtree |
| `States.test.tsx` › "G3 retrying a charge" (both) (M2) | `retryAmountSantim` ignored |
| `States.test.tsx` › "no end time (an exclusion without one, a bad date)…" (Q1, L2) | the countdown rendered without the date check (RangeError) |
| `States.test.tsx` › "runs on the live clock's 250 ms ticker…" (L1) | `useNow(1000)` |
| `States.render.test.tsx` › "a tick re-renders only the countdown, not the state around it" (Q2, P1) | `OnBreak` subscribed to the ticker too |
| `States.test.tsx` › "a break already over reports onEnded once, even under StrictMode's double effects" (L4, Q6) | the once-only guard removed (first seen green with StrictMode inside the provider; rewritten with root StrictMode, as Next renders, and then it failed) |
| `States.test.tsx` › "a number with more digits than a masked one is not shown at all" (SEC1) | the digit guard always true |
| `States.test.tsx` › "keeps the number on one line (no-break spaces)…" (Q3) | `keepTogether` a no-op (the escape now written `\u00a0` in code and test) |
| `Stepper.test.tsx` › "an ordered list…" / "…Done is read in Amharic" (A5) | the comma added in code again |
| `DropCard.test.tsx` › "only https (or inline data) photos load…" (SEC2, P4) | any scheme accepted; `priority` ignored |
| `DropCard.test.tsx` › "the button is described by the drop's name…" (A6) | `describedBy` removed |
| `Tabs.test.tsx` › "a tap selects; the panel …" (A8) | the panel's `tabIndex` removed |
| `BottomNav.test.tsx` › "three equal slots…" + `e2e/stories.spec.ts` › "BottomNav › <story> floats fully on screen in fixed slots" (D1, safe area) | flex slots (3 Chromium failures: the Amharic pill pushed its neighbours); `max(1rem, inset)` |
| `stories.test.tsx` › "States › G4PaymentFailed renders in am / en" (M3) | the retry label without its amount (the row still showed ETB 100) |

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

## Review findings

Panel: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer (core-ts clock code), security-reviewer,
design-match, a11y-i18n, perf-budget (contract-keeper not run: no API, MSW or live types in the diff). Verdicts: 7
PASS, a11y-i18n FAIL (A1). Fixes land together after `4ff7906`; each has a test that fails without it (Tests proven).

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| A1 | a11y-i18n | MAJOR | Busy join button and G4's retry announced nothing to TalkBack (`aria-busy` only) | fixed: `common.busy` "Please wait…" as `busyLabel` on DropCard; Sheet passes `primary.busyLabel`; G4 uses it |
| A2 | a11y-i18n | MINOR | Same on G2 alerts, G3 retry, G7 call again | fixed: the same `busyLabel` |
| A3 | a11y-i18n (+ quality note) | MINOR | G1's status region inside the `aria-busy` subtree may never be read | fixed: only the skeletons are busy; the region is their sibling |
| A4 / D3 | a11y-i18n, design-match | MINOR | Amharic G6 label ended on a stranded "በ" | fixed: `states.breakEnds` "Time left in your break" / "እረፍትዎ እስኪያልቅ የቀረው ጊዜ" (draft) |
| A5 | a11y-i18n (+ spec note) | MINOR | Stepper added ", " in code after "Done" | fixed: the comma is in the message ("Done," / "ተጠናቋል፣") |
| A6 | a11y-i18n | MINOR | Card buttons don't say which drop | fixed: `Button.describedBy` → the card's name; links for enter/joined → F04 note |
| A7 | a11y-i18n | MINOR | G3 offline icon 2.9:1 on surface | fixed: white circle (3.3:1) |
| A8 | a11y-i18n | MINOR | Tab panel not reachable when its content has nothing to focus | fixed: `tabIndex={0}` + focus ring |
| M1 | money | MINOR | G4 doc wider than `FAILED`: a timeout could show "You weren't charged" and a second top-up | fixed: prop doc (only `FAILED`, never PENDING/timeout; new key for the retry); F07 spec note |
| M2 | money | MINOR | G3 "Try again" can re-send a charge without its price | fixed: `retryAmountSantim` → "Try again · ETB 10" |
| M3 | money | MINOR | Coverage matched money with a loose regex over the dialog | fixed: the button's own text; Amharic exact-name test |
| L1 | live-clock | MINOR | 1 000 ms ticker lags / skips a second; a second interval beside the live clock's | fixed: `useNow(250)` |
| L2 / Q1 | live-clock, quality | MINOR | `EXCLUDED` / null `breakUntil` → `Date.parse` NaN → RangeError in render | fixed: `breakUntil: string \| null`, no countdown when missing or unparseable; doc → `/me.excludedUntil` |
| L3 | live-clock | MINOR | Outside the live room the offset will be 0 everywhere | doc: a real offset required; F10 spec note names candidate sources (follow-up) |
| L4 / Q6 | live-clock, quality | MINOR | No "ended" signal; a `setTimeout` for a 30-day break overflows | fixed: `onEnded`, once (StrictMode-safe) |
| L5 / Q4 | live-clock, quality | MINOR | G6 assertions were substrings | fixed: exact text; an hours case added |
| Q2 / P1 | quality, perf | MINOR | Each tick re-rendered the whole G6 state | fixed: `BreakCountdown` child; render-count test |
| Q3 | quality (+ a11y note) | MINOR | Raw invisible U+00A0 in code and test | fixed: `\u00a0` escapes; test also asserts no plain space |
| Q5 | quality | MINOR | Pages must guess the padding under the floating nav | fixed: `BOTTOM_NAV_SPACE` export (used in the story) |
| SEC1 | security | MINOR | `phoneMasked={claim.contactPhone}` type-checks and would leak a full number | fixed: G7 drops any string with more than 6 digits (`states.urBodyNoPhone`, draft); F09 spec note: bind `maskMsisdn(claim.contactPhone)` |
| SEC2 | security | MINOR | `imageUrl` of any scheme into `<img>` | fixed: `https:` / `data:` only, `referrerPolicy="no-referrer"` |
| SEC3 | security | MINOR | `hrefs` accepts any string | fixed: typed `` `/${string}` `` (the story's `#…` hrefs failed typecheck) |
| D1 | design-match | MINOR | Inactive nav icons moved between pages | fixed: a 3-column grid (flex slots still grew with the Amharic pill) + Chromium check |
| D2 | design-match | MINOR | G6 link floated ~40 px below the card | fixed: tighter actions margin after extra content |
| D4 | design-match | MINOR | Stepper connector didn't reach the markers | fixed: it spans marker to marker; still `line` (faint) — Deviations |
| D5 | design-match | MINOR | One-word last lines in G5/G6 bodies | fixed: `text-balance` |
| safe area | design-match note | MINOR | Nav sat on the inset, not 16 px above it | fixed: `calc(1rem + env(safe-area-inset-bottom))` |
| P2 | perf | MINOR | Icons not tree-shakable | fixed: `/*#__PURE__*/` on every `icon()` |
| P3 | perf | MINOR | `States` bundles all seven states | follow-up: F04 watches its size figure (spec note) |
| P4 | perf | MINOR | First card's photo always lazy | fixed: `priority` (eager, `fetchPriority="high"`) |
| P5 | perf | MINOR | A ticking badge string would re-render the card list | fixed: documented (a badge clock is its own component); F04 note |
| P6 | perf | MINOR | Both catalogues ship on every route (pre-existing) | follow-up: lazy-load the non-default language |
| S1 | spec | MINOR | Report counted 30 stories / 60 renders | fixed: 25 / 50 |
| S2 | spec | MINOR | Plan named `PhoneOffIcon`, `claim.callAgain` | fixed in plan.md |
| S3 | spec | MINOR | Report lacked Gaps / findings / follow-ups | fixed: this section, Gaps, Follow-ups |

Notes (no decision needed): G2 disabling "Try a practice drop" and G7 disabling "Change phone number" while busy follow
the Sheet's rule (the outcome is never hidden), not a source; `states.pfBody` "You weren't charged" is the design's
copy and true only for `FAILED` (M1); the joined card repeats "ተቀላቅለዋል" on its button and count line as the
English design does ("Joined" / "joined") — for the copywriter; G5's title repeating the body's first sentence was
approved (Q4); Amharic `breakLeft` has only an `other` branch, like `home.freeBids`.

## Gaps

- **No frames exported:** every visual value in Deviations was chosen from design-spec §2–§4; `design-match` must
  re-check once DesignSystem, DesignSystem2 and States are exported.
- **G6's offset:** correct only with a real `serverOffsetMs`; outside the live room none exists yet (F10 follow-up).
- **G6 copy** for an operations exclusion and the 6-month self-exclusion is open (F10); design-spec §6 sends
  `EXCLUDED` to "G6 with breakUntil" while the contract's problem has no end time.
- **Amharic drafts:** nine strings from this task wait for the native copywriter (`packages/i18n/README.md`).
- **TalkBack itself** was not run: busy announcements are checked as accessible names in jsdom and axe in Chromium.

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

## What changed

- `packages/ui` gains the rest of the F03 kit: `Tabs`, `BottomNav` (+ `BOTTOM_NAV_SPACE`), `DropCard`, `LedgerRow`,
  `Stepper` and `States` (G1–G7), each with stories in am and en and behaviour tests; `Button` gets `secondary` and
  `describedBy`, `Sheet` passes its primary's `busyLabel`; 8 icons (all icons now tree-shakable).
- core-ts `countdownParts` turns a long countdown into days + `h:mm:ss`; G6 counts down to `breakUntil` with it on the
  shared 250 ms ticker, in server time, and reports `onEnded` once.
- 9 new messages and 2 changed ones in am and en (Amharic drafts listed for the copywriter); the i18n key check
  accepts a message of only a sign and placeholders.
- The story harness covers the 25 new stories (coverage, state checks, axe, 48 px, Amharic, 360 px) plus Chromium
  checks for G1's reduced motion, the tabs keys and the nav's fixed slots.
- Notes for F04, F07, F09 and F10 on wiring these parts (G4 only on `FAILED`, G7's masked binding, G6's offset and
  `onEnded`, the nav's page padding, the first card's `priority`).

## Contract requests

None. Possible later ones, noted in the F09 and F10 specs: `Claim.contactPhoneMasked`; `serverTime` on `/me`.

## Follow-ups

- **F10:** a server offset for G6 outside the live room; G6 copy for an operations exclusion / 6-month
  self-exclusion; the design-spec §6 vs contract conflict for `EXCLUDED` (spec note).
- **F04:** watch the size figure once Home imports `States` (all seven states ship together; split if it jumps, P3);
  decide whether "Enter live" / "Joined" are links (A6).
- **F09:** bind G7 to `maskMsisdn(claim.contactPhone)` (spec note).
- **i18n:** load only the current language's catalogue (both ship on every route today, P6).
- **Copywriter:** the nine F03c Amharic drafts (`packages/i18n/README.md`).
- **design-match** re-check of every F03c story once the DesignSystem, DesignSystem2 and States frames are exported.
- **Contracts:** `contracts: sync 0.2.0` as its own PR (gate Q3).
