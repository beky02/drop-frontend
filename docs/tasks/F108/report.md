# F108 report — the notifications panel under the desktop bell

## Review brief
- **What:** from 1024 px the signed-in top bar's bell (still a link to `/me/notifications/`) opens a 420 px panel under
  it on a plain click: "Notifications" + Mark all as read, the inbox's rows (board tiles per kind, title, one line, short
  age, red dot), Notification settings › (to `/me/`), and the page's loading / empty / error / offline states.
- **Behaviour** (`features/notifications/desktop/use-bell-panel.tsx`, in the chrome chunk): open on the pathname it
  opened on, reset when the path changes (Back doesn't reopen it); Escape → closed, focus back on the bell; pointerdown
  outside or focus leaving → closed; a followed link → closed (a new-tab click leaves it open); modifier/middle click on
  the bell → the page; a chunk that fails → the page. Non-modal `role="dialog"` that takes focus.
- **Panel** (`bell-panel.tsx`, its own lazy chunk with the `notifications` copy and `bell-panel.module.css`): the page's
  query `notificationsPagesQuery(api, "all")` (2 min) and `useMarkRead` (one key per tap; re-reads, never patches).
  Rows in `panel-row.tsx` reuse `useNoticeView`; the age in `notice-age.ts` (Addis days).
- **Shared:** the page's states moved to `components/inbox-states.tsx` (page unchanged); `top-bar.tsx` wraps the bell
  (`chrome.module.css`: `.bellWrap`, mint-soft circle while open). Copy: `notifications.panel.*` (en + am from the board).
- **Risk:** focus/dismiss rules, `/` at 298.1 of 300 kB (nothing of the panel in any first load), lane B's top-bar edits
  (merged in cleanly).
- **Decisions** (plan D1–D14, no owner question): board icons by type, short age, age in `--c-muted-strong`, `:lang(am)`
  1.5 line-heights, bell stays a link, no Show more/tabs. **Outside owns:** `e2e/api-calls.spec.ts` (AC3's journey).
- **Not done:** a desktop `/me/notifications` page; preloading the chunk on hover.

## Automated gate
Final run on `b3be194e` (the e2e and size on its sources; the last commit only fills in this report) (fixes in, `main` 74d8c569 merged at c5eaa767: docs only):

| Check | Result | Command |
|---|---|---|
| Lint + typecheck (changed files) | PASS (0 errors; 9 warnings, all in files this task doesn't touch) | `pnpm check-changed` |
| Vitest, touched files | PASS: notifications + shell 149/149 before the D6 test; the panel's folder 19/19 after it | `pnpm exec vitest run src/features/notifications src/shell` (in apps/miniapp) |
| i18n keys | PASS (48 namespaces, am = en) | `node scripts/check-i18n.mjs` |
| Live build | PASS (static export, no MSW in out/) | `pnpm build` |
| Size | PASS: 34 routes < 300 kB; `/` 297.57, `/drops` 295.88, `/drop` 295.80, `/drop/live` 295.29, `/me` 293.75, `/drop/wait` 293.71 | `pnpm size` |
| Mock build | PASS | `pnpm build:mock` |
| Area e2e | PASS: 557/557, no retries, 12.1 min (notifications, shell, api-calls, every desktop-* spec incl. desktop-notifications 17/17) | `pnpm exec playwright test e2e/notifications.spec.ts e2e/shell.spec.ts e2e/api-calls.spec.ts e2e/desktop-*.spec.ts --project=static --workers=2` |

The run before the review fixes (on 19079a2a's mock build): the same files 557/557.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/desktop-notifications.spec.ts` › `desk-bell-panel-{1440,1024}-{en,am}` (box: 420 wide, top 70, right edge 116 px past the bell, 56 px header) + 5 state screens × 2 locales, each `checkScreen()` PASS |
| 2 | PASS | 〃 › `AC2: Tab reaches the bell, Enter opens, Escape closes and returns focus`; `bell-panel.test.tsx` › `AC2: Escape closes it and gives focus back to the bell` |
| 3 | PASS | `api-calls.spec.ts` › `(p) …` (cold Home 0 inbox reads; open 1; reopen 0); `bell-panel.test.tsx` › `AC3: …` (also: opening never reads `/me`) |
| 4 | PASS | `pnpm size` on the final live build: all 34 routes < 300 kB (`/` 297.57, the largest); panel strings/classes found only in a lazy chunk and the chrome chunk's CSS, none in `/`'s first-load files |
| 5 | PASS | the gate above: check-changed, touched Vitest, both builds, area e2e 557/557, size (all < 300 kB) |

## Tests proven
Each new test, then what was broken to see it fail (all restored):
- `bell-panel.test.tsx` › `AC3: no inbox read until …` — the panel's query given `staleTime: 0` (the reopen re-read).
- 〃 › `AC2: Escape closes it and gives focus back to the bell` — the bell's re-focus removed from the Escape handler.
- 〃 › `an unread row's link sends its one read mark and closes the panel` — the dialog's close-on-link removed.
- 〃 › `Mark all as read: {all, upTo} …` — `markAll` sent the oldest row's id instead of the newest.
- 〃 › `a click with a modifier key or the middle button follows the link` — the modifier check removed.
- 〃 › `a press outside closes it …` — the outside-pointerdown handler made a no-op.
- 〃 › `opens on the bell: … age and Unread …` — the space between the row's text and its age removed (the link's name
  ran together: "…ETB 101 minUnread"; this was a real bug found by the test, fixed before commit).
- 〃 › `a new page closes it, and coming back (Back, Forward) doesn't open it again` (review Q1) — the reset on a new
  path removed: red (the panel back on `/drops/`), restored: green.
- 〃 › `a row opened in a new tab (a modifier key) leaves the panel open` (Q2) — the modifier check in the dialog's
  close-on-link removed: red, restored: green.
- 〃 › `a click with a modifier key or the middle button …` (Q3, strengthened: each click on its own, default not
  prevented) — `ctrlKey` dropped from the bell's check: red (the Ctrl click opened it), restored: green.
- `use-bell-panel.test.tsx` › `the panel's chunk failing: closed, and the bell's page opened instead` (Q4) — `onFail`
  wired to `close` only (no page): red, restored: green.
- `bell-panel.test.tsx` › `Mark all as read refused: the page's line in an alert …` (design D6) — the alert removed:
  red, restored: green.
- `notice-age.test.ts` › `the same Addis day: its hours` — `days <= 0` flipped to `days < 0`.

## Screens
All at 1440 × 900 (and 1024 × 800 where named), over the signed-in desktop Home, `e2e/screenshots/` (from the final run, with the 56 px header and the states' 20 px inset):

| Frame | State | am | en | Matches the board? |
|---|---|---|---|---|
| Desktop · Notifications panel | open 1440 | desk-bell-panel-1440-am | desk-bell-panel-1440-en | yes (deviations below) |
| 〃 | open 1024 | desk-bell-panel-1024-am | desk-bell-panel-1024-en | yes |
| 〃 | all read | desk-bell-panel-read-1440-am | desk-bell-panel-read-1440-en | no board; the open state without dots, Mark all disabled, bell without its dot |
| 〃 | empty | desk-bell-panel-empty-1440-am | desk-bell-panel-empty-1440-en | no board; the page's empty state |
| 〃 | loading | desk-bell-panel-loading-1440-am | desk-bell-panel-loading-1440-en | no board; the page's skeleton rows |
| 〃 | error | desk-bell-panel-error-1440-am | desk-bell-panel-error-1440-en | no board; the page's G-error |
| 〃 | offline | desk-bell-panel-offline-1440-am | desk-bell-panel-offline-1440-en | no board; the page's offline state |

## Self-review
- Server is right: the dots, Mark all's disabled state and the bell's count come only from the inbox and `/me` answers
  after the write (useMarkRead re-reads both); nothing patched.
- Money: the panel's own code shows no amount; the rows' amounts are `useNoticeView`'s `formatEtb()` lines as on the page.
- Clock: the age reads the shared ticker `useNow(60_000)` (the page's), Addis days from `TIME_ZONE`; no countdown.
- Idempotency: one key per tap from `useMarkRead`; the unit tests assert the `Idempotency-Key` header on both writes.
- New values: the age and the tile per kind are used only in the panel's rows; the bell's count stays `useAccountChrome`.
- Async tests: every assertion waits for the rows (or the state's text) before counting or checking.
- Static export: no route, no segment; one `lazy()` import; the build writes one HTML per route (static export OK).
- Boundaries and privacy: no new package imports; rows show handles only, no phone number.
- Copy: every string from `packages/i18n` (en + am, the am pasted from the board, checked character by character); the
  "›" is decorative and `aria-hidden`, as the page's "Manage ›".
- Screens: every state in am and en (table above).
- Docs: the plan's Files list and AC→tests names match the code.

## Review findings
Panel on ed17a10c (spec-verifier PASS, design-match PASS, quality-reviewer FAIL on Q1); fixes in 5a92b9b6 and the
verified commit, not re-reviewed (Gaps).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | A new page only hid the panel: Back/Forward to the page it opened on showed it again (and took focus) | fixed in 5a92b9b6: the state resets while rendering when the path changes; test red then green |
| Q2 | quality | MINOR | A Cmd/Ctrl-click on a row (new tab) closed the panel | fixed in 5a92b9b6: the bell's modifier rule on the dialog's close-on-link; test red then green |
| Q3 | quality | MINOR | The modifier-click test checked all clicks at once while the chunk loaded; the outside-press focus check looked vacuous | fixed in 5a92b9b6: each click on its own (default not prevented, still closed); the focus check kept with its reason (an outside press must not pull focus to the bell, Escape's rule) |
| Q4 | quality | MINOR | The chunk-failure fallback had no test | fixed in 5a92b9b6: `use-bell-panel.test.tsx` (a failing mocked module); red then green |
| Q5 | quality | MINOR | `interface BellPanel` shadowed the component's name | fixed in 5a92b9b6: `BellPanelControls` |
| S1 | spec | MINOR | Gate section and AC5 not filled in | fixed: this report |
| S2 | spec | MINOR | The plan's Files named `top-bar.test.tsx` as changed | fixed in 5a92b9b6 (tested through the top bar in `bell-panel.test.tsx`) |
| S3 | spec | MINOR | D9 said the CSS module loads on opening; it comes with the chrome's lazy chunk (the frame uses it). Quality's perf note says the same | fixed in 5a92b9b6: D9 says what was built; splitting the frame's rules out is a follow-up |
| D1 | design | MINOR | Empty/error/offline: 16 px insets and 50–70 px of blank space above the footer | fixed in 5a92b9b6: one 20 px inset, no page-sized space under the state (`.state > :first-child`) |
| D2 | design | MINOR | The loading skeleton is the page's (rounded-square tiles), not the panel's round 40 px tile | follow-up (no board for loading; the page's shared state per D14) |
| D3 | design | MINOR | The generic indigo tile draws a bell, the board's indigo row a sparkle | rejected: the board's row is "New drops on Monday", a type the contract doesn't have (Deviations, D1); the bell is the generic notice's glyph on the page too |
| D4 | design | MINOR | am weekday ages use CLDR's short form ("ማክሰ"), the board a whole word ("ሰኞ") | follow-up: needs a long-weekday format in `packages/i18n`'s `formatDate` (outside owns) |
| D5 | design | MINOR | The PNGs predated the 56 px header | fixed: regenerated by the final e2e run (Screens) |
| D6 | design | MINOR | No screen of the Mark-all-failed line | partly: unit test `Mark all as read refused …` added; the screen is a follow-up |

Notes: the dialog sat inside a `<span>` (quality, for a11y) → the bell's box is a `div` (5a92b9b6). A notice view without
an href takes the generic tile whatever its type (design's note) → intended: it is `useNoticeView`'s generic view, the
one the page draws for it too. The uncommitted test and plan edits the reviewers saw were committed in 5a92b9b6.

## Gaps
- **Not re-reviewed:** the fixes in 5a92b9b6 and after (Q1–Q5, design D1, the mark-all failure test). Each behaviour fix
  has a test proven red then green (above); no reviewer saw them.
- The new-page and chunk-failure rules are proven in jsdom (a mocked pathname, a mocked failing module); no e2e drives
  Back/Forward with the panel open or a failing chunk in the browser.
- The panel's screens are over the signed-in desktop Home only (the bar is the same on every desktop page).
- Flaky tests: none (557/557 first try, twice).

## Deviations from the design
- **Icons by kind** (D1): the board draws five example rows; the panel maps the contract's eight types onto its tiles
  (outbid red bell, start/postpone mint clock, demo money green wallet, wins/prize/claim gold trophy, cancel green refund,
  unknown indigo bell). The board's "New drops on Monday" has no notice type (PM: no contract change).
- **Age colour** (D3): `--c-muted-strong` instead of #8C8BA8 (AA contrast for 12 px text).
- **Amharic** (D4): line-heights 1.5 and the age at 13 px (rule 8).
- **Yesterday** in am: the app's "ትላንት" (`common.dateYesterday`), the board's "ትናንት" (one spelling across the app).
- **Position:** the board's offset from the bell (right edge 116 px past it). Phase 1's wallet pill has no `+` (top-ups
  off), so the bell sits 12 px further right than on the board and the panel's right edge ends 6 px past the wallet pill
  (the board: 5 px inside it).

## Contract requests
None.

## What changed
- From 1024 px the signed-in top bar's bell opens a 420 px notifications panel under it (board DkHome
  panel="notifications"): the inbox's rows with board tiles and short ages, Mark all as read, Notification settings ›,
  and the page's loading, empty, error and offline states; the bell stays a link to `/me/notifications/`.
- The panel is a non-modal dialog: Escape returns focus to the bell, a press or focus outside closes it, a new page
  closes it for good, a new-tab click leaves it open, a failed chunk opens the page.
- The inbox is read only when the panel opens and shared with the page's 2 min cache (AC3, unit + api-calls journey).
- The page's states moved to `components/inbox-states.tsx`, used by the page and the panel.
- Copy: `notifications.panel.*` in en and am (the board's Amharic).

## Follow-ups
- am ages for 2–6 days ago use the short weekday ("ማክሰ"); the board writes the whole word: add a long-weekday format to
  `packages/i18n`'s `formatDate` and use it in `notice-age.ts` (design D4).
- A `desk-bell-panel-markall-failed-1440-{en,am}` screen (the unit test covers the behaviour; design D6).
- The panel's loading skeleton shaped like its rows (round 40 px tile), if the PM wants it over the page's (design D2).
- Split the frame's few rules out of `bell-panel.module.css`, so the chrome's lazy chunk carries only those and the
  rest loads on the first opening (spec S3, quality's perf note; no first load is affected today).
- A desktop `/me/notifications` page (the bell's link and the panel's fallback show the phone page centred at 480).
- Preload the panel's chunk on the bell's hover or focus (after integration work, memory "Integration before
  performance").
