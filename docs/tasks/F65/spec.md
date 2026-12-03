---
id: F65
title: "Keep F60's independent pieces: the gate fails closed on encoded and dot segments, a route table test, more `next` cases, the smoke's ticket helper"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F63 (the PM, 3 Dec 2026)
depends_on: [F63] # the lane's order only (both touch lib/session-gate.tsx)
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: true # the gate's path parsing; `next`
owns:
  - apps/miniapp/src/lib/session-gate.tsx
  - apps/miniapp/src/lib/session-gate.test.tsx
  - apps/miniapp/src/lib/back.tsx # SIGN_IN_PAGES shared, if it simplifies
  - apps/miniapp/src/lib/back.test.tsx
  - apps/miniapp/src/features/{bid-log,result}/*.test.tsx # the non-player tests
  - e2e/live-backend.smoke.ts # the liveTicket helper (waits out the 429)
  - docs/tasks/F65/**
---
# F65 — Keep F60's independent pieces

**Read first:** F60's report (superseded on 3 Dec 2026; "worth keeping") on `task/F60-sign-in-first` at b8d5bbd5
(unmerged, kept); `lib/session-gate.tsx` on main (`isProtected`, `PROTECTED`, `PROTECTED_TREES`, `normalise`).

## Goal
F60 (sign in first) was reversed by the owner on 3 Dec 2026: people explore before signing in. Its branch also built a
few small pieces that have nothing to do with sign-in-first. Take only those, rebuilt on main's gate, which protects
`/me/**`, `/claim/**`, the waiting room, joining, You're in and the live room.

## Scope
1. **Fail closed on encoded and dot segments:**
   - today `/practice/..%2Fme/` reaches `/me` once a server decodes it (nginx), past the gate's check;
   - normalise percent-encoded and dot segments before `isProtected`, and treat anything ambiguous as protected;
   - the data was never exposed (reads need a token), but the gate should be right on its own.
2. **A table test over every route in `ROUTES`:** each one is open or protected as the gate's lists say. A new route has
   to be placed on purpose.
3. **More `next` cases** in `isInAppPath`'s tests: other hosts, `//`, schemes, an encoded newline (F60's extras).
4. Share `SIGN_IN_PAGES` with `lib/back.tsx` if that removes a duplicate.
5. **Tests:** a non-player's result and bid log of a finished drop render signed out (F60's extras; both stay public, the
   design's O5).
6. **The smoke's `liveTicket` helper,** which waits out drop-backend's 30-a-minute ticket limit (429) instead of failing.

Out:
- Anything from F60 about sign-in-first: the allow-list, Welcome on a cold start, the first-paint script.

## Acceptance criteria
1. Tests, each seen failing first: `/practice/..%2Fme/`, `/practice/%2e%2e/me/` and the like are protected; the route
   table test covers every route; the new `next` cases go Home.
2. `pnpm verify` green; the smoke passes; no BLOCKER or MAJOR open. Reviewers: security, quality, spec.

## Notes
- Size S (~45 min). Cherry-pick or rebuild from F60's branch; the plan says which and why.
