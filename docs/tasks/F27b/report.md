# F27b — report

## Review brief
- **Split** at the plan gate (the lead: ~4.5–5 h): C4 You're in and the real-backend join flow → F27c (plan D1).
- **Detail** (`features/drop/drop-detail.tsx`, `detail-stage.tsx`, `detail-bar.tsx`; route `app/drop/page.tsx`):
  `useDropId()` (`?code=` / `?id=`), the stage (the lobby clock and phase for a running drop, the countdown for an
  upcoming one, on the server's now from the socket's offset), the cost card, About, SupportRow; the sticky bar is F27a's
  `detailBar` (the drop's fee on every priced button; phase 1's demo line when low; `joinClosed` dropped when the drop is
  read again or its opening passes).
- **C1b** (`features/drop/components/bid-prices-sheet.tsx`): the drop's own ladder and totals; the load error when they
  don't add up to `maxSpendSantim`.
- **C2** (`features/join/join-sheet.tsx`): pay and live (the red-tinted warning and the max row), the tick (also when
  the server asks for it), the limit meter only with `flags.saferPlay`, refusal views without a "not charged" line; the
  join is F27a's `useJoin` owned by the Detail; a live join → `/drop/live/?id=` with the 201's amount in the toast.
- **Links:** `dropHref` by `?code=` when the drop has one (`lib/links.ts`, signature unchanged).
- **Copy** (D3): every money line copied from money-copy.md by a script (no retyping); twins in F27b's namespaces.
- **Kept unrouted** (the PM's call): V1 Detail and its join sheets, the top-up tests' hosts; their helper
  (`src/test/detail.tsx`, outside owns) mounts them with V1's copy set.
- **Risk:** money (the tick, the toast's amount, `closedBody` only when nothing may have charged), live (the server's
  now, the lobby only for a non-player), the bundle (`/drop`).

## Self-review
- Server is right: no "joined", lower balance or charge before the answer; the bar and the sheet's button are busy
  through the join and its Retry-After hold; a live join's toast says the 201's `entryFeeSantim` (a fee changed after
  the page read it is the 201's, test); F27a's join refetches the wallet, the lists, the drop and `/me`.
- Money: every amount from the API through `useFormatEtb()` (with `noBreak` so "ETB 168" never splits); the bar's fee is
  `detailBar`'s (the drop's); the sheet's "before → after" is the wallet's balance and the drop's fee, shown before
  paying as the preview the board draws; no literal fee.
- Clock: the stage's countdown is core-ts `remainingMs` on its own `useNow()` (250 ms) with the socket's
  `serverOffsetMs`; the lobby clock is `LiveDrop.remainingMs` (core-ts); `detailBar`'s now is core-ts `serverNowMs` on a
  1 s tick; the socket's start, pause, end or move reads the drop again; no `Date.now()` during render (lint).
- Idempotency: F27a's `useJoin` (one key per tap, kept with its tick), owned by the Detail, so a sheet closed and
  reopened keeps the same join.
- New values: `mayHaveCharged` read from the failed tap's variables in `onError`; `closedBody` only when it holds.
- Async tests: each waits on the answer (`run()` on fake timers) before asserting the push, the toast or the view.
- Static export: `useSearchParams` inside `<Suspense>`; sheets by `?sheet=` with `router.replace`; no dynamic segment.
- Privacy: no phone number shown.
- Copy: every string via `dropDetail`, `bidPricesSheet`, `join` (en and am) — money lines copied by script (list below).
- Screens: every Screens-and-states row in en and am (`e2e/detail.spec.ts`); checked by eye against the boards.

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (after the V2 type names: `tokens.test.ts` refused V1's `text-body` in V2 files) | `pnpm check` |
| build, size | PASS; `/drop` 277.27 kB (V1 Detail's was 277.7), largest route 285.07 kB | `pnpm build`, `pnpm size` |
| e2e | PASS: live 37, static 663/663 (Detail, C1b, C2 in en and am; the Sheet check; the demo journey) | `playwright test --project=live`, `--project=static` |
| after the review fixes | PASS: `pnpm vitest` drop + join 251; e2e static: detail 46/46, check-screen, drop-code, messages, live-demo, mocks, shell, routes, smoke 311/311 | `playwright test --project=static <specs>` |
| final `pnpm verify` | PASS on `30784eb` (main with F26b merged in), under the lock: check (unit 1,276 miniapp + packages, golden 181, i18n keys, contract types, Prettier), both builds, size-limit 37/37 (`/drop` 277.81 kB, largest route 285.14 kB), e2e live 37, static 691, dev 2, none flaky. The first run failed only on Prettier (3 files edited by script); formatted in `30784eb` | `pnpm verify` |

## Acceptance criteria (the parent's, F27b's part)
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/detail.spec.ts`: detail-{enough, low, joined, live, live-joined, live-final, paused, ended, moved, moved-joined, loading, notfound, error, offline, prices, prices-error} and join-{tick, pay, live, closed, ack, failed}, en and am, `checkScreen()` |
| 3 | PASS | `bid-prices-sheet.test.tsx` (4) |
| 4 (screen) | PASS | `drop-detail.test.tsx` › the tick gates Pay; ticked, the body reaches the server (the mock records the tick) |
| 5 (views) | PASS | `drop-detail.test.tsx` › FLAG_OFF / EXCLUDED / no answer (no "charged"), ENTRY_FEE_ACK_REQUIRED (the tick), INSUFFICIENT_FUNDS (the demo line, no Pay), JOIN_CLOSED (the sheet closes; "Joining has closed" while the drop reads open; `closedBody` after the end only when nothing may have charged, and not after a lost send); e2e join-closed |
| 7 | PASS | `drop-detail.test.tsx` › a live join lands in the room with the 201's amount (a fee changed after the read) and no sheet; e2e journey |
| 8 | PASS | `drop-detail.test.tsx` › no limit meter while safer play is off; with it on |
| 10 | PASS | `e2e/detail.spec.ts` › the Sheet holds focus, closes on Escape and gives focus back (C1b, C2), en and am |
| 11 | PASS | the key-to-line list below; `/drop` 277.27 kB |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| bid-prices › a mismatch shows the error | the rows returned whatever the total | failed; restored |
| drop-detail › the live toast is the 201's amount | the page's fee in the toast | failed; restored |
| drop-detail › the tick gates Pay (and ENTRY_FEE_ACK_REQUIRED) | Pay not gated by the tick | 2 failed; restored |
| drop-detail › the server asks for the tick | the tick only from `/me` | failed; restored |
| drop-detail › the limit meter only with safer play | the meter always | failed; restored |
| review › a balance below the fee never shows a negative 'after' (M1) | the before → after row with any balance | failed; restored |
| review › "plenty left" only when the limit covers the max (M2) | the line always | failed; restored |
| review › no closedBody after a send that may have charged (S2/M3) | the note on any JOIN_CLOSED | failed; restored |
| review › closedBody after JOIN_CLOSED and an ended re-read (S2/M3) | written after the wiring; proven by the NETWORK twin above | — |
| review › JOIN_CLOSED while the drop reads open: "Joining has closed" (S1/D3) | the latch never holds (the old clause) | failed; restored |
| review › the countdown on the server's clock (L4) | offset 0 in the stage | failed; restored |
| review › the socket's start reads the drop again (L2) | no invalidation | failed; restored |
| review › no LIVE pill while paused (D2) | the pill always | failed; restored |
| review › a way back from not found (D4) | written before the fix | failed, then passed with it |

## Key-to-line list (F27 AC 11)
| Key | Line (money-copy.md row, or source) | Status there |
|---|---|---|
| `dropDetail.balLabel` | `common.balLabel` | existing |
| `dropDetail.join` | `dropDetail.join` · `dropCard.join` | existing |
| `dropDetail.joinLive` | `dropCard.joinLive` | existing |
| `dropDetail.noteOk` | `dropDetail.noteOk` | existing |
| `dropDetail.noteIn` / `noteInQuiet` | `dropDetail.noteIn` (quiet: its own text without "· we'll remind you", as the row says when alerts are off) | existing |
| `dropDetail.liveWarn`, `join.sheet.liveWarn` | `join.liveWarn` | existing |
| `dropDetail.costTitle`, `costLine` | `dropDetail.costTitle`, `dropDetail.costLine` | existing |
| `dropDetail.demoLow`, `join.sheet.demoLow` | `money.demoLow` | approved 27 Nov |
| `dropDetail.movedOpen` | `dropCard.movedOpen` | approved 27 Nov |
| `dropDetail.noteMoved` | `dropCard.moved` (the row names `dropDetail.noteMoved` as the same text) | approved 27 Nov |
| `bidPricesSheet.colTotal`, `sheetSub`, `sheetNote`, `closes` | the same keys | existing |
| `join.sheet.entry`, `from`, `during`, `firstBid`, `consentOnce`, `pay`, `payLive`, `footPay` | the same `join.*` keys | existing |
| `join.sheet.consent` | `join.consent` (O27, no amount) | approved 27 Nov |
| `join.sheet.moved` | `join.moved` | approved 27 Nov |
| `join.sheet.limitL`, `limitV`, `limitOk` | `join.limitL` · `limitV` · `limitOk` | hidden (shown only with `flags.saferPlay`, AC 8) |
| `join.sheet.closedBody` | `states.closedBody` (States board) | existing |
| `join.sheet.toastTitle`, `toastBody` | `liveRoom.toastT` · `liveRoom.toastB` | existing |
| `join.sheet.maxL` | today's `live.sheetMax` "Most this drop can cost" — the owner's 27 Nov approval of the live sheet's max row with "the existing max-spend copy" | approved (the row) |
| `join.errorBody`, `join.failed`, `join.limitFallback` | today's lines (V1 keys, unchanged) | existing (`join.errorBody` in money-copy) |
| `dropDetail.paused` | today's `live.pausedStatus` (no money claim) | — |
| `join.sheet.flagOff` | today's `live.flagOffTitle` (no money claim) | — |
| Not shipped | `join.notCharged` (pending), `dropDetail.topJoin` / `noteLow` (hidden, phase 2), the reminder chips (removed) | — |

## Screens
360 × 800, `e2e/screenshots/<name>-<am|en>.png` (`pnpm screens --grep detail`; not committed), checked by eye against
V2Detail, A3Detail (A3cLive, A3bPrices) and V2Join after the review fixes.

| Frame | State | am | en | Matches |
|---|---|---|---|---|
| V2Detail | detail-enough | ✓ | ✓ | yes |
| V2DetailLow | detail-low | ✓ | ✓ | yes (§2.9: the demo line, no top-up) |
| V2DetailJoined | detail-joined | ✓ | ✓ | yes (D9 casing: follow-up) |
| A3cLive | detail-live (the lobby: clock and phase) | ✓ | ✓ | yes |
| A3cLive | detail-live-final (the red panel) | ✓ | ✓ | yes |
| — §2.7 | detail-live-joined (the room's clock) | ✓ | ✓ | yes |
| — States | detail-paused (frozen clock, no pill, the bar says paused) | ✓ | ✓ | deviation: no paused pill (D2) |
| — | detail-ended | ✓ | ✓ | yes |
| — §2.13 | detail-moved, detail-moved-joined (the moved line once) | ✓ | ✓ | yes |
| — States | detail-loading, detail-notfound (back, "See upcoming drops"), detail-error, detail-offline (back) | ✓ | ✓ | yes |
| A3bPrices | detail-prices, detail-prices-error | ✓ | ✓ | yes |
| V2Join | join-tick, join-pay | ✓ | ✓ | yes (D7, D12: follow-ups) |
| V2JoinLive | join-live | ✓ | ✓ | yes, without the status line (D11) |
| — | join-closed ("Joining has closed"), join-ack, join-failed | ✓ | ✓ | yes |

### Deviations
- **Paused pill (D2):** the kit's StatusPill has no paused word and none is approved, so a paused drop shows no pill
  (the bar says "The drop is paused…"); LIVE with its dot would be wrong. A paused pill is a kit + copy follow-up.

## Review findings
Panel on `7354b09`: contract PASS, quality PASS, spec FAIL, design FAIL, money FAIL, live-clock FAIL. Fixes in `a065884`
(the sheet), `fb0dc64` (Detail), `200a160` (e2e); one pass, not re-reviewed (house rule for fixes).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| D1 | design (live-clock note) | BLOCKER | the live states showed "–:––" and no phase in e2e | fixed in 200a160: the fake live server scripts the lobby, room, pause and final phase; `live-final` added |
| M1 | money | BLOCKER | the sheet's before → after could show a negative balance | fixed in a065884 (no row when the fee isn't covered) |
| L1 | live-clock | BLOCKER | server now and countdown worked out inline, not via core-ts | fixed in fb0dc64 (`serverNowMs`, `remainingMs`) |
| S1 | spec (= Q1, L5, D3) | MAJOR | `joinClosed` never held on an open scheduled drop; join-closed looked like enough | fixed in fb0dc64 (`join-closed.ts`: holds while the drop reads the same; lapses on a change or, for an answer before the opening, once it passes) + 200a160 |
| S2 | spec (= M3) | MAJOR | `closedBody` untested on screen | fixed in a065884 (two screen tests) |
| M2 | money | MAJOR | "plenty left" shown whatever was left | fixed in a065884 |
| L2 | live-clock | MAJOR | the socket's lifecycle never re-read the drop | fixed in fb0dc64 (re-read when the socket's status, end or move disagrees) |
| L3 | live-clock | MAJOR | the clocks on the 1 s tick | fixed in fb0dc64 (the stage reads `useNow()` at 250 ms) |
| L4 | live-clock | MAJOR | server time untested | fixed in fb0dc64 (a fixed 90 s offset, exact countdown text) |
| D2 | design | MAJOR | a paused drop said LIVE | fixed in fb0dc64 (no pill; see Deviations) |
| D4 | design | MAJOR | not found: no way back | fixed in fb0dc64 (back bar, "See upcoming drops" → `/drops/`) |
| C2 | contract | MINOR | "(Asked only on your first join.)" untrue before B20 | fixed in a065884 (shown only when the server records the tick) |
| M4 | money | MINOR | `closedBody` for a refusal before the end | fixed in fb0dc64 (waits for the first read after the answer to say ended) |
| Q4 | quality | MINOR | the low + unknown footer could only be disabled | fixed in fb0dc64 (Try again stays tappable: the same key only replays) |
| Q7 | quality | MINOR | room links by hand | fixed in fb0dc64 (`dropHref` with the id) |
| D5 | design | MINOR | error/offline: no back | fixed in fb0dc64 |
| D6 | design | MINOR | consent card padding | fixed in fb0dc64 (12 px) |
| D10 | design | MINOR | the moved line twice when joined | fixed in fb0dc64 |
| L7, L8 | live-clock | MINOR | no stale clock; REST's player count | fixed in fb0dc64 |
| S5, S6, S7 | spec | MINOR | report sections; plan's AC table and Files; D8 wording | fixed here and in plan.md |
| C1 | contract | MINOR | `?code=` links while 0.13.5 marks by-code unbuilt | follow-up: F29's first commit syncs 0.13.8 (by-code served); see the deploy note |
| Q2 | quality | MINOR | Detail re-renders each second | follow-up: the clocks moved to the stage; the bar's 1 s tick still re-renders Detail |
| Q3 | quality | MINOR | a failed code lookup always reads offline | follow-up: `useDropId`'s error carries no code (F25's file) |
| Q5, M6 | quality, money | MINOR | Detail-level tests of `?sheet=` and of the key in `mock.log` | follow-up (e2e covers `?sheet=`; F27a's use-join tests cover the key) |
| Q6 = M7 | quality, money | MINOR | `etb(x).replace(/^ETB\s/, "")` | follow-up: a bare-amount formatter in `packages/i18n` (outside owns) |
| M5 | money | MINOR | a free entry shows "ETB 0" (no approved "Free" line) | for the owner: PRD S2 says "Free"; until a line is approved, ETB 0 ships |
| D7, D8 | design | MINOR | rows wrap; "max" / "ETB 168" split | follow-up: the approved lines' spaces (a no-break space is a copy edit) |
| D9 | design | MINOR | "Today" capitalised mid-sentence | follow-up: a mid-sentence day in `useDateLine` (packages/i18n) |
| D11–D15 | design | MINOR | live status line (no copy), lock icon, facts icons, error banner, loading shape | follow-ups |
| L6 | live-clock | MINOR | phone clock before the first pong / signed out | follow-up (as lane A's cards: `slots.offsetMs()` would share one) |
| S3, S4 | spec | MINOR | low bar ignores `bar.topup`; no e2e Pay & enter | Gaps below |

## Gaps
- **Real-backend join run:** `make dev` is down (drop-backend's `.env`), so no run against drop-backend; F27c owns the
  real-backend join flow (`e2e/live-backend.smoke.ts`).
- **A live join in a real browser (S4):** no e2e taps "Pay & enter" into the room with the toast; the unit test proves it
  (the room is V1 until F28).
- **Top-ups (S3):** the low bar shows phase 1's demo line even with `flags.topup` on (top-ups hidden in phase 1; F04g).
- **Phone clock (L6):** before the first pong, and always when signed out (no socket), the countdown and the bar use the
  phone's clock.
- **`?code=` in live mode (C1):** until F29 syncs 0.13.7+, a live build would refuse a code lookup; the deploy note
  below.
- **Free entry (M5):** untested; ETB 0 until the owner approves a "Free" line.

## Contract requests
None.

## Contract
F27b is built and reviewed on contract 0.13.5 (the PM's call, 27 Nov 2026): drop-backend's main has since reached 0.13.8
(0.13.7's B19a serves drop codes, `GET /drops/by-code/{code}`, product categories and image sizes). That sync, the
typed-code normalisation before by-code and request 012's image sizes go to lane B's next task (F29) as its first
commit. `dropHref` already links by `?code=` on 0.13.5's `code` field where a drop has one. **Deploy note:** the server
that sends codes must ship with (or after) our 0.13.7+ sync: an older mini-app can't open a `?code=` share link.
