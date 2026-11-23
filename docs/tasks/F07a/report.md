# F07a — report: the waiting room (B1)

## Review brief

- **What:** `/drop/wait?id=` (B1) built on `GET /drops/{id}` and the live socket. A countdown to the start on the server's
  clock, the joined count from `registered` events, a readiness card (core-ts `maxSpend − spent` against the balance;
  no Top up, plan gate Q2), the SMS switch, and a single `router.replace` to `/drop/live?id=` on `started`.
  Files: `apps/miniapp/src/features/wait/` (`wait-screen.tsx`, `readiness.ts`, `leave-for.ts` + tests),
  `app/drop/wait/page.tsx`, `routes.ts`.
- **Kit:** `packages/ui` `StartCountdown` (+ story, test). `packages/live`: `LiveClient.resync` / `useLiveResync` (the
  backlog's re-`sub` row) and `liveStory().scheduled`. `packages/i18n`: `wait.*` in en and am.
- **Where the risk is:** the gate's way out (`WaitGate`: sticky `leaving`, once-per-target ref, the registration rule
  D4 and its after-mount guard, D5's one `resync`); the card's numbers (`readiness.ts`); the countdown's offset.
- **The user's decisions (plan gate):** Top up hidden (Q2); the card copy as proposed (Q3); built on contract 0.10.0 (Q4).
- **Not done on purpose:** B2–B4 and any top-up; "Leave drop"; limit warnings and free bids in the card; REST polling at
  0:00; the live room's own routing.
- **Size:** about 2,100 added lines, of which roughly 1,250 are tests, e2e and docs.

## Automated gate

`pnpm verify` passed on the first run (`e00bec5` + docs), with the user's `pnpm dev` up on :3000 (it answered 200; the
gate reused its fake live server, scoped per test).

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), Vitest | PASS: api 444, core-ts 140 (golden rows unchanged), config 57, telebirr 15, i18n 19, ui 464, live 221, miniapp 811, scripts/e2e 118 = 2,289 | `pnpm check` |
| i18n keys | PASS: am has every en key with the same placeholders (the 1 `TODO(am)` is main's `admin.signInTitle`) | `node scripts/check-i18n.mjs` |
| contract types, Prettier, static export (source) | PASS | `pnpm check` |
| live build + static export (out) | PASS: one HTML per route | `pnpm build` |
| size-limit (live build) | PASS: `/drop/wait` **258.62 kB** gz (new screen; was the placeholder), `/drop/live` 267.77 kB (266.95 at F06g: +0.82 kB, mostly the new `wait.*` strings in the shared messages chunk, per perf P4), `/drop` 266.63, `/` 258.4; all under 300 kB | `pnpm size` |
| Playwright live build | PASS 14 | `playwright test --project=live` |
| Playwright mock build (smoke, axe, flows) | PASS 272, incl. the 28 waiting-room axe runs and `wait-room.spec.ts` | `playwright test --project=static` |
| Playwright dev | PASS 2 | `E2E_DEV=1 playwright test --project=dev` |
| Storybook (axe, 48 px, Amharic, 360 px) | PASS 242, incl. the 4 `StartCountdown` stories × am/en | `E2E_STORIES=1 playwright test --project=stories` |
| Screens | 28 `wait-*` + 8 `DesignSystem-StartCountdown-*` PNGs | `pnpm screens --grep "wait-\|StartCountdown"` |

No test passed only on a retry.

**Final run after round 1** (`ee9f753` + docs): `pnpm verify` PASS. Vitest: api 444, core-ts 140, config 57, telebirr
15, i18n 19, ui 466, live 222, miniapp 820, scripts/e2e 118 = 2,301. Playwright: live 14, static 272, dev 2, stories
242; no retries. size-limit: `/drop/wait` **258.84 kB** gz (+0.22 for the fixes), `/drop/live` 267.79, `/drop` 266.65,
`/` 258.42, all under 300 kB. Screens re-shot: 28 `wait-*` and 8 `DesignSystem-StartCountdown-*`.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1. The readiness card's numbers match core-ts (`maxSpend − spent`) | MET | `readiness.test.ts` (7 tests, incl. > 1,000 cases against core-ts `maxSpend`/`cumulativeSpend`): pass. `wait-room.test.tsx`: the card reads "covers 7 of 10 bids … ETB 83 more", rows ETB 75 / ETB 158, from `you`, then from REST; no number before the user's state answers *for this page* (money M1). Screens `wait-ready-some/all/none`. |
| 2. `started` routes to the live room once, with no flash of the waiting room after it | MET | `wait-room.test.tsx` AC 2 (5 tests: twice-delivered `started` → one `replace`; a late SCHEDULED snapshot doesn't bring it back; wait → live on one app with a `MutationObserver`; a missed `started` healed by the first bid's resubscribe (L1); a socket lost across the start). `e2e/wait-room.spec.ts` in Chromium: paths `/drop/wait/` → `/drop/live/` only, no waiting room added, history not grown. |
| 3. B1 matches design-spec in am and en at 360 × 800 | MET (against design-spec text; no frame exported) | 14 states × am/en in `e2e/screenshots/wait-*`, the 4 `StartCountdown` stories; axe on every state (28 runs). See Screens. |

## Screens

All at 360 × 800, `e2e/screenshots/wait-<state>-<am|en>.png` (re-shot after round 1). Compared with design-spec §4 B1
and PRD S3 (no B1 frame exists).

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| B1 | ready-some (7 of 10, ETB 83 more) | ✓ | ✓ | yes: countdown, joined count, card, SMS switch, note |
| B1 | ready-all | ✓ | ✓ | yes |
| B1 | ready-none (ETB 157 more) | ✓ | ✓ | yes; amounts never split |
| B1 | days (2 days over 5:00:00) | ✓ | ✓ | yes |
| B1 | starting (0:00, "Starting now…") | ✓ | ✓ | yes |
| B1 | checking | ✓ | ✓ | yes, no number |
| B1 | ready-error (+ Try again) | ✓ | ✓ | yes; Try again centred (D6 follow-up) |
| B1 | sms-on / sms-error | ✓ | ✓ | yes; error inside the switch's card |
| G1 | loading | ✓ | ✓ | yes after round 1 (was the way-out view, design D1) |
| G3 | offline | ✓ | ✓ | yes |
| — | not-found | ✓ | ✓ | yes; the link a 52 px text button after round 1 (design D2) |
| — | error / replaced (4409) | ✓ | ✓ | the generic error with Try again |
| — | `StartCountdown` Counting · Days · Starting · NoOffset | ✓ | ✓ | yes (the date centred after round 1) |

Deviation: design-spec B1's "top up ETB 100" on the card is absent (plan gate Q2), and the example's "covers 6 of 10"
reads "7 of 10" for the mock's ETB 75 (the numbers come from the API and core-ts, §8.5).

## Tests proven

Each test was seen failing against the break, then passing once restored.

| Test | What was broken |
| --- | --- |
| `client.test.ts` › resync › "one more sub on the open socket…" | `resync` without the "a `sub` is still waiting" guard: 3 subs instead of 2 |
| `react.test.tsx` › "useLiveResync asks the followed drop's channel…" | the hook called `resync` only for a `null` drop: 1 sub instead of 2 |
| `readiness.test.ts` › "every bid covered, exactly or more…" + "matches core-ts for every ladder…" | the coverage loop's `<=` → `<` (a balance that exactly pays a bid covered one fewer) |
| `readiness.test.ts` › "matches core-ts…" + "a spend above the drop's maximum…" | `remaining = maxSpend − entry` instead of `− spent` |
| `StartCountdown.test.tsx` › "counts down … the offset is applied" | the server offset replaced by 0 |
| `StartCountdown.test.tsx` › "at the start: 0:00 and Starting now…" | `starting` always false |
| `wait-room.test.tsx` › AC 2 "started (twice…) replaces the page once" | no once-per-target guard (the test's router is a new object per render, as a re-render could be): 2 `replace` calls |
| `wait-room.test.tsx` › AC 2 "started (twice…)" (the late SCHEDULED snapshot) | the way out not sticky (`target` instead of `leaving`): the waiting room came back |
| `wait-room.test.tsx` › AC 2 "wait → live on one app…" | the live channel released at once between routes (no 1 s linger): the live room opened a new channel, whose `sub` this test's fake answers with the old SCHEDULED room, and sent the user back to `/drop/wait/`. It proves the room is on the waiting room's channel with `started` applied. The same break left `e2e/wait-room.spec.ts` green, as it should: there a later `sub` gets the started drop, as from a real server. |
| `wait-room.test.tsx` › D5 "the socket says spectator, REST says joined…" + "asks once per visit…" | no `resync()` call: 1 sub instead of 2 |
| `wait-room.test.tsx` › D5 (both) | D4 decided from the socket alone: sent to Detail though REST said joined |
| `wait-room.test.tsx` › "a cached not-registered answer from before the join doesn't send a joined user away" | written red against the first version (found in my own review): REST's cached `isRegistered: false` from before the join sent a just-joined user to Detail before the snapshot came; green once only an answer fetched after mount counts |
| `e2e/wait-room.spec.ts` › "started opens the live room once, with no waiting room after it" | `router.push` instead of `replace`: history grew from 2 entries to 3 (Back would land on a waiting room for a started drop). Chromium, mock build |
| `drop-state.test.ts` › "a bid on a drop held as not started is a gap…" + `wait-room.test.tsx` › "a started missed before the snapshot…" (L1) | no gap for a bid on SCHEDULED: `applied` (unit), 1 sub instead of 2 and no way out (screen) |
| `wait-room.test.tsx` › "before the user's REST state answers for this page, a cached pre-join one shows no number" (money M1) | written red: the card read "ETB 93 more" from the pre-join cache; green with `useAnsweredHere` |
| `wait-room.test.tsx` › "a cached not-registered answer whose refetch fails…" (quality Q1) | written red: `replace("/drop/?id=…")` with `isFetchedAfterMount` (it counts a failed fetch); green with a successful answer since mount |
| `wait-room.test.tsx` › "no socket yet: … the start's date once…" (a11y A6) | written red: the date twice (product line + countdown) |
| `readiness.test.ts` › "a spend that isn't the ladder's…" (money M2) | written red: a pre-join spend of 0 gave a card |
| `StartCountdown.test.tsx` › days separator (A5), showDate off (A6), "a start that isn't a date" (L5) | written red: "2 days5:00:00"; the date shown; a thrown render |
| `wait-room.test.tsx` › "asks once per visit, even when the disagreement comes back" (quality Q2) | the `resynced` ref removed: 3 subs instead of 2 |
| `wait-room.test.tsx` › "…with a new key per tap" (Q3 / money M3) | `useSmsReminders` with one constant key: the two keys equal |
| `wait-room.test.tsx` › "the card's reads failing … Try again reads them again" (Q4) | Try again wired to nothing: the error stayed |
| `wait-room.test.tsx` › "the socket's NOT_FOUND…" (Q5) | the `stopped === "notFound"` branch removed: no not-found state |
| `wait-room.test.tsx` › "a started drop's room comes before the not-registered way out" (live-clock L2) | `status !== null` removed: replaced to Detail before the drop's status |
| `wait-room.test.tsx` › "the live room's page is prefetched…" (perf P1) | no prefetch call |
| `wait-room.test.tsx` › "the wallet is read alongside the drop…" (perf P3) | the wallet read waiting for the drop: no `/wallet` while the drop was held |
| `e2e/wait-room.ts` not-found (design D2) | against the pre-fix build: "Expected ≥ 48, Received 24"; green after |

## Review findings

Panel: spec-verifier (PASS), quality-reviewer (FAIL: 1 MAJOR), money-reviewer (FAIL: 1 BLOCKER), live-clock-reviewer
(FAIL: 1 MAJOR), design-match (FAIL: 2 MAJOR), a11y-i18n (PASS), perf-budget (PASS), contract-keeper (PASS). Round 1
fixes are in `3e4ef23` ("F07a: review fixes…").

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| M1 | money | BLOCKER | With no `you` yet, the card used a cached pre-join `/drops/{id}/me` ("All 10 bids ETB 168", "ETB 93 more") | fixed: the card takes REST only once `/drops/{id}/me` and `/wallet` answered successfully for this page and say joined (`useAnsweredHere`); test red → green; money re-check below |
| Q1 | quality | MAJOR | `isFetchedAfterMount` also counts a failed refetch (TanStack keeps the old data): offline after the join, a stale "not registered" sent a paid user to Detail | fixed with M1's rule (a successful answer since mount: `dataUpdateCount`); test red → green |
| L1 | live-clock | MAJOR | A `started` dropped while a `sub` waited, answered by a pre-start snapshot: bids pile onto SCHEDULED and the page sits on 0:00 for the whole drop | fixed at the source: a `bid` on a SCHEDULED drop is a gap (`drop-state.ts`), so the client resubscribes; fixes the live room too (the waiting-room-only fix would ping-pong with its `leaveFor`); tests red → green |
| D1 | design | MAJOR | The `wait-loading` shots showed the way-out view (the mock user wasn't registered, D4 left; `heading()` passed on the sr-only h1) | fixed: joined user, the drop's read stalled, the visible title and Back asserted; re-shot |
| D2 | design | MAJOR | The not-found link was 24 px tall | fixed: a `buttonClass` text button (52 px); e2e asserts ≥ 48 (red 24 → green) |
| M2 | money | MINOR | `covered` from the ladder, amounts from `maxSpend − spent`: they disagree when spent isn't the ladder's total | fixed: `readiness()` returns null unless spent is `cumulativeSpend(bidsUsed)`; test |
| M3 | money (+ quality Q3) | MINOR | "a new key per tap" tapped once | fixed: two taps, two different keys; proven |
| M4 | money | MINOR | "covers all 10 bids" ignores the daily limit | follow-up: a product question (plan out of scope; copy approved at Q3) |
| Q2 | quality | MINOR | The once-per-visit test passed without the `resynced` ref | fixed: the disagreement comes back in the test; proven (3 subs without the ref) |
| Q4 | quality | MINOR | The card's Try again was never tapped in a test | fixed: tap → the numbers; proven |
| Q5 | quality | MINOR | No test for the anonymous way out or the socket's NOT_FOUND | NOT_FOUND fixed (test, proven); anonymous: follow-up (the harness only signs in through the mock telebirr) |
| Q6 | quality | MINOR | A lost socket isn't shown on B1; the note "We'll take you…" is untrue meanwhile | follow-up: design-spec B1 defines no offline state; the countdown keeps the server's clock and the reconnect's snapshot heals (L4 test) |
| Q7 | quality | MINOR | `waitForTimeout(1500)` in the flow spec | fixed: waits for bid #1 in the room's feed (ordered after the repeated `started`) |
| Q8 | quality | MINOR | A fourth copy of the UUID regex | follow-up: one `isDropId` in `src/lib/` (touches Detail, the live room and top-up) |
| L2 | live-clock | MINOR | The not-registered way out applied before the drop's status was known | fixed: only once the status is known; test, proven |
| L3 | live-clock | MINOR | One resync; a still-lagging gateway answers the same | accepted and documented: REST's state fills the card meanwhile, and a gap or reconnect asks again |
| L4 | live-clock | MINOR | No waiting-room tests for the races | fixed: the L1 test and a socket lost across the start; lifecycle seq disagreements are covered in `packages/live` |
| L5 | live-clock | MINOR | A malformed `startAt` throws mid-render outside `RoomBoundary` | fixed: the placeholder; test |
| A1 | a11y | MINOR | am `wait.title` "መጠባበቂያ ክፍል" reads "reserve room" | follow-up for the native copywriter: the design's own copy uses it for the button that leads here (`join.toWaiting`) |
| A2 | a11y | MINOR | am has no `one` branch for a one-bid ladder | follow-up for the copywriter (the catalogue uses `other` throughout) |
| A3 | a11y | MINOR | The card's Try again had no `busyLabel` | fixed (`common.busy`); the retry's wait is in fact read by the card's status line ("Checking your balance…"), which a test asserts |
| A4 | a11y | MINOR | The SMS error isn't linked to the switch | follow-up: `Switch` takes no error id (same as F04b's join sheet) |
| A5 | a11y | MINOR | Days and digits run together for a flattening reader | fixed: a space between them; test |
| A6 | a11y (+ spec, quality, design notes) | MINOR | The start date shown twice before the first pong | fixed: `StartCountdown showDate={false}` on B1 (the product line keeps the date); test |
| P1 | perf | MINOR | The live room isn't prefetched | fixed: `router.prefetch` on mount; test |
| P2 | perf | MINOR | Two `/me` observers with different `staleTime` | fixed: the misleading `staleTime: Infinity` removed (one `/me` per visit, from `useRoomUser`) |
| P3 | perf | MINOR | `/wallet` and `/me` waited for the drop's read | fixed: `useRoomUser` in `WaitGate`; test |
| P4 | perf | MINOR | Both locales ship on every route | follow-up (pre-existing, app-wide) |
| P5 | perf | MINOR | `WaitingRoom` re-renders on each live message | rejected: bounded at about 1.5 renders a second before the start, negligible (the reviewer's own estimate) |
| C1–C4 | contract | MINOR | Fake data valid but inconsistent (a LIVE snapshot's deadline, today's spend, free bids at 0, `wallet:FORBIDDEN`) | fixed: deadline from the first phase, spends agree with REST, the sample's 2 free bids kept, `wallet:NETWORK` |
| D3 | design | MINOR | The shortfall looks the same as "covers all" | follow-up: a designer's call (no frame) |
| D4 | design | MINOR | The card grows when the balance answers | follow-up: hold its space with a skeleton |
| D5 | design | MINOR | The date fallback left-aligned | fixed: centred |
| D6 | design | MINOR | Try again centred under a left-aligned line | follow-up: `Button` is full width and `className` is layout only; needs a kit variant |
| S1 | spec (+ a11y note) | MINOR | The plan's i18n table didn't match the built keys | fixed |
| S2 | spec | MINOR | Report sections missing | fixed (this report) |

**Re-check (BLOCKER only):** money-reviewer CONFIRMED M1 fixed in `3e4ef23`: the card takes the socket's `you`, or
REST's state only once both reads answered successfully since mount and say joined; the test shows ETB 83 / ETB 158
where the old code showed ETB 93 / ETB 168.

Notes: contract-keeper confirmed every field against 0.10.0 and that no contract request is needed. spec-verifier
confirmed the gate decisions, D1–D11 and the scope. The date formatter's "ከሰዓት" for 10:48 PM (design note) is the
shared `useFormatDate`, not this task's.

## Gaps

- No B1 frame is exported: B1 was compared with design-spec §4 and PRD S3 text only.
- The Amharic copy is mine, pending the native copywriter (design-spec §7), with A1 and A2 on their list.
- `pnpm dev` has no fake-live script for the LG TV: the page works from REST with the countdown from the pongs, but no
  `started` comes there (e2e and Vitest drive it).
- Whether Next's route announcer reads the live room's title after the `replace` isn't checked (a11y note).
- Not re-reviewed after round 1 (by the workflow, only BLOCKERs are): the fixes for Q1, L1, D1, D2 and the MINORs; each
  has a test seen failing without it.

## Self-review

- **Server is right:** the card reads the server's `you` (else REST, the live room's `useRoomUser`), and shows no
  number before one answers. The way out waits for the server's status (`started`, a snapshot, REST), never the
  phone's 0:00. The SMS switch shows `/me`'s value or its own answer, and `/me` is invalidated, never patched.
- **Money:** santim end to end; `useFormatEtb` + `noBreak` only at render; no `/ 100`, `toFixed` or `parseFloat` (diff
  grep); max spend from core-ts `maxSpend` over the API's ladder and entry; no 168, 10 or 2 literal in app code.
- **Clock:** `StartCountdown` uses core-ts `remainingMs` with the socket's `serverOffsetMs` on the shared `useNow(250)`.
  Before the first pong it shows the date. No `Date.now()` in core-ts, no new `setInterval`.
- **Idempotency:** no chargeable action on the page. The SMS PATCH sends a new key per tap, which a test asserts.
- **New values:** `startAt` (snapshot, else drop) feeds both the product line and the countdown. The count is the
  snapshot's, else the drop's. Ladder and entry come from the snapshot, else the drop. Balance, spent and bids used
  come from the user state. The "Your balance" row shows the balance, "All N bids" shows `maxSpend − spent`, and the
  sentence shows `needed`: each place checked in `ReadinessCard`.
- **Async tests:** each assertion follows the run that delivers its data (`run(50)` after the reply, a held `/wallet`
  asserted before and after release, `fake.subs` read after the resync's reply).
- **Static export:** query param route, `useSearchParams` in `<Suspense>`, the page only renders `WaitRoute`; no Server
  Actions, cookies, middleware or rewrites (the gate's static-export check).
- **Boundaries and privacy:** no phone number shown. `packages/practice` untouched. `packages/ui` has no `api`/`live`
  import (lint).
- **Copy:** every string through `@drop/i18n` in en and am; no banned word (diff grep); no `TODO(am)`.
- **Screens:** 14 states × am/en at 360 × 800, plus the 4 `StartCountdown` stories. I looked at ready-some (am, en),
  days (am), starting (en), checking (am), ready-none (am), ready-error (en) and sms-error (en).
- **Docs:** plan's Files list (+ `playwright.config.ts`) and the AC → tests names match the code.
- **Found in this review and fixed (test first):** a cached `GET /drops/{id}/me` from before the join could send a just-
  joined user to Detail before the snapshot came. Now only an answer fetched after this page mounted counts (row in
  Tests proven). Polish: the SMS error moved inside its card (an empty status line left a double gap).

## What changed

- **B1 waiting room** (`/drop/wait?id=`, `features/wait/`): the product, a countdown to the start on the server's clock,
  the joined count from `registered` events, the readiness card (core-ts `maxSpend − spent` against the balance, the
  bids it covers; no Top up per plan gate Q2), the SMS switch, and a single `router.replace` to the live room on
  `started` (prefetched while waiting), never showing the waiting room again on the way.
- **Who it trusts:** the socket's snapshot and `you` first; REST only once it answered for this page
  (`useAnsweredHere`). Not registered (every source that answered, once the status is known) → Detail.
- **`packages/live`:** `resync()` / `useLiveResync` (re-`sub` after joining while watching, once per visit), a bid on a
  SCHEDULED drop is a gap (a missed `started` heals in the live room too), `liveStory().scheduled`.
- **`packages/ui`:** `StartCountdown` (days + `h:mm:ss`, "Starting now…", the date or the placeholder before the first
  pong). **`packages/i18n`:** `wait.*` in en and am.
- **Tests:** 38 screen tests, 7 readiness, 4 leave-for, 9 countdown, 4 live client + 1 drop-state; e2e: 14 states ×
  am/en screenshots and axe, and the started → live flow in Chromium.

## Deviations from the design

- No Top up on the readiness card (plan gate Q2; design-spec §4 B1 shows "top up ETB 100"). F07b adds it.
- The card's example numbers ("covers 6 of 10") follow the API and core-ts instead (design-spec §8.5).
- No "Leave drop" (PRD S3): out of F07a's scope; it must also clear the join's key (F07 notes).
- Before the first pong B1 shows the start's date once, in the product line, and `–:––` in the countdown (a11y A6).

## Contract requests

None: everything B1 reads is in contract 0.10.0 (contract-keeper confirmed). The 0.10.2 sync stays its own chore.

## Follow-ups

- Copywriter: am `wait.title` ("መጠባበቂያ ክፍል" may read "reserve room"; the design's `join.toWaiting` uses it too) and
  `one` branches for a one-bid ladder (A1, A2).
- Product: should the readiness card warn when the daily or monthly limit, not the balance, is what stops the user (M4)?
- Design: the shortfall's colour (D3), a skeleton holding the card's space while checking (D4), a start-aligned text
  button in the kit (D6), and whether B1 shows a lost socket (Q6).
- Kit: `Switch` taking an error id for `aria-describedby` (A4).
- One `isDropId` in `src/lib/` for the four UUID regex copies (Q8).
- A waiting-room test for the anonymous way out (the harness needs an outside-telebirr session) (Q5).
- Load only the active locale's messages (perf P4, app-wide).
- A `pnpm dev` fake-live script for the LG TV so `started` can be seen in dev.
