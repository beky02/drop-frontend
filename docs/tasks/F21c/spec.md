---
id: F21c
title: "V2 base: every V2 route, drop links in one place, the shell slots"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F21d]
lane: A
backend: [] # nothing: placeholder pages and links, on contract 0.12.1
owns: ["apps/miniapp/app/**/page.tsx (the 23 new placeholders)", "apps/miniapp/app/providers.tsx (the two slots)",
  apps/miniapp/src/shell/app-shell.tsx, apps/miniapp/src/config/config-gate.tsx, apps/miniapp/src/routes.ts,
  apps/miniapp/src/routes.test.ts, apps/miniapp/src/lib/links.ts, apps/miniapp/src/lib/links.test.ts,
  apps/miniapp/src/lib/use-drop-id.ts, apps/miniapp/src/lib/use-drop-id.test.ts,
  apps/miniapp/src/components/IdRoute.tsx, apps/miniapp/src/components/IdPlaceholder.tsx,
  "packages/i18n/src/messages/placeholder/* (the `placeholder.*` titles, a folder since F21b)",
  "e2e/routes.ts (`needsDrop`)", "e2e/smoke.spec.ts (`needsDrop` only)",
  "the one `get(\"id\")` line in each V1 screen: features/{drop/detail,result/result,claim/claim,fairness/fairness}-screen.tsx",
  "docs/tasks/F21c/**",
  apps/miniapp/app/providers-slots.test.tsx, turbo.json (routes.md as a global dependency),
  "packages/i18n/src/messages/notFound/* (the 404 link's key)",
  "apps/miniapp/app/not-found.tsx (its link's key, plan Files)", "apps/miniapp/src/lib/page-messages.ts (its placeholder comment)",
  "e2e/smoke.spec.ts (the drop placeholder branch)", "docs/tasks/F21/spec.md (F20c → F20e)"] # plan.md D5–D10
frames: [] # placeholders only; each screen's boards are its own task's
touches_money: false
touches_live: false
touches_ui: true # every route: design-match (nothing V1 changes); checkScreen() checks the placeholder titles in en and am
touches_api: false
touches_security: true # readDropRef reads the URL, dropHref writes hrefs (plan D8)
---
# F21c — routes, links, slots

**Design frames:** none (placeholders)  
**Depends on:** F21d: lane A's order is F21b → F21d → F21c, and the 23 new pages follow F21d's `<WithMessages>` rule.
Its final `pnpm verify` waits for F20e (lane B), whose `e2e/routes.spec.ts` runs every row on F20c's `checkScreen()`.  
**Read first:** CLAUDE.md rule 1, docs/v2/routes.md, docs/v2/plan.md §3–§4, `apps/miniapp/src/routes.ts`,
`apps/miniapp/app/providers.tsx`, `apps/miniapp/src/lib/drop-id.ts`, `e2e/routes.ts`, docs/tasks/F21/spec.md (the
parent). Split from F21 (the owner, 26 Nov 2026).

## Goal
Every V2 route has its page file and route row, so the lanes never add routes to the same files at once; every drop
link is built in one place; the shell and config have their slots. No user-visible change beyond the new
placeholder pages.

## Scope
- **Routes:** every route in docs/v2/routes.md that has a task gets `apps/miniapp/app/<path>/page.tsx` (23 new:
  `/login`, `/login/code`, `/signup`, `/story`, `/practice/{quiz,done,live}`, `/drop/{joining,joined,bids}`,
  `/drops`, `/winners`, `/me`, `/me/{drops,wallet,transactions,notifications,limits}`, `/claim/{called,status}`,
  `/how-it-works`, `/fairness`, `/help`) as a placeholder whose h1 is that screen's title from the handoff i18n (en
  and am; key names are the planner's call, V1's `placeholder.*` copy unchanged), and one object literal in
  `routes.ts` with its boards and task (rows for the existing V1 paths stay until their V2 task). `needsId` becomes
  `needsDrop`. Placeholders are reachable by URL; nothing from `main` reaches testers before F36 (routes.md: no real
  users yet).
- **Links, `?id=` only for now** (the owner, 26 Nov 2026): contract 0.12.1 has no drop `code`, so
  `apps/miniapp/src/lib/links.ts`'s `dropHref(path, drop, query?)` writes `?id=` and `readDropRef(searchParams)`
  returns `{ id }` (through `isDropId`) or null. `?code=` (Appendix A3's codes) comes with F23 or F25 once 0.13.0 is
  synced, in these two functions and `useDropId()`. Every V2 screen links with `dropHref`; V1 links stay as they are.
- **`useDropId()`** (`src/lib/use-drop-id.ts`, F25 owns it next): every drop page gets its drop through it, **except
  the V1 waiting room and live room** (`features/wait/wait-screen.tsx`, `features/live/live-room-screen.tsx`): they
  keep `get("id")` until F23 moves them onto `useDropId()` (F23 edits them in lane B). A `?code=` reads as "not
  available" until F25 resolves codes in that one hook.
- **Slots:** `providers.tsx` renders `<ConfigGate>` (`src/config/config-gate.tsx`, F25 owns it) around `<AppShell>`
  (`src/shell/app-shell.tsx`, F24 owns it) around the session gate's children; both pass children through for now.

Out (do not build here):
- V2 components or the shell (F24), `/config` (F25), any screen's V2 copy (its own task), removing V1 routes.
- `?code=` links and reads (F23/F25), the V1 waiting room and live room (F23).
- Changing any V1 copy or V1 rendering.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every route in docs/v2/routes.md with a task is in `routes.ts` and has a page; `routes.test.ts` keeps the two in
   step; `e2e/routes.spec.ts` (F20e's loop over every row, not edited here) opens each placeholder with
   `checkScreen()` in en and am.
2. `links.test.ts`: `?id=` written and read, garbage refused. `use-drop-id.test.ts`: `?id=` resolves, `?code=` is
   "not available" for now. `rg 'get\("id"\)' apps/miniapp/src` finds it only in `lib/links.ts` (`readDropRef`) and
   `lib/use-drop-id.ts` (none vs not available), the two places that read the URL, and in
   `features/wait/wait-screen.tsx`, `features/live/live-room-screen.tsx` and the mock-only `lib/live-demo/panel.tsx`
   (those three until F23; plan D5).
3. Every V1 area spec still passes with `checkScreen()` (no V1 screen changed).
4. `pnpm verify` passes (after F20e is merged).
5. The slots: `providers-slots.test.tsx` shows a page renders inside `<SessionGate>` › `<ConfigGate>` › `<AppShell>`;
   `providers.test.tsx` (the real slots) shows they pass the page through (plan D9).

## Notes
- Parent F21's ACs 3, 4, 5 (the `checkScreen()` part) and 7.
- F21c holds its final `pnpm verify` until F20e is merged; lane B's order is F22b → F22c → F20c → F20e (the owner,
  26 Nov 2026; F20f was later superseded by the speed-up, docs/v2/plan.md §2). The two share no file: F20c and F20e
  read `e2e/routes.ts` without editing it, and F21c leaves `e2e/routes.spec.ts` to F20e.
