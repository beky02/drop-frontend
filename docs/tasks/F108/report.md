# F108 report — the notifications panel under the desktop bell

## Review brief
- **What:** from 1024 px the signed-in top bar's bell (still a link to `/me/notifications/`) opens a 420 px panel under
  it on a plain click: "Notifications" + Mark all as read, the inbox's rows (board tiles per kind, title, one line, short
  age, red dot), Notification settings › (to `/me/`), and the page's loading / empty / error / offline states.
- **Behaviour** (`features/notifications/desktop/use-bell-panel.tsx`, in the chrome chunk): open state keyed by the
  pathname; Escape → closed, focus back on the bell; pointerdown outside or focus leaving → closed; any followed link
  → closed; modifier/middle click → the page; a chunk that fails → the page. Non-modal `role="dialog"` that takes focus.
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
(filled in below after the run)

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/desktop-notifications.spec.ts` › `desk-bell-panel-{1440,1024}-{en,am}` (box: 420 wide, top 70, right edge 116 px past the bell, 56 px header) + 5 state screens × 2 locales, each `checkScreen()` PASS |
| 2 | PASS | 〃 › `AC2: Tab reaches the bell, Enter opens, Escape closes and returns focus`; `bell-panel.test.tsx` › `AC2: Escape closes it and gives focus back to the bell` |
| 3 | PASS | `api-calls.spec.ts` › `(p) …` (cold Home 0 inbox reads; open 1; reopen 0); `bell-panel.test.tsx` › `AC3: …` (also: opening never reads `/me`) |
| 4 | PASS | `pnpm size`: every route < 300 kB (`/` 298.12); panel strings/classes found only in a lazy chunk and the chrome chunk's CSS, none in `/`'s first-load files |
| 5 | see gate | below |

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
- `notice-age.test.ts` › `the same Addis day: its hours` — `days <= 0` flipped to `days < 0`.

## Screens
All at 1440 × 900 (and 1024 × 800 where named), over the signed-in desktop Home, `e2e/screenshots/`:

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
(after the panel)

## Gaps
- The chunk-failure fallback (the page opens if the panel's chunk can't load) has no test: neither Vitest nor the mock
  build can fail one lazy import alone. The boundary is the app's `LazyBoundary` with `onFail`, as the chrome's.
- The "a new page closes it" rule (the open state keyed by the pathname) is covered only through the other rules
  (outside press, focus leaving, a followed link), which close it first in every journey a test can drive.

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

## Follow-ups
(after the panel)
