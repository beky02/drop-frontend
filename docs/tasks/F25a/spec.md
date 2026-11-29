---
id: F25a
title: "Safer play hidden by /config (the join's tick and order moved to F27a)"
status: superseded # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F25]
lane: B # split from F25 at its plan gate (27 Nov 2026): F25 → F25a → F25b
backend: [B20]
owns: ["packages/api/src/mocks/areas/{join,me,config}/**", "packages/api/src/mocks/browser-support.ts and browser.ts (a config preset only)", "safer-play hiding only: features/settings/settings-screen.tsx,
  app/settings/limits/page.tsx, features/live/room-state.ts, features/join/join-sheets.tsx", e2e/config.spec.ts,
  "the e2e helpers whose states need safer play on (e2e/settings.ts, e2e/detail.ts, e2e/live-room.ts): a scenario line each",
  "docs/tasks/F25a/**"]
frames: []
touches_money: true # the join's tick and check order; LIMIT_REACHED_* never answered while safer play is off
touches_live: false
touches_ui: false # hides today's limit rows and states (design-spec §2.10)
touches_api: true
touches_security: false
---
# F25a — safer play hidden by `/config`

**Depends on:** F25 (`useConfig()`, MSW `GET /config` served from `db.config` state: node tests flip `mock.db.config.flags`; a browser page needs a preset set before boot, which F25 didn't build — see Scope)  
**Read first:** docs/tasks/F25/spec.md (the parent: its "flags.saferPlay off" and "The join" bullets), design-spec v2
§2.10, contracts `POST /drops/{dropId}/registrations`, `PUT /me/limits`, `POST /me/break`.

## Scope
The parent's two bullets, unchanged: **`flags.saferPlay` off** hides (without deleting) Settings' "My limits" row, the
`/settings/limits` page (back to `/settings`), the join sheets' daily and monthly limit lines, the live room's
near-limit, daily and monthly states; MSW then never answers LIMIT_REACHED_* or ON_BREAK, and `PUT /me/limits` and
`POST /me/break` answer 409 FLAG_OFF (for the tests of those screens, safer play is turned on in `db.config`: in node tests directly; in e2e through a
config preset in sessionStorage read at boot, like the user preset `drop.mocks.user.v2`, which this task adds).
**The join:** optional body `{acknowledgeNonRefundable: true}`; 409 ENTRY_FEE_ACK_REQUIRED until acknowledged once
(then `Me.entryFeeAcknowledged`); Appendix A4's check order, ALREADY_JOINED and replays first; live mode sends the
field only once the gate says B20 built it.

## Acceptance criteria
1. The parent's AC 3 (each hidden item hidden off, shown on; `e2e/config.spec.ts` Settings both ways, en and am).
2. **Moved to F27a (27 Nov 2026).** The parent's AC 4 (one test per step of the check order, ALREADY_JOINED first, the tick's 409 then 201,
   `entryFeeAcknowledged` after).
3. `pnpm verify` passes.

## Moved (27 Nov 2026, F27's plan gate)
The join half of this task (the optional body, ENTRY_FEE_ACK_REQUIRED, the check order, ALREADY_JOINED first, and AC 2)
moved to [F27a](../F27a/spec.md), which owns the join mock. This task keeps safer-play hiding; the PM drops
`mocks/areas/join/**`, `features/join/join-sheets.tsx` and `e2e/detail.ts` from its `owns`.

## Superseded (29 Nov 2026, F25b's plan; the PM)
Everything this task kept is on main, each part tested both ways; its `e2e/config.spec.ts` targeted Settings, which
V2 deleted (F34b), and no config preset is needed (`e2e/settings.ts` and `e2e/live-demo.spec.ts` turn safer play on).
- The join's tick and ENTRY_FEE_ACK_REQUIRED, the check order: F27a (and F31b).
- `PUT /me/limits` and `POST /me/break` 409 FLAG_OFF while safer play is off, a stored answer replaying: F34c
  (contract 0.13.23; `mocks/areas/me/handlers.test.ts`).
- The join mock answers no ON_BREAK or LIMIT_REACHED_* while it is off (`mocks/areas/join/handlers.ts`).
- Hidden while off, shown while on: Me's Play safe row (`me.test.tsx`), the join sheet's limit meter
  (`drop-detail.test.tsx`), the live room's near-limit, daily and monthly states (`room-state.test.ts`), and
  `/me/limits`, which sends back to Me (`limits-route.test.tsx`).
