---
id: F20e
title: "One e2e spec per area, every state ending in checkScreen()"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20c]
lane: B # F22 → F20c → F20e → F20f → F23
backend: [] # nothing: e2e only
owns: ["e2e/a11y.spec.ts, e2e/screens.spec.ts (deleted, folded into the area specs)",
  "e2e/{home,detail,topup,result,claim,settings,fairness,routes}.spec.ts (new)",
  "e2e/{welcome,session,live-room,wait-room,live-demo}.spec.ts (each state test ends in checkScreen())",
  "e2e/{home,detail,topup,result,claim,settings,fairness,welcome,live-room,wait-room}.ts (state helpers, where a state moves; F20b D1's wait)",
  "e2e/v1-exempt.ts and its pin in e2e/check-screen.spec.ts (rows only, each in report.md)",
  "e2e/check-screen.ts (the V1 matching only, when a row needs a rule v1-exempt.ts can't yet express)"]
frames: []
touches_money: false
touches_live: false
touches_ui: false # no screen changes: the specs only read the screens (a11y-i18n is on the panel all the same)
touches_api: false
touches_security: false
---
# F20e — One e2e spec per area, every state ending in `checkScreen()`

**Design frames:** none (no screen changes)  
**Depends on:** F20c (`checkScreen()`, `e2e/fixtures.ts`, `e2e/v1-exempt.ts`)  
**Size:** M (~1.5–2 h; split from F20c by the owner, 26 Nov 2026)  
**Review panel:** spec-verifier, quality-reviewer and a11y-i18n.  
**Read first:** CLAUDE.md rules 8–10, docs/v2/plan.md §4–§5, docs/tasks/F20c/spec.md and report.md (the rules, the V1
list, `screenUse`), `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`, `e2e/routes.ts`, BACKLOG's F20b D1 row
(`home-demo-collapsed`).

## Goal
Every screen state the e2e reaches today is checked by `checkScreen()` in en and am, from one spec per area, so a later
V2 task adds or rebuilds an area's states in its own file and gets every rule with them.

## Scope
- **One spec per area:** today's `a11y.spec.ts` and `screens.spec.ts` loops fold into `e2e/<area>.spec.ts` (home,
  detail, topup, result, claim, settings, fairness, routes, plus the existing welcome, session, live-room, wait-room,
  live-demo), each state test ending in `checkScreen()` in en and am, the am ones under `test.use(screenUse("am"))`.
  The drop detail's area spec is `e2e/detail.spec.ts` (F27 keeps that name). `routes.spec.ts` loops over every row of
  `ROUTES`, so F21's new placeholders join with no edit. `a11y.spec.ts` and `screens.spec.ts` go. F20a's glob picks the
  new files up with no config edit. Screenshot names stay as they are (`<area>-<state>-<locale>.png`).
- **F20b D1:** `home-demo-collapsed` waits for the product images and the balance chip before `checkScreen()`.
- **V1 violations the rules find** go into `e2e/v1-exempt.ts` (the owner, 26 Nov 2026: V1 is exempt through the pinned
  list, V2 gets every rule), each with its reason, pinned in `check-screen.spec.ts` and listed in report.md. A rule
  `v1-exempt.ts` can't yet express is added there (and to `checkScreen()`'s matching) in the smallest change.
- **Two states F20c's sweep found** (F20c plan D3): the claim's "we call you" state shows the user's own number, so its
  test passes `ownPhone` (E1/E2 only, CLAUDE.md rule 9); D1's confetti never renders under reduced motion, so
  `result-celebration` runs in en only, or its am test asserts no confetti (its reach helper waits for it today).
- **`e2e/routes.ts` is read, not edited** (F21's); messages only through its exports.

Out (do not build here):
- The real-browser checks from the deleted `stories.spec.ts` (Sheet focus, chips, Tabs, BottomNav, motion on/off), the
  e2e typecheck and the `LOCAL_LIVE_*` import ban (F20f).
- Migrating a V1 screen test beyond adding `checkScreen()` (V1 tests are deleted with their screens, plan §4).
- Any screen, copy or token change; the Playwright config and root scripts.
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every route-state that `a11y.spec.ts` and `screens.spec.ts` covered runs `checkScreen()` in en and am and writes its
   PNG (state count before = after, listed in report.md).
2. `home-demo-collapsed` passes three runs in a row (`--repeat-each=3`) with the images and the balance loaded.
3. Every `v1-exempt.ts` row added here is in report.md with the screen that needs it and its reason.
4. `pnpm verify` passes (under the plan §2 lock); size-limit unchanged.

## Notes
- Parent F20c's AC2 and AC5 (the owner, 26 Nov 2026).
- F21c (lane A) holds its final `pnpm verify` until F20e is merged: its placeholders run through `routes.spec.ts`.
- F23, F26–F29 then own the area specs named here as they rebuild those screens.
