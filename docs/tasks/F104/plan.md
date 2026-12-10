# F104 plan — My drops and Me / Your account, phone row 11 and desktop row 5

**Auto-approved** (chain + lane mode, `/task F104 auto`, 10 Dec 2026). Lane A, alongside F105 (lane B). Lead's scope:
READY TO PLAN yes, size L (~4–5 h); split by page if My drops isn't through its gate by ~3 h.

## Understanding
My drops becomes one scroll with no tabs on the phone (Live now, Upcoming · entry paid, Finished), with the flat bottom
bar and Me current, and Me keeps its groups with the boards' copy and a mint smart button. Both pages get the owner's
desktop layout from 1024 px: My drops as wide rows with a sticky side column (Telegram help; Daily limit only with
`flags.saferPlay`), and "Your account" as a profile strip with the smart button on its right and the groups as cards in
3 columns. Nothing new is read: My drops reads both tabs' first pages of `GET /me/drops` (as today, one per tab), Me
reads what it reads today. Every amount is the server's (rule 3), the Live now card keeps today's live rules (the
followed drop's `you`, the overdue rule, the ended card), and phase 1 hides limits and top-ups (rule 12).

## Doc conflicts and decisions
None needs the owner: the spec's Decided section and CLAUDE.md settle them. Recorded:

- **D1 Row 11 replaces design-spec's tabbed G2** (the owner's 10 Dec boards; spec scope 1). `?tab=` stays readable:
  `?tab=finished` (Home's NextUp claim fallback, Me's My wins and Wins tile) scrolls to the Finished section once the
  page is drawn; `?tab=active` or none starts at the top (lead fix 1). The `MyDropsTabs` component goes.
- **D2 Reads:** both tabs' first pages (two reads per open; main read one tab per visit, plus the active list from
  Finished); each section's Show more pages its own tab (`nextCursor`). Active's Show more sits under Upcoming. One
  error state for the page while either first page has failed with nothing to show (offline or generic, as the app's);
  Try again re-reads the failed one. **Review L3, accepted:** when a drop the user is in closes or is cancelled, the live
  store's existing re-read (a random 0–10 s, `lib/live.tsx`) now re-reads both lists, every loaded page of each, since
  the row moves from Live now to Finished; it is one re-read per user on My drops at that moment, as before. Capping it
  to the first page is a follow-up.
- **D3 Live now card:** today's `rowState`, `useOverdue`, the followed drop's `you` and the ended card stay (lead fix 2).
  Outbid with a next fee → mint **Bid back · ETB N** (`nextFeeSantim`, or the room's `you`); leading → mint "Back to the
  live drop", no price (spec: today's "back to the live drop" line; the approved `meSmartButton.outbid` copied into
  `myDrops.backLive`, en and am literally); any other state (no bid yet, bids used up, result coming) keeps today's
  "Enter live drop". The outbid line gets the board's ↑. PAUSED stays a Live now card (today's rule).
- **D4 Upcoming start line** (board copy, new keys `startsIn`/`startsOn`): under 24 hours from the server's now
  (as built: a countdown that never shows a day count; the plan first said "the same calendar day")
  "Starts in 5:14:30 · Today, 8:00 PM", core-ts `remainingMs` + `formatCountdown` on the cards' pong offset, else the
  list read's `X-Server-Time` (review L1: never the phone's own clock; with neither, the date line alone, as the waiting
  room), on the shared 250 ms ticker through `useNowSelect` (the row re-renders only when its text changes); further out
  "Starts Saturday, 8:00 PM" (the app's date line). An upcoming row opens the drop page in its "you're in" state (spec
  Scope; review S1), not today's waiting-room link. The board's "tonight" is the app's own "Today"
  date word (no time-of-day words exist). The moved line stays as today.
- **D5 No Reminder on chip** (Decided). ✓ Entry paid gets the board's check.
- **D6 Finished:** Claim is the kit's dark `strong` button (ink, AC4); a claimed prize shows today's soft "Prize status ›"
  (Decided: its claim state). Lost → soft See the result › to `resultHref` (the public Winner page, as the spec's Scope
  says; review S3: the plan first kept today's `/drop/result`). Cancelled → soft **See it in
  transactions ›** to `/me/transactions/?q=<drop code>` (Decided; B24). The F59 M3 rule stays: "Cancelled · refunded"
  and the "came back" line only when `refundedSantim > 0` (lead backlog row, already built in F66a; its tests stay).
  Won date: `deadlineAt ?? startAt` (no `endedAt` in 0.13.47; lead fix 5).
- **D7 Empty:** the board's card (title, line, mint Find a drop, soft Try a free practice first). The owner's 28 Nov live
  join row under it stays (not on the board; the owner's own call, not reversed).
- **D8 Phone bar:** `/me/drops` shows the flat BottomNav with Me current: one `NAV_ONLY` entry in `shell/app-shell.tsx`
  (outside owns: the shell's nav list; no other line changes). The back arrow is the kit BackBar's (every inner page's).
- **D9 Desktop My drops:** `/me/drops` in `DESKTOP_PAGES`; the top bar's My drops pill is already current there. Its own
  lazy chunk with a first-load skeleton (F98, F102). The side column: Telegram card from `support.chatUrl` (only an
  `https:` Telegram link, `chatHref`; hidden otherwise), and the Daily limit card only with `flags.saferPlay` (lead fix
  3), its figures `Me.limits.todaySpentSantim` / `dailyLimitSantim` from the `/me` the shell already holds (no `/wallet`
  read), the bar clamped at 100 %, "My limits ›" to `/me/limits/`. No "This month" numbers.
- **D10 Me phone:** the smart button is mint in every state (AC4; claim was yellow, demo low and find indigo: the boards'
  one strong button). Help's How it works gets the board's sub. Prize delivery (only while `Me.pendingClaim`) opens the
  claim flow, as the smart button; its sub is the prize's name (the claim's name and phone are on `/awards`, not read
  here). Wallet reads "Wallet & top up" only with `flags.topup` (board copy). Play safe (only with `flags.saferPlay`): My
  limits with the board's "Daily ETB 300 · ETB 38 used today" (from `Me.limits`) and Take a break (board sub), both to
  `/me/limits/`; Reality check is left out (no page and no setting in 0.13.47). Account's Drop alerts, Show my phone and
  Sound effects stay switches: the board's chevron rows would open settings pages that don't exist (deviation).
- **D11 Me footer:** no app version exists anywhere in the app: today's "DROP · Terms · Privacy" (deviation from "DROP
  v0.2"). The phone header (bell count, wallet chip) is the shell's AppHeader, unchanged (kit; outside owns).
- **D12 Desktop Me ("Your account"):** `/me` in `DESKTOP_PAGES`; the top bar's avatar pill gets `aria-current="page"`
  and the board's ink ring on `/me` (`shell/desktop/top-bar.tsx` + `chrome.module.css`, in owns). H1 `common.account`
  ("Your account" / "መለያዎ", existing). Columns: Play + Money | Play safe (flag) + Help | Account + Log out. The sheets
  (language, nickname) open over it as today.
- **D13 Verified line:** today's (`Me.verification`: "Verified by SMS"; telebirr's only with telebirr login).
- **D14 My wins (review S2):** the Decided "count from `Me.stats.wins`" is the Wins tile (in the profile card and the
  desktop strip), which opens My drops at Finished, as the My wins row does; the row keeps F30e's tested rule (the
  yellow "1" and "1 prize to claim" only while a claim waits on the winner, as the board draws it). The PM can ask for
  the row's badge to show `Me.stats.wins` instead (one line).
- Assumption: no new money copy is needed beyond the boards' lines (Daily limit, My limits sub) — both on the boards in
  en and am, shown only with `flags.saferPlay` (off in phase 1).

## Design
- **Data (no new operation):** `myDropsPagesQuery(api, "active" | "finished")` (infinite, as today), `dropsQuery(api,
  "live")` for the empty row, `meQuery`, `walletQuery`, `dropsQuery` lists for the smart button (as today), `useConfig`
  (`flags`, `support.chatUrl`, `consent`). Query keys unchanged. No MSW change (e2e sets the mock's db in the browser).
- **My drops** (`features/my-drops/`):
  - `my-drops-data.ts` (new): `useMyDropsPage(deps)` → `{ state: loading | failed | empty | ready, live, upcoming,
    finished, active/finished paging, readAt, liveJoin }`; pure `splitActive(rows)`.
  - `parts.tsx` (new): the shared per-card hooks used by both layouts: `useLiveCard(row, readAt)` (followed drop, `you`,
    overdue, leader, ended invalidation, the button), `useFinishedCard(row)` (chip, line, action), `useStartLine(row)`.
  - `my-drops-screen.tsx`: the route, the phone page (sections, cards), the desktop switch (F100/F103's way:
    `useDesktopLayout` → `LazyBoundary` + `LazyDesktopMyDrops`, CSS skeleton before the width is known).
  - `desktop/`: `desktop-my-drops.tsx`, `desktop-my-drops-lazy.tsx`, `desktop.module.css`, `my-drops-skeleton.tsx`,
    `skeleton.module.css` (first load).
- **Me** (`features/me/`): `me-screen.tsx` keeps the reads; the groups become row descriptors (`me-groups.tsx`, new)
  drawn by the phone (kit `RowGroup`/`RowLink`/`SwitchRow`, as today) and by the desktop cards; `desktop/desktop-me.tsx`
  (+ lazy, CSS, skeleton). `smart-button-link.tsx`: mint tones. `profile-card.tsx`: unchanged markup on the phone; the
  desktop strip draws its own from the same parts.
- **Error codes:** `NETWORK` → `States offline`, anything else → `GenericError` (today's); no new codes.
- **Idempotency:** no chargeable action on either page (links only). Preference switches keep `useSavePreference`.
- **ETB shown:** Bid back `mine.nextFeeSantim` (or the room's `you.nextFeeSantim`); Spent `mine.spentSantim` of
  `mine.maxSpendSantim`; finished lines `mine.spentSantim`, `outcome.refundedSantim`; the empty row's
  `entryFeeSantim`; Me's balance `wallet.balanceSantim`; Daily limit and My limits `Me.limits` — all `formatEtb` at
  render.
- **i18n (en + am, am from the boards literally):** `myDrops`: `sub`, `doneH`, `backLive`, `startsIn`, `startsOn`,
  `helpT`, `helpB`, `limitT`, `limitB`, `myLimits`; `me`: `howSub`, `walletTopup`, `limitsUsed`, `breakT`, `breakSub`,
  `prize`. Removed: `myDrops.tabActive`, `tabDone` (with the tabs).

## Screens and states

| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| Final · My drops | `/me/drops` 360 | live + upcoming + finished | mock db (`active`) | `my-drops-active-{en,am}` |
| Final · My drops | 360 | leading / zero-bid / result coming / moved | mock db + fake WS | `my-drops-leading…` etc. |
| Final · My drops | 360 | finished only (claimed, no-winner, cancel 0, forfeited) | mock db | `my-drops-finished…` |
| Final · My drops · empty | 360 | empty (+ live join row) | mock db | `my-drops-empty`, `-empty-live` |
| States | 360 | loading, error, offline | held requests, `drop.mocks` | `my-drops-loading/error/offline` |
| Desktop · My drops | 1440, 1280, 1024 | full | mock db | `desk-mydrops-full-{w}-{en,am}` |
| Desktop · My drops | 1440 | empty, loading, error, saferPlay on (Daily limit) | mock db / held / flags | `desk-mydrops-…-1440` |
| Final · Me | `/me` 360 | claim (mint), outbid, demo low, find, … (existing states) | e2e/me.spec.ts | `me-…-{en,am}` |
| Desktop · Your account | 1440, 1280, 1024 | full (claim) | mock db | `desk-me-full-{w}-{en,am}` |
| Desktop · Your account | 1440 | loading, saferPlay on, language sheet | held / flags | `desk-me-…-1440` |

## Files
- `docs/tasks/F104/plan.md`, `report.md`, `spec.md` (status).
- `apps/miniapp/src/features/my-drops/my-drops-screen.tsx` — one scroll, sections, the desktop switch.
- `apps/miniapp/src/features/my-drops/my-drops-data.ts` (new) — both tabs' reads, the page state, the split.
- `apps/miniapp/src/features/my-drops/parts.tsx` (new) — per-card hooks and small shared bits (chips, thumbs, icons).
- `apps/miniapp/src/features/my-drops/components/my-drops-tabs.tsx` — deleted.
- `apps/miniapp/src/features/my-drops/desktop/*` (new) — the desktop page, its lazy loader, skeleton, CSS.
- `apps/miniapp/src/features/my-drops/my-drops.test.tsx`, `desktop/desktop-my-drops.test.tsx` (new). (No separate
  `my-drops-data.test.ts`: the page tests cover the data hook through the screen.)
- `apps/miniapp/src/features/me/me-screen.tsx`, `me-groups.tsx` (new), `components/smart-button-link.tsx`,
  `components/me-icons.tsx` (new icons), `components/profile-card.tsx` (exports `Verification` for the desktop strip),
  `desktop/*` (new), `me.test.tsx`, `desktop/desktop-me.test.tsx` (new).
- `packages/i18n/src/messages/myDrops/{en,am}.json`, `me/{en,am}.json` — the boards' strings.
- `apps/miniapp/src/shell/desktop-pages.ts` (+2 entries), `desktop-pages.test.ts` if it lists pages.
- `apps/miniapp/src/shell/desktop/top-bar.tsx`, `chrome.module.css`, `top-bar.test.tsx` — the avatar pill's current state.
- **Outside owns:** `apps/miniapp/src/shell/app-shell.tsx` (D8: one `NAV_ONLY` line for the phone bar; lane B doesn't own
  it) and `e2e/desktop-off-phone.spec.ts` (its coverage test fails until every `DESKTOP_PAGES` entry has a visit; lane B
  adds its two pages there too: a merge keeps both).
- `e2e/my-drops.spec.ts`, `e2e/my-drops.ts`, `e2e/me.spec.ts`, `e2e/desktop-my-drops.spec.ts` (new),
  `e2e/desktop-me.spec.ts` (new).
- **Also outside owns (found while building):**
  - `e2e/me-states.ts` (new): Me's state helper moved out of `me.spec.ts` so `desktop-me.spec.ts` reaches the same
    states (a spec can't import another spec). Lane B doesn't touch it.
  - `apps/miniapp/src/shell/app-shell.test.tsx`: three tests used `/me` as "a page with no desktop layout"; they now
    use `/me/notifications` (still phone-only after F105), plus one test for D8's phone bar on My drops.
  - `e2e/desktop-drops.spec.ts`: its AC7 ("another page keeps the phone layout in its column") used `/me/` as the
    page without a desktop layout; it now uses `/me/notifications/` (one test, renamed screenshot).
  - `apps/miniapp/src/shell/desktop-pages.test.ts`: `/me` and `/me/drops` move from the phone-only list to a test of
    their own.
  - `e2e/live-backend.smoke.ts`: its F52 step waited for the old Finished tab; it now finds the Finished section (the
    smoke itself isn't run here: the PM runs it on main).

## Acceptance criteria → tests

| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/my-drops.spec.ts`, `me.spec.ts`, `desktop-my-drops.spec.ts`, `desktop-me.spec.ts` (`checkScreen` en/am, 360 and 1440/1280/1024) | every state drawn, axe + copy checks pass; PNGs compared with the boards |
| 2 | `my-drops.test.tsx` "Live now sits first; with no live drop the section isn't there (AC2)", "an upcoming row's countdown is the server's even with no live card"; existing clock tests (server offset) | order and hiding; the clock from core-ts with the offset |
| 3 | `my-drops.test.tsx` money tests (Bid back = row/`you` fee; spent of max; refund line) + "the amounts are the row's" | a changed server figure changes the screen; nothing summed |
| 4 | `my-drops.test.tsx` "Claim is the dark strong button"; `me.test.tsx` "the smart button is mint in every state"; e2e class checks | the classes/data attributes |
| 5 | `me.test.tsx` "Play safe/My limits only with saferPlay"; `desktop-my-drops.test.tsx` "no Daily limit card with saferPlay off, the card with it on"; "no Reminder on, no This month, no telebirr wording" | flags off/on |
| 6 | `my-drops.test.tsx` + `desktop-my-drops.test.tsx` link hrefs; `me.test.tsx` + `desktop-me.test.tsx` row hrefs; e2e clicks | each link's href |
| 7 | `pnpm size` on the live build | every route < 300 kB |
| 8 | the task gate | green |

## Risks
- **Money:** amounts only from the row/`you`/`Me`/`/wallet`; Bid back's fee follows the socket's `you` (unchanged code
  path moved into `useLiveCard`); refunds only when > 0. Covered by the existing money tests, kept.
- **Live/clock:** the Live now card's code moves (not rewritten) into a hook shared by both layouts; the start-line
  countdown uses the shared ticker + server offset. live-clock-reviewer on the panel.
- **Reads (10k players):** still two `/me/drops` reads per open; the Daily limit card reads nothing new; the desktop
  chunk shares the phone's queries (held above the layout switch).
- **Privacy:** only `phoneMaskedOwn` on Me (both layouts); the Telegram link only `https:` on Telegram's hosts.
- **Bundle:** two new lazy chunks; skeleton CSS in the first load (F98). Check `/me` and `/me/drops` stay < 300 kB.
- **Lanes:** `desktop-pages.ts` and `e2e/desktop-off-phone.spec.ts` are both lanes' (keep both lines on a conflict).

## Out of scope
The phone header's bell dot and wallet `+` (kit/shell), Reality check, the reminder chip, an app version, "This month"
numbers, any contract request, the desktop chrome polish rows (BACKLOG §4), Wallet and Transactions (F105).

## Sub-tasks
None up front; the lead's split (My drops / Me) if My drops isn't through its gate by ~3 h.
