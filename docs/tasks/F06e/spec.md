---
id: F06e
title: "Follow-up to F06b: an in-page demo panel for the live room in pnpm dev (mock mode)"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F06b]
frames: [] # dev tooling: no design frame
touches_money: false # true → money-reviewer (it only sets up mock answers; the bid code is unchanged)
touches_live: true # true → live-clock-reviewer (drives the fake live server)
touches_ui: false # true → design-match + a11y-i18n (never shown in a live build)
touches_api: true # true → contract-keeper (mock scenarios and the fake server's control op)
touches_security: true # true → security-reviewer (a dev-only control surface; must never reach a live build)
---
# F06e — Live room demo panel in pnpm dev

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** none (dev tooling)  
**Depends on:** F06b  
**Read first:** CLAUDE.md, `e2e/live-demo.ts`, `e2e/fake-live-server.ts`, `apps/miniapp/src/lib/mocks.ts` and
`api.ts` (how mock mode is loaded), `packages/api/src/mocks/browser.ts` (`window.__dropMocks`), `scripts/api-mode.mjs`
(the mock-free live build check), `docs/tasks/F06b/report.md`

## Goal
Trying the live room by hand in `pnpm dev` needs no terminal or console: a small "Demo" panel on `/drop/live` (mock
mode only) puts the room into any state, pushes live events, and sets the next bid's answer, with the mock server kept
in step with the room.

## Scope
- A floating "Demo" button on `/drop/live` in mock mode that opens a panel:
  - **Room state:** the `e2e/live-demo.ts` rooms (leading, not-yet, outbid, free-bid, final, ended, topup, topup-final,
    all-used, daily, monthly, near-limit, spectator, paused). Choosing one also resets and aligns the browser mock
    (bids used, free bids, leader, the next seq), so a bid works without a reload.
  - **Events:** someone bids, accepted / accepted-first, phase soon, silence (C10), closed, cancelled.
  - **Next bid's answer:** placed (default), every bid 409 code, no answer (NETWORK twice), lost answer, slow (429
    with Retry-After 3 s).
- The room states and events live in one module shared by the panel and `e2e/live-demo.ts` (the CLI keeps working).
- The fake live server accepts `/control` from `http://localhost:*` / `127.0.0.1:*` pages only (CORS, dev tooling).
- Never in a live build: loaded with `import()` from the mock-mode path only, like `src/lib/mocks.ts`; the build's
  mock-free check (`scripts/api-mode.mjs`) still passes and `size-limit` is unchanged for the live build.
- English-only labels are acceptable (dev tooling, not user copy) — say so in the plan.

Out (do not build here):
- Any change to the bid, the room or their copy.
- A panel on other screens (home, detail, waiting room).

## Acceptance criteria
1. In `pnpm dev`, every room state, event and next-bid answer above can be set from the panel, and a bid after
   choosing a state is answered as chosen (Playwright on the dev server or the mock build).
2. The live build contains no panel code (the mock-free check passes; the panel's marker isn't in `out/`).
3. `pnpm exec jiti e2e/live-demo.ts <state>` still works, from the same definitions.
4. The panel never covers the bid button at 360 × 800 when collapsed (screenshot).

## Notes
Asked for by the user on 23 Nov 2026 after testing F06b by hand ("include it on npm run dev"), choosing the in-page
panel over URL presets.
