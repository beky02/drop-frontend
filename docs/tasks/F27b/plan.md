# F27b — plan

**Auto-approved** (chain + lane mode, lane B; the owner's answers and the PM's calls of 27 Nov 2026 given up front).

## Understanding
Detail is where a player decides: it shows the drop (the lobby clock if live, the countdown if not), what it can cost
before anything else, and one sticky action that fits their balance and the drop's state. The join sheet charges the
entry once on the server's word, with the one-time tick, the live warning and the worst case; a live join lands in the
room with a toast. F27a built the logic (`detailBar`, `useJoin`, `joinRefusal`); this task draws it, and unroutes V1.

## Doc conflicts and decisions
- **D1 — split** (the lead: ~4.5–5 h, past ~4 h): C4 You're in and the real-backend join flow → [F27c](../F27c/spec.md).
  Pay mode lands on today's `/drop/joined` placeholder until F27c (local main only).
- **D2 — the owner's answers (27 Nov):** no "not charged" line on refusals except `states.closedBody` (JOIN_CLOSED
  after the end), shown only when `joinRefusal(err, join.mayHaveCharged).nothingCharged`; the tick shows on every join
  until `Me.entryFeeAcknowledged` is true (absent counts as not; a free entry too); "drop alerts on" =
  `Preferences.smsReminders` only (`dropDetail.noteIn`'s "· we'll remind you").
- **D3 — copy, all from existing or approved lines, twins in F27b's namespaces** (no edits to `common/`, `live/`,
  `liveRoom/`, `dropCard/`): "Balance" (`common.balLabel` in money-copy) → `dropDetail.balLabel`; `money.demoLow`
  (approved) → `dropDetail.demoLow`, `join.demoLow`; `dropCard.joinLive` → `dropDetail.joinLive`; `dropCard.movedOpen` →
  `dropDetail.movedOpen`; `liveRoom.toastT/B` → `join.toastT/B`; the live sheet's max row (the owner's 27 Nov approval of
  the row, "the existing max-spend copy") → `join.maxL` = today's `live.sheetMax` "Most this drop can cost"; the paused
  bar → today's `live.pausedStatus`; FLAG_OFF → today's `live.flagOffTitle`; C1b's mismatch → the generic load error
  (`common.errorTitle/Body`). The key-to-line list goes in report.md (AC 11).
- **D4 — the PM's calls:** V1 `detail-screen.tsx`, `detail-content.tsx`, `join-sheets.tsx` stay, unrouted, as the hosts
  of `kept-order` / `refresh-handover` (F04g; F36 deletes them); F14's closing-line row is moot; the live landing keeps
  `?id=` (`/drop/live?id=`, F28 reads codes); `dropHref` links by `?code=` when the drop has one (signature unchanged,
  lane A's F26b imports it); the native share (`use-share.ts`) until F31.
- **D5 — the server's now:** Detail follows the drop on the live socket (`useLiveDrop`: lifecycle-only while
  SCHEDULED, the lobby or room when running); its `serverOffsetMs` (pong) corrects the shared ticker's `useNow()` for
  the countdown and for `detailBar`'s `nowMs`. `joinClosed` (a JOIN_CLOSED answer) is dropped when the drop is read again
  or the server's now passes `registrationOpensAt`.
- **D6 — the hold on screen:** every join entry (the bar's Join, the sheet's Pay, Try again) is busy while
  `join.retryHeld` (no "in N s" line: no copy for it). `retryAt` isn't shown.
- **D7 — live mode on the real server before B20:** no `joinOpen`, so a live drop the player hasn't joined shows the
  lobby and no Join (F27a's pre-B20 rule); the mock (fixtures with `joinOpen`) shows the live join.
- **D8 — refusal views** (`joinRefusal`): tick → the tick card with `/me` refetched (F27a); low → `join.demoLow`, no
  button (phase 1); closed → the sheet closes and the bar says "Joining has closed" while the drop reads as it did; it
  follows the drop when it changes (paused / ended), and `states.closedBody` shows on the ended bar only when nothing may
  have charged and the first read after the answer is ended (`join-closed.ts`, review S1/M4); refused FLAG_OFF →
  `live.flagOffTitle` twin; refused EXCLUDED / on a break / limits → the V1 lines they had (safer play is off in phase
  1); offline → G3's title and body as a line, unknown → `join.errorBody`; for both the priced Pay is Try again with the
  same key (held), tappable even if the balance now looks low (review S7, Q4); failed → `join.failed`.

- **D10 — review calls:** a paused drop shows no status pill (no paused word in the kit or the copy; LIVE would be
  wrong, review D2); not found has the back bar and "See upcoming drops" (`states.nextDrops`) → `/drops/` (D4); the
  error and offline pages have the back bar (D5).

- **D9 — until F27c builds You're in, a pay join goes on to the waiting room** (`/drop/wait/?id=`), not to the
  `/drop/joined` placeholder: the demo journey (`e2e/live-demo.spec.ts`) walks Home → join → waiting room in one page
  load (a reload would reset the mock), and a player is better served by the room than by a placeholder. F27c switches it.

## Design
- Route `/drop` (`app/drop/page.tsx`) → `features/drop/drop-detail.tsx` `DetailRoute`: `<Suspense>` + `useDropId()`
  (`?code=`/`?id=`; resolving → loading; error → G3; unavailable → not found) → `dropQuery(api, id, signedIn)`.
- Detail (`drop-detail.tsx`): BackBar + Share; `detail-stage.tsx` (StatusPill, ClockPanel for the lobby clock /
  CountdownBoxes for the start, the product image, name, "Prize worth" `product.referencePriceSantim`, code chip,
  players, `useDateLine` with the Ethiopian date, the moved line); the cost card (`costLine` from `entryFeeSantim`,
  min/max of `ladderSantim`, `maxSpendSantim`) + "See every bid price ›"; About the prize from `product`; SupportRow;
  `detail-bar.tsx` from `detailBar(drop, { signedIn, balanceSantim: wallet, topupOn: config.flags.topup, nowMs:
  serverNow, joinClosed })` on the kit StickyActionBar.
- Sheets from `?sheet=` (router.replace, the drop's own params kept): `prices` → `components/bid-prices-sheet.tsx`
  (rows and running totals from `entryFeeSantim` + `ladderSantim`; the error state when they don't end at
  `maxSpendSantim`); `join` → `features/join/join-sheet.tsx` (pay / live, the tick while `entryFeeAcknowledged !==
  true`, the limit meter only with `flags.saferPlay`, the moved line `join.moved`, refusal views); `share` → the native
  share.
- The join: `useJoin(drop.id)` owned by the Detail (its key and hold outlive the sheet); Pay → `join(cb, { acknowledge:
  ticked })`; pay success → `/drop/joined` (F27c's page); live success → the toast (`useToasts`, the 201's
  `entryFeeSantim`) and `/drop/live/?id=`.
- Queries: `dropQuery`, `walletQuery`, `meQuery`, `configQuery` (via `useConfig`); invalidation is F27a's.
- Amounts: `entryFeeSantim`, `ladderSantim[0]` / min / max, `maxSpendSantim`, the wallet's `balanceSantim` (before →
  after = balance − fee, the sheet's preview row only, labelled as the server's numbers before paying), the 201's
  `entryFeeSantim` in the toast. All through `useFormatEtb()`.

## Screens and states
| Frame | Route / sheet | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| V2Detail | /drop?code= | enough | the TV drop (SCHEDULED, open) | detail-enough |
| V2DetailLow | /drop | low (demo line) | wallet below the fee | detail-low |
| V2DetailJoined | /drop | joined | registered | detail-joined |
| A3cLive | /drop | live, not joined | Galaxy, unregistered | detail-live |
| — (§2.7) | /drop | live, joined | Galaxy (registered in the sample) | detail-live-joined |
| A3cLive | /drop | the final phase (red) | Galaxy unregistered, the lobby 2,750 s in | detail-live-final |
| — (States) | /drop | paused | status PAUSED | detail-paused |
| — | /drop | ended | an AWARDED drop | detail-ended |
| — (§2.13) | /drop | postponed, not joined / joined | `postponedFromStartAt` set | detail-moved, detail-moved-joined |
| — (States) | /drop | loading, not found, error, offline | held read; `?code=DR-ZZZZZ`; `drop:FORBIDDEN`; `drop:NETWORK` | detail-loading… |
| A3bPrices | ?sheet=prices | open; mismatch | default; a ladder that doesn't add up | prices, prices-error |
| V2Join | ?sheet=join | pay with the tick; acknowledged | `entryFeeAcknowledged` false / true | join-tick, join-pay |
| V2JoinLive | ?sheet=join | live (with the max row) | Galaxy, unregistered | join-live |
| — | ?sheet=join | refused: JOIN_CLOSED, ENTRY_FEE_ACK_REQUIRED, failed | scenarios | join-closed, join-ack, join-failed |

## Files
- `apps/miniapp/app/drop/page.tsx` (the V2 route), `src/features/drop/{drop-detail,detail-stage,detail-bar}.tsx`,
  `src/features/drop/join-closed.ts` (what a JOIN_CLOSED answer leaves, review S1),
  `src/features/drop/components/bid-prices-sheet.tsx`, `src/features/join/join-sheet.tsx`, their tests.
- `src/lib/links.ts` (`dropHref` by code), `src/routes.ts` (`/drop` row), `src/lib/page-messages.ts` (`/drop` row).
- `packages/i18n/src/messages/{dropDetail,bidPricesSheet,join}/{en,am}.json` (V2 keys; V1's `join` keys stay).
- `e2e/detail.ts`, `e2e/detail.spec.ts` (V2 states with the fake live server's lobby and room, the Sheet check).
- Kept, unrouted: V1 `detail-screen.tsx`, `detail-content.tsx`, `join-sheets.tsx` and their tests (D4).
- **Outside `owns`, found in Phase 2:** `apps/miniapp/src/test/detail.tsx` (the V1 hosts' helper mounts V1 Detail with
  its own copy set, since `/drop`'s page set is V2's now); `e2e/live-demo.spec.ts` (the demo journey's join step: V2's
  sheet, opened by the card's link, then on to the waiting room, D9).

## Acceptance criteria → tests
| AC (parent) | Test | Proves |
|---|---|---|
| 1 | `e2e/detail.spec.ts` | every row above with `checkScreen()` in en and am |
| 3 | `bid-prices-sheet.test.tsx` | a non-default ladder's rows and totals end at `maxSpendSantim`; a mismatch shows the error |
| 4 (screen) | `drop-detail.test.tsx` › the tick gates Pay; the server asks for the tick | the tick only while not acknowledged; Pay disabled until ticked; the body sent when ticked (MSW) |
| 5 (views) | `drop-detail.test.tsx` › refusals and review (S1, S2/M3) | each view on screen; "Joining has closed"; `closedBody` only after the end and when nothing may have charged |
| 7 | `drop-detail.test.tsx` + e2e `join-live` | a live join → `/drop/live/?id=` with the toast (the 201's amount), no sheet |
| 8 | `drop-detail.test.tsx` › the limit meter; review M2 | none while `flags.saferPlay` is off; shown with it on; "plenty left" only when it covers |
| 10 | `e2e/detail.spec.ts` › the Sheet check | focus trap, Escape, focus return on C1b and C2, en and am |
| 11 | report.md key-to-line list; `pnpm size` | every money line approved/existing; `/drop` < 290 KB |

## Risks
Money: no balance or "joined" before the answer; the price on every button (ETB 0 too); one key per tap (F27a);
`closedBody` only when nothing may have charged. Live: the countdown and the bar on the server's now; the lobby only for
a non-player (rule 11). Bundle: `/drop` was 277.7 kB with V1 Detail; the V1 hosts must not ship (no route imports them).
Lanes: `links.ts` signature unchanged; one-line rows in `routes.ts` / `page-messages.ts`.

## Out of scope
C4 and the real-backend flow (F27c); the share sheet (F31); the live room (F28); the waiting room (F29); top-ups (F04g).

## Sub-tasks
F27c (D1).
