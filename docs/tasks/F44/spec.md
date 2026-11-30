---
id: F44
title: "The live room on drop-backend over wss: the smoke's bids through the room, its states on the real server"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM moved it to lane B (30 Nov 2026)
depends_on: [F12e, F45, F46] # F45 edits the smoke, F46 brings 0.13.28's phase names; drop-backend B27c merged (d121b8d, no contract bump); its stack restarted with DEV_TLS=1
frames: ["V2Live"]
touches_money: true # the bid's fee and the balance after it, on the real server
touches_live: true
touches_ui: false
touches_api: true
touches_security: true # trusting the dev CA only in the smoke's config
owns:
  - e2e/live-backend.smoke.ts
  - playwright.smoke.config.ts
  - e2e/local-backend.ts # the smoke's helpers
  - docs/tasks/F44/**
  - docs/tasks/F12b/spec.md # its "the room over wss" line moves here
  - e2e/dev-ca-scope.test.ts # AC 2's grep test (plan D2)
  - e2e/smoke-dev-ca.setup.ts # the smoke's globalSetup: the only place the dev CA is trusted for Node (review Q1/SEC1)
  - README.md # § "Real-backend smoke" only: the run line (DEV_TLS=1, SMOKE_DEV_CA)
---
# F44 — The live room on drop-backend over wss

**Read first:** docs/tasks/F12e/report.md (Deviations, Gaps: the room's bids went through the API because the dev
gateway handed out `ws:`), drop-backend's B27c report (`DEV_TLS=1 make dev`, the dev CA and leaf paths it prints),
`apps/miniapp/src/features/live/room-screen.tsx`, `e2e/live-backend.smoke.ts`; memories `smoke-from-a-worktree`,
`drop-backend-dev-quirks`.

## Goal
F12e proved every journey on drop-backend except the live room's own screen: the live client takes `wss:` tickets only
(F12d SEC2, kept) and drop-backend's dev gateway gave `ws:`. B27c (merged 30 Nov 2026) serves the gateway over wss with
a dev CA. Now the room itself runs on the real server: its snapshot, the Bid button, the server's answers and the
socket's events.

## Scope
1. The smoke trusts drop-backend's dev CA for Node (`NODE_EXTRA_CA_CERTS`) and its browser context takes the gateway's
   cert (`ignoreHTTPSErrors` on that context only; never in the app or any other config). The smoke refuses to run its
   room steps against a gateway that isn't on this machine (as `e2e/local-backend.ts` does for sign-ups).
2. **The room's journey in the app:** the joined account opens `/drop/live?code=…`, sees the server's snapshot (prize,
   clock, the phase word from `kind` (0.13.28), leader block, the latest bids), taps Bid with the fee on the button, the button locks until the 201, and
   "You're leading" shows only from the server's `you`; a rival's bid (through the API) shows the outbid state and the
   new row in the feed; the drop closes on the server's clock → the result page.
3. **One connection-loss case on the real server:** the socket replaced mid-room (the browser context offline, then
   online) → "Reconnecting… your bids are safe", then the fresh snapshot with any bid made meanwhile.
4. The bids that F12e sent through the API move into the room where the room can make them; the API path stays only
   where the room can't (a rival's bid, the seed).

Out (do not build here): the room's speed budgets on the live build (speed work deferred by the owner); the app's live
client rules (`wss:` only stays); `deploy/nginx/**`; contract syncs; `apps/admin`.

## Acceptance criteria
1. The room's journey (scope 2) and the reconnect case (scope 3) pass on drop-backend with `DEV_TLS=1`, each step seen
   failing first (a wrong fee, a missing row, the banner absent), with fresh numbers.
2. The dev CA is trusted only by the smoke (a grep test, `e2e/dev-ca-scope.test.ts`: `NODE_EXTRA_CA_CERTS` only in the
   smoke's global setup `e2e/smoke-dev-ca.setup.ts`, which only the smoke's config names; `ignoreHTTPSErrors` only in
   the smoke, once, in the room's own context; no other certificate switch anywhere; plan D2).
3. Without `DEV_TLS=1` the room steps skip with that reason, never fail or fake a bid. The smoke can't read
   drop-backend's env: a `ws:` ticket, a missing dev CA file, or a gateway whose certificate fails the Node probe skips;
   a `wss:` ticket on a host that isn't this machine fails (plan D3).
4. F12b's spec no longer lists the room over wss. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock,
   money, security, quality, spec, contract-keeper.

## Notes
- Size S–M (~1.5–2 h). The run is also drop-backend's owed hand proof for B27c: the PM sends its result there.
