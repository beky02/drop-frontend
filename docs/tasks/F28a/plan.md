# F28a — plan (live room V2: the room and the send)

**Auto-approved** (chain mode, lane A, 27 Nov 2026). F28 split at its plan gate (the lead: L, ~6–7 h): F28a here,
F28b (feedback, demo panel, reduced-motion checks) next in this worktree. Board notes: `docs/tasks/F28/boards.md`.

## Understanding
The paid player's live room on the V2 kit: an app bar (back, LIVE, the count, the wallet), the prize, who leads with
the tone line for this user, the last three bids, and a pinned bid bar (the clock, the phase by name, the spend line,
one bid button priced from the server, a hint). The send keeps F06b/F27a's `use-bid` (one key per tap, locked until
a 201/409) and gains the decision ceiling: "Placing bid…" until `config.bid.decisionCeilingMs` + 1 s, then "Still
checking your bid…" with a same-key resend, never "not charged" without a refusal. Nobody unpaid sees the room: a
lobby answer is sent to the join sheet (or Detail), a scheduled drop to the waiting room, an ended one to the result.
The V1 screen, its first-bid sheet and their tests go; `/drop/live` stays under 290 kB.

## Doc conflicts and decisions
- **D1 Split** (the lead): F28a = F28's ACs 1–7 and 9; F28b = AC8 (feedback), the demo panel's V2 states, F20c's
  reduced-motion checks. Main loses V1's vibration/sound between the two (lane A runs F28b next).
- **D2 `lateSeconds`** is the contract's `lateByMs` (409 TOO_LATE, optional): `bid-answer.ts`'s `lateSeconds()`.
  Without it the toast is "Too late." with `liveRoom.refused` (no line without `{seconds}` exists).
- **D3 Phase by `kind`** (§2.5): `snapshot.phases[phaseIndex].kind` (B26, `x-implemented: false`; `LivePhase` has
  none; `packages/live` unchanged). No kind → no phase word, only the reset clause, no red (never a name by index).
  Red for FINAL and LAST only.
- **D4 The banner** reuses `live.phaseBanner` (money-copy §3: "The `phase.soon` banner reuses `live.phaseBanner`"),
  over the spec's drafted "Last call in 1:00"; before FINAL and before LAST only, its seconds from the next phase's
  `resetS`, one polite announcement.
- **D5 "Still checking" ends** at use-bid's existing 15 s window (`BID_RESEND_WINDOW_MS`): then the existing
  `live.unknownTitle`/`unknownBody`. A `you` that settles a lost answer unlocks without the "placed" toast (money-copy:
  placed only after a 201).
- **D6 Refusals:** `liveRoom.refused` (approved) on every definite 409; the per-code reason lines aren't in money-copy,
  so they don't ship (owner ask). FEE_CHANGED and NO_BIDS_LEFT re-read the user state (backlog F06b).
- **D7 "All bids used" = "max reached"** (max spend = entry + Σ ladder, one condition): one state, `allUsedStatus` +
  `hintAll`.
- **D8 Phase 1:** `flags.topup` off and balance < next fee → the button `liveRoom.demoLowBtn` (disabled), the tone
  line `money.demoLow`, the hint `liveRoomEdgeCases.topupStatus` ("both phases"); `flags.saferPlay` off → no daily,
  monthly or near-limit. The room top-up never renders in phase 1 and stays out of the first load.
- **D9 Board vs kit/design-spec** (as F26a §7, F30): the kit's ToastHost (top, tinted) over the board's dark bottom toast;
  WalletChip as the kit (no `+` in phase 1, its name); StatusPill, PrizeCard, Avatar at kit sizes; the joined tone as
  the board (white + ring, indigo-2 text); "Placing bid…" on mint with the spinner (the board's #7FE9CF and the leading
  border #1FB66B are V1-only names); leading = green tint, green text and border.
- **D10 Copy:** the board's liveRoom lines (handoff, as written) and money-copy's approved / existing ones, pasted from
  the files; every "ETB {x}" takes the full `formatEtb` amount (`{x}` = "ETB 10": the i18n rule, no message writes
  ETB). "{count} in this drop" (`liveRoom.inDrop`) gets its ICU count; am from the handoff with the placeholder.
- **D11 Masks:** the API's `phoneMask` for every row (a shared surface), else "Verified · number hidden"; "(you)" by
  comparing the row's handle with `Me.handle`; the leader's mask from the newest `recentBids` row (the snapshot has no
  leader mask field). The bid count is the drop's total (`bidCount`, as the contract has no per-leader count).
- **D12 Layout:** the content above the bar scrolls inside its area (padding for the bar); nothing scrolls under it.
- **D13 Files outside F28's owns** (lead §4): `test/live-room.tsx` (the harness), `wait-room.test.tsx` (one import),
  `e2e/v1-exempt.ts`, `packages/i18n/src/messages/live/*` (the sheet keys go), `page-messages.ts`'s row, `lib/drop-id.ts`
  (one `isDropId`), `v1-files.txt` — in F28a's spec. Found while building: the kit's `PrizeCard` Details link drew
  its 48 px target as an `::after` box, which `checkScreen()` (it measures the element's own box) fails in the room; the
  link's own box is now 48 px (`py-4` with `-my-4`, so nothing moves). One class string, `packages/ui/src/kit/prize-card/**`
  added to the spec's owns; the room is the card's only user.
- **D15 The today line** (added on resume, 28 Nov): with `flags.saferPlay` on, from 80 % of the daily limit, the bid
  bar shows `live.today` ("Today ETB 246 of your ETB 300 limit", `data-today="near"`, amber; `at` and red from 100 %):
  04-screens F1's near-limit edge state and V1's C11 rule, which F28a had dropped. Hidden in phase 1 (design-spec §2.10:
  the code stays); money-copy lists it as hidden. `room-state` `today`, `bid-bar` `TodayLine`.
- **D16 The leader's mask** (corrects D11; contract-keeper's lead before the pause): the snapshot does carry
  `leaderPhoneMask` ("only if the leader opted in"; `drop-state` keeps it on each bid). The room reads it; only a server
  that leaves the field out falls back to the newest row's mask when that row is the leader's.
- **D17 `e2e/live-demo.spec.ts`** (outside the first owns; main's verify failed on it after the owner's early merge): it
  drove the V1 room's `[data-status]`, its C1 sheet, its bottom toast and its phase badge. Ported to the V2 room's markers
  (`data-state`, `data-tone`, `data-phase`, `data-today`, the kit's ToastHost), no new app markers needed. The panel's
  rooms in phase 1: `topup` / `topup-final` are the demo button (D8), Hot or Final; `daily`, `monthly` and `near-limit`
  run with safer play on (the page's `/config` answers say so); the lobby goes to the join sheet (AC2), so it runs last.
  No sheet opens on the first bid (O38): the C1 taps go. Every assertion keeps its meaning.
- **D19 The demo's phases get their kinds** (`lib/live-demo/phase-kinds.ts`; plan §3 lets F28 edit `lib/live-demo`, not
  `packages/live`): the stories' samples have none (B26), so the demo panel's rooms and the simulated drop showed no phase
  word, no red and no `phase.soon` banner in the V2 room (D3), and the spec's Final, banner and journey checks had nothing
  to see. The panel's room snapshots and the sim's snapshots now carry WARMUP, HEATING, HOT and the last FINAL: the rule
  the sim's lobby already used. A kind the phase has is kept; nothing outside the mock build changes.
- **D18 Resume on main:** main held this branch (merge c34ab20) and its revert (d9b42c2), so `main` was merged by a
  fast-forward and the revert reverted (7760db2): the tree is c34ab20's plus main's board.
- **D20 Review fixes** (28 Nov, report § Review findings): a bid answer's toast is pushed once, from `bidding.toast`, its
  mutation result marked across mounts (`LastBid.origin`); `roomState` takes `youAhead` (the socket's `you` newer than
  the snapshot) and stays locked while it says the user leads and the snapshot doesn't yet; the leader block's own lead
  is `liveRoom.meName` ("You · {handle}", the handoff's line with the placeholder); the feed's log link keeps its 48 px
  target as its own box (`py-4 -my-4`, as D13).
- **D14 Mocks:** F23b owns `packages/api/src/mocks/**` until it merges: no mock edit here; tests set state through the
  mock db and the fake live server; main is merged before the final verify.

## Design
- **Access** `room-access.ts` (pure): from the live view (`mode`, `status`), the drop (`joinOpen`) → `room` | redirect
  `/drop?…&sheet=join` | `/drop` | `/drop/wait` | `/drop/result` (links through `dropHref`). The screen redirects with
  `router.replace` (no loop: a paid user's next sub is the room).
- **State** `room-state.ts` (kept, updated): input gains `phaseKind`, `topup` (flag), `saferPlay` (flag); buttons gain
  `checking` and `demoLow`; `allused` covers max reached; limits only with safer play; the tone line (joined / outbid /
  leading / low) from the server's `you` and the snapshot leader.
- **Send** `use-bid.ts` (kept): the ceiling from `useConfig().bid.decisionCeilingMs`; `checking` after ceiling + 1 s
  (fake-timer tested); the same-key resend; F27a's M1–M3/L1 fixes kept (re-reviewed by money).
- **Components** `features/live/components/`: `room-bar.tsx` (back → `/me/drops`, StatusPill live, the count,
  WalletChip `low` = balance < next fee), `leader-block.tsx`, `bid-feed.tsx` (3 rows newest first, ages through core-ts
  on the server offset and the shared ticker), `phase-line.tsx` (kind word + "each bid puts the clock back to m:ss"),
  `phase-banner.tsx` (kit Banner), `bid-bar.tsx` (ClockPanel live without the kit's short line, the phase line, the
  spend line, the button, the hint; pinned, safe-area padding), `bid-button.tsx` (§6b states, kit tokens).
- **Screen** `room-screen.tsx` + `app/drop/live/page.tsx`: `useDropId()`, `useLiveDrop`, `useRoomUser`, `useBid`; states
  loading, reconnecting (offline Banner "your bids are safe", button "Reconnecting…"), paused, ended ("result coming",
  then the result route); toasts from the toasts store (live join, placed, too late, refused).
- **Copy** `liveRoom`, `liveRoomEdgeCases` (en + am); `live` keeps the V1 keys still read and drops `sheet*`.
- **Deletes:** `live-room-screen.tsx`, `live-room.test.tsx`, `bid.test.tsx` (proofs ported to `use-bid.test.ts`),
  `room-topup.test.tsx`, `bid-sheet.tsx`, `bid-prompts.ts` + test; `test/live-room.tsx` mounts the V2 route.

## Screens and states
`e2e/live-room.spec.ts`, fake live server (`e2e/live-room.ts`), each en + am at 360×800 with `checkScreen()`:
joined (+ toast), outbid, leading, placing (bid answer held), still checking (held past ceiling + 1 s), placed, too
late (TOO_LATE scenario), Final, Last call, banner before FINAL, banner before LAST, phase-1 low, all used,
reconnecting, paused, ended, loading, and syncing, offline, not-found-socket, replaced; "joined (+ toast)" is
`joined-toast`, through Detail's live join sheet. Screenshots `live-<state>-<locale>.png`.

## Files
- `apps/miniapp/app/drop/live/page.tsx`; `src/features/live/**` (room-screen, room-access + test, room-state + test,
  use-bid + test, components + tests, deletes); `src/routes.ts`, `src/lib/page-messages.ts` (the row);
  `packages/i18n/src/messages/{liveRoom,liveRoomEdgeCases,live}/*`; `e2e/live-room.spec.ts`, `e2e/live-room.ts`,
  `e2e/v1-exempt.ts`, `e2e/live-demo.spec.ts` (D17), `src/lib/live-demo/{phase-kinds,demo,sim}.ts` + tests (D19); `src/test/live-room.tsx`; `features/wait/wait-room.test.tsx` (import); `src/lib/drop-id.ts`;
  `packages/ui/src/v1-files.txt`; `docs/tasks/F28a/**`, `docs/tasks/F28b/spec.md`, `docs/tasks/F28/plan.md`.

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 1 | `e2e/live-room.spec.ts` | every state above, en + am, `checkScreen()` |
| 2 | `room-access.test.ts` + e2e | lobby → join sheet (Detail when `joinOpen` false), SCHEDULED → wait, over → result |
| 3 | `room-state.test.ts` | §6b states with price and hint from `you` and the ladder; spend line with/without `maxBids`; no limits with safer play off; demo low with top-ups off |
| 4 | `use-bid.test.ts` (fake timers, ceiling from a `/config` fixture) | "Still checking" exactly at ceiling + 1 s; same-key resend; double tap = one bid; "not charged" only on a 409; locked until an answer |
| 5 | `phase-line.test.tsx` | each kind's word and reset; red for FINAL and LAST only; the banner only before FINAL and LAST with the next phase's seconds; one announcement |
| 6 | `leader-block.test.tsx`, `bid-feed.test.tsx` | the mask only from the API; "(you)" on own rows; three rows newest first; no full number (`checkScreen()`) |
| 7 | e2e | the clock matches `deadlineAt − serverNow` within 250 ms with a skewed phone clock |
| 9 | `rg` + `pnpm size` | no `bid-sheet` / `bid-prompts` / sheet keys; `features/topup` not in the first load; `/drop/live` < 290 kB, before/after table |

## Risks
- Money: the price on the button = `nextFeeSantim`; one key per tap; "not charged" only after a 409 (O26).
- Live/clock: core-ts only (F27b's BLOCKER L1 was inline maths): the clock, the ages, the banner seconds.
- Access loops (lobby → join → room): tested.
- Bundle: 285 kB of 290: V1 code leaves, the top-up stays lazy, a before/after table.

## Out of scope
F28b's parts (D1); the room top-up and telebirr (phase 2, F04g); the bid log (F31); the result screen (F29).

## Sub-tasks
F28a (this), F28b (`docs/tasks/F28b/spec.md`); the PM adds both to the README table.
