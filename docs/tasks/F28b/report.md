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
