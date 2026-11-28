---
id: F29a
title: "Result (G4)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F24, F25, F27]
lane: A # split from F29 at its plan gate (28 Nov 2026); the PM moved F29 to lane A
backend: [B19, B21, B25]
owns:
  - apps/miniapp/app/drop/result/page.tsx
  - apps/miniapp/src/features/result/**
  - apps/miniapp/src/routes.ts # the `/drop/result` row only
  - apps/miniapp/src/lib/page-messages.ts # the `/drop/result` row only
  - packages/i18n/src/messages/result/*
  - packages/i18n/src/messages/resultStates/*
  - packages/api/src/queries/bids.ts # the bid log's `order=desc&limit=3` read only
  - packages/api/src/mocks/areas/drops/** # the result states' fixtures (F25b's area, not in flight)
  - e2e/result.ts # V1 helpers: deleted or rewritten for the V2 states
  - e2e/result.spec.ts
  - e2e/live-backend.smoke.ts # the result step on drop-backend
  - e2e/live-demo.spec.ts # the demo journey's way home: the V2 result's Back goes to My drops (F28b's spec; no other edit)
  - packages/ui/src/v1-files.txt # the deleted V1 files' lines only
  - e2e/v1-exempt.ts # the V1 result's rows only
  - docs/tasks/F29a/**
frames: ["V2Result", "D1Won", "D3Cancelled", "D4NoWinner"]
touches_money: true # "Won for", you spent, "Extra to pay ETB 0", the refund lines, no refund on no winner
touches_live: true # the pending result refetched until decided; a running drop's paused line
touches_ui: true
touches_api: true # DropResult's 0.13.x fields, the bid log `order=desc&limit=3`
touches_security: false # the winner's mask only from `winnerPhoneMask` through the kit's MaskedPhone
---
# F29a — Result (G4)

**Split from F29** (28 Nov 2026, at F29's plan gate: the lead's L, ~5–6 h). F29's spec is the source; this one takes
the result. F29b takes the waiting room.

**Design frames:** V2Result (G4 lost), D1Won, D3Cancelled, D4NoWinner (V1-era boards: the V2 kit's look applies)  
**Read first:** F29's spec; CLAUDE.md (rules 2, 3, 9); docs/design/design-spec.md §2; docs/handoff/04-screens.md G4;
contract `GET /drops/by-code/{code}`, `GET /drops/{id}/result`, `GET /drops/{id}/bids`, `GET /wallet`

## Scope
F29's **G4 Result** section, all of it, with the owner's answers (28 Nov 2026):
- **POSTPONED results** (still produced until B25): the cancelled-style view with the existing `result.refunded`
  ("{amount} is back in your balance"), no reason sentence.
- **FORFEITED:** the won or lost view **without** the explanation line until the owner approves its wording (report).
- **The paused line** on the Pending view: the existing `live.pausedStatus`.
- **Your result** without the last bid's time (`MyDropState.bids` is B23b): the existing `resultStates.lostSummary`.
- **Copy link only**: the Share button comes with F31's sheet.
- The Won view's link: AWARDED → "Claim my prize"; FULFILLED or FORFEITED → the claim status.
- "How it was won": only the winning beat when the bid log's read fails or returns fewer rows (`order=desc` is built on
  0.13.14).
- `/drop/result?code=` through `useDropId()`. Delete `result-screen.tsx`, `result.test.tsx` and V1's e2e helper.

Out: the waiting room (F29b); the share sheet and the bid log (F31); claim screens (F32).

## Acceptance criteria
F29's 6, 7, 8 and 9, and 10's result half:
1. `e2e/result.spec.ts` runs `checkScreen()` at 360×800 in en and am for: lost, lost with the winner's mask, won to claim,
   won claimed, won FORFEITED, lost FORFEITED, cancelled, postponed (refunded), no winner, pending, paused, loading,
   error, offline.
2. `result-view.test.ts`: won only from `mine.won`; NO_WINNER carries no refund; FORFEITED; POSTPONED → the cancelled
   view with its refund.
3. `how-it-was-won.test.tsx`: the beats and the seconds from `closedAt − winningBid.acceptedAt`; only the winning beat
   when the log read fails or returns fewer rows.
4. "Problem with this drop?" puts the drop's code on the clipboard, then opens `/help` (`result-support.test.tsx`).
5. `rg` finds no V1 result screen; `pnpm size` for `/drop/result` under 290 KB.
6. The gate (docs/v2/plan.md §4).
