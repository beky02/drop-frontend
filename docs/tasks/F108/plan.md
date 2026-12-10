# F108 plan — the notifications panel under the desktop bell

**auto-approved** (chain + lane mode, lane A; the PM's start message, 10 Dec 2026).

**The lead's scope:** ready to plan, size M (~1.5–2 h), no split, no backlog row taken (the desktop-chrome group F94 L4,
F97 Q3, F95 D9, F98 Q5 stays together for one shell task; F20c A5 is already met by the bar's 48 px bell box). Expected
panel: spec-verifier, quality-reviewer, design-match. Its spec fixes are answered below (AC3, copy keys, length, a row's
tap, the bell's role).

## Understanding
From 1024 px, on every page with the desktop chrome, the signed-in top bar's bell stops being a plain link to
`/me/notifications` and opens a ~420 px panel under it, over the page (the owner's board "Desktop · Notifications panel
(bell)", `DkHome.dc.html` `panel="notifications"`). The panel is the inbox at a glance: "Notifications" with **Mark all as
read**, the notices as rows (icon per kind, title, one line, the age, the red unread dot), and **Notification settings ›**,
with the page's empty, loading and error states. It reads the inbox only when it opens (the page's query and its 2 min
lifetime), and Mark all as read is the page's call, the dots and the bell's count following the server's answer. The
page stays the phone page and the desktop's fallback; below 1024 px nothing changes.

## Doc conflicts and decisions
No conflict needs the owner: the PM decided the contract and the copy (spec "Decided"); the rest are design details
(the PM's standing rule: design details are decided in the task).
- **D1 Icons:** the board's 40 px round tiles. Each kind the board draws gets its colours and glyph; the others keep the
  page's glyph. By `type`: OUTBID → red bell; DROP_STARTING, DROP_POSTPONED → mint clock; DEMO_CREDIT (phase 1's money
  in, the board's top-up row) → green wallet; WINNER_ANNOUNCED, PRIZE_WAITING, CLAIM_UPDATE → gold trophy;
  DROP_CANCELLED → green refund; a notice the app can't write (the generic row) → indigo bell. The phone page keeps its
  own tiles.
- **D2 The age:** the board's short age on the right ("1 min", "2 h", "Yesterday", "Mon"): under an hour minutes (at
  least 1), the same Addis day hours, the day before "Yesterday" (`common.dateYesterday`, the app's "ትላንት" where the
  board writes "ትናንት": one spelling across the app), within the week the weekday, older the date ("Nov 21"). The phone
  page keeps its date line.
- **D3 The age's colour:** `--c-muted-strong` (#6C6B8A), not the board's #8C8BA8 (3.3:1 on white fails AA for 12 px
  text; the token note says muted is not for text).
- **D4 Amharic:** under `:lang(am)` the row lines get line-height 1.5 and the age 13 px (rule 8; the board's 14/19, 13/18
  and 12 px).
- **D5 The bell stays a link** to `/me/notifications/` (the spec's "desktop fallback"): a plain click opens the panel
  (`aria-expanded`, `aria-haspopup="dialog"`, `aria-controls`); a click with a modifier key or another button goes to the
  page; if the panel's chunk fails to load, the page opens instead. `next/link` directly (ShellLink's props carry no
  `onClick`; `shell-link.tsx` is lane-shared and stays as is).
- **D6 A non-modal dialog** (`role="dialog"`, named by its heading): on open focus moves to the panel; Escape closes it
  and gives focus back to the bell; a press outside or focus leaving the bell and the panel closes it without moving
  focus; any link in it closes it as it navigates; a new page (pathname) closes it.
- **D7 Length:** the panel is at most the window's height under the bar; its list scrolls between the header and the
  footer. The first page of the "all" query (50, the cache the page shares); no Show more, no tabs, no alerts line (the
  board has none; the page has them all, a modifier-click away).
- **AC3 as read here** (the lead's spec fix 1): nothing is read before the first opening; an opening reads
  `GET /me/notifications` once at most and never `/me` (the count stays `Me.unreadNotifications`); opening again within
  the inbox's 2 min reads nothing.
- **A row's tap** (the lead's spec fix 4): an unread row sends the page's one read mark (`markOne`), follows its link and
  closes the panel.
- **Not a button** (the lead suggested one): the bell keeps its link role and href (D5), with `aria-expanded` and
  `aria-haspopup`. The fallback stays a real link (modifier-click, a failed chunk), and the e2e and the smoke that find
  "the bell" as a link to `/me/notifications/` (`desktop-drops.spec.ts` AC7, `live-backend.smoke.ts` `bellName`) keep
  working unchanged.
- **D8 Mark all as read:** the page's call and rule (`useMarkRead().markAll(newest loaded id)`), disabled with nothing
  unread, busy until the re-read lands; the panel stays open. A failed call shows the page's alert line.
- **D9 One lazy chunk:** the panel, its copy (the `notifications` namespace through `WithMessages`, as the chrome brings
  its own) load on the first opening; its CSS module comes with the chrome's lazy chunk (the frame shown while the panel
  loads uses it), never in a route's first load. While the chunk loads, the panel's frame with skeleton rows
  (`aria-busy`). Its own styles in a CSS module only (no new Tailwind utility reaches the global stylesheet: `/` is at
  297.4 of 300 kB).
- **D10 Position:** the board's: top 8 px under the bell's 48 px target (70 px from the page's top), the right edge
  116 px past the bell circle's (1180 vs 1064 at 1440), so it sits over the wallet pill; inside the sticky bar, so it
  stays under the bell as the page scrolls.
- **D11 Copy:** new keys `notifications.panel.markAll` ("Mark all as read"), `panel.settings` ("Notification settings"),
  `panel.ageMin`, `panel.ageHour`, the am copied literally from the board; the "›" is drawn beside the link's text,
  `aria-hidden` (the page's "Manage ›" way), so it isn't read out. Mark all as read in the board's 13 px bold (the module
  over the kit's link button).
- **D12** Notification settings → `/me/` (the board's V2Me; the page's "Manage").
- **D13** The bell's circle turns `--c-mint-soft` while the panel is open (the board's `bellBg`).
- **D14 The page's states shared:** loading, empty and error move from `notifications-screen.tsx` into
  `components/inbox-states.tsx`, used by both (no change to the page).

## Design
- **No new API.** `notificationsPagesQuery(api, "all")` (`GET /me/notifications`, key `notifications("all")`, 2 min) and
  `useMarkRead` (`POST /me/notifications/read`, one new Idempotency-Key per tap, then the inbox and `/me` re-read,
  never patched). The bell's count stays `Me.unreadNotifications` through `useAccountChrome` (no interval, no read of its
  own). MSW: today's handlers and scenarios (`notifications:FORBIDDEN`, `notifications:NETWORK`); no fixture change.
- **Feature module** `features/notifications/desktop/`:
  - `use-bell-panel.tsx` (in the chrome chunk): the open state (the pathname it opened on), the trigger's props, the
    dismiss rules (D6) and the lazy panel inside `LazyBoundary` (holding: the frame; on failure: the page).
  - `bell-panel.tsx` (the lazy chunk): `WithMessages add={{ notifications }}`, the query, `useMarkRead`, the header,
    the list or a state, the settings link, focus on mount.
  - `panel-row.tsx`: one notice from `useNoticeView()` (the page's text and link), the D1 tile, the D2 age, the dot and
    "Unread" for screen readers; marks an unread row read on the tap (the page's rule) and the link goes on.
  - `notice-age.ts`: `noticeAge(createdMs, nowMs)` (pure) and `useNoticeAge()`.
  - `bell-panel.module.css`: the frame, rows, tiles, header and footer; `:lang(am)` overrides.
- **Shell:** `shell/desktop/top-bar.tsx`'s `Account`: the bell link wrapped in a `position: relative` span with the
  hook's trigger props and panel; `chrome.module.css`: `.bellWrap`, the open fill.
- **Copy:** `packages/i18n/src/messages/notifications/{en,am}.json` + the keys of D11.
- **Clock:** the age from `useNow(60_000)` (the page's ticker), Addis days from `TIME_ZONE`; no countdown.
- **Money:** none shown by the panel's own code; the page's lines (refund, demo money) go through `formatEtb()` in
  `useNoticeView` as today.

## Screens and states
Over the signed-in desktop Home (`/`, the board's page), mock build, en and am, each ending in `checkScreen()` at its
width (`e2e/desktop-notifications.spec.ts`):

| Frame | Where | State | Reached by | Screenshot |
|---|---|---|---|---|
| Desktop · Notifications panel | `/` 1440 | open, the sample's 4 notices (2 unread) | click the bell | desk-bell-panel-1440-{en,am} |
| 〃 | `/` 1024 | open | click the bell | desk-bell-panel-1024-{en,am} |
| 〃 | `/` 1440 | all read (after Mark all as read) | click Mark all as read | desk-bell-panel-read-1440-{en,am} |
| 〃 | `/` 1440 | empty | `db.notifications.length = 0` | desk-bell-panel-empty-1440-{en,am} |
| 〃 | `/` 1440 | loading | GET /me/notifications held | desk-bell-panel-loading-1440-{en,am} |
| 〃 | `/` 1440 | error | `notifications:FORBIDDEN` | desk-bell-panel-error-1440-{en,am} |
| 〃 | `/` 1440 | offline | `notifications:NETWORK` | desk-bell-panel-offline-1440-{en,am} |

## Files
- `docs/tasks/F108/{plan,report}.md`, `spec.md` (status).
- `apps/miniapp/src/features/notifications/desktop/use-bell-panel.tsx` — the bell's toggle, dismiss rules, lazy panel.
- `apps/miniapp/src/features/notifications/desktop/bell-panel.tsx` — the panel (lazy chunk).
- `apps/miniapp/src/features/notifications/desktop/panel-row.tsx` — a notice in the panel.
- `apps/miniapp/src/features/notifications/desktop/notice-age.ts` (+ `notice-age.test.ts`) — the short age.
- `apps/miniapp/src/features/notifications/desktop/bell-panel.module.css` — the panel's styles.
- `apps/miniapp/src/features/notifications/desktop/bell-panel.test.tsx` — the panel through the top bar.
- `apps/miniapp/src/features/notifications/desktop/use-bell-panel.test.tsx` — the panel's chunk failing: closed, the page
  opened (its own file: the failing module is mocked for the whole file).
- `apps/miniapp/src/features/notifications/components/inbox-states.tsx` — loading, empty, error shared (D14).
- `apps/miniapp/src/features/notifications/notifications-screen.tsx` — uses inbox-states.
- `apps/miniapp/src/shell/desktop/top-bar.tsx` (+ `chrome.module.css`) — the bell opens the panel (tested through the
  top bar in `bell-panel.test.tsx`; `top-bar.test.tsx`'s bell test still holds unchanged).
- `packages/i18n/src/messages/notifications/{en,am}.json` — D11's keys.
- `e2e/desktop-notifications.spec.ts` — the screens, keyboard and behaviour.
- **Outside owns:** `e2e/api-calls.spec.ts` — AC3 names "the api-calls e2e": one journey (p) and its budget appended at
  the ends of `BUDGETS` and the file (lane B's F107 doesn't touch it).

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/desktop-notifications.spec.ts` › `desk-bell-panel-{1440,1024}-{en,am}` and the state screens | the panel's box (420 wide, top 70, right edge 116 px past the bell), the rows' text, then `checkScreen()` at the width; PNGs next to the board |
| 2 | 〃 › `AC2: Tab reaches the bell, Enter opens, Escape closes and returns focus` | real keyboard: Tab from the page's top to the bell, Enter → dialog visible and focused, Escape → gone, focus on the bell; `bell-panel.test.tsx` › the same in jsdom |
| 3 | `e2e/api-calls.spec.ts` › `(p) no inbox read before the panel opens; one on opening; none on opening again within its lifetime` | Home settled: 0 × GET /me/notifications; open: 1; close and open again within 2 min: 0 more. `bell-panel.test.tsx` › `AC3: no inbox read until the bell opens the panel; one on opening; none on opening again within its 2 min` (and never `/me`) |
| 4 | `pnpm size` | every route < 300 kB; the panel behind `lazy()` (one chunk with its copy and CSS) |
| 5 | the task gate | check-changed, the touched Vitest files, `pnpm build:mock`, e2e notifications, shell, api-calls, desktop-*, `pnpm size` |
| scope | `bell-panel.test.tsx` › rows, Mark all as read (POST `{all, upTo}` with a key, then dots and count from the server), Mark all refused (the page's alert, still open), outside press, a row's link closes and marks read (a new-tab row leaves it open), modifier-click goes to the page, a new page closes it (and Back doesn't reopen it), empty/loading/error; `use-bell-panel.test.tsx` › the chunk failing opens the page; `notice-age.test.ts`; `e2e` › outside click, a row opens its page, Mark all as read, below 1024 the bell goes to the page | each Scope line |

## Risks
- **Bundle (AC4):** `/` at 297.4 of 300 kB. The panel is lazy; its CSS a module; no new Tailwind utility in the shared
  stylesheet; the chrome chunk gains only the hook. Measured with `pnpm size`; past 300 → stop and tell the PM.
- **Chunk regrouping** (memory "Route gate chunking lessons"): importing notifications modules from a lazy chunk may
  regroup chunks; checked by `pnpm size` on every route.
- **Server is right:** no optimistic dot or count; the page's mutation and re-reads.
- **Focus / a11y:** a non-modal dialog with a name, focus in and back, Escape, 48 px targets, the age's contrast (D3),
  Amharic sizes (D4); `checkScreen()` in en and am.
- **Lane B:** `top-bar.tsx` — my change is inside `Account` only (lane B edits `SECTION_OF`); keep both on a merge.
- Privacy: the rows show handles only (as the page); no phone number.

## Out of scope
- A desktop layout for `/me/notifications` (stays the phone page centred at 480).
- All/Unread tabs in the panel (the board has none); notice types the contract doesn't have (the board's "New drops"),
  top-up rows (phase 1, PM decided).
- Preloading the panel's chunk on hover; any change to the phone header's bell.

## Sub-tasks
None: one reviewable change (~700 lines with tests).
