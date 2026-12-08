# F95 plan — the drop and business-kit page on desktop, and the join pop-up

**Auto-approved** (`/task F95 auto`, chain mode from /pm, 8 Dec 2026). No conflict needs the owner: the spec's "Decided"
section, the owner's standing answers and the approved copy settle every difference between the boards and the rules
(listed below).

## Understanding
On a laptop (1024 px and wider) `/drop?code=` gets the owner's desktop boards: the shell's desktop chrome (top bar,
footer), a breadcrumb, and two columns — the content on the left (the gallery with a full-screen viewer, In the kit,
About the prize, How to win and Fair play) and a sticky decision panel on the right (name, prize and code, the when box,
the cost tiles, the cover line, the one strong button, Share, the not-refunded line, the help row), with Coming up next
under both. The data, the join, its key, the socket and every rule stay F90/F90b's: `Detail` keeps owning them and
renders either the phone body or the desktop body (a lazy chunk) from the same values. The join sheet, the bid prices
sheet and the share sheet become a centred 480 px modal from 1024 px. Below 1024 px nothing changes: 600–1023 px is the
phone page centred at 480 px, under 600 px the phone page exactly as F90/F90b.

## Doc conflicts and decisions
Settled by the spec's "Decided" section or the owner's standing answers (the board loses):
- **C1 No avatars** beside "N joined in the last hour" (the owner, 8 Dec: "Count only"); the count hides under launch
  mode as F90b (`joinedLastHour()`).
- **C2 No Condition, Warranty or Delivery tiles** (the owner, 7 and 8 Dec: "Keep them out").
- **C3 No Remind me** and no bell on Coming up next's tiles (the owner, 7 Dec: no bell on drops not joined).
- **C4 No live clock for guests** (standing answer): a guest's live drop shows LIVE and the count; no timer chip on the
  photo, no clock in the when box. (Guests have no socket anyway, F57/B21.)
- **C5 Share follows G6's rule** (`shareLinkFor`, the owner's Q1, 29 Nov: Share only on a scheduled, paid drop): hidden
  live, so the live board's row is "See all" alone; no share host from `/config` → no Share.
- **C13 See all only while the drop runs** (spec §6.9; review S2/D3, PM design call): before it, Share alone in the row
  (Remind me is out, C3); neither (ended, or no share host): no row. The "Start your business" heading takes the desktop
  board's briefcase (D10); a cancelled drop's photo chip says Cancelled, as its banner (D8).
- **C6 The guest cover line is not the board's telebirr line** while `flags.topup` is off (phase 1): it is the approved
  phase-1 guest line `drops.freeLookT` + `drops.freeLookB` ("Looking is free. Sign up when you want to join a drop.",
  F92/F94's guest strip; not money copy). With `flags.topup` on there is still no approved telebirr line, so the same.
- **C7 The not-refunded line** is the approved `join.sheet.consent` ("Entry fees aren't refunded, even if you don't
  bid.", money-copy, the owner 27 Nov), not the board's new "The ETB 10 entry fee isn't refunded." (unapproved money
  copy, spec: never invent). Hidden on a free entry.
- **C8 "Back to the live room"** (board) → `home.backLive` ("Back to the live drop"), as F94's C5 (the spec's copy rule:
  reuse the phone's keys). "N bidding" → `home.bidding`; "You're in · waiting room" → `dropCard.inSoon`; "Live clock" →
  `common.liveClock`; the phase chip → the kit's `PhaseLabel`; the breadcrumb's "Drops" → `common.navDrops`.
- **C9 Key facts as they come** (0–4, values up to 12 characters; drop-backend's PM and the owner, 8 Dec): one tile per
  fact, as many columns as facts (4 → 2 × 2 when the column is narrower than 560 px), values wrap rather than clip.
- **C10 The join pop-up is today's join sheet**, as the spec says: its title, rows, tick, Pay and the approved money
  lines, centred at 480 px. The board's new wording ("Join LG 55″ Smart TV", "Entry, paid now", "Not now", "Pay ETB 10 &
  join") isn't approved money copy, so it is not used. Its "You're in" step is today's You're in page (C4, `/drop/joined`,
  the phone page in the 480 px column on desktop, F93's rule for undesigned pages): its waiting room link, reminders and
  receipt are there, and a live join lands in the room with the toast, as today. The top-up-first step shows only where
  today's sheet does (`flags.topup`, off in phase 1: the demo line instead).
- **C11 Last taps' line** is "<handle> tapped" (new key, am from the board) and the seconds ago, without the board's
  "· clock back to 1:00": a bid row (`BidRow`) doesn't carry the reset it gave, and the current phase's reset would be
  wrong for a tap from before a phase change. "(you)" marks the user's own taps (`Me.handle`).
- **C12 Ended and cancelled banners** use approved copy only: cancelled → `home.cancelled` + `dropMore.fairCancelSub`
  ("Cancelled" · "Everyone gets every birr back.", money-copy 7 Dec, true under the contract); ended with a winner →
  `drops.wonBy` ("Won by {handle}", `DropSummary.winnerHandle`); then "See the result" (`dropDetail.seeResult`). The strong
  button is hidden. No new refund wording, so nothing to ask the PM.

Decisions (mine; the PM decides technical and design details, memory 5/7 Dec):
- **D1 One owner, two bodies.** `Detail` (drop-detail.tsx) keeps the drop, the join, the sheets and the socket. From
  1024 px (`useDesktopLayout()`, F94) it renders `LazyDesktopDetail` inside `LazyBoundary` with the phone body as the
  fallback (a failed chunk → the phone page and `reportDesktopFailure`, F94 D19); else the phone body as today. The
  desktop body gets the values the phone body gets (drop, live, bar, balance, links, busy, the sheet openers): no new
  read, no second `useJoin`, no second socket.
- **D2 The desktop chunk** is `features/drop/desktop/` with its own CSS module (no route's first load grows, F94's way),
  its own copy (`WithMessages`: `dropMore`, `share`, and the few `drops`, `dropCard`, `home` lines it and F94's tile
  read), loaded only from 1024 px.
- **D3 The panel's state is a pure function** (`panelAction()`), from F27a's `detailBar` (unchanged): join / join live
  (strong button with "then bids from"), joined upcoming (soft green "You're in · waiting room" to the waiting room),
  joined live ("Back to the live drop" / "N bidding" to the room), low / opens / closed / paused (today's lines, no
  button), ended (the banner, no button), and a guest: `detailBar` as if signed in with no balance → the same label
  (Join / Join live · ETB 10, "then bids from") opening the sign-in sheet with `next` = this drop's join sheet (F79,
  today's flow and key), or that state's line when joining isn't open.
- **D4 The cover line:** signed in and the bar offers Join → F90's balance line (`bidsCovered`, `dropMore.covers`);
  joined and running → "You're in · N of M bids left" from the room's `you` (`maxBids − bidsUsed` of `maxBids`; new key,
  am from the board; nothing until the `you` arrives); a guest → C6; otherwise none.
- **D5 The sticky panel** sits at `top: 100px` (76 px bar + the board's 24) and never hides its own bottom: its CSS
  `top` is `min(100px, 100dvh − its height − 24px)` with the height from a ResizeObserver (set on the client only), so a
  panel taller than the window scrolls with the page until its foot shows, then sticks. It is in the two-column row, so
  it stops before Coming up next.
- **D6 Widths:** the board's 1,200 px wrap (F94's `.wrap`: 48 px margins under 1280); main `flex: 0 1 680px`, panel
  `flex: 1 0 380px`, gap 40 → 680 / 480 at 1440, 680 / 464 at 1280, 508 / 380 at 1024.
- **D7 Gallery:** the 440 px stage shows `image` (1,080 px, accepted soft on 2× screens: drop-backend's PM, 8 Dec), the
  status chip (StatusPill words), "i/N", the timer chip (upcoming for everyone on the server's clock via core-ts; live
  red, signed in only, the socket's `remainingMs`), 88 px thumbnail buttons (`imagesSmall` paired, else `images`:
  `photosOf`) with the 2 px ink ring on the active one. The big photo is a button opening a full-screen viewer (a native
  `<dialog>`: the photo at full size, ‹ › and ←/→, Esc and ✕ close, focus back on the photo button).
- **D8 When box:** upcoming — "Starts in", the players, 4 boxes (64 px) on the server's clock (F90's `split`, a `timer`
  that never announces), the date with the Ethiopian date (`dateLine`), "N joined in the last hour" (C1). Running —
  "Live clock" and the clock (56 px, red) from the socket only while it speaks (held and dimmed when cut off, as F90's
  lobby clock), the phase chip, "N bidding" (signed in; a guest sees LIVE and the count, no clock), the date, then Last
  taps (C11) for a joined user from the room's `recentBids` (newest 3). Only a phase change is announced (a polite
  status with the phase's words).
- **D9 Going live without a reload** is today's: the socket's `started` invalidates the drop's read (Detail), the
  re-read's status switches the chip, the when box and the button. Proven at 1440 px on the fake live server.
- **D10 The kit Sheet gets `modal`** (packages/ui, outside `owns`): from 1024 px a centred 480 px dialog, rounded all
  round, no grabber, rising 8 px (F93's sign-in modal classes, already in the stylesheet). The join, bid prices and
  share sheets pass `modal` while the desktop layout shows; below 1024 px (or after a failed desktop chunk) they stay
  bottom sheets. Lane B is idle; no other task touches the kit Sheet.
- **D11 Share menu** (`features/share/share-menu.tsx`): a 46 px button with `aria-expanded` opening a small menu of four
  items — Telegram, WhatsApp, Facebook (F90's targets: `shareTargets` with the approved `share.msg`) and Copy link
  (`copyDropLink`, the approved toasts). Arrow keys move, Esc closes and returns focus, a click outside closes.
- **D12 Coming up next:** F94's `WeekTile` (no bell; ✓ when joined), 4 across (3 under 1200 px), from the shared
  upcoming list (`dropsQuery(api, "upcoming")`, cached), scheduled drops other than this one, soonest first; "See all ›"
  to `/drops/`. None → no section.
- **D13 The code chip** copies the code and shows "Code copied" on the chip for 2 s, announced (a polite status), plus
  today's toast is not doubled (the chip's status alone).
- **D14 The top bar marks Drops on `/drop`** (the board), `aria-current="true"` (not "page": it is a section, not this
  page) — `shell/desktop/top-bar.tsx`, outside `owns` (one line and its CSS selector).
- **D15 The page's other states on desktop** (loading, not found, error, offline) keep the phone markup, centred in the
  desktop wrap from 1024 px (CSS classes: they are in the exported HTML, so no inline styles, CSP).
- **D16 Last taps keep the board's initial circles** (the lead's question): the owner's "Count only" is about the
  joiners beside "N joined in the last hour", not about the bidders' rows, which the board draws with an initial. The
  circle shows the handle's first letter only (no photo, no phone), so AC6 reads "no joiners' avatars".
- **D17 Before the first pong** (and for a guest, who has no socket) the countdowns use the phone's clock, as F90's
  phone page does today (F90 L3, the PM's call recorded there): "on server time" means with the pong's offset once it
  has come. Not changed here.
- Backlog taken (the lead's scope, 8 Dec): **F90 Q8** (`detail-more-lazy`, `detail-sheets-lazy` use `LazyBoundary`
  from `src/components`, not `../home/lazy-part`); **F94 D6** (short desktop pages keep the footer at the window's foot: a min-height on the shell's
  page box from 1024 px). Left: F90 Q4 (a failed copy needs a new "couldn't copy" line: copy for the owner), F90 D5/L2, D6, Q2, Q7 (the test preload helper: `src/test` isn't this task's; the new
  tests preload in one place), F90b D1/Q2, F93 Q5, F94 D1/D3/D7, L4, and the owner's open asks (BACKLOG §2: the balance
  line under one bid, the players line under launch mode, the native Amharic review), which this page inherits as the
  phone page has them.
- Size (the lead): L, ~3.5–4 h; no split. If it runs past 4 h, F95b would take the share menu and the modal.

Assumptions: the board's 1,440 px is the reference; 1280 and 1024 follow D6; Amharic text at 13 px minimum.

## Design
- **No new API.** Reads stay F90/F90b's: `dropQuery` (by code first), `useJoined`, `walletQuery`, `meQuery`,
  `useConfig`, `dropsQuery(api, "upcoming")` (Coming up next, cached; the phone's lower blocks read it too),
  `useLiveDrop` (lifecycle for a scheduled drop, the room or lobby for a running one; signed in only).
- **Money:** every amount is the API's: `entryFeeSantim`, `ladderSantim` (min–max, "then bids from" the cheapest),
  `maxSpendSantim`, `referencePriceSantim`, `KitItem.valueSantim`, the wallet's `balanceSantim`; `formatEtb()` at render
  only. The join is today's `useJoin` with one key per tap; nothing changes before the server's 201.
- **Live:** `useLiveDrop` fields read: `status`, `lobby` (phase, registeredCount), `snapshot` (phases, phaseIndex,
  resetS, registeredCount, recentBids), `you` (bidsUsed, maxBids), `connection`, `serverOffsetMs`, `remainingMs()`.
  Events that change them: `started` (Detail re-reads), `bid` (recentBids, clock), `lobby.tick`, `you`, `paused`,
  `closed`/`cancelled` (Detail's end handling, unchanged).
- **i18n (dropMore, desktop only; am copied from the board by script):** `tapped` "tapped" / "ነኩ", `you` "(you)" /
  "(እርስዎ)", `agoS` "{s}s" / the live room's "ከ{s} ሰከንድ በፊት", `agoM` "{m}m" / the live room's "ከ{m} ደቂቃ በፊት" (the
  board's "2s" has no Amharic, which the key check refuses), `bidsLeft` "You're in · {left} of {max} bids left" /
  "ገብተዋል · ከ{max} ቢዶች {left} ቀርተዋል", `lastTaps` "Last taps" / "የመጨረሻ ንክኪዎች", `fairTitle` "Fair play" /
  "ፍትሃዊ ጨዋታ", `prevPhoto` / `nextPhoto` "Previous photo" / "Next photo", `viewPhoto` "View photo {n} full screen"
  (the stage button, distinct from the thumbnail's "Photo n"; these three screen-reader labels' Amharic is not on the
  board, listed for the native review). The viewer is named by `dropDetail.photos`; the breadcrumb is a plain line.
  Copied literally; no `\u` escapes.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Desktop · Drop detail · guest | `/drop?code=` (TV) | signed out, upcoming | `bridgeIs(outside)`, the TV with the board's content | `desktop-detail-guest-{1440,1280,1024}-{en,am}` |
| Desktop · Drop detail · upcoming | same | signed in, not joined, ETB 85 | MSW default + board content | `desktop-detail-upcoming-{w}-{lang}` |
| Desktop · Business kit detail | same | the TV as the Game zone kit | db edit (F90b's kit) | `desktop-detail-kit-{w}-{lang}` |
| Desktop · Drop detail · live (you're in) | `/drop?code=` (Galaxy) | joined, live, room with 3 bids | fake live server: `snapshot` with recentBids, `you` | `desktop-detail-live-{w}-{lang}` |
| (state) joined, upcoming | TV | joined | `db.myDrops` | `desktop-detail-joined-1440-{lang}` |
| (state) ended / cancelled | won drop / cancelled | banner | fixture `won`; status CANCELLED | `desktop-detail-ended-1440-{lang}`, `-cancelled-` |
| Desktop · Join · confirm | TV `&sheet=join` | modal | the panel's Join | `desktop-join-1440-{lang}` |
| (state) join at 360 | TV | sheet | the phone bar's Join | `desktop-join-sheet-360-en` |
| viewer | TV | open on photo 2 | click the photo, → | `desktop-detail-viewer-1440-en` |
| share menu | TV | open | click Share | `desktop-detail-share-1440-en` |
| 768 | TV | phone centred | width 768 | `desktop-detail-768-{lang}` |
| 360 | TV | F90/F90b unchanged | `detail-mix.spec.ts`, `detail.spec.ts` green | (theirs) |

## Files
- `apps/miniapp/src/features/drop/drop-detail.tsx` — the desktop switch (D1), `modal` to the sheets, the desktop
  states' centring (D15).
- `apps/miniapp/src/features/drop/desktop/desktop-detail-lazy.tsx` — the chunk's boundary.
- `apps/miniapp/src/features/drop/desktop/desktop-detail.tsx` — the page: breadcrumb, columns, Coming up next, copy.
- `apps/miniapp/src/features/drop/desktop/gallery.tsx` — the stage, chips, thumbnails and the viewer.
- `apps/miniapp/src/features/drop/desktop/content.tsx` — In the kit, About the prize, How to win, Fair play.
- `apps/miniapp/src/features/drop/desktop/panel.tsx` — the decision panel and the help row.
- `apps/miniapp/src/features/drop/desktop/when-box.tsx` — the when box (upcoming, live, last taps).
- `apps/miniapp/src/features/drop/desktop/panel-action.ts` (+ test) — D3.
- `apps/miniapp/src/features/drop/desktop/last-taps.ts` (+ test) — the newest three rows and their age.
- `apps/miniapp/src/features/drop/desktop/use-sticky-top.ts` — D5.
- `apps/miniapp/src/features/drop/desktop/desktop.module.css` — the boards' sizes.
- `apps/miniapp/src/features/drop/desktop/desktop-detail.test.tsx` — each state, the button, the copy, a11y bits.
- `apps/miniapp/src/features/drop/detail-more-lazy.tsx`, `detail-sheets-lazy.tsx` — Q8; `detail-sheets.tsx`,
  `components/bid-prices-sheet.tsx` — `modal`.
- `apps/miniapp/src/features/join/join-sheet.tsx` — `modal` (its tests unchanged; the modal is proven on the kit
  Sheet and in `desktop-detail.test.tsx`).
- `apps/miniapp/src/features/drop/use-held-clock.ts` — the lobby clock's hold/stale rule, one hook for the phone's
  when card (`detail-facts.tsx`) and the desktop's when box and photo chip (review L2, L3).
- `apps/miniapp/src/features/share/share-menu.tsx` (+ test, `share-menu.module.css`) — D11; `share-glyphs.tsx` — the
  three apps' marks, shared with the phone's share row; `share-sheet.tsx` — `modal`.
- `apps/miniapp/src/shell/desktop-pages.ts` (+ test) — `"/drop": "everyone"`.
- Outside `owns` (named for the PM; lane B is idle and no other task touches them): `packages/ui/src/kit/sheet/Sheet.tsx`
  (+ test) — D10, and `packages/ui/src/kit/link.tsx` (`aria-current` may be `"true"`, the top bar's section) (the V2 join sheet, `join/join-sheet.tsx`, is on the kit Sheet; the older `packages/ui/src/sheet` is
  V1's and untouched); `apps/miniapp/src/shell/desktop/top-bar.tsx`, `chrome.module.css` (+ test) — D14;
  `apps/miniapp/src/shell/app-shell.tsx` (+ test) — F94 D6.
- `packages/i18n/src/messages/dropMore/{en,am}.json` — the new keys.
- `e2e/desktop-detail.spec.ts` — every desktop state at 1440/1280/1024 in en and am, 768, the sticky panel, `started`,
  the viewer, the share menu, the code chip, the join modal's focus and key.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 boards at 1440/1280/1024, en/am, no clipped Amharic | `e2e/desktop-detail.spec.ts` `desktop-detail-{guest,upcoming,kit,live}-{w}-{lang}` | each block asserted, then `checkScreen()` (axe, text size, targets, overflow/cut-off) at that width, full page |
| 2 768 centred, 360 unchanged | `desktop-detail-768-{lang}` (column 480 centred, BottomNav-less phone page); `detail-mix.spec.ts`, `detail.spec.ts` green unchanged | the phone page's box is 480 wide and centred; the 360 specs pass as before |
| 3 sticky panel stops before Coming up next | `desktop-detail sticky panel` | scroll: panel top stays 100 px; at the end its bottom ≤ Coming up next's top |
| 4 the button per state; guest carries on | `panel-action.test.ts` (each bar state); `desktop-detail.test.tsx` (labels and targets); e2e guest: Join opens sign-in with `next` = the join sheet | |
| 5 code chip, share menu, viewer | `desktop-detail.test.tsx` chip copies and announces; `share-menu.test.tsx` four targets, keys; e2e opens the menu, the viewer steps and closes with Esc, focus back |
| 6 no avatars/CWD tiles/Remind me/guest clock; last taps only joined | `desktop-detail.test.tsx` + e2e asserts absence; `last-taps.test.ts` |
| 7 `started` without reload | e2e `desktop-detail goes live` on the fake live server | upcoming → the live clock and "Back to…"/"Join live" with no navigation |
| 8 modal at 1440, sheet at 360, focus trapped, one key | `Sheet.test.tsx` modal classes; `join.test.tsx` unchanged key tests; e2e `desktop-join-*`: centred box, Tab stays inside, Esc closes, one POST with one key; 360 sheet at the bottom |
| 9 routes < 300 KB | `pnpm size` | figures in report.md |
| 10 `pnpm verify` green | the final run | summary in report.md |

## Risks
- **Money:** amounts only from the API; the guest button opens sign-in, never a join; the join is today's. Tests check
  the strings ("Join · ETB 10", "ETB 2–40", "ETB 168", the cover line) and that the modal's Pay sends one key.
- **Live/clock:** countdowns via core-ts with the socket's offset; the live clock only while the socket speaks; no
  per-component interval (the shared ticker); the phase announcement only on change.
- **Privacy:** last taps show handles only (no phone, `phoneMask` ignored); "(you)" by `Me.handle`.
- **Security:** share targets built by `shareTargets` from G6's https link only; the help row only for a t.me link
  (F90's `telegram()`); every external link `noopener noreferrer`; no HTML from the API.
- **Accessibility:** one h1 (the panel's name); the viewer and menu keyboard-complete; focus back; 48 px targets.
- **Bundle:** the desktop chunk is lazy (no first load); the kit Sheet gains a prop (bytes on routes with a sheet);
  importing `WeekTile` into a lazy chunk may regroup chunks (memory: route-gate lessons) — measured; `/drop` is 291.81
  of 300.

## Out of scope
The live room, waiting room, You're in and result pages on desktop; the signed-in desktop Home; Remind me; new copy for
the join pop-up; per-tap resets in Last taps; any new field.

## Sub-tasks
None: L, one reviewable change (the speed-up rule allows screen tasks up to ~4 h).
