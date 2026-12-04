---
id: F66b
title: "F66's second half: no ticket on a quick return (was F57d), tests that don't flake under load (was F67), a drop's start and status aren't static"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # split from F66 at its plan (3 Dec 2026); right after F66a
depends_on: [F66a]
frames: []
touches_money: false
touches_live: true # the live client's timers; the drop's cache on socket lifecycle events
touches_ui: false
touches_api: true # the drop query's lifetime (packages/api/src/queries)
touches_security: false
owns:
  - packages/live/src/client.ts
  - packages/live/src/*.test.ts
  - packages/api/src/queries/drops.ts
  - packages/api/src/queries.test.ts
  - apps/miniapp/src/lib/live.tsx # the drop's cache dropped on lifecycle events
  - apps/miniapp/src/lib/live-demo/** # the acceptance journey's sim clock (was F67)
  - apps/miniapp/src/features/auth/{login-screen,code-screen}.test.tsx
  - apps/miniapp/src/features/wait/wait-screen.tsx # a newer startAt or status from its read
  - e2e/acceptance*.spec.ts
  - e2e/api-calls*.spec.ts
  - apps/miniapp/src/features/claim/*.test.tsx # item 8: the claim screens wait on state, not time (flake-triager names them)
  - e2e/claim*.spec.ts # the same
  - e2e/claim.ts # the claim states' helper: the offline state's heading wait (the flake-triager, 4 Dec)
  - e2e/connection-screens.spec.ts # item 8: its :519 waits on state (the PM, 3 Dec)
  - apps/miniapp/src/features/wait/wait-room.test.tsx # L1 (the PM: fold in if small)
  - apps/miniapp/src/lib/live.test.tsx # item 9: the drop's cache on lifecycle events
  - apps/miniapp/src/lib/query-client.ts # item 9: another read's newer start or status
  - apps/miniapp/src/lib/query-client.test.ts
  - apps/miniapp/src/features/drop/drop-detail.test.tsx # item 9's Detail AC
  - packages/api/src/queries/drops.test.ts
  - apps/miniapp/src/test/live-room.tsx # one line: the harness's live store wired as the app's (dropChanged)
  - docs/tasks/F66b/**
---
# F66b — the live client's timers, the flaky tests, the drop's lifetime

Items 7–9 of `docs/tasks/F66/spec.md` (its scope, acceptance criteria and notes are this task's), with the lead's map
from F66's plan (`docs/tasks/F66a/plan.md`, "For F66b").

## Acceptance criteria
F66's AC 1 for items 7–9, each seen failing first; `pnpm verify` green; no BLOCKER or MAJOR. Reviewers: live-clock,
quality, spec, contract-keeper (the query lifetime). Added at the plan (the PM, 3 Dec 2026):
- `connection-screens.spec.ts` "conn-wait-replaced-retrying" (en/am) joins the named flaky tests: 10/10 alone and 10/10
  with `--workers=4`;
- L1: the waiting room's digits dim while the socket is stale or offline and clear when it is live again, on the fake
  server, seen failing first; the banner stays `navigator.onLine`.
- Smoke: relevant (the live client).
