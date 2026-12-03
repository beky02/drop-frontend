---
id: F66a
title: "F66's first half: the QA fixes (log out, the double-tapped join, the claim's own number, the ETB 0 chip, the waiting room offline) and F60's kept pieces (the gate's fail-closed paths)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # split from F66 at its plan (3 Dec 2026): F66 measured 6–7 h, past its own ~6 h split line
depends_on: [F63]
frames: ["V2Auth", "V2Join", "V2Waiting", "E1Confirm", "E3Status", "V2MyDrops"]
touches_money: true # the join's double tap; the refund chip's wording
touches_live: true # the waiting room's offline state
touches_ui: true
touches_api: false
touches_security: true # the gate's fail-closed paths and `next`; rule 9 (the user's own number)
owns:
  - apps/miniapp/src/features/me/**
  - apps/miniapp/src/lib/session-gate.tsx
  - apps/miniapp/src/lib/sign-in-pages.ts # new: the sign-in pages shared by the gate and back.tsx
  - apps/miniapp/src/lib/back.tsx
  - apps/miniapp/src/lib/{session-gate,back}.test.tsx
  - apps/miniapp/src/features/drop/** # the join's double tap (drop-detail.tsx and its tests)
  - apps/miniapp/src/features/join/joined-screen.tsx # You're in's hand-over ignores a touch as it appears (the double tap's second, where Pay was); lane B's F57c also lists this file
  - apps/miniapp/src/features/join/joined-screen.test.tsx
  - apps/miniapp/src/features/claim/**
  - packages/ui/src/states/States.tsx # G7's guard admits the own form's seven digits (the PM, D3)
  - packages/ui/src/states/States.test.tsx
  - apps/miniapp/src/features/my-drops/**
  - apps/miniapp/src/features/wait/** # the offline sign (a new component and a few render lines; lane B's F57c also edits wait-screen.tsx)
  - apps/miniapp/src/features/{bid-log,result}/*.test.tsx
  - e2e/{auth,claim,my-drops,wait-room,detail,back}*.spec.ts
  - e2e/{claim,wait-room,detail,my-drops}.ts # my-drops: the ETB 0 cancel's state (review D3)
  - e2e/live-demo.spec.ts # its journey waits out You're in's tap latch before Go to waiting room (the final verify)
  - e2e/live-backend.smoke.ts # the liveTicket helper
  - docs/tasks/F66a/**
  - packages/i18n/src/messages/myDrops/** # the approved "Cancelled" (home.cancelled) copied in for the chip, as the page's money lines are
---
# F66a — the QA fixes and the gate's fail-closed paths

Items 1–6 of `docs/tasks/F66/spec.md` (its scope, acceptance criteria and notes are this task's): log out without
`next`; a double-tapped join behaving as one tap; the claim's own number (E1 grouped, Confirm reachable with the keyboard,
E3 the own-screen format); "refunded" only above ETB 0; the waiting room's offline sign; and F60's kept pieces (the gate
failing closed on encoded and dot segments, the route table test, the `next` cases, `SIGN_IN_PAGES` shared, the
non-player bid-log and result tests, the smoke's `liveTicket`).

## Acceptance criteria
F66's AC 1 for items 1–6, each seen failing first; `checkScreen()` on the changed screens in en and am; `pnpm verify`
green; the smoke passes; no BLOCKER or MAJOR. Reviewers: money, live-clock, security, quality, spec, design-match.
