# F06 — Live room — plan

Plan gate (23 Nov 2026): **approved** by the user — the split F06a/F06b/F06c, contract 0.5.0, Q1 = C9c look with
monthly copy, Q2 = the drafted copy for paused and "Checking your bids…".

F06 is too big for one reviewable PR (a screen with 15 states, a money action with 11 answers, a sheet flow, a top-up
hand-off and a contract request, ≈ 3,500 changed lines). It is split (§ Sub-tasks); this plan designs the whole room
and details **F06a**, the first sub-task. F06b and F06c get their own plan section when they start.

## Understanding
`/drop/live?id=` is where a drop is played: a scroll area (product, leader, the last 5 bids) over a pinned bottom
bar (clock, phase bar, where the user stands, spend, the bid button and its hint). Every state C1–C11 is derived only
from the server: `useLiveDrop` (snapshot + `you`), the REST state the app already refetches after a snapshot
(`GET /drops/{id}/me`, `/wallet`, `/me`), and later the bid's own `201`/`409`. Nothing is decided by the tap. F06a
builds the screen and every state the server's state alone produces; F06b adds the bid itself (send, lock, key,
answers, C1 sheet, free tokens); F06c wires C9a's top-up and F7's reality check, which wait on F07 and on a contract
request.

## Doc conflicts and decisions
**Contract.** drop-backend is at 0.9.1 and still says "don't sync to drop-frontend" (its B09h is in progress), so F06
builds on the synced 0.5.0. 0.6.0's live changes (coalesced bids with `fromSeq`, `snapshot.pausedAt`, the `error`
message, close codes) are F05's to absorb at the next sync, not F06's. *(decision, confirm at the gate)*

**design-spec §8 corrections that apply:** §8.5 (max spend and fees from the API, never 168: `snapshot.maxSpendSantim`,
`ladderSantim`, `you.nextFeeSantim`); §8.6 (no top-ups in the final phase: `BidButton state="topup" paused` and
`live.finalTopupPaused` in phase 4); §8.4 (masks only from the API: `FeedRow` → `shownMask`).

**Asked at the gate (product copy the design doesn't have) — both answered with the proposal:**
- **Q1 — Monthly limit in the room.** §6 says `LIMIT_REACHED_MONTHLY` → "limits sheet", which isn't designed (F10
  builds F5). Proposal: the C9c look with its own copy — status "You've reached your monthly limit (ETB 2,000)",
  button "Monthly limit reached", the same "See my limits" link.
- **Q2 — Two states with no design.** (a) An admin-paused drop (`PAUSED`): the clock stands still (kit), the button
  can't bid (the server answers `NOT_LIVE`). Proposal: button "Bidding is paused" (grey, pause icon), status "The
  drop is paused. The clock stands still." — the admin's `reason` is free text in one language, so not shown (a
  follow-up). (b) No user state yet (a snapshot arrived, neither `you` nor `GET /drops/{id}/me` has answered): the
  kit has no "syncing" look and `sending` would say "Placing bid…" with nothing in flight. Proposal: button
  "Checking your bids…" (grey, spinner, locked), shown only until the first user state; later resyncs keep showing
  the last state (no flicker; a stale fee is refused `FEE_CHANGED`, never charged).

**Found while verifying (accepted by the user, 23 Nov 2026):** C10's 55 % opacity (design-spec §5) takes the feed's text under
WCAG AA contrast (axe failed in `pnpm verify`). Implemented: greyscale instead, at full contrast (report, Deviations).

**Decided (no product rule involved), each with its source:**
- D1 **Whose state wins.** `you` when present, else the REST fallback: `dropMe` (bids, spent, next number and fee,
  isLeader, isRegistered) + `wallet` (balance, free tokens, today/daily) + `me.limits` (month/monthly). The fee on the
  button and the bid number it will send come from **the same object**, so the price shown is the price the server
  charges or refuses (`expectedBidNumber` → `FEE_CHANGED`). Source: F05a/F05b notes, contract `BidRequest`.
- D2 **Leading** only when the server's user state says `isLeader` **and** the snapshot's `leaderHandle` is the user's
  handle (`GET /me`). A newer bid by someone else turns it to outbid at once (`useLiveDrop` already flips
  `you.isLeader`; `dropMe` doesn't, hence the handle check). Becoming outbid → `haptic("outbid")` once. Source: spec
  notes (F05a review), CLAUDE.md rule 2.
- D3 **State order** (first that applies): ended (status over, or `remainingMs ≤ 0`) → off (`stale`/`offline`) →
  paused → syncing → leading → allused (`nextBidNumber` null; a leader with every bid used still reads leading,
  changed while implementing) → daily / monthly (`limitCheck` on the next fee, skipped
  while a usable free token pays: token bids don't count toward limits, contract `POST /bids`) → topup (balance <
  next fee and no free token) → back (bids used > 0) → ready. Limits come before the top-up on purpose (no top-up the user couldn't spend), though
  the server checks INSUFFICIENT_FUNDS first (money review M5).
- D4 **C9b hint.** `live.hintAll` ("the ETB 168 max") only when `spentSantim === maxSpendSantim`; with a token used the
  hint is left out (F03b note). No new copy.
- D5 **Navigation.** CLOSED / AWARDED / NO_WINNER / CANCELLED (status or end event) → `router.replace` to
  `/drop/result?id=`; POSTPONED → `/drop?id=`; SCHEDULED → `/drop/wait?id=`. F06b holds it while a bid's answer is
  pending, so C8's toast is seen.
- D6 **C6 phase banner** text gets placeholders: "{phase} phase in {time}. The clock drops to {reset}." — `{time}` from
  `phaseSoon.at` via `useNow(250)` + core-ts `remainingMs`/`formatCountdown`, `{phase}` the next phase's name, `{reset}`
  `formatCountdown(newResetS)`. Keyed per announcement (`nextPhaseIndex` + `at`), 3 s (F03a review L4).
- D7 **"Full bid log" link** left out: no route or task builds the public bid log screen (§4 has none). Follow-up.
- D8 **Amharic**: `live.spectator` and `live.finalTopupPaused` are still `TODO(am)` and would leak on F06a screens; I
  draft them, and the new keys, and list every drafted string in report.md for the native copywriter (§7).
- D9 **Render cost.** The route root reads nothing from the socket; the header, feed and bar are memoised and each
  calls `useLiveDrop` itself (F05b D6). Batching per animation frame only if the measured room needs it (perf note in
  report.md).

## Design (F06a)
- **Route:** `app/drop/live/page.tsx` → `<Suspense fallback={RoutePlaceholder}>` → `LiveRoute` reads
  `useSearchParams().get("id")` → `LiveRoomScreen dropId`. No id → the not-found read state (as Detail).
- **Reads:** `useLiveDrop(dropId)` (snapshot, you, connection, serverOffsetMs, phase, phaseSoon, pause, end,
  remainingMs); `dropQuery(api, id, signedIn)` (product name and photo), `meQuery` (handle, limits), `dropMeQuery`,
  `walletQuery` — the user's three only when `useSettledSession().signedIn`. No new query keys; the app store already
  invalidates `dropMe` and `wallet` after a snapshot. No API writes in F06a, so no idempotency key and no MSW change.
- **Feature module `apps/miniapp/src/features/live/`:**
  - `user-state.ts` — `userStateOf({ you, last, rest })` → one `UserState` (D1) or null: the live `you`, else the
    newer of the last `you` and the REST answer (no flicker back after a resubscribe).
  - `room-state.ts` — pure `roomState(input)` → `{ button, status, hint, today, spectator }` (D3): the props for
    `BidButton`, `StatusLine`, the hint and `SpendBar`. Every amount is santim from the server or the ladder
    (`feeFor` for the hint's "then"); no literal.
  - `live-room-screen.tsx` — gate: G1 while connecting with no snapshot, G3 offline with none, navigation (D5), then
    `RoomHeader` (back link, title, "Live · N joined", `PhaseBadge`), `RoomFeed` (`ProductRow`, `LeaderRow` when
    someone has bid, `FeedRow`s keyed by `seq` in a `<ul>`), `RoomBar` (`ToastSlot` region with the C10 banner and
    the C6 banner, `ClockCapsule` + `PhaseBar`, `StatusLine`, `SpendBar`, `BidButton` in one place, hint, "See my
    limits"). Spectator: the bar keeps the clock and shows "Joining closed — watching live", no button.
  - `room-boundary.tsx` — an error boundary each around the feed and the bar: a bad row or a `RangeError` from the kit
    shows the generic error with "Try again" in that part only.
  - `useOutbidHaptic` (inline in the screen) — `haptic("outbid")` on the leading → outbid edge only.
- **`packages/ui`:** `BidButton` gains `syncing`, `paused` and `monthly`; `StatusLine` gains `paused` and `monthly` (Q1, Q2), each
  with a story, `COVERAGE` entry and test.
- **The C9a button** shows "Top up ETB 50 to bid" (`presetFor(nextFee − balance)`, `features/join/preset.ts`); its tap
  is F06c's (until then it does nothing — listed under Gaps).
- **Error codes:** none in F06a (no write). Reads: `dropQuery` 404 → not available; network on the reads → the room
  still runs from the socket (the product row shows the skeleton line).
- **ETB shown:** fee on the button (`nextFeeSantim`), the hint's two fees (ladder), spent / max (`spentSantim`,
  `maxSpendSantim`), today / limit (`todaySpentSantim`, `dailyLimitSantim`), C9a balance and fee, the C9a amount,
  C9c daily limit, monthly limit — all `formatEtb` at render, from the sources above.
- **i18n keys (en + am):** changed `live.phaseBanner`; new `live.syncing`, `live.pausedBtn`, `live.pausedStatus`,
  `live.monthlyStatus`, `live.monthlyBtn`; drafted am for `live.spectator`, `live.finalTopupPaused`.
- **Fake live server:** control op `reply` (the messages every `sub` of a drop gets, validated), `fakeLive().reply()`
  in `e2e/live.ts`; states are reached with `reply` + `push`.

## Screens and states (F06a)
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| C1 | /drop/live | not yet bid (no sheet: F06b) | `reply` snapshot + `you` bidsUsed 0 | `live-c1-not-yet-{am,en}` |
| C4 | /drop/live | leading | `you` isLeader, leader Selam_42 | `live-c4-leading` |
| C5 | /drop/live | outbid | then `push` Meron_19's bid | `live-c5-outbid` |
| C6 | /drop/live | phase banner | `push` `phase.soon` (phase 4) | `live-c6-phase` |
| C7 | /drop/live | final 10 s | snapshot in phase 4, deadline in 8 s | `live-c7-final` |
| C8 | /drop/live | ended 0:00 (toast: F06b) | deadline 1 s ago, status LIVE | `live-c8-ended` |
| C9a | /drop/live | top up | `you` balance 400, fee 1000, tokens 0 | `live-c9a-topup` |
| C9a | /drop/live | final phase, top-ups paused | the same in phase 4 | `live-c9a-final` |
| C9b | /drop/live | all bids used | `you` nextBidNumber null, bidsUsed 10 | `live-c9b-all-used` |
| C9c | /drop/live | daily limit | today 29,500 / 30,000, tokens 0 | `live-c9c-daily` |
| C9c | /drop/live | monthly limit (Q1) | month at its limit | `live-c9c-monthly` |
| C10 | /drop/live | reconnecting | `silence` (stale after 3 s) | `live-c10-reconnecting` |
| C11 | /drop/live | near the daily limit | today 24,600 / 30,000 | `live-c11-near-limit` |
| Spectator | /drop/live | watching | snapshot and `you` isRegistered false (signed out: room-state test only) | `live-spectator` |
| — | /drop/live | paused (Q2a) | snapshot PAUSED + `paused` | `live-paused` |
| — | /drop/live | checking your bids (Q2b) | snapshot, `drops/me` held | `live-syncing` |
| G1 | /drop/live | loading | no `reply` (no snapshot) | `live-loading` |
| G3 | /drop/live | offline, no snapshot | `refuse` | `live-offline` |

## Files (F06a)
- `apps/miniapp/app/drop/live/page.tsx` — the route: Suspense + `LiveRoute`.
- `apps/miniapp/src/features/live/user-state.ts` (+ `.test.ts`) — D1.
- `apps/miniapp/src/features/live/room-state.ts` (+ `.test.ts`) — D3, every C-state's props.
- `apps/miniapp/src/features/live/live-room-screen.tsx` — gate, header, feed, bar.
- `apps/miniapp/src/features/live/room-boundary.tsx` — error boundaries.
- `apps/miniapp/src/features/live/live-room.test.tsx` — the screen on the in-memory fake live + shared MSW mock.
- `apps/miniapp/src/routes.ts` — `headingKey` for /drop/live (its placeholder screenshot goes).
- `packages/ui/src/bid-button/*`, `packages/ui/src/status-line/*`, `packages/ui/src/stories.test.tsx`,
  `packages/ui/README.md` — the new states (Q1, Q2).
- `packages/i18n/src/messages/{en,am}.json` — keys above.
- `e2e/fake-live-server.ts`, `e2e/live.ts` — `reply`; `e2e/fake-live-server.test.ts` — its test (added while implementing).
- `packages/ui/src/product-row/*`, `packages/ui/src/index.ts` — the 72 px product row: its photo must go through the kit's
  safe-photo check (added while implementing).
- `apps/miniapp/src/features/live/use-room-user.ts`, `apps/miniapp/src/test/live-room.tsx` — the user-state hook and the
  room's test harness (added while implementing).
- `playwright.config.ts` — `live-room.spec.ts` in the static project; `scripts/check-i18n.test.mjs` — its TODO(am)
  example was `live.finalTopupPaused`, now translated (added while implementing).
- `e2e/live-room.ts` — `LIVE_STATES`, `reachLiveState()`; `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — the states.
- `e2e/live-room.spec.ts` — AC 1 transitions (C4 → C5 → C6, C10 and back), AC 5 navigation on the real socket.
- `docs/tasks/F06/*`, `docs/tasks/F06{a,b,c}/spec.md`, `docs/tasks/README.md`. (The frontend-patterns skill's
  live-room section: not done — `.claude/` asks first; a follow-up.)

## Acceptance criteria → tests (F06a)
| AC | Test | How it proves it |
|---|---|---|
| 1 | `e2e/screens.spec.ts` › `live-<state>-<am\|en>`; `e2e/live-room.spec.ts` › "C4 → C5 → C6 → C10 → back on one socket" | every row above reached on the real fake server and shot in both locales; transitions on one page |
| 2 | `room-state.test.ts` › "leading needs isLeader and the user's handle as leader"; `live-room.test.tsx` › "a newer bid by someone else shows outbid at once, with one outbid haptic" | `you`/`dropMe` alone or the handle alone never shows leading |
| 3 | `live-room.test.tsx` › "the clock reads deadlineAt − serverNow within 250 ms" | fake live with a 7,340 ms server offset, fake timers, digits checked against core-ts at 9 instants |
| 4 | `live-room.test.tsx` › "a spectator gets no bid bar"; screen `live-spectator` | no button, the watching line |
| 5 | `live-room.test.tsx` › "closed, cancelled → result; postponed → detail; scheduled → waiting room"; `live-room.spec.ts` › "closed → result" | `router.replace` target per status and per end event |
| 6 | `user-state.test.ts` › "fee and bid number come from one object"; `room-state.test.ts` › "hint: next and then from the ladder", "C9b hint only at the max" | a `you` with a REST fallback present never mixes their fields |
| 7 | `live-room.test.tsx` › "a malformed row keeps the clock and the button" | `pushRaw`-style bad `at` in one row → feed shows its error, bar still counts |
| 8 | `live-room.test.tsx` › "Reconnecting… is read in the room's live region"; "two phase.soon within 3 s each show 3 s" | the banner inside the always-mounted region; keyed banners |

## Risks
- **Money:** nothing is charged in F06a, but the button's price must be what F06b will send — D1's one-object rule,
  tested (AC 6); no literal fees (`maxSpendSantim`, ladder). C9a/C9c derivations are display only; the server
  decides.
- **Live/clock:** the clock goes only through the kit's `ClockCapsule` (core-ts, shared `useNow`); `remainingMs ≤ 0`
  check for `ended` uses a fresh `Date.now()` from the shared tick. AC 3 measures it with a server offset.
- **Privacy:** feed rows show only `shownMask(phoneMask)` or "number hidden"; the leader row has no phone line.
- **a11y:** reconnecting banner in the always-mounted region; only becoming outbid is announced; the feed isn't a
  live region; axe on every state.
- **Bundle:** /drop/live adds the room (kit components are already in the shared chunk via Detail/Home in part);
  size-limit figures recorded against the 300 KB budget.
- **Time:** F06a ≈ 2–2.5 h with the review; F06b ≈ 2 h; F06c ≈ 1 h after F07 and the contract request.

## Out of scope (F06a)
The bid send and its answers (F06b), the C1 sheet and the free-token ask (F06b), C9a's tap and chips (F06c), F7
(F06c), the bid log screen (D7), showing the pause reason, practice mode (F08).

## Sub-tasks
- **F06a** — Live room: the screen and every state the server's state produces (this plan). Frames C1 (no sheet),
  C4–C7, C8 (no toast), C9a–c (no tap), C10, C11, spectator, paused, G1, G3.
- **F06b** — The bid: tap → `sending` → `POST /bids` with one key per tap, the lock across a remount, `201` toast and
  haptic, every `409` of §6, `TOO_LATE` with `lateByMs`, the C1 sheet once per drop, "Use free bids first?",
  navigation held for the answer. Frames C1–C3, C8 toast. Depends on F06a.
- **F06c** — C9a's top-up (chips → the top-up sheet and back, hidden in phase 4) and F7's reality check (contract
  request for the server's flag). Depends on F06b and F07.
