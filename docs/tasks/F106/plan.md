# F106 plan: the live room on desktop (Desktop row 4)

**Auto-approved** (chain mode, lane A, 10 Dec 2026). The lead's scope: ready, L (~4–5 h), no split up front (fallback
if the hook extraction runs past ~1 h: F106a = hooks + stage + action column for the three boards, F106b = the log,
the other states and the skeleton).

## Understanding
From 1024 px `/drop/live` draws the owner's desktop room (DkLive, states outbid | leading | final) inside the shell's
desktop chrome (top bar with Drops current, footer): the stage card (LIVE, "Live clock", the big clock, the phase pill,
the leader pill; the product line with "Prize worth" and the counts), the bid log card under it, and the action column
on the right (the state banner, the two-line bid button, Spent and Bids left, the progress bar, Your bids as a ladder
grid, the charge note, Leave the live room). Below 1024 px nothing changes. Every rule stays where it is today: the
room's decisions move out of the phone component into one hook both layouts call, so the desktop layout only draws
what the phone room already decides (rule 2: the lock, the server's `you`; rule 3: santim through `formatEtb`; rule 4:
core-ts clock on the shared ticker).

## Doc conflicts and decisions
- **D1 the bid log's fee (board vs contract).** The board draws each row's fee ("ETB 10"); the socket's `BidRow` has
  only `seq`, `handle`, `phoneMask`, `at` (ws-types.ts:260; only REST's log row has `bidNumber`). The spec's "no
  contract change, no new read" stands, so the fee's slot shows the phone's own `#seq` (bold, as the fee is drawn). An
  owner ask in the report: a contract request for `BidRow.bidNumber` (then fee = `ladderSantim[n − 1]`). The lead agrees.
- **D2 six rows** on desktop (the board), newest first, row-wise across two columns as the board's grid; the phone keeps
  `FEED_ROWS = 3`. Two columns only where both fit (`minmax(300px, 1fr)`): one column at 1024–1279 px, where the main
  column is narrower than the board's.
- **D3 no masks in the log.** The board's rows show no phone mask; none is drawn (rule 9 trivially). The leader pill shows
  the handle only, as the board.
- **D4 phase names (spec: "through today's phase names").** The pill reads the phone's phase line: "Final · each bid puts
  the clock back to 0:10" where the board says "Final phase · …". A listed deviation. Red (tint pill, red digits, pink
  stage) only for FINAL and LAST (§2.5), keyed on the kind as the phone.
- **D5 reused lines where they say the same thing** (spec Decided): "You're leading" = `live.leading` (am "እየመሩ ነው",
  the board's "እርስዎ እየመሩ ነው" adds the pronoun); the leading banner's body = `liveRoom.lLead` "If nobody bids before 0:00,
  you win." (the board's "the phone is yours" names the board's prize; not every prize is a phone); "Live clock" =
  `common.liveClock`; LIVE = the kit's StatusPill; "Prize worth" = `common.prizeWorth`; "(you)" = `live.you`; ages =
  `live.now` / `ago` / `agoMin` (the board's "2s" would need an Amharic form the board doesn't give; the checker refuses a
  Latin-only am line).
- **D6 the board's button reads "Bid · ETB 10" while outbid** (the phone: "Bid back · ETB 10"): desktop follows the board
  (`live.bid` for `ready` and `back`); the banner says "Bid back before the clock runs out." The sub-line is the board's
  "Your 5th bid of 10" (`bidNumber` of `maxBids`, both from room-state: the server's `you` and the ladder).
- **D7 new copy from the board** (en and am copied literally, in the empty `liveRoomEdgeCases` namespace, which the spec
  owns and no page loads yet): `leadOther`, `bidding`, `logT`, `logSub`, `outT`, `outB`, `finT`, `finB`, `nth`,
  `leadNext`, `spentL`, `of`, `leftL`, `leftOf`, `ladderL`, `charge`, `leave`. The desktop chunk adds the namespace
  (`<WithMessages>`, F95's way), so the phone room's payload doesn't grow and `page-messages.ts` is untouched. Money lines
  (`leadNext`, `of`, `charge`) go into money-copy.md §19 as the owner's board lines (the F103/F100b way). "Each bid is
  charged right away and can't be undone." is board copy, not an existing phone line (the spec says "the phone's approved
  line"; the lead checked: none exists).
- **D8 the final + leading banner** "Final phase · you're leading" (the board's title, for FINAL and LAST alike) with
  "N seconds left. Any new bid puts the clock back to 0:10." — N ticks on the shared ticker (ceil, as the clock's digits),
  the reset from the phase's `resetS`; outside any live region (the clock's timer doesn't announce either).
- **D9 banners for the phone's other tones** (the spec: "the phone's inline handling, laid out in the action column"):
  joined (`liveRoom.lJoined`, neutral), demo-low (`liveRoom.demoLow`, amber), all used (`live.allUsedStatus`, neutral),
  limit (safer play only, amber), final + outbid = the outbid banner. None while the tone is null (syncing, stale,
  paused, ended). The phone's hint line becomes the button's sub-line in the states that have one (placing, checking,
  demo-low's balance line, all used's max line).
- **D10 leading's sub-line** "Next bid: ETB 15, only if someone bids" from the user state's `nextFeeSantim`; none when
  there is no next bid (the user led with their last one).
- **D11 the ladder grid** = `ladderSantim` up to `maxBids`: the first `bidsUsed` "✓ fee" (green), the next outlined
  (only when the user has a next bid: `nextBidNumber`), the rest grey. Amounts as the board ("✓ 2", no "ETB"), each
  through `formatEtb` with the prefix dropped (the spend line's `amountOnly`, money-copy §3). A list; the next one
  `aria-current="step"`. The progress bar = Spent ÷ max spend (a width, display only).
- **D12 Spent "ETB 28 / of ETB 168"** = `you.spentSantim` (entry included) and `maxSpendSantim`; **Bids left "6 / 10"** =
  room-state's `spend`. Nothing summed locally. Before the user state answers: the tiles hold their place empty.
- **D13 "Leave the live room"** links to Drops (`/drops/`, the board's target). The stage isn't a link (the board's `<a>`
  is prototype navigation).
- **D14 widths.** The board at 1440 (and 1280: the same 1,200 px wrap): aside 468 px, main the rest, clock 136 px. At
  1024–1279 px: aside 380 px, clock 104 px, the photo column narrower; nothing else changes.
- **D15 the room's notices** (Reconnecting…, paused, Drop ended · result coming, the phase.soon banner) sit in their
  always-mounted live region above the two columns. Stale: the stage and the column greyed (the phone's `grayscale`),
  the digits dimmed, the button "Reconnecting…".
- **D16 the screens around the room** on desktop: loading = a desktop skeleton (stage, log, aside shapes), CSS-decided in
  the exported HTML (F98); error / offline / not found / replaced / no session / break = today's states in a centred
  column under the top bar (no phone back arrow, no full-height box). A desktop chunk that fails: the phone room, the
  chrome off for the visit (F94 D19).
- **D17 top-up (phase 2)**: the sheet stays where it is (rendered once by the room, both layouts); the desktop button
  offers the phone's top-up state when `flags.topup`. Phase 1 (AC5): nothing to tap, no telebirr word.
- **D18 files outside `owns`** (each a line or two): `shell/desktop-pages.test.ts` (the exact list; `/drop/live` leaves
  the "no chrome" lists), `shell/app-shell.test.tsx` (its non-desktop example `/drop/live/` → `/drop/joined/`),
  `shell/desktop/top-bar.tsx` (`SECTION_OF`: `/drop/live` → Drops current; lane B adds its routes there too),
  `e2e/desktop-off-phone.spec.ts` (its coverage test needs a visit per `DESKTOP_PAGES` entry), `docs/v2/money-copy.md`
  (§19). Lane B edits the first four too: on a conflict keep both sides.

## Design
- **No API change.** Reads stay today's: the snapshot + events + `you` (`useLiveDrop`), `/drops/{id}` (product),
  `/me` (handle), REST user state only as today (`useRestDue`, `useRoomUser`). The shell's top bar shows the cached
  wallet (`readOnMountWhenMarked`), which the bid's 201 writes (F75 R1): no new read in the room.
- **`features/live/use-room.ts` (new):** the body of today's `Room` moved verbatim into `useRoom(...)`: bidding, rest
  due, placed-you wait, user, wallet, the clock-at-zero, `over`, `roomState`, toasts, outbid-away, the leading
  announcement, `onBid`, the leader, the phase kind/index, feedback, reset, `off`, prize, detail link, top-up state. It
  returns a `RoomModel`. `Room` = `useRoom` + the layout switch + the top-up sheet. Side effects run once, whatever the
  layout.
- **`room-screen.tsx`:** `PhoneRoom({ model })` = today's JSX unchanged. `Room` renders
  `desktop ? <LazyBoundary fallback={<PhoneRoom/>} holding={<RoomSkeleton/>} onFail={reportDesktopFailure}><LazyDesktopRoom model/></LazyBoundary> : <PhoneRoom/>`.
  `RoomLoading` draws the phone's G1 (`lg:hidden` while the width isn't known) beside the desktop skeleton
  (`hidden lg:block`); `RoomShell` on desktop: a centred column, no back arrow, no `min-h-dvh`. `RoomAnnouncements` (the
  two sr-only lines) and `RoomNotices` shared by both layouts.
- **Shared pieces exported from the phone components (no copies):** `useBidLabel` + `useBidTap` (bid-button: the label
  and look by state, the latch), `useHintText` (bid-bar), `useToneText` + `lookOf` (leader-block), `usePhaseText`
  (phase-line), `Age` + `latestBids(rows, n)` (bid-feed), `useRoomClock` (room-screen → use-room).
- **`features/live/desktop/` (new, the lazy chunk):** `desktop-room-lazy.tsx`, `desktop-room.tsx` (the page:
  `<WithMessages add={{ liveRoomEdgeCases }}>`, notices, columns), `stage.tsx` (LIVE, clock on `useRoomClock`, phase
  pill, leader pill, product line), `bid-log.tsx`, `action-column.tsx` (banner, `DeskBidButton`, stats, progress,
  ladder, charge, leave), `room-skeleton.tsx` (first load: shapes + the shared boxes), `desktop.module.css`,
  `skeleton.module.css`. Marks: `data-desktop-room`, `data-desktop-skeleton="live"`; the button keeps `data-state`, the
  banner `data-tone`, the pill `data-phase`, the digits `data-digits`, so e2e/live-room.ts's helpers reach every state
  at desktop width.
- **Error codes:** unchanged (use-bid's answers → the toasts, as today).
- **Idempotency:** unchanged: `useBid` creates the key at the tap; both buttons call the same `onBid`.
- **ETB amounts:** button fee = `button.feeSantim` (`nextFeeSantim`); leading sub = `user.nextFeeSantim`; Spent =
  `spend.spentSantim`; of = `spend.maxSpendSantim`; ladder = `snapshot.ladderSantim[i]`; prize =
  `product.referencePriceSantim`; all through `formatEtb`.
- **i18n:** `liveRoomEdgeCases` (en + am) per D7.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| DkLive outbid | /drop/live | outbid (Hot, bid 5 at ETB 10) | `reachLiveState(…, "outbid")` at desktop size | desk-live-outbid-{1440,1280,1024}-{en,am} |
| DkLive leading | /drop/live | leading (Hot) | `reachLiveState(…, "leading")` | desk-live-leading-{w}-{l} |
| DkLive final | /drop/live | final + leading | the spec's `finalLeading`: FINAL_AT snapshot (20 s left) with the user leading | desk-live-final-{w}-{l} |
| (phone's) | /drop/live | final + outbid | `reachLiveState(…, "final")` | desk-live-final-outbid-1440-{l} |
| (phone's) | /drop/live | joined | `"joined"` | desk-live-joined-1440-{l} |
| (phone's) | /drop/live | placing (locked) | `"placing"` | desk-live-placing-1440-{l} |
| (phone's) | /drop/live | demo-low | `"demo-low"` | desk-live-demo-low-1440-{l} |
| (phone's) | /drop/live | all used | `"all-used"` | desk-live-all-used-1440-{l} |
| (phone's) | /drop/live | reconnecting | `"reconnecting"` | desk-live-reconnecting-1440-{l} |
| (phone's) | /drop/live | paused | `"paused"` | desk-live-paused-1440-{l} |
| (phone's) | /drop/live | ended | `"ended"` | desk-live-ended-1440-{l} |
| G1 | /drop/live | loading (skeleton) | `"loading"` | desk-live-loading-1440-{l} |
| G3 | /drop/live | offline | `"offline"` | desk-live-offline-1440-{l} |
| G2 | /drop/live | error (stuck) | `"stuck"` | desk-live-stuck-1440-{l} |

## Files
- `apps/miniapp/src/features/live/use-room.ts` (new): the room's decisions as one hook (moved from room-screen).
- `apps/miniapp/src/features/live/room-screen.tsx`: `Room` = hook + layout switch; `PhoneRoom`; loading/shell on desktop.
- `apps/miniapp/src/features/live/room-notices.tsx` (new): `RoomNotices` and `RoomAnnouncements` moved out of room-screen,
  shared by both layouts.
- `apps/miniapp/src/features/live/components/{bid-button,bid-bar,leader-block,phase-line,bid-feed}.tsx`: export the
  shared label/latch/hint/tone/phase/age helpers (behaviour unchanged).
- `apps/miniapp/src/features/live/desktop/*` (new): the chunk, its parts, the skeleton, two CSS modules, a Vitest file.
- `packages/i18n/src/messages/liveRoomEdgeCases/{en,am}.json`: the board's new lines.
- `apps/miniapp/src/shell/desktop-pages.ts`: `"/drop/live": "everyone"`.
- Outside owns (D18): `shell/desktop-pages.test.ts`, `shell/app-shell.test.tsx`, `shell/desktop/top-bar.tsx`,
  `e2e/desktop-off-phone.spec.ts`, `docs/v2/money-copy.md`.
- `e2e/desktop-live.spec.ts` (new), with its own final + leading helper (on `openRoom`; `e2e/live-room.ts` stays as it is,
  outside owns).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 boards | e2e/desktop-live.spec.ts `desk-live-{outbid,leading,final}-{1440,1280,1024}-{en,am}` + checkScreen | layout, copy and states at three widths, both languages; screenshots compared with the boards |
| 2 server is right | desktop-room.test.tsx "the button locks until the answer, no leading before the server"; e2e `desk-live-placing` (locked, spinner) | no optimistic leading; lock until 201/409 (use-bid's own tests stay green) |
| 3 clock | desktop-room.test.tsx "digits from core-ts with the offset; red only in FINAL/LAST" | `formatCountdown(remainingMs)`; red class only for FINAL/LAST kinds |
| 4 money | desktop-room.test.tsx "the button's price is nextFeeSantim; Spent, max spend and the ladder are the API's" | figures from `you`/snapshot through formatEtb, no local sums |
| 5 phase 1 | desktop-room.test.tsx "phase 1: no top-up button or telebirr word" | demo-low state shows nothing to tap |
| 6 phone unchanged | existing room.test.tsx, room-bid.test.tsx, e2e live-room/live-demo/connection-room at 360 | phone room untouched below 1024 |
| 7 size | `pnpm size` | every route < 300 kB |
| 8 gate | check-changed, touched Vitest, build:mock, live/live-demo/connection-room/desktop e2e, size | green |

## Risks
- **Money:** the button price, leading sub, Spent, max and the ladder all come from room-state / `you` / the snapshot;
  a unit test pins each to the server's numbers (and one with a non-board ladder).
- **Live/clock:** one clock component on `useNow(250)`; the banner's seconds on the same ticker; nothing new in
  `packages/live`. The lock and latch are the phone's (`useBidTap`), the e2e proves the lock at desktop width.
- **Regression of the phone room:** the extraction is a move; room.test.tsx (1,344 lines), room-bid.test.tsx and the
  phone e2e specs guard it.
- **Bundle:** the desktop layout is a lazy chunk with its own copy and CSS; only the skeleton (shapes, no copy) joins
  `/drop/live`'s first load. Measured with `pnpm size`.
- **a11y:** the big clock is a `timer` that doesn't announce; the banner isn't live (the room's sr-only lines announce
  outbid/leading once); Amharic line-heights ≥ 1.5 in the CSS (`:lang(am)`); 48 px targets.

## Out of scope
- The fee per log row (D1, needs the contract), a "Full bid log" link on desktop (not on the board), the phone room's
  polish rows, shell chrome rows (F94 L4, F95 D9, F98 Q5, F97 Q3).

## Sub-tasks
None up front (see the lead's fallback at the top).
