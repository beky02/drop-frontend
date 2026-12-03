---
id: F64
title: "Sync 0.13.35 (drop-backend B31): the bell without an interval; public reads without the token so the server can share them; 'joined' from /me/drops"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F57b, before F57c (the PM, 3 Dec 2026)
depends_on: [F57b]
backend: [B31]
frames: []
touches_money: false # no money number changes source; result's refunds keep the token
touches_live: true # never a clock offset from a shared read; the bell's rule
touches_ui: false
touches_api: true
touches_security: true # which requests carry the token
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/client.ts # a way to send a read without the token
  - packages/api/src/queries/** # the token-less public reads; the bell's policy
  - apps/miniapp/src/shell/use-shell-data.ts # the bell: no interval
  - apps/miniapp/src/features/{home,drops,drop,winners,result,bid-log,my-drops,help}/** # "joined" from /me/drops or /drops/{id}/me
  - docs/contract-requests/024-bell-on-return-and-shared-public-reads.md # → synced
  - e2e/api-calls*.spec.ts
  - e2e/live-backend.smoke.ts # a step: a token-less list read is shared (two reads, one server answer), if the smoke can see it
  - docs/tasks/F64/**
---
# F64 — Sync 0.13.35: the bell without an interval, public reads without the token

**Read first:** drop-backend's CHANGELOG 0.13.35 (B31, merged 589980a: doc comments only, plus WS `registered`'s
description); our contract request 024 and its "Answered" section; F57/F57b's reports (the bell's policy,
`meBellRefetch`; the call budget); `docs/tasks/F57/api-policy.md`.

## Goal
The owner's cost stance (3 Dec 2026: "don't overload our backend… be very brave"). drop-backend's B31 changed the
contract as we asked:
- the bell's unread count is read on return and after the user's own actions, never on an interval. That removes the
  one steady load that grows with users online.
- The anonymous answers of the drop lists, Detail, by-code, `/winners` and a result are shared:
  `public, max-age=0, s-maxage=N` (5 / 5 / 5 / 10 / 30 s), and a per-process copy with one database read per key per
  window.
- **The saving comes only from reads sent without the token.**

Signed-in players send their token on every read today, so without this task B31 saves nothing for them. (F60,
sign in first, was superseded on 3 Dec 2026: signed-out visitors browse too, which makes the shared reads matter more.)

## Scope
1. `pnpm contract:sync` to 0.13.35. Request 024 → `synced`.
2. **The bell:** no `refetchInterval`. `GET /me` (for `unreadNotifications`) is read on a return under the app's return
   rule (30 s away) and after the user's own actions (mark read, a join, a bid's outcome, a claim), as the contract now
   says. Nothing polls on the tab pages.
3. **Token-less public reads:** the drop lists (`GET /drops?status=`), `GET /drops/{dropId}`,
   `GET /drops/by-code/{code}`, `GET /winners` (with `q`/`cursor`) and a result's `GET /drops/{dropId}/result` go
   without `Authorization`.
   - The result keeps the token **only** where the screen needs `mine` or `refundedSantim` (a player's own outcome; a
     cancel's refund).
   - Their cache keys stay public (not user-scoped), so a sign-in or a hand-over doesn't drop them.
4. **"Joined" from the user's own reads:** `isRegistered` is no longer read from the public answers. Cards, Detail's bar
   and the bid log take it from `GET /me/drops` (active), or `GET /drops/{dropId}/me` on a drop's own screens, as today.
   A drop the user joins shows as joined at once (the join's answer, as F57c makes it).
5. **Never a clock from a shared answer:** no `X-Server-Time` taken from a token-less read (it may be up to N s old).
   The live room counts `deadlineAt` down from the socket's offset, as today. The plan lists every `X-Server-Time`
   reader (`login-state.ts`, `handle-sheet.tsx`, My drops' `readAtServerMs`, Home's Your drops) and confirms none reads
   a shared answer.
6. A phone mask or a delivery photo is never in a shared answer (drop-backend's rule): no "within N seconds" copy.

Out:
- A CDN in front of Render (drop-backend's and the owner's; staging answers `cf-cache-status: DYNAMIC`).
- F57c's join (lane B, after this task).

## Acceptance criteria
1. 0.13.35 synced; `pnpm contract:sync --check` clean.
2. Tests, each seen failing first:
   - no request to the five public reads carries `Authorization` except the result's when `mine`/`refundedSantim` is
     needed;
   - the bell has no interval, and a mark-read refreshes it;
   - Home's card and Detail's bar show "joined" from `/me/drops`;
   - no clock offset is taken from a token-less answer.
3. The call budget: the tab pages make no request in 2 minutes idle while visible.
4. The real-backend smoke passes (DROP_PORT_BASE=4173, under smoke.lock; drop-backend's local main must include B31).
5. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, security, live-clock, quality, spec.

## Notes
- Size M (~2 h).
- Staging serves B31 once the owner redeploys drop-backend's API. Until then the token-less reads just aren't shared
  yet, which is harmless.
