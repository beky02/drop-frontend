# F28b — plan (live room V2: feedback and the demo panel)

**Auto-approved** (chain mode, lane A, 28 Nov 2026). Split from F28 at its plan gate; F28a (the room and the send)
merged into main as cc8892b. The PM's message folds in F28a's two follow-ups (D7, D8). The lead's scope: L, ~3.25 h
with D8; no split (under the ~4 h line); backlog F28a L4 taken (AC4), F13 L3 obsolete (D6).

**Files outside the first owns** (now in the spec): `packages/ui/src/haptics.ts` (D3), `features/drop/drop-detail.tsx`
and its test (D8). `lib/live-demo/sim.ts`, `sim.test.ts` and `align.ts` are F25b's (the sim's LAST): not touched.

## Understanding
The V2 room tells the user, without them watching, when it matters: a vibration and a short sound when they are
outbid and when the drop enters its Final or Last call phase, only while Me's "Sound effects" is on. Motion follows
`prefers-reduced-motion`: the clock pulses in its last 10 s and the `phase.soon` banner slides in, and neither moves
under reduced motion; the e2e proves both sides. The mock build's demo panel gains the V2 states a tester needs to
see by hand (Last call, "Still checking your bid…", phase 1's low balance), and its spec drives them. A live join the
sheet could only confirm by its re-read now goes on into the room, as a 201 does.

## Doc conflicts and decisions
- **D1 What the feedback follows** (F28 spec, 03-flows §6 "Vibrate/sound when outbid (if sound is on), and when entering
  the final phase", 06-acceptance §4): outbid = the user led (both server answers agreed) and now someone else leads
  (V1's rule), kept while the two answers disagree (F28a L1); entering = the phase's kind changes into FINAL or LAST
  while the room is open (not on opening the room already in it, nor after a remount; an unknown kind in between, a
  resubscribe, doesn't count as leaving the last known one, so a change the reconnect brings does count). FINAL and LAST
  both (the F28 spec; 03-flows names only Final). Both only with the device prefs' `sound` on (F28's AC8: the switch
  covers vibration too). The memory belongs to the user on screen: a hand-over to another user starts it again.
- **D2 The sound**: the design has no sound asset. A short tone synthesised with Web Audio (no file, nothing in the first
  load beyond a few lines): two quick falling notes for outbid, one rising for the phase. Created on the room's first
  tap (WebViews start audio only after a gesture); when audio can't start, nothing plays and nothing throws. Owner ask:
  a designed sound later replaces it in one place (`room-sound.ts`).
- **D3 The vibration**: `haptic("outbid")` as V1; a `"phase"` pattern added to `packages/ui/src/haptics.ts` (one line;
  outside the owns, see Files). The placed bid's haptic (F06b, on the 201) stays as it is, not gated: the spec names
  outbid and the phase only.
- **D4 Motion**: the boards draw neither the pulse nor a banner animation (`docs/tasks/F28/boards.md`: "build it in the
  feature"); the kit's ClockPanel and Banner don't animate. The room uses the theme's existing `animate-clock-pulse`
  (the last 10 s, V1's `FINAL_MS`) and `animate-banner-in` (the `phase.soon` banner), both only `motion-safe:`
  (05-design-system §6: no slide-ins or pulses under reduced motion). The feed rows' 150 ms slide-in (05 §4 BidFeedRow)
  is out (a new keyframe in `packages/ui`): a follow-up.
- **D5 The demo panel's V2 states** (no `packages/live` edit, plan §3): a `last-call` room built in `lib/live-demo` from
  the `final` room (five phases with their kinds, LAST at 0:10, about 8 s left); a `checking` answer (a 429 with
  `Retry-After: 6`: past the mock's ceiling + 1 s = 4 s the button says "Still checking your bid…", then the same-key
  resend gets its 201); phase 1's low is the existing `topup` room (F28a D8), labelled for it. The simulated drop keeps
  its four phases: a LAST phase there changes its length and the journey's "you win" (out; a follow-up with F37's clock).
- **D6 `hush()`** (backlog F13 L3): gone with the first-bid sheet (F28a, O38); the feedback has no timers of its own.
  The row is obsolete (report.md tells the PM).
- **D7 The demo journey after a scheduled join** (follow-up 1): already on main (cc8892b's merge): C4 "You're in!" →
  "Go to waiting room". Nothing to do; the final verify proves it.
- **D8 A live join confirmed late** (follow-up 2): after a lost answer, the join sheet's re-read finds the user in and
  closes, but Detail stays. The fix goes where the live join's success goes into the room
  (`features/drop/drop-detail.tsx`: F27b's; lane B on F37 doesn't touch it): a join the re-read confirms takes the
  same path as a 201 — a LIVE drop's room with the join toast, a scheduled drop's C4. The lead would make it its own
  task (F27d, the toast's "Entry paid" without a 201); the PM folded it in, so `touches_money` is on and money-reviewer
  joins the panel. The toast's entry comes from the server's re-read (the drop's own state), never the tap.
- **D9 One `phase.soon` announcement per drop** (backlog F28a L4): the shown announcements (`index@at`) are kept per
  drop above the room, so a remount within the minute doesn't read the banner again.
- **Owner asks (not blocking):** what the sound is (D2: a generated tone for now); whether "Sound effects" also gates the
  placed pulse (left ungated, D3); `liveRoom.hLead`'s "We'll buzz you if someone bids" with sound off or on iOS (copy
  unchanged); F28a's open asks (the LAST banner's wording, the short 429's "Still checking", the per-code 409 lines).
- **Copy**: no new user copy (vibration and sound have none; the demo panel is English-only tooling).

## Design
- `features/live/room-feedback.ts`: `useRoomFeedback({ phaseKind, leading, otherLeads, sound })` — refs hold the last
  kind and whether the user led; on a change into FINAL/LAST or from leading to another's lead, `haptic` + `playTone`,
  only with `sound`. Read from the room: `phaseKindOf(...)` (snapshot, then REST), `isLeading(...)`, the snapshot's
  `leaderHandle`, `useDevicePrefs((s) => s.sound)`.
- `features/live/room-sound.ts`: `unlockSound()` (on the first bid tap), `playTone("outbid" | "phase")`; one
  `AudioContext` per page, lazily; every call guarded.
- `components/bid-bar.tsx`: the clock wrapped in `motion-safe:animate-clock-pulse` while `0 < remainingMs ≤ 10_000` and
  not stale; `room-screen.tsx` `RoomNotices`: the phase banner wrapped in `motion-safe:animate-banner-in`.
- `lib/live-demo/demo.ts` + `panel.tsx`: the `last-call` room and the `checking` answer; the room list shows DEMO_ROOMS
  and `last-call`; the `topup` room's label says "phase 1: demo low".

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Live | `/drop/live` | the demo panel's Last call | the panel's `last-call` room | `live-demo-last-call-en` |
| V2LiveLoading | `/drop/live` | the demo panel's Still checking | the `checking` answer, then a tap | `live-demo-checking-en` |
| V2LiveLowBal | `/drop/live` | the demo panel's phase-1 low | the `topup` room | (F28a's `live-demo-*`) |
| V2LiveFinal | `/drop/live` | the clock's last 10 s, motion on / reduced | `reachLiveState("final")` en / am | `live-final-*` |
| — | `/drop/live` | the banner, motion on / reduced | `reachLiveState("banner-final")` en / am | `live-banner-final-*` |

## Files
- `apps/miniapp/src/features/live/room-feedback.ts` + `room-feedback.test.tsx` (AC8), `room-sound.ts` (+ test),
  `room-screen.tsx` (wiring, the banner's motion), `components/bid-bar.tsx` (the pulse), `use-bid.ts` only if the
  unlock needs the tap.
- `apps/miniapp/src/lib/live-demo/{demo,panel}.ts(x)` + tests: the V2 demo states.
- `e2e/live-demo.spec.ts`: the three V2 demo states; `e2e/live-room.spec.ts`: the motion checks.
- Outside the owns: `packages/ui/src/haptics.ts` (the `"phase"` pattern, D3); `apps/miniapp/src/features/drop/drop-detail.tsx`
  (+ its test) for D8 if it stays here.
- `docs/tasks/F28b/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| AC1 (F28 AC8) | `room-feedback.test.tsx`, `room-sound.test.ts` | outbid and entering FINAL/LAST vibrate and play the tone once with `sound` on; nothing with it off, on opening, across a disagreement, or after a hand-over; the tone only after a tap unlocked audio, never a throw |
| AC2 | `e2e/live-demo.spec.ts` › "the V2 states from the panel" | `last-call` → `[data-phase="LAST"]`; `checking` → `button[data-state="checking"]`, then the 201 and one key; `topup` → `demoLow` |
| AC3 | `e2e/live-room.spec.ts` › "motion on: the last 10 s pulse and the banner slides in; reduced: neither" | en: `animation-name` clock-pulse / banner-in on the elements; am (reduced): `none`, and `checkScreen()`'s motion rule |
| AC4 | `phase-line.test.tsx` / `room.test.tsx` | a remount within the minute shows the same announcement no more |
| AC5 | `drop-detail.test.tsx` | a lost join answer, then the re-read says registered: the room once, with the join toast; scheduled: C4 |
| AC6 | `pnpm verify` | plan §4 |

## Risks
- Live: the feedback must follow the server's state only (no buzz on a tap or an optimistic change); a resubscribe or a
  `you` ahead of its `bid` (F28a L1) mustn't buzz "outbid" for the user's own bid. Covered by the feedback tests.
- Audio: autoplay rules differ by WebView; every call guarded, nothing thrown. Not verifiable in jsdom or headless
  Chromium beyond the calls (Gaps).
- Bundle: a few hundred bytes; `/drop/live` stays under 290 kB.
- Motion: the pulse scales the whole clock panel (the kit's digits take no class): 6 % for 10 s.

## Out of scope
The feed rows' slide-in (D4); a LAST phase in the simulated drop (D5); a designed sound asset (D2); F37's clock.

## Sub-tasks
None (the lead's size pending).
