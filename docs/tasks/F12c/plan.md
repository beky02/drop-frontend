# F12c — plan (the re-review's later pass, and free entry)

**Auto-approved** (chain and lane mode, lane A; the PM's brief, 29 Nov 2026). Scoped by the lead: L, about 4–5 h as one
task; split into F12c (this) and F12d (F12a's MINORs, after F40).

## Understanding
The second half of the combined re-review: 28 BACKLOG §1 rows whose fixed code still runs (V2 reuses many V1 hooks)
get a read-only panel on main's current code, each original finding marked still fixed, regressed or moot, and each new
BLOCKER or MAJOR fixed red then green. Alongside, the owner's decision on free entry: wherever a drop's entry fee shows
and it is 0, the screen says "Free" (en) / "ነፃ" (am), never "ETB 0". The lines are drafted by script from approved
strings and checked once by the owner before they ship.

## Doc conflicts and decisions
- **Free entry (the owner, through the PM, 29 Nov 2026):** "Free" everywhere, like the cards' approved "Join · Free" /
  "ይቀላቀሉ · ነፃ". The drafted list (`free-entry-lines.md`) went to the PM for the owner's check; the open choices are
  line 3 (or hide the note), 6 (or the cards' "Join · Free"), 7. Built with the drafts; nothing merges before the answer.
- **Assumption:** `docs/v2/money-copy.md` has no Free row; the approved lines are added there after the check.
- **Free is the server's figure:** `entryFeeSantim === 0` before the join, `entryPaidSantim === 0` after it; a null or
  missing figure is not free (it keeps today's line).
- **The consent tick stays** for a free entry: the server still asks for it (`ENTRY_FEE_ACK_REQUIRED`); the live sheet's
  warning stays (the owner may say otherwise).
- **Split (the lead):** F12d takes F12a's MINORs, weak guards, notes and the D5 latch after F40 merges (many sit in F40's
  files). F12b depends on F12c (the PM: no longer on F11).
- **Lane B:** F40 (the Back fix) owns `lib/back.tsx` and the Back controls in `drop-detail.tsx`, `room-screen.tsx`,
  `wait-screen.tsx` and the other screens; F12c changes only `drop-detail.tsx`'s toast and cost-line arguments, through a
  helper. No contract sync (0.13.26 is F30e's); no `core-ts` edit expected.
- **Panel:** money, security, live-clock, quality, contract, design-match, spec-verifier. a11y-i18n stays out (the
  owner's tests-for-reviewers rule, 26 Nov); the Amharic is checked by `checkScreen()`, the i18n check and the owner.
- **One review pass:** the 28-row panel reads main's code now, in parallel with the free-entry build; the free-entry diff
  gets its own pass (money, design-match) once built. Fixes after either are proven, not re-reviewed.

## Design
- **Free entry:**
  - `features/join/entry-label.ts`: `isFreeEntry(santim)` (exactly 0) and the label helpers each place needs.
  - Detail: `detail-bar.tsx` (Join, Join live; the note under it), `drop-detail.tsx` (the cost line's and the toast's
    entry argument).
  - Join sheet `join/join-sheet.tsx`: the entry row's value, no before → after row, no "Paid from your DROP balance"
    foot, the button.
  - Waiting room `wait/components/get-ready.tsx` (the "Entry paid" row); You're in `join/joined-screen.tsx` (its row).
  - i18n (en, am, by script): `dropDetail.{joinLiveFree,noteFree,costLineFree}`, `join.sheet.{free,payFree,toastFree}`,
    `waitingRoom.c.entryFree`, `join.joined.entryFreeL` — or the existing keys where a line is already one.
  - No API or contract change; amounts still from the server (`entryFeeSantim`, `entryPaidSantim`).
- **The panel's globs:** F12a's report, "F12c's rows". Rows: F04d, F04e, F05d, F05e, F05f, F05g, 0.10.0 sync, F06a,
  F06b, F06c, F06e, F06h, F07a, F07b, F10a, F20a, F20c, F21a, F21d, F23b, F25b (sim half), F27c, F28a, F30d, F31b,
  F34b, F35, F36.

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Detail | `/drop?id=` | free (before the drop) | e2e detail: a drop with `entryFeeSantim` 0 in the mock | `detail-free-{am,en}` |
| V2Join | the join sheet | free | the same drop, Join tapped | `join-free-{am,en}` |
| V2Waiting | `/drop/wait?id=` | free, a four-digit balance (F29b D1's guard) | the mock's free drop joined, balance ≥ ETB 1,000 | `wait-free-{am,en}` |
| V2Joined, V2JoinLive | C4, the live sheet | free | unit tests (exact text in en and am) | — |

## Files
- `apps/miniapp/src/features/join/entry-label.ts` (new), `detail-bar.tsx`, `drop-detail.tsx` (two arguments),
  `join-sheet.tsx`, `joined-screen.tsx`, `get-ready.tsx`, and their tests.
- `packages/i18n/src/messages/{dropDetail,join,waitingRoom}/{en,am}.json` (the Free lines, by script).
- `e2e/{detail,wait-room}.ts` and their specs (the free states); the mock's free drop if the sample has none.
- `docs/tasks/F12c/**`, `docs/tasks/F12d/spec.md` (`docs/v2/money-copy.md`: the PM recorded the approved lines on main).
- **Outside `owns`** (the free-entry money review's M1; the PM's OK, 29 Nov): `features/result/result-screen.tsx` and
  `features/result/components/share-card.tsx`, their entry lines only (lane B's F40 changes only their BackBar line);
  `packages/i18n/src/messages/{result,resultStates}/{en,am}.json` (lines 10–12).
- Fixes: only the files the panel's findings name, inside `owns`.

## Acceptance criteria → tests
| AC | test / evidence | how |
|---|---|---|
| 1 | report.md "Every row" | one row per §1 row of the 28, with verdict, file:line, test and reviewer |
| 2 | report.md "Review findings"; `pnpm verify` | each BLOCKER/MAJOR fixed red then green, or justified |
| 3 | `detail-bar.test.tsx`, `drop-detail.test.tsx`, `join-sheet.test.tsx`, `joined-screen.test.tsx`, `get-ready.test.tsx` "free entry …"; e2e `detail-free`, `join-free`, `wait-free` | exact en and am text, no "ETB 0"; a paid entry unchanged |
| 4 | the PM's message with the owner's answer; `money-copy.md`'s rows | before the shipping commit |

## Risks
- **Money:** "free" decided from anything but the server's 0 (a null `entryPaidSantim`): `isFreeEntry` takes only an
  exact 0, tested with null. The price stays on every chargeable button (a free one says Free).
- **Merge:** F40 meets `drop-detail.tsx`; the edit is two arguments.
- **Amharic:** pasted by script from the approved strings, checked char by char in the echo.
- **Scope:** a panel finding past ~30 min becomes an F12d row.

## Out of scope
F12d's items; F12b's devices; contract syncs; `apps/admin`; F40's Back controls.

## Sub-tasks
F12c (this), F12d (spec written; the README row is the PM's).
