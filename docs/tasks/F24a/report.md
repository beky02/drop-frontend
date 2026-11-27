# F24a — report

## Review brief
- **Split:** F24 (~9 h by the lead) → F24a, the kit (this branch) and F24b, the shell, zustand and `e2e/shell.spec.ts`
  (`docs/tasks/F24b/spec.md`), by the owner's speed-up rule "kit first, then shell" (plan D6).
- **The kit:** 29 components in `packages/ui/src/kit/<name>/` (+ `kit/link.tsx`, `kit/icons.tsx`), exported only through
  `@drop/ui/kit` (`packages/ui/package.json`), each with its per-state Vitest file (238 kit tests). V1 and `@drop/ui`
  untouched; no app imports the kit yet. Built in four parallel groups, then one link shape and the index unified.
- **Tokens (the owner's answers 2–4):** `tokens.css` — avatar-2/4 darkened (5.18, 5.30 : 1 with white), new
  `--c-muted-strong` (meaningful icons and placeholders, ≥ 4.5:1), `--c-field-line` + `--ring-field` (3:1), `--lh-para`;
  `styles.css` — their utilities, `text-v2-para`, the kit-only `focus-ring` utility (outer offset outline + white halo,
  composed with the element's shadows); `contrast.test.ts`, `tokens.test.ts` (additions named; kit motion guard).
- **Copy:** `common` gains the kit's words (handoff/V1 sources; "Last call" drafted from money-copy's pending row, D7)
  and the date words with the 13 Ethiopian months; `dropCard` filled with slots minus the sheet's pending/unlisted lines;
  `states.offBody` "Wi‑Fi" with U+2011.
- **Dates:** `core-ts/ethiopian-date.ts` (`toEthiopian`, pure) and `@drop/i18n`'s `useDateLine()` (Addis time, now passed in).
- **Risk:** MaskedPhone (privacy, AC3) shows only `shownMask()`'s answer; size: +3.09 kB on every route (below).
- **Not done:** F24b; one-feature components; DropCard's CTA on the kit Button (follow-up).

## Size (`pnpm size`, gzipped first load, kB; before = main after F21c, `09dfbbc`'s verify)
Every route **+3.09–3.10 kB** (largest `/drop/live` 274.73 → 277.83; `/` 255.31 → 258.41; `/wallet` 242.63 → 245.73).
Attributed by rebuilding without the kit in Tailwind's scan: **≈ 2.1 kB is the kit's CSS** (Tailwind emits every class
`packages/ui/src` uses into the one stylesheet every route loads, kit included, though no route renders it yet), **≈ 1.0
kB is `common`'s new copy** (388 → 1,390 B gzipped JSON, both languages, on every route). Both are what F24b's shell
and F26+ need on every route; under the 290 KB line. The plan's "≈ 0" was wrong (it counted JS only).

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| check | PASS (ui 764, miniapp 1082, i18n 36, core-ts 170, api 1305, live 222; i18n keys; prettier) | `pnpm check` |
| build | PASS (37 routes) | `pnpm build` |
| size | PASS, every route +3.09 kB, largest 277.83 | `pnpm size` |
| e2e | PASS 301 (home with G3, routes, check-screen, smoke, messages) | `playwright test … --project=static` |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| `ethiopian-date.test.ts` › the leap year's Pagume 6 | the cycle's 4th-year clamp removed: 1 failed |
| `date-line.test.tsx` › in Addis time, not the phone's zone | calendar day taken in UTC: 2 failed |
| `messages.test.tsx` › G3's Wi‑Fi stays whole | `states/en` back to "Wi-Fi": 1 failed |
| `contrast.test.ts` / `tokens.test.ts` | the old handoff avatar values and an undeclared token fail them (seen while building: "avatar-2 expected 5.18 < 4.5", "extra tokens") |
| `ClockPanel.test.tsx` (AC2) | red panel also in HOT: 2 failed · LAST not red: 2 failed |
| `MaskedPhone.test.tsx` (AC3) | the raw value shown instead of `shownMask()`: 5 failed |
| `Avatar.test.tsx` (AC4) | one colour for every nickname: 1 failed |
| `Sheet.test.tsx` (AC5) | Escape ignored: 1 failed (the trap tests put controls outside the sheet, so they fail without the trap: group C) |
| `BottomNav.test.tsx` | `aria-current` on every tab: 4 failed |

## Deviations from the design (the four groups' notes, kept)
- 12 px words → 13 px `text-caption` everywhere they can be Amharic (design-spec §2.2); hit areas 48 px (bell, back,
  chips) where boards draw 36–44.
- Chrome: AppHeader title `text-h3` (boards 22/28); top bars white and sticky; BottomNav a full-width docked bar (05 §3)
  with a 6 px mint dot, not the board's floating pill; secondary button ring 2 px (no 1.5 px token); WalletChip low ring
  `inset-ring-2 inset-ring-amber-text`; icons stay 20 px; the DROP wordmark is text.
- Drops: DropCard radius 16 (boards 24), stage 12; the prize amount one 20 px string; ClockPanel's card label "Time
  left" (no "Live clock" key); the live ClockPanel follows V2Live (paper pill, no shadow); CountdownBoxes hides days at
  0 (05; the Home board shows "00") and has no size prop yet (F28's waiting room needs one); `unitDays` has no plural
  for the screen-reader summary.
- Feedback: Sheet is a native `<dialog>` (inert page behind, above pinned bars), focus starts on its title, no subtitle
  prop yet (F27 may add `sub`); toasts use the tone tints (the boards draw a dark toast); Banner isn't a live region.
- Lists: RowGroup/ChecklistCard radius 16 (boards 20); ChecklistCard gained `sub`, `linkLabel`, `stateLabel`; field
  `error` is a string shown under the field.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | MET | 29 kit test files, one case per row of the plan's table (spec-verifier checked every row); `packages/ui` 774 tests pass |
| 2 | MET | `ClockPanel.test.tsx`: 5 kinds × card/live, red only FINAL/LAST, the word ("Last call"), "resets to m:ss", tabular; core-ts `formatCountdown` |
| 3 | MET | `MaskedPhone.test.tsx`: the API mask, null → "Verified · number hidden", 5 leaks hidden |
| 4 | MET | `Avatar.test.tsx`: stable, 48 nicknames over all 4 colours |
| 5 | MET | `Sheet.test.tsx` (19): trap both ways, Escape, ×, focus return; a stale close ignored |
| 6 | MET | `ethiopian-date.test.ts` (6, and 73,414 days checked against ICU's ethiopic calendar by the quality reviewer); `date-line.test.tsx` (5) under a pinned non-Addis, non-UTC zone |
| 9 | MET | `messages.test.tsx` › G3's Wi‑Fi; screenshots `home-offline-en.png`, `home-offline-am.png` (one line) |
| 10 (kit part) | MET on the 290 line | +3.09 kB per route, attributed above; largest 277.83 kB |

## Screens
No route renders the kit (F24b's shell and F26+ do). The one V1 screen that changed is G3: `home-offline-en.png` and
`home-offline-am.png` at 360×800 show "Wi‑Fi" on one line; design-match viewed both.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match | MAJOR | BottomNav was a docked bar with indigo text; the boards draw a floating pill with an indigo active tile | fixed in `f5e80e5`: the pill (12 px off sides and bottom, `rounded-lg`, `shadow-sheet`), active = indigo tile, white icon and label, mint indicator; the old nav fails 6 of the new tests |
| D2 | design-match | MAJOR | the card clock read "Time left"; boards and handoff say "Live clock" | fixed in `e98cc33`: `common.liveClock` (handoff en/am) shown, the timer keeps "Time left" as its name; red with the old label |
| Q1 | quality | MAJOR | DropCard took `remainingMs`: every tick re-rendered the whole card | fixed in `e98cc33`: a `clock` slot; render-count test (StatusPill renders unchanged across ticks, with a self-check that a re-rendering parent moves the count) |
| SEC1, Q4 | security, quality | MINOR | SupportRow passed any `helpHref` to `window.location.assign` (XSS/open redirect if fed from data) and did a full page load | fixed in `f5e80e5`: `/${string}` type, `internalPath()` guard (falls back to `/help/`), `navigate` required; 4 outside hrefs red without the guard |
| S4 | spec | MINOR | WalletChip always drew the top-up `+` and "Wallet, top up" (rule 12: top-ups hidden in phase 1) | fixed in `f5e80e5`: `topup` prop, off by default (no `+`, "Wallet"); AppHeader passes it; red with the default on |
| D3, D5, D6, D9 | design-match | MINOR | bell drawn 48, titles h3, DropCard inner radii, low chip without tint | fixed (`f5e80e5`, `e98cc33`): bell 40 inside 48, `text-h2` titles, stage 18 / panel 16, `bg-amber-tint` on low |
| Q3 | quality | MINOR | a stale `close` event could close a reopened sheet | fixed in `f5e80e5`: ignored while the dialog is open; red without the guard |
| S1, Q8 | spec, quality | MINOR | "not the phone's zone" only ruled out UTC on this EAT machine | fixed: the test pins `TZ=America/Los_Angeles`; a phone-day regression fails 2 tests |
| Q9 | quality | MINOR | the motion guard missed `transition-[…]` | fixed: matched, self-check red on the old pattern |
| Q10 | quality | MINOR | `focus-ring` dropped an outer `ring-*` while focused | fixed: the halo joins all of Tailwind's composed shadows |
| S2, S3, S5 | spec | MINOR | report sections, the plan's size row, owns | fixed in this commit |
| Q2 | quality | MINOR | the kit Sheet lacks V1's `step` and `fallbackFocus` | follow-up: before F27 uses it for A4 → A4b → Joined |
| Q5, Q6, Q7 | quality | MINOR | hrefs typed `string` vs `/${string}`; no `*Props` exports for most; PhoneField/SearchField close their input props | follow-ups (F24b/F26 when they first use them) |
| Q11 | quality | MINOR | a toast under an open modal Sheet is inert | follow-up for F24b (no toast while a kit Sheet is open, or the host inside it) |
| D4 | design-match | MINOR | the Home logo's indigo tile + mint mark | follow-up for F24b |
| SEC2, SEC3 | security | NOTE | other hrefs typed `string`; `shownMask` counts digits, not positions | notes (Q5 covers the types; SEC3 holds rule 9) |

Fixes after the panel are proven by breaks (Tests proven) and not re-reviewed (no BLOCKER).

## Tests proven (review fixes)
| Test | Broken to see it fail |
|---|---|
| `DropCard.test.tsx` › a tick re-renders only the clock | (self-checking) a parent re-rendering the card on each tick moves the count |
| `ClockPanel.test.tsx` › the card shows "Live clock" | the shown label back to `clockLabel`: 2 failed |
| `BottomNav.test.tsx` (pill, indigo tile) | the old docked nav: 6 failed |
| `SupportRow.test.tsx` › only an internal path reaches the link and navigate | guard removed: 4 failed |
| `WalletChip.test.tsx` › phase 1 by default | `topup` defaulting to on: 1 failed |
| `Sheet.test.tsx` › a stale close event | guard removed: 1 failed |
| `date-line.test.tsx` (pinned zone) | the phone's calendar day: 2 failed |
| `tokens.test.ts` › the motion guard's own check | the old pattern: 1 failed |

## Gaps
- No screen shows the kit yet: its look is reviewed in code against 05-design-system and the boards (design-match), and
  on screen when F24b's shell (AppHeader, BottomNav) and F26+ render it.
- The kit Sheet's multi-step focus (Q2) and the toast/sheet top layer (Q11) aren't built: F27 and F24b.

## Follow-ups
- F24b: the Home logo's mark (D4); toasts vs an open Sheet (Q11); pass `topup` from `/config` once F25 lands; the
  shell's BottomNav needs `BOTTOM_NAV_SPACE` on tab pages.
- Before F27: port V1 Sheet's `step` and `fallbackFocus` to the kit Sheet (Q2); an optional `sub` under its title.
- F26/F31: DropCard's CTA on the kit Button's link form (needs `describedBy` and an icon slot there); a 6-digit prize in
  Amharic at 360 px (design-match D7).
- Kit API (when first used): hrefs as internal paths everywhere (Q5, SEC2), `*Props` exports (Q6), PhoneField/
  SearchField pass input attributes through (Q7), CountdownBoxes size (F28), `unitDays` plural for the timer name.
- Tailwind's default transition duration under reduced motion for every file (F36).

## For the owner
- **Copy review:** `common.phaseLast` "Last call" / "የመጨረሻ ጥሪ" ships as kit copy while `docs/v2/money-copy.md` lists
  `dropCard.phaseLast` as pending (plan D7); `dropCard.phaseLast` and `dropCard.bidRange` stay out until the sheet
  approves them.
- **Size:** +3.09 kB on every route (kit CSS + `common` copy), under the 290 line.

## Final `pnpm verify`
On `0762358` (main `e6c30c4` already in the branch), under the cross-lane lock (taken 07:06:55, removed at the end):
**exit 0, 3 m 45 s**. check PASS (ui 774, miniapp 1082, i18n 36, core-ts 170, api 1305, live 222, config 57, telebirr
15, scripts 179); build PASS; size PASS (every route +3.15 kB against main, largest `/drop/live` 277.89 kB, smallest
245.79; the review fixes' classes added 0.06 kB to the lean gate's +3.09); e2e live 37, static 662, dev 2 passed; no
flaky test. `tokens.test.ts`'s four file scans now have a 20 s timeout: twice they passed 5 s by a few hundred ms while
the other lane's suite loaded the machine (load average 11–19); alone they take about 1 s, and no assertion changed.
