# F07a — plan: the waiting room (B1)

Branch `task/F07a-waiting-room`, from main `c928990`.

**Plan gate (23 Nov 2026), the user's answers:** Q1 plan approved as written · Q2 the readiness card's Top up button is
**hidden** in F07a (F07b adds it) · Q3 the card copy as proposed (sentence + the two rows, en and am) · Q4 build on
contract 0.10.0; the 0.10.2 sync stays its own chore.

## Understanding

A user who has joined a drop waits for its start on `/drop/wait?id=`. The page shows the product, a big countdown to the
start on the server's clock, how many people have joined (moved by the socket's `registered` events), whether the
user's balance covers the drop's bids (the readiness card, from `core-ts`: `maxSpend − spent` against the balance), and
the "Also remind me by SMS" switch. When the server says the drop started (`started`, or a LIVE snapshot), the page
sends the user to `/drop/live?id=` once, and never shows the waiting room again on the way. No new top-up is built: the
card's "Top up" is decided at this gate, and B2–B4 stay F07b's.

## Doc conflicts and decisions

**Conflicts found** (none needs a product decision beyond the gate questions below):
- *frontend-patterns (F04 plan Q1): "outside the live room there is no server clock: show a date, never a countdown"*
  vs *the spec: "countdown to start (server offset, core-ts)"*. Not a real conflict: the rule is "no countdown without
  the server's clock". The waiting room opens the live socket, so it has the offset from `pong` (TDD §6.3). Until the
  first pong it shows the date ("Starts Nov 23, 10:51 PM"), as Home and Detail do.
- *PRD §5.2 B and §5.3 S3* (one tap on the readiness card opens telebirr for the amount; a secondary "Leave drop") vs
  *the spec* (no new top-up; Leave isn't in scope). The spec wins on scope: the Top up button is gate question 2;
  Leave drop is out of scope (it must also clear the join's key, F07 notes, money M20).
- *No B1 frame is exported* (`docs/design/frames/` is missing) and `docs/design/copy/*.json` has no B1 strings beyond
  `join.sms`. The layout follows design-spec §4 B1 and PRD S3; the copy below is new. The money copy is gate question 3.
- *TDD §9* `/drop/:id/wait` → `/drop/wait?id=` (ADR-F01, settled). *PRD "joining is free / ETB 158"* → entry and max
  spend come from the API (design-spec §8.5).
- *Contract drift*: `contracts/` is 0.10.0, drop-backend has 0.10.2 (wording about bid lock waits and the payment
  webhook; nothing the waiting room reads). Gate question 4: proceed on 0.10.0, the sync stays its own chore.

**Design-spec §8 corrections that apply:** §8.5 (entry fee and max spend from the API: the card never uses 168 or 10).

**Decisions (mine, unless a gate question says otherwise):**
- **D1 — sources.** `GET /drops/{id}` (`dropQuery`) draws the page: product, start time, ladder, entry, max spend,
  status and count until the socket has a snapshot. `useLiveDrop(id)` refines it: its snapshot (with every
  `registered` folded in) wins for the status and the count, `serverOffsetMs` drives the countdown, `you` feeds the
  card. The page shows once the drop answers; a socket that says nothing (`pnpm dev` has no script for the LG TV)
  still leaves a working page.
- **D2 — countdown.** A new `StartCountdown` in `packages/ui`: core-ts `remainingMs` to `startAt` with the socket's
  `serverOffsetMs`, on the shared `useNow(250)`, days + `h:mm:ss` with `countdownParts` (as G6). `serverOffsetMs`
  null → the date, no digits. Exported HTML → `–:––`. At `0` → "Starting now…" over `0:00` until the server moves the
  status; no REST polling (a lost `started` is healed by the reconnect's snapshot).
- **D3 — leaving.** `waitLeaveFor({ status, end }, id)`: LIVE, PAUSED → `/drop/live/?id=`; CLOSED, AWARDED, NO_WINNER,
  CANCELLED or a `closed`/`cancelled` end → `/drop/result/?id=`; POSTPONED or a `postponed` end → `/drop/?id=`;
  SCHEDULED → stay. `router.replace` once per target (a ref), and from that render on the screen is the loading state,
  never the waiting room (AC 2). The live room's own `leaveFor` stays as it is (smallest diff).
- **D4 — not registered.** Sent to Detail (`/drop/?id=`, where the join is) only when every source that answered says
  so: the snapshot's `isRegistered` false and `GET /drops/{id}/me` false (or no session: outside telebirr). When they
  disagree the waiting room shows (nothing on it charges) and D5 asks the socket again.
- **D5 — re-`sub` after joining while watching** (the backlog row F07a takes; contract: "After joining while watching,
  send sub again to get yours"). `LiveClient.resync(dropId)`: one more `sub` on the open socket, as after a gap;
  nothing when the drop isn't followed, a `sub` is already waiting or no socket is open (the next one subscribes
  anyway). `useLiveResync(dropId)` in `react.tsx` returns it. The waiting room calls it **once per mount** when the
  snapshot says not registered and `/drops/{id}/me` says registered (bounded: no loop on a lagging gateway).
- **D6 — the readiness card's numbers** (`features/wait/readiness.ts`, pure, from core-ts):
  `remainingSantim = maxSpend(entryFeeSantim, ladderSantim) − spentSantim`; `bidsLeft = ladder.length − bidsUsed`;
  `covered` = the most of the next `bidsLeft` bids whose fees (`cumulativeSpend` differences) fit in the balance;
  `neededSantim = max(0, remainingSantim − balanceSantim)`. Worst case: every bid paid, free bids not counted (a free
  bid only makes it cheaper). Ladder and entry from the snapshot, else the drop; balance, spent and bids used from the
  user state (`you`, else `/drops/{id}/me` + `/wallet` + `/me`, the live room's `useRoomUser`). Inconsistent input
  (spent above max spend) → no card, never a made-up number. Nothing about daily limits (not in the spec).
- **D7 — the card's Top up button: hidden** (gate Q2). The card says what is missing, with no button; F07b adds
  "Top up" on B2–B4.
- **D8 — SMS switch.** `useSmsReminders` (F04b) and `Switch` unchanged: the value is `/me`'s `smsReminders` (or this
  tap's answer), a new key per tap, nothing charged; `join.sms` and `join.smsError` reused.
- **D9 — copy.** New `wait.*` keys (below), Amharic written alongside (native review before pilot, design-spec §7).
  Reused: `join.sms`, `join.smsError`, `home.joined`, `common.back`, `common.tryAgain`, `detail.notFound`,
  `states.nextDrops`.
- **D10 — Back** goes to `/?tab=upcoming` (the tab the drop is listed on), as Detail does for a scheduled drop.
- **D11 — the socket's own answers.** NOT_FOUND → "This drop isn't available" (as Detail); 4409 replaced → the generic
  error with a reload when online (as the live room's `RoomReplaced`): the auto-route can't come any more.
- **Assumptions:** before the start `bidsUsed` is 0 and `spentSantim` is the entry paid; `you` arrives for a registered
  user right after the snapshot (contract); the waiting room → live room keeps the channel (README: `unsub` 1 s after
  the last listener), so the live room opens on the LIVE state with no bounce back to `/drop/wait`.

## Design

**API → hooks.** `dropQuery(api, id, signedIn)` (existing, enabled once the session settles, UUID only);
`useRoomUser(id, live, deps)` (existing, `features/live/`: `meQuery`, `dropMeQuery`, `walletQuery`, only when signed
in); `useSmsReminders` (existing, `PATCH /me/preferences {smsReminders}`). No new endpoint, no new MSW handler or
fixture field. **Query keys:** the existing `queryKeys.drop`, `dropMe`, `wallet`, `me`. Nothing is invalidated by this
screen except the SMS switch's `/me` (existing).

**Live.** `useLiveDrop(id)`: `snapshot.status`, `snapshot.startAt`, `snapshot.registeredCount`, `snapshot.isRegistered`,
`snapshot.ladderSantim`, `snapshot.entryFeeSantim`, `you` (via `useRoomUser`), `serverOffsetMs`, `end`, `stopped`.
Events that change them: `snapshot` (all), `registered` (count), `started` (status → LIVE → leave), `postponed` /
`cancelled` (end → leave), `you` (card), `pong` (offset). New: `useLiveResync(id)` (D5).

**Feature module** `apps/miniapp/src/features/wait/`:
- `wait-screen.tsx` — `WaitRoute` (Suspense + `useSearchParams`), `WaitScreen` (states, leaving), `WaitingRoom`
  (layout: header with Back and the `h1` "Waiting room"; `ProductRow` with the date line; the countdown card with
  `StartCountdown` and "2,140 joined"; the readiness card; the SMS switch; the note "We'll take you to the live room
  when it starts.").
- `readiness.ts` — D6, pure.
- `leave-for.ts` — D3, pure.
**UI** `packages/ui/src/start-countdown/` — `StartCountdown` (+ story, test, `COVERAGE`).
**Route** `apps/miniapp/app/drop/wait/page.tsx` → `<WaitRoute />`; `routes.ts` gets `headingKey: "wait.title"` and
task `F07a`.

**Error codes → states** (design-spec §6): the drop's `NETWORK` → G3 (`States offline`, retry); `NOT_FOUND`,
`VALIDATION` or an id that isn't a UUID → "This drop isn't available" + "See upcoming drops"; any other → the generic
error with retry; `CONSENT_REQUIRED` → A1 (the app's QueryClient, unchanged). The card's reads failing with no `you` →
"We couldn't check your balance." + Try again (`useRoomUser.retry`). The SMS save failing → `join.smsError`.

**Idempotency keys.** None of this screen's own: the only write is the SMS switch (`useSmsReminders`: a new key per
tap, the same on its 429 resend). No chargeable action on the page.

**Every ETB amount shown** (all santim → `formatEtb` via `useFormatEtb`, `noBreak` inside text):
- "You need ETB 83 more…" — `neededSantim` (D6: `maxSpend − spent − balance`, core-ts `maxSpend`);
- "Your balance" row — `balanceSantim` (`you`, else `GET /wallet`);
- "All 10 bids" row — `remainingSantim` (`maxSpend − spent`).
No amount is a literal; no button carries a price because no button charges.

**i18n keys added** (en / am, ICU; as built — the singular branches only show on a one-bid ladder, and for 2+ bids
the text is the copy approved at gate Q3):
| Key | en |
| --- | --- |
| `wait.title` | Waiting room |
| `wait.startsIn` | Starts in |
| `wait.days` | `{days, plural, one {# day} other {# days}}` (its own line over the `h:mm:ss` digits) |
| `wait.starting` | Starting now… |
| `wait.startsAt` | Starts {time} |
| `wait.readyTitle` | Ready to bid? |
| `wait.readyAll` | Your balance covers `{total, plural, one {your # bid} other {all # bids}}`. |
| `wait.readySome` | Your balance covers {covered} of {total} bids. You need {amount} more to be ready for all {total}. |
| `wait.readyNone` | Your balance doesn't cover a bid yet. You need {amount} more to be ready for `{total, plural, one {it} other {all #}}`. |
| `wait.balance` | Your balance |
| `wait.allBids` | `{total, plural, one {The bid} other {All # bids}}` |
| `wait.readyChecking` | Checking your balance… |
| `wait.readyError` | We couldn't check your balance. |
| `wait.note` | We'll take you to the live room when it starts. |

Reused: `join.sms`, `join.smsError`, `home.joined`, `common.back`, `common.tryAgain`, `common.busy`, `detail.notFound`,
`states.nextDrops`, `live.roomTitle` (the way out's sr-only heading).

## Screens and states

All at 360 × 800 in am and en, `e2e/screenshots/wait-<state>-<am|en>.png`. The fake live server answers the LG 55" TV's
`sub` (`reply`), the browser mock holds the user's registration (`db.myDrops[lgTv]`).

| Frame | Route / sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| B1 | `/drop/wait?id=` | covers some (7 of 10, ETB 83 more) | scheduled snapshot + `you` (balance ETB 75, spent ETB 10) | `wait-ready-some` |
| B1 | " | covers all | `you` balance ETB 200 | `wait-ready-all` |
| B1 | " | covers none | `you` balance ETB 1 | `wait-ready-none` |
| B1 | " | start days away | snapshot `startAt` + 2 d 5 h | `wait-days` |
| B1 | " | starting now (0:00) | SCHEDULED snapshot with `startAt` passed | `wait-starting` |
| B1 | " | card checking | no `you`, `/wallet` held | `wait-checking` |
| B1 | " | card error | no `you`, `wallet:NETWORK` (after the query's retries) | `wait-ready-error` |
| B1 | " | SMS on | mock `/me` `smsReminders: true` | `wait-sms-on` |
| B1 | " | SMS save failed | `preferences:NETWORK` after a tap | `wait-sms-error` |
| B1 | " | no server clock yet (date) | Vitest (pong held) + story `DesignSystem-StartCountdown-noOffset` | story screenshots |
| G1 | " | loading | joined; `/drops/{id}` never answers | `wait-loading` |
| G3 | " | offline | `drop:NETWORK` | `wait-offline` |
| — | " | not available | `?id=demo-drop` | `wait-not-found` |
| — | " | generic error | `drop:FORBIDDEN` | `wait-error` |
| — | " | replaced (4409) | fake server `drop` with code 4409 | `wait-replaced` |
| — | → `/drop/live?id=` | started | push `started` (e2e flow spec, no screenshot) | — |
| — | `StartCountdown` stories | counting · days · starting · noOffset | Storybook | `DesignSystem-StartCountdown-*` |

## Files

- `apps/miniapp/app/drop/wait/page.tsx` — the route renders `WaitRoute`.
- `apps/miniapp/src/routes.ts` — `/drop/wait`: `headingKey: "wait.title"`, task `F07a`.
- `apps/miniapp/src/features/wait/wait-screen.tsx` — the screen (D1–D4, D8, D10, D11).
- `apps/miniapp/src/features/wait/readiness.ts` + `readiness.test.ts` — D6 (AC 1).
- `apps/miniapp/src/features/wait/leave-for.ts` + `leave-for.test.ts` — D3.
- `apps/miniapp/src/features/wait/wait-room.test.tsx` — the screen on the app's wiring (AC 1, 2, D4, D5, states).
- `apps/miniapp/src/features/README.md` — the `wait/` row.
- `apps/miniapp/src/test/live-room.tsx` — `renderLiveRoom` takes the route to mount (default the live room), so the
  waiting room and a wait → live switch run on the same app wiring.
- `packages/ui/src/start-countdown/StartCountdown.tsx`, `.stories.tsx`, `.test.tsx`; `packages/ui/src/index.ts`;
  `packages/ui/src/stories.test.tsx` (`COVERAGE`); `packages/ui/README.md` (component row).
- `packages/live/src/client.ts` — `resync(dropId)` (D5); `packages/live/src/react.tsx` — `useLiveResync`;
  `packages/live/src/index.ts` — export; `packages/live/src/client.test.ts`, `react.test.tsx` — its tests;
  `packages/live/README.md` — the row.
- `packages/live/src/testing/samples.ts` — `story.scheduled(atS, overrides)`: a SCHEDULED snapshot `atS` seconds
  from the start (negative before it), for the unit and e2e tests.
- `packages/i18n/src/messages/en.json`, `am.json` — the `wait.*` keys.
- `e2e/wait-room.ts` — `WAIT_STATES`, `reachWaitState` (screens and axe).
- `e2e/wait-room.spec.ts` — `started` → the live room in Chromium, once, with no waiting room after it.
- `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — loop over `WAIT_STATES`.
- `playwright.config.ts` — *added while implementing:* the static project's `testMatch` runs `wait-room.spec.ts`.
- `docs/tasks/F07a/*`, `docs/tasks/README.md`, `docs/tasks/BACKLOG.md` (the re-`sub` row ticked),
  `.claude/skills/frontend-patterns/SKILL.md` (the countdown rule: a screen with the socket counts down).

## Acceptance criteria → tests

(Names as built.)

| AC | Test file + name | How it proves it |
| --- | --- | --- |
| 1 | `features/wait/readiness.test.ts` › "the fixture rows: ETB 75 covers 7 of 10 bids, ETB 83 more for all of them (ETB 158)" and the exact / one-short / none / free-entry rows | Literals against the golden default ladder (fee_ladder_cases.csv). |
| 1 | `readiness.test.ts` › "matches core-ts for every ladder length, entry, bids used and balance around each running total" | > 1,000 cases: `remaining`, `covered`, `needed` equal what core-ts `maxSpend` and `cumulativeSpend` give. |
| 1 | `features/wait/wait-room.test.tsx` › "the product, the countdown on the server's clock, 2,140 joined and the card (AC 1)" | The rendered card: "covers 7 of 10 bids … ETB 83 more", rows ETB 75 / ETB 158, from the socket's `you`. |
| 1 | `wait-room.test.tsx` › "a later you moves the card: ETB 200 covers all 10 bids; ETB 1 covers none" | Each new `you` re-renders the card from core-ts. |
| 1 | `wait-room.test.tsx` › "no number before the user's state answers; then REST's when no you comes (AC 1)" | `/wallet` held: "Checking your balance…" with no ETB; then REST's numbers. |
| 2 | `wait-room.test.tsx` › "started (twice: delivery is at least once) replaces the page once, with the live room" | `router.replace` exactly once with `/drop/live/?id=`; no `[data-waiting]` from the `started` on, even after a late SCHEDULED snapshot. |
| 2 | `wait-room.test.tsx` › "wait → live on one app: from started on, never the waiting room; the live room doesn't send it back" | A test router swaps routes on `replace`; a `MutationObserver` records no waiting room added; the live room renders on the same channel. |
| 2 | `e2e/wait-room.spec.ts` › "started opens the live room once, with no waiting room after it" | Chromium, mock build: URL ends on `/drop/live/`, the room's heading and clock show, no waiting room added after `started`, paths `/drop/wait/` → `/drop/live/` only, history not grown (replaced). |
| 2 | `features/wait/leave-for.test.ts` (4 tests) | Every status and end → its target. |
| 3 | `e2e/screens.spec.ts` (`wait-*`, 14 states × am/en) + `pnpm screens --grep "wait-\|StartCountdown"` | Checked against design-spec B1 in report.md. |
| 3 | `e2e/a11y.spec.ts` › "waiting room <state> has no axe violations in <locale>" | axe on each state, both locales. |
| — | `wait-room.test.tsx` › "the joined count follows registered events" | 2,140 → `registered(2141)` → "2,141 joined". |
| — | `wait-room.test.tsx` › "no socket yet: the page from REST, the start's date and no countdown from the phone's clock" | D1 and D2 without a socket. |
| — | `wait-room.test.tsx` › "the start has come and the server hasn't said started: 0:00, Starting now…, no leaving" | D2, D3: no leave on the phone's clock. |
| — | `wait-room.test.tsx` › registration (plan D4, D5): 4 tests | Not registered on both → Detail; a cached pre-join answer doesn't send a joined user away; spectator vs joined → one more `sub`, the fresh `you`; once per visit. |
| — | `wait-room.test.tsx` › "shows /me's value and asks the server, with a new key per tap"; edge states (3 tests) | D8, D11, G3, not available. |
| — | `packages/live` `client.test.ts` › "resync: …" (3 tests); `react.test.tsx` › "useLiveResync (F07a)" | One `sub` on the open socket, nothing while one waits, with no socket, for no drop or on a closed client. |
| — | `packages/ui` `StartCountdown.test.tsx` (7 tests) + 4 stories | Offset, days, `0:00` "Starting now…", no offset → the date, exported HTML → `–:––`, `role="timer"`, Amharic. |

## Risks

- **Money:** the card shows amounts; they come from the API and the user state, through core-ts (D6), never a literal;
  hidden until the user's state answers; no button charges. Covered by AC 1's tests and `money-reviewer`.
- **Live / clock:** countdown only with the server offset (core-ts `remainingMs`, the shared ticker); the leave once
  (ref) and no flash (loading from the leaving render); `resync` bounded to one per mount (the gateway's 1008 limit:
  30 messages in 10 s). Covered by AC 2's tests and `live-clock-reviewer`.
- **Privacy / security:** no phone numbers, no storage, no new `href` from data (targets are built from the UUID-checked
  id). Nothing for `security-reviewer`.
- **Accessibility:** `role="timer"` with `aria-live="off"` (TDD §9), the card's sentence in a polite status region so a
  new balance is read, the switch's 48 px row, Amharic 13 px / 1.5. axe in both locales.
- **Bundle:** the page is the live room's dependencies minus the bid UI; expected under `/drop/live` (266.95 kB gz).
  size-limit in the gate.

## Out of scope

The Top up button and its flow (gate Q2), B2–B4, G4, telebirr's hand-off (F07b); "Leave drop"
(PRD S3; needs `joinKeys.clear`, F07 notes); daily or monthly limit warnings on the card; free bids in the card's
count; REST polling at 0:00; push and SMS content; Detail or Home counting down from the socket; changing the live
room's own routing.

## Sub-tasks

None: about 900–1,200 changed lines, one area (the waiting room) plus two small package additions it needs.
