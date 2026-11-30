# F43 — report (every connection-loss scenario in the live room)

## What changed
- **The room's offline and 4409 "Try again"** answer while offline. The existing busy state shows until the device is back online; then the 4409 screen reloads, the tap the user made (BACKLOG F05g A3; no new copy).
- **A bug a scenario found:** when a reconnect moved the deadline after the clock had reached 0:00 while cut off, the room committed one render of Bid "ended" and "Drop ended · result coming", and the latter sits in the polite live region. `EndWatch` now reports the deadline it ended on.
- **18 e2e tests** (`e2e/connection-room.spec.ts`) cover every way the room loses its connection: scenarios 1–8 plus 4e, each proven red by breaking its rule.
- **The room's clock while cut off:** dimmed, counting toward the last known deadline (the PM, 30 Nov). Scenario 1 and AC 3 say so.

## Deviations
None from the design. The two busy states are the shared Button's own (design-match PASS).

## Contract requests
None. No mock or contract change: the existing `bid:LOST`, `liveTicket:UNAUTHENTICATED` and `refresh:UNAUTHENTICATED` scenarios were enough.

## Review brief
- **Split at the plan** (the PM's rule, told 30 Nov). Scenarios 1–8, the room, are here; 9–12 (the waiting room, Detail, the cards, You're in) are F43b (`docs/tasks/F43b/spec.md`, the PM's, on main).
- **The fix** (`apps/miniapp/src/features/live/room-screen.tsx`): `useRetryWhenOnline`. Online, the offline screen's and the 4409 screen's "Try again" reload as before. Offline, the tap is heard: the existing busy state ("Please wait…") until `online`. Before, it did nothing (BACKLOG F05g A3). No new copy. Covered by room.test.tsx (both screens, red on main).
- **The scenarios** (`e2e/connection-room.spec.ts`, 18 tests on the fake live server):
  - 1: the socket drops;
  - 2: the device goes offline and online;
  - 3: offline before the first snapshot (en, am);
  - 4a–e: the drop ends, is cancelled, pauses or resumes during the outage, or goes on after 0:00 while cut off;
  - 5a–b: a bid in flight, its answer lost or none at all;
  - 6a–b: hidden over and under 30 s;
  - 7: 4409 (en, am);
  - 8a–c: the session expires, ends inside telebirr, or ends with phone login.

  Helpers: `alignMock` exported from `e2e/live-room.ts`.
- **One real bug found** (by 4e, after review L1): the room committed one render of "ended" when a reconnect moved the deadline. Fixed in `EndWatch`. No client timing or rule changed, and no mock changed.
- **Risk:**
  - money: 5a/5b, one key per tap, from the mock's request log and the page's own record;
  - live: every assertion is the room's own state (`data-state`, `data-stale`, the banner, the URL), with the fake server's `/state` for sockets, tickets and subs.
- **Not done:** F43b's screens; the real-backend version (after B27c); an outbid alert everywhere (the owner: bell and room only).

## Tests proven
Each test was run against a mock build with one rule broken, in batches of breaks that don't overlap. Every break was restored from git, and the mock was rebuilt clean after each batch.
| test | the rule broken | result |
|---|---|---|
| room.test.tsx "offline before the first snapshot: Try again while still offline turns busy…" and "4409 (replaced): Try again while offline turns busy…" | main's room-screen.tsx (an offline tap does nothing) | both red on main, green with the fix |
| room 1 (the socket drops) | batch C: a stale or offline socket leaves the bar as it was (not off) | red |
| room 2 (offline, then online) | batch A: `online` no longer reconnects at once (`retryNow` unhooked) | red (room 3 also red: it relies on it too) |
| room 3 en, am (offline before the first snapshot) | batch C: the offline Try again does nothing again | red, both |
| room 4a (0:00 while cut off) | batch B: `ended` at 0:00 checked before the stale check | red |
| room 4b (cancelled during the outage) | batch A: CANCELLED not over for the room (no result page) | red |
| room 4c (paused during the outage) | batch B: a paused drop's bar isn't paused | red (4d also red: it starts paused) |
| room 4d (resumed during the outage) | batch D, alone: a fresh LIVE snapshot doesn't clear a held pause | red, the only test red |
| room 5a (the answer lost) and 5b (no answer at all) | batch A: the resend goes with a new key | red, both (two keys; 5a's toast or key check, since a second key's bid is refused ALREADY_LEADING in the mock) |
| room 6a (hidden over 30 s) | batch A: no "outbid while away" toast | red |
| room 6b (hidden under 30 s) | batch B: hiding closes the socket at once, not after 30 s | red |
| room 7 en, am (4409) | batch A: 4409 isn't final (the client reconnects by itself); batch C: the offline Try again does nothing | red in both batches |
| room 8a, 8b, 8c (the session during a reconnect) | batch B: a 401 is the answer (no refresh, no sign-in again, no end of session) | red, all three |
| room 4e (0:00 while cut off, the drop goes on), new after review L1 | the room before the fix (one committed render of "ended" when the reconnect moved the deadline) | red (`__sawEnded` true), green with `EndWatch`'s deadline |
| room.test.tsx "4409 (replaced): … back online the tap reloads" and "… a WebView that never fires `online` …" (review Q7) | the previous `useRetryWhenOnline` (busy cleared, nothing done) | both red, green now |
| room 5a's stronger checks (review M1) | batch F, alone: the resend with a new key | red (no "Bid #5 placed.": the second key's bid refused) |
| room 5a, 5b's lock while cut off (review L4) | batch E: a stale socket unlocks the bar during a bid | red (5a: `leading` where `sending` belongs) |
| room 6a's "still open at 25 s" (review L6) | batch E: hiding closes the socket at once | red (`closed` at 25 s) |
| room 8c's wait for A3 (review Q1) | the old test with the code request delayed 2.5 s | stayed green (the phone field isn't editable while the code is requested); the guard is kept as back.spec's |
Collateral reds (a break that also hits another test's path) are named in the rows. No test stayed green under its own break, except Q1's guard (above).

## Self-review
- **Server is right:** the one app change is the Retry button's busy state; nothing about the drop is shown before the server says so. The scenarios check that no lead, "ended" or running clock appears while cut off: `data-tone="leading"` absent, the bar `off`, `data-stale`, and no ended status before the result page.
- **Money (5a, 5b):**
  - one v4 key per tap, the resend with the same key (the mock's log, and the page's own record of held requests);
  - one bid in the mock after a lost answer (`bidsUsed` 4 → 5);
  - nothing charged when no request arrived.
- **Clock:** no clock or client timing changed. The room's clock goes on dimmed while cut off, and that's pinned by 4a.
- **Idempotency:** the Retry reloads a page, with no write. The bid tests assert the key.
- **Async tests:** each waits for the state it checks (the banner, the bar, the URL, or the fake server's `/state`). 8b waits on the logged sign-in sequence, not on a state that was already true.
- **Copy:** no new string; the busy state reuses `common.busy` ("Please wait…") through `States` and `GenericError`.
- **Screens:** the two new states have en and am screenshots with `checkScreen()`: connection-room-offline-retrying and connection-room-replaced-retrying.
- **Docs:** the plan's Files list and the spec's owns match the code: `e2e/connection-room.spec.ts`, `e2e/live-room.ts` (`alignMock` exported), and `room-screen.tsx` with `room.test.tsx`.

## Automated gate (lean, HEAD 313663a2)
| check | result |
|---|---|
| `pnpm check` | PASS (turbo 30/30; miniapp 1,842, ui 485, practice 137, root 248). The first run failed on R3, which pinned the old do-nothing tap; R3 was updated to the new rule. |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.64, `/drop` 284.36, `/` 282.65 kB gzipped (limit 290; +0.13 kB on the room) |
| `pnpm build:mock` + `playwright test --project=static e2e/connection-room.spec.ts e2e/live-room.spec.ts e2e/live-socket.spec.ts` | PASS, 80 |

## Review findings
Panel: spec-verifier, quality, live-clock, money (scenario 5), design-match. Fixes in d6127803 and addb05b8; not re-reviewed (each proven red then green, below).
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | 0:00 while cut off, then a reconnect whose snapshot moved the deadline (a bid in the outage): nothing tested the recovery | fixed: new room 4e. With a DOM observer it **caught a real bug**: one committed render of Bid "ended" and "Drop ended · result coming" (the polite region). `EndWatch` now reports the deadline it ended on, and the room is over only while that is still the snapshot's. Red before (`__sawEnded` true), green after |
| S1 | spec-verifier (live-clock L2, quality Q11) | MAJOR | "frozen" vs "dimmed and counting" decided without anyone's word, and not pinned | the PM decided on 30 Nov: keep it counting, dimmed. Scenario 1 and AC 3 reworded; room 1 pins the digits changing while `data-stale`; 4a and 4e pin 0:00 while cut off as off |
| S2 | spec-verifier (quality Q9b) | MAJOR | Scenario 1's newest rows and full log not asserted (`Meron_19` was already there) | fixed: the outage's newest seq shows, the pre-outage rows are gone, and the full log link goes to /drop/bids by code |
| Q1 | quality | MAJOR | 8c filled the code before A3 showed (F12a's flake) | fixed: waits for A3's heading, as back.spec does. A 2.5 s delay on the code request didn't turn the old test red (the phone field isn't editable while the code is requested, so `fill` waited), so the guard is kept without a red run |
| Q7 | quality (live-clock L8) | MINOR | On 4409 an offline tap ended busy without doing anything; a WebView that never fires `online` stayed busy for good | fixed: back online (the event, or `navigator.onLine` checked each second), RoomReplaced reloads, the tap the user made. Unit tests red on the previous version, green now |
| M1 | money | MINOR | 5a's "one charge" rested on the key check (a second key's bid is refused ALREADY_LEADING in the mock) | fixed: the log's 201 and its replay, the balance down by exactly one fee, the exact toast |
| M2, L4 | money, live-clock | MINOR | 5b didn't show the lock; 5a/5b didn't show the bar locked while cut off, nor 5a's catch-up | fixed: `sending`/`checking` right after the drop; a second tap sends nothing; nothing claims placed or the lead; 5a ends leading on the server's state |
| Q2 | quality | MINOR | 4a's 6 s deadline was tight and slept to 0:00 | fixed: 12 s, and it reads 0:00 |
| Q3, L3 | quality, live-clock | MINOR | Room 2's 12 s offline wait built no backoff (no attempts while offline) | fixed: the backoff built by refusals while online, then the offline flap; a reconnect within 2 s of `online` and before the backoff's next step |
| Q4 | quality | MINOR | Fixed sleeps (room 3 6 s, room 7 8 s) | fixed: room 3 has no sleep (a longer outage); room 7 is down to 4 s (the 60 s claim is the unit tests') |
| Q5, Q6 | quality | MINOR | The offline unit test checked busy after the screen unmounted; R3 duplicated the new 4409 test; spies not restored | fixed: the claim removed; R3 back to focus and no reconnect, online tap reloads; the new tests restore `navigator.onLine` in `finally` |
| Q8 | quality | MINOR | `useRetryWhenOnline` is private; F43b's waiting room has the same do-nothing tap | follow-up for F43b: move the hook to `lib/` when F43b fixes the waiting room (`lib/` is outside F43's owns) |
| Q9 | quality | MINOR | Assertions that couldn't fail | (a) room 7 waits for the reload's `load`; (b) S2; (c) 4b: the result URL is the room's part, while the cancelled copy is result.spec's (the galaxy drop has no cancelled result in the mock); (d) 5b's lock is now shown |
| Q10 | quality | MINOR | Constants copied from live-room.ts; `OUTBID_YOU` reused with other values | fixed: `AT`, `FINAL_AT`, `LEADING_YOU` exported and imported; `OUTBID_AFTER_5`, `C5_YOU` |
| L5 | live-clock | MINOR | The outage replies reused seq 3412 | fixed: 3413 |
| L6 | live-clock | MINOR | The 30 s close only bracketed | fixed: still open at 25 s, then closed |
| L7 | live-clock | MINOR | No old-seq or gap check right after the reconnect | no change: covered by live-socket.spec's duplicate test and drop-state's unit tests |
| S3 | spec-verifier | MINOR | "Within 3 s" and "within 15 s" not tight | no change: the client's unit-tested timings (LIVE_TIMING, use-bid); the e2e shows the outcome within the bound plus its slack |
| S4 | spec-verifier | MINOR | The plan predated the split | fixed |
| D1 | design-match | MINOR | The plan named existing screenshots wrongly | fixed |
| D2 | design-match | MINOR | G3's block sits at the top; the frame centres it | follow-up: on main already, not F43's (`StateFrame` in packages/ui) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `e2e/connection-room.spec.ts`: one test per scenario 1–8 (3 and 7 in en and am; 4a–e, 5a–b, 6a–b, 8a–c), 18 green; each red under its rule's break (Tests proven) |
| 2 | PASS | room.test.tsx: the offline and 4409 Retry tests, red on main; e2e rooms 3 and 7 with `checkScreen()` (en, am) |
| 3 | PASS | `cutOff()` (no lead, bar off, dimmed), room 1 (counting on dimmed, the PM's rule), 4a and 4e (0:00 while cut off is off; 4e's observer: never "ended" committed) |
| 4 | PASS | the final `pnpm verify` at ac5e9f98 (below); no BLOCKER or MAJOR open |

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| States G3 (the room's offline screen) | Try again tapped while offline (busy) | connection-room-offline-retrying-am.png | -en.png | yes (design-match PASS) |
| The room's 4409 screen (generic error) | Try again tapped while offline (busy) | connection-room-replaced-retrying-am.png | -en.png | yes (no frame; the shared busy look) |

## Gaps
- **The real backend:** the same scenarios on drop-backend wait for a `wss:` dev gateway (B27c, after F43).
- **The real WebView:** whether telebirr's WebView reports `navigator.onLine` and fires `online` is unverified. The 1 s check covers a missing event, not a wrong flag (F12b, on a device).
- **Q1's guard** (8c waits for A3) couldn't be made red here (above).
- **Flake risk:** the scenarios run on real timers (the client's 3 s stale, the backoff, the 30 s hidden close), so 6a takes about 35 s. The bounds carry the existing tests' slack.

## Follow-ups
- **Q8:** move `useRetryWhenOnline` to `apps/miniapp/src/lib/` when F43b fixes the waiting room's identical do-nothing Retry (`wait-screen.tsx`).
- **D2:** `StateFrame` (packages/ui) sits at the top while the G3 frame centres its block. On main already.
- **The sign-in screen offline:** going offline before the session has signed in shows "We couldn't sign you in" rather than the offline state (seen while building room 3). It's the sign-in flow, not the room.
- **The real backend:** these scenarios once drop-backend has a `wss:` dev gateway.

## Final verify and merge
- `git merge main` (6f2d9987): board docs only, no conflicts.
- **`pnpm verify` at ac5e9f98** (13:55–14:05 EAT, under the lock, 24 GB free): exit 0.
  - Check, build and size: largest `/drop/live` 284.70, `/drop` 284.36 kB gzipped (limit 290).
  - Playwright: `[live]` 67, `[static]` 937 (the 18 new scenarios among them), `[dev]` 2. None flaky.
