# F28b — report

## Review brief
- **Feedback (AC1, F28 AC8):** `features/live/room-feedback.ts` (the hook), `room-sound.ts` (a Web Audio tone, unlocked by
  the room's first tap), `packages/ui/src/haptics.ts` (`"phase"`), wired in `room-screen.tsx` with Me's `sound`. Outbid =
  led (both answers) → another leads; entering = a live change of kind into FINAL/LAST. Nothing on opening, across F28a
  L1's disagreement, after a hand-over or with sound off (plan D1–D3).
- **Motion (AC3):** `components/bid-bar.tsx` pulses the clock in its last 10 s; `phase-line.tsx`'s banner slides in;
  both `motion-safe:` only (D4).
- **One `phase.soon` per drop across remounts (AC4, backlog F28a L4):** `ReadOnce` in `room-screen.tsx`, marked per app
  (its QueryClient).
- **The demo panel (AC2):** `lib/live-demo/demo.ts` + `panel.tsx`: a `last-call` room (five phases, LAST at 0:10) and a
  "Still checking (429, 6 s)" answer; phase 1's low is the `topup` room (D5). No `packages/live` edit; the sim untouched
  (F25b's).
- **The late live join (AC5, F28a's follow-up, folded in by the PM):** `features/drop/drop-detail.tsx`: a join answered
  "may have charged" whose re-read says registered goes on as a 201 — the room with the toast (its entry from
  `GET /drops/{id}/me`), or C4 — once per Pay (D8).
- **Where the risk is:** the feedback's state memory (remounts, resubscribes, hand-overs); the late-join path's money
  line ("Entry ETB X paid" without a 201: the server's own record); audio in WebViews (untestable here).
- **Not done:** the feed rows' slide-in, a LAST phase in the simulated drop, a designed sound (follow-ups, D4/D5/D2).

## Automated gate (lean, before review) — f3d5312
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` + static export | PASS |
| `pnpm size` | PASS: `/drop/live` **281.15 kB** (+0.94 from F28a's 280.21; under 290), `/drop` 278.28 kB, `/drop/wait` 277.26 kB |
| `pnpm build:mock`, then `playwright --project=static live-room, live-demo, detail` | PASS, 124/124 |

**Final `pnpm verify` after F37** (the PM's merge order: F37's 0.13.13/0.13.14 sync first; main aa17b22 merged in at
2f5a17d, no conflict, under the lanes' lock 15:32–15:36): **PASS** in 254 s, no retry (no flaky test). miniapp 1,377 unit
tests; e2e live 36, static 696, dev 2; `/drop/live` **281.15 kB**, `/drop` 278.2 kB. F28b builds no snapshot, `you` or
summary of its own, so `maxBids` / `joinOpen` came with F37's samples; the panel's Last call still validates.

The run before it, superseded (main 31e4fe2 merged in at 1582046, under the lock 15:06–15:10):
**PASS** in 272 s, no retry needed (no flaky test). Unit: miniapp 1,377, `@drop/ui` 785, the rest green; golden CSVs in
`pnpm check`. e2e: live 36, static 696 (main's 687 + F28b's 9), dev 2. Sizes: `/drop/live` **281.25 kB** (under 290),
`/drop` 278.29 kB, `/` 278.14 kB.

## Tests proven
| Test | Broken to see it fail |
|---|---|
| useRoomFeedback › with sound off: nothing (AC1) | the sound gate removed → 1 failed |
| useRoomFeedback › opening in FINAL says nothing; entering LAST once; a kind lost and back (AC1) | buzz on opening → 3 failed |
| useRoomFeedback › led, a moment's disagreement, then another leads: still outbid (AC1) | "led" forgotten while the answers disagree → 1 failed (added after that break first stayed green) |
| useRoomFeedback › HOT, the kind lost, then FINAL: entering FINAL (AC1) | a lost kind resets the memory → 1 failed (added after that break first stayed green) |
| useRoomFeedback › a hand-over: no outbid for the last user's lead (AC1) | red before the fix |
| room-sound › before the first tap nothing; suspended plays nothing; no Web Audio, no throw | playing while suspended → 1 failed; a context before the tap → 1 failed |
| room › a remount within the minute doesn't read the same phase.soon again (AC4) | red before the fix |
| panel › Last call: five phases, LAST at 0:10, valid by the contract (AC2) | the room on phase index 3 → 1 failed |
| panel › each answer arms its scenario: Still checking is a 429 of 6 s (AC2) | 3 s → 1 failed |
| drop-detail › a live join confirmed only by the re-read: the room once, the server's entry (AC5) | red before the fix; never marked unconfirmed → 2 failed; no once guard → 1 failed; the page's fee in the toast → 1 failed (the last two added after they first stayed green) |
| drop-detail › a scheduled join confirmed only by the re-read: C4 (AC5) | red before the fix |
| useRoomFeedback › an older snapshot for a moment: entered once, by the furthest phase (review L1) | red before the fix (two buzzes) |
| room › the room's feedback through the socket: outbid pattern; Sound effects off: none (S2/Q4/L4) | `sound` forced on → 1 failed; `otherLeads` wired wrong → 1 failed |
| room › a remounted room shows the phase.soon banner outside the live region (S1/Q5) | red before the fix (no banner) |
| BidBar › the pulse: 10,000 ms yes, 10,001 and 0 no; not stale, not paused (L2/Q7/S3) | red before the fix (paused pulsed); the window to 15 s → 1 failed |
| room-sound › a refused resume: suspended, nothing plays, no unhandled rejection (Q3) | the `.catch` removed → 1 failed (after `vi.fn`'s own handling was taken out of the double) |
| panel › Last call agrees with its you; its events stay in LAST at 0:10, no phase.soon (D1, C1) | no leader override → 1 failed; events unmapped → 1 failed |
| drop-detail › Pay again while the re-read is out: one toast, the room once (M1) | red before the fix (two pushes; the first version of the test put the 201 first and stayed green) |
| drop-detail › the sheet closed while the re-read is out: no move later (Q6) | red before the fix |
| drop-detail › a refusal that charged nothing never goes on, even registered elsewhere (M3) | green from the start (the code was right; the test guards it) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `room-feedback.test.tsx` (13), `room-sound.test.ts` (4), `room.test.tsx` › the room's feedback through the socket (2) |
| 2 | PASS | `e2e/live-demo.spec.ts` › "the V2 states from the panel" (Last call `[data-phase=LAST]` + red clock; Still checking → `checking`, then `[429, 201]` on one key; `topup` → `demoLow`), `live-demo-last-call-*`, `live-demo-checking-*`; `panel.test.tsx` |
| 3 | PASS | `e2e/live-room.spec.ts` › "motion in en / am" (computed `animation-name` clock-pulse / banner-in, `none` under reduced motion); `bid-bar.test.tsx` › the pulse's edges; `checkScreen()`'s motion rule in every am state |
| 4 | PASS | `room.test.tsx` › a remount within the minute shows the banner, never read again |
| 5 | PASS | `drop-detail.test.tsx` › the live and scheduled late joins, the double Pay, the closed sheet, the refusal |
| 6 | PASS | the final `pnpm verify` after F37 (2f5a17d), below |

## Screens
`e2e/screenshots/` at 360 × 800 (not committed): `live-demo-last-call-<en|am>`, `live-demo-checking-<en|am>` (new), the room's
states unchanged at rest (`live-final-*`, `live-banner-final-*`, `live-banner-last-*`, `live-last-call-*`, `live-demo-low-*`).
design-match opened them against `V2Live.dc.html`'s views: they read correctly in both languages; D1 (the Last call room's
disagreement) is fixed.

## Review findings
Six reviewers on b73256a (spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer,
contract-keeper). No BLOCKER. Every fix has a test that fails without it (Tests proven); nobody re-reviewed them.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | MAJOR | a second Pay while the late re-read is out: two "Entry … paid" toasts and the room twice | fixed 988c93c: a new tap clears the wait; one way on per Pay |
| S1 = Q5 | spec, quality | MAJOR / MINOR | a remount hid the phase.soon banner instead of only not reading it again | fixed 988c93c: shown outside the live region on a later mount |
| D1 | design-match | MAJOR | the demo's Last call room showed the two answers disagreeing (snapshot: the user leads; `you`: not) | fixed 988c93c: Meron_19 leads, the rows his |
| C1 = L3 = Q1 | contract, live-clock, quality | MINOR | Last call's pushed events came from the four phases (back to FINAL at 0:30) | fixed 988c93c |
| M2 | money | MINOR | the late-join test didn't assert one key | fixed 988c93c |
| M3 | money | MINOR | no test for a refusal that charged nothing while the drop reads registered | test added 988c93c |
| L1 | live-clock | MINOR | "entering" by the last kind: an older snapshot for a moment buzzed twice | fixed 240b436 (the furthest phase) |
| L2 | live-clock | MINOR | the clock pulsed while paused | fixed 240b436 |
| Q7 = S3 | quality, spec | MINOR | the pulse's edges untested | tests 240b436 |
| Q2 | quality | MINOR | audio unlocked on pointerdown (not a gesture for touch on WebKit), and with sound off | fixed 240b436: click and pointerup, only with sound on |
| Q3 | quality | MINOR | the refused-resume test couldn't fail | fixed 240b436 |
| S2 = Q4 = L4 | spec, quality, live-clock | MINOR | the room's wiring of the hook untested | test 240b436 |
| D3 | design-match | MINOR | the sliding banner painted over the app bar | fixed 240b436 (`relative z-10` on the bar) |
| Q6 | quality | MINOR | an unconfirmed join could go on minutes later after the sheet closed; `/me` failing leaves Detail registered without a move | the first fixed 240b436; the second a follow-up |
| D2 | design-match | MINOR | in LAST (reset 0:10) the clock pulses the whole phase | owner ask (below) |
| D4 | design-match | MINOR | the busy button keeps full mint (board #7FE9CF), from F28a | follow-up (a `packages/ui` token) |
| S4 | spec | MINOR | the report lacked its sections; the README row | report completed; the README is the PM's |

Notes:
- The late join's toast amount is the server's `entryPaidSantim` (money's worked checks: ETB 15 against the page's ETB 10).
- `ReadOnce` is per app (its QueryClient), so after a hand-over within the minute the next user sees the banner outside the
  live region, not read: by design.
- A backgrounded WebView's resync can buzz "entering FINAL" for a phase entered minutes ago (D1 counts a reconnect's change).
- `resetSoundForTests` ships in the module (tests only); harmless.
- live-clock's pre-existing note for drop-backend: is a `sub` snapshot's seq ≥ the bid that triggered it? (`packages/live`).

## Self-review
- **Server is right:** the feedback follows the server's two answers only; the late join waits for both re-reads; the toast's
  entry is the server's record. **Money:** santim, `etb()` at render, one key per tap (tests assert it). **Clock:** the pulse
  reads the shared ticker's server-offset time; no timers. **Static export, boundaries:** unchanged; `haptics.ts` changed, not
  the barrel. **Copy:** no new user copy. **Async tests:** each waits for its data (held requests, `run()`).

## Gaps
- **Audio and vibration on devices:** jsdom and headless Chromium can't play the tone or vibrate; the calls are tested, the
  sound is not heard. iOS has no `navigator.vibrate`; WebKit's audio unlock is reasoned, not run.
- **The real backend:** B26's `kind` is still `x-implemented: false`, so on drop-backend no FINAL/LAST feedback or banner
  fires; only outbid can. `pnpm smoke` wasn't run from this lane: it needs a fresh drop (`make seed-drop` in
  drop-backend) and the PM runs that stack; the smoke has no bid step until F37's sync, and the late-join path needs a
  lost answer, which a real server won't give on demand.
- **The demo's sim:** keeps four phases (F25b owns its LAST).

## Owner asks
1. **The sound:** a generated two-note tone for now (D2); a designed sound replaces `room-sound.ts`.
2. **"Sound effects" and the placed pulse:** the switch covers outbid and the phase only; the placed bid's pulse stays on (D3).
3. **`liveRoom.hLead`** "We'll buzz you if someone bids" with sound off or on iOS: copy unchanged.
4. **The pulse in LAST** (D2 above): the whole Last call phase is under 10 s, so the clock pulses throughout. Keep, or only the
   last 5 s, or once per reset?
5. F28a's open asks: the LAST banner's wording, the short 429's "Still checking", the per-code 409 lines.

## What changed
- The room vibrates and plays a short tone when the user is outbid and when the drop enters Final or Last call, only with
  Sound effects on; never on opening, a remount, a hand-over or while the server's two answers disagree.
- The clock pulses in its last 10 s and the phase banner slides in, only with motion on; a remount shows the banner without
  reading it again.
- The mock build's demo panel has Last call and "Still checking" (phase 1's low is its topup room).
- A join whose answers were lost goes on into the room (or C4) once the server's re-read says the user is in, with the
  server's own entry in the toast.

## Deviations from the design
- The pulse scales the whole clock panel (the kit's digits take no class); the boards draw no pulse (boards.md §8).
- The busy button keeps the kit's mint (D4, F28a's D9).

## Contract requests
None.

## Follow-ups
- Detail: when `GET /drops/{id}/me` fails after a late confirm, say so (or go on without the amount); a scheduled late join
  could go to C4 on `drop.isRegistered` alone (Q6).
- A busy mint token for the bid button's busy look (D4).
- The feed rows' 150 ms slide-in (05 §4; plan D4).
- The sim's LAST phase (F25b).
- The owner's answers above (sound, the switch, hLead, the LAST pulse).
- Backlog: F13 L3 (`hush()`) is obsolete (V1's, gone with the first-bid sheet); F13 L1 (C1's double tap) and the V1 room's
  not-found link too (the lead's scope).
