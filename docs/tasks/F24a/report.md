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
