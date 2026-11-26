# F24 — plan

**Auto-approved** (chain mode, lane A, started by /pm, 26 Nov 2026). The owner's answers 1–6 came with the start
message and count as gate answers.

## Understanding
F24 gives every V2 screen task one kit and one shell. It is ~9 h of work (the lead: 29 components and ~130 state
cases, tokens, dates, two stores, the shell, its e2e), past the speed-up's ~4 h line, so it splits the way the owner
said: **F24a, the kit** (this session now: `@drop/ui/kit`, its tokens, copy and dates; F24's ACs 1–6, 9 and 10's kit
part) and **F24b, the shell** (zustand, the shell, the axe rule scope, `e2e/shell.spec.ts`; ACs 7, 8 and 10's shell
part). Nothing V1 renders changes in F24a: the kit sits beside V1, and no app imports it yet.

## Doc conflicts and decisions
- **D1 (the owner, 26 Nov, answer 1):** the five canvas contradictions follow 05-design-system (design-spec §2 item
  17): WalletChip `+` mint; active tab indigo with the mint indicator; 4 tabs; (Claim smart button and story phase line
  are F30/F35's).
- **D2 (answer 2):** `--c-avatar-2` and `--c-avatar-4` darken until white initials reach 4.5:1 at the drawn size
  (contrast test).
- **D3 (answer 3):** new `--c-muted-strong` (≥ 4.5:1 on white and paper) for icons and placeholders that carry meaning;
  decorative icons keep `--c-muted`.
- **D4 (answer 4):** focus is the kit utility `focus-ring` (2 px indigo outline, 2 px offset, a white halo), never a
  global `:focus-visible` rule (V1 unchanged); field borders use new `--c-field-line` at ≥ 3:1 on white and paper.
- **D5 (answers 5–6):** F24b's.
- **D6 (split):** F24a / F24b as above (the owner's rule "kit first, then shell"). The lead offered a third cut of
  F24a at the Drops group; not taken: the owner said two parts, and F24a's components are built in parallel.
- **D7 (copy, conflict settled by the spec):** `docs/v2/money-copy.md` has `dropCard.phaseLast` "Last call · resets to
  {time}" as **pending**, and pending lines don't ship. F24's spec says to draft "Last call" in `common` for the kit and
  list it for the owner's review; design-spec §2 item 5 names LAST "Last call". So: the kit's phase words
  (`common.phaseLast` "Last call" / "የመጨረሻ ጥሪ", money-copy's draft) ship as kit copy, flagged for review; `dropCard`
  gets no `phaseLast` and no `bidRange` ("Bids ETB 2–40" isn't in the sheet) until the sheet approves them. `dropCard`'s
  other lines are slots of the handoff's, `join` / `joinLive` as the sheet's `existing` rows.
- **D8:** DropCard takes its CTA, meta and phase line as props (screens own their copy); the kit reads only `common`, so
  F24a adds no `WithMessages`.
- **D9:** "ETB •••" (WalletChip hidden) is built from `formatEtb` with its digits masked: messages never write "ETB".
- **D10:** ToastHost renders the toasts it is given (top, `role="status"`); the 4 s auto-hide is the store's (F24b,
  AC7), so one timer owns it.
- **D11:** kit transitions always name a `--m-*` duration (0 ms under reduced motion); `tokens.test` refuses a bare
  `transition`/`animate-` in kit files (F20c A7, kit only; Tailwind's global default waits for F36).
- **D12 (F23, lane B):** no shared file. The V1 ClockCapsule, StartCountdown, PhaseBadge, BottomNav, Button, Sheet stay
  as they are; their V2 pieces are new files in `kit/`.
- Assumptions: the kit takes values as props (no queries); `Me.unreadNotifications` is F24b's (contract 0.13.x, F23);
  "Tonight" reads "Today" (spec Notes).

## Design (F24a)
No contract operation, query, idempotency key or live state. Amounts arrive in santim and render through
`useFormatEtb()`.
- **Entry:** `packages/ui/package.json` `exports["./kit"] = "./src/kit/index.ts"`; one named export per component.
- **Tokens (tokens.css, styles.css):** D2–D4, `text-v2-para` (15/22, Amharic 15/23), `ring-field`, `focus-ring`.
- **Copy (`common`, en + am):** `navLabel`, `navHome`, `navDrops`, `navWinners`, `navMe`, `close`, `clear`,
  `bell` ({count, plural}), `walletLink`, `balance`, `unitDays/Hrs/Min/Sec`, `statusLive/Upcoming/Ended`,
  `phaseWarmup/Heating/Hot/Final/Last`, `resetsTo` ({time}), `clockLabel`, `prizeWorth`, `details`, `problem`,
  `verifiedHidden`. Sources: handoff `common`, `dropCard`, `liveRoom`, `dropDetail`, `auth.clear`; V1
  `live.clockLabel`; "Last call" money-copy's draft (D7). V1's `common` keys unchanged.
- **Dates:** `core-ts/ethiopian-date.ts` `toEthiopian({y,m,d})` (pure, no Date.now); `format.ts`
  `useFormatDate()` gains `dateLine(iso, nowMs, { ethiopian? })`: Today/Tomorrow/Yesterday or the date, 12-hour time,
  Addis time, optional "Hidar 17, 2019 E.C." / "ኅዳር 17 ቀን 2019 ዓ.ም." (month names from 05-design-system §8).
- **G3:** `states.offBody` "Wi‑Fi" with U+2011 in en and am.

### The kit, component by component (AC1's state list)
| Group | Component | States tested |
|---|---|---|
| Chrome | AppHeader | logo (no title) · title · bell with count (aria-label has it) · bell without count · with WalletChip · without (signed out) |
| | WalletChip | amount · hidden "ETB •••" · low (amber ring) · link to `/me/wallet` with its label · mint `+` |
| | BackBar | title · back link to `backTo` (48 px) · right slot |
| | BottomNav | each of 4 active (`aria-current="page"` on it only) · `aria-label` Main · links |
| Actions | Button | 6 variants × default, loading (spinner, locked label, `aria-busy`), disabled · tap latch |
| | StickyActionBar | left + button + note · without note |
| Drops | StatusPill | live (dot) · upcoming · ended |
| | CountdownBoxes | with days · days hidden at 0 · zero · tabular |
| | PhaseLabel | each kind's word · FINAL/LAST final style · resets line from `resetS` |
| | ClockPanel | 5 kinds × card/live: red only FINAL/LAST, the word (LAST "Last call"), "resets to m:ss", tabular, `role="timer"` |
| | DropCard | live · upcoming · joined (CTA href, whole card → detail) |
| | MiniDropCard | state line · link |
| | PrizeCard | with code + Details · without |
| Feedback | Sheet | open/closed · focus trap · Escape · × · focus return · thumbnail/title |
| | Toast | tones · `role="status"` |
| | ToastHost | renders a list top-anchored · dismiss callback |
| | Banner | 4 tones × with/without action |
| | EmptyState | with CTA · with secondary · without |
| | Skeleton | default · reduced motion (no animation) |
| Lists | RowLink | icon, title, sub, badge, href (60 px) |
| | RowGroup | title + rows |
| | SupportRow | copies the code, then opens `/help` · copy fails → still opens |
| | Avatar | same colour for a nickname · spread over the palette · initial (Ethiopic too) |
| | MaskedPhone | API mask shown · null → "Verified · number hidden" · too many digits → hidden (AC3) |
| | FilterChips | `aria-pressed` · selected style · counts · 48 px hit area |
| | SearchField | placeholder · clear |
| | TextField | label · help · error · trailing |
| | PhoneField | `+251` cell · clear × · error ring |
| | ChecklistCard | done · to do · amber · folded/open · with/without footer action |

## Screens and states
No route renders the kit in F24a. G3 (V1 States, `/` offline) keeps its F20e screenshot, now with "Wi‑Fi" whole.
| Frame | Route | State | How | Screenshot |
|---|---|---|---|---|
| States G3 | `/` offline | Wi‑Fi on one line | F20e's home spec | its existing names |
The kit's look is checked against the boards in code review (design-match) and on screen when F24b's shell and F26+
render it (Gaps).

## Files (F24a)
- `packages/ui/src/kit/<component>/<Name>.tsx` + `.test.tsx` (29), `kit/index.ts`.
- `packages/ui/package.json`: the `./kit` entry.
- `packages/ui/tokens.css`, `styles.css`, `src/tokens.test.ts`, `src/contrast.test.ts`: D2–D4, D11, `text-v2-para`.
- `packages/i18n/src/messages/common/*`, `dropCard/*`, `states/*` (G3).
- `packages/i18n/src/format.ts`: `useDateLine()` (AC6).
- `packages/core-ts/src/ethiopian-date.ts`, `.test.ts`, `index.ts`; `index.test.ts` (its export list is pinned).
- `packages/i18n/src/index.ts` (exports `useDateLine`), `date-line.test.tsx` (AC6), `messages.test.tsx` (AC9's check).
- `packages/ui/src/kit/icons.tsx`: the V2 icons V1's set lacks (home, trophy, user, search, close, copy, help).
- `docs/tasks/F24/plan.md`, `docs/tasks/F24a/**`, `docs/tasks/F24b/spec.md`, `docs/tasks/F24/spec.md` (split line).

## Acceptance criteria → tests (F24a)
| AC | Test | How |
|---|---|---|
| 1 | `kit/<name>/<Name>.test.tsx` (29) | one case per row of the table above |
| 2 | `ClockPanel.test.tsx` | 5 kinds × 2 sizes, colour, word, resets, tabular |
| 3 | `MaskedPhone.test.tsx` | mask, null, too many digits |
| 4 | `Avatar.test.tsx` | stable, spread |
| 5 | `Sheet.test.tsx` | trap, Escape, ×, return |
| 6 | `ethiopian-date.test.ts`, `format` test | the three dates, leap Pagume 6, Today/Tomorrow/Yesterday in Addis time |
| 9 | `messages.test.tsx`-style check + G3 screenshot | no plain "Wi-Fi" in `common`/`states` |
| 10 | `pnpm size` before/after | measured +3.09 kB on every route (≈ 2.1 kB the kit's CSS in the shared stylesheet, ≈ 1.0 kB `common`'s copy; F24a report), none over 290 KB |
| D2–D4 | `contrast.test.ts` | avatar 4.5:1, muted-strong 4.5:1, field line 3:1 |

## Risks
- Privacy: MaskedPhone shows only the API's mask (`shownMask`), never more digits than a mask keeps (AC3).
- a11y: every hit area ≥ 48 px, Amharic ≥ 13 px / 1.5 (V2 text utilities), focus visible on any surface, phases as words.
- Bundle: no route renders the kit yet, but Tailwind emits its classes into the one stylesheet every route loads (≈ 2.1 kB) and `common` grows (≈ 1.0 kB): +3.09 kB on every route, largest 277.83 kB (F24a report).
- Lane B: no V1 file edited (D12).

## Out of scope
F24b's whole part; one-feature components (F24 Out); `/config`; deleting V1 (F36).

## Sub-tasks
F24a (this), F24b (`docs/tasks/F24b/spec.md`, depends on F24a).
