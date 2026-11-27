---
id: F24b
title: "V2 app shell, zustand stores, e2e/shell.spec.ts"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F24a]
lane: A
backend: []
owns:
  - apps/miniapp/src/shell/**
  - apps/miniapp/src/state/**
  - apps/miniapp/package.json # adds zustand
  - pnpm-lock.yaml
  - e2e/shell.spec.ts
  - e2e/check-screen.ts # the owner's answer 5: best-practice axe rules for V2 routes and the shell only
  - e2e/check-screen.spec.ts # pins the rule set
  - e2e/settings.ts # its nav measurement once V1 Settings drops the BottomNav
  - e2e/home.spec.ts # screenshots that change
  - "apps/miniapp/src/features/home/home-screen.tsx (its BottomNav only)"
  - "apps/miniapp/src/features/settings/settings-screen.tsx (its BottomNav only)"
  - "docs/tasks/F24b/**"
  - "apps/miniapp/src/features/home/home-screen.tsx (its balance chip too: the AppHeader's chip replaces it, plan D5)"
  - "apps/miniapp/src/features/{home,settings}/*.test.tsx (what they assert of the nav or chip)"
  - "apps/miniapp/src/components/RoutePlaceholder.tsx (no second h1 under a shell title, plan D4)"
  - "packages/config/eslint.mjs (the storage wrapper's localStorage exception, ADR-F11, plan D7)"
  - "packages/config/eslint.test.ts (pins that exception, plan D7)"
  - "packages/ui/src/kit/bottom-nav/** (design-match D2/D3: the PM, 27 Nov 2026 — F24a is merged and no one else touches it)"
  - "packages/ui/src/kit/icons.tsx (the boards' drop glyph, DropIcon, for D3)"
  - e2e/home.ts # if a Home state's check needs the shell
frames: ["V2Home", "V2Drops", "V2Winners", "V2Me"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: true # the device-prefs storage
---
# F24b — the V2 shell, stores and shell checks

**Split from F24** (the owner's speed-up, 26 Nov 2026: "kit first, then shell"). Builds on F24a's `@drop/ui/kit`.
**Read first:** docs/tasks/F24/spec.md (Scope: the shell, zustand, moved checks), docs/tasks/F24/plan.md (F24b),
docs/tasks/F24a/report.md, ADR-F11.

## Scope
- The shell in `src/shell/app-shell.tsx` (F21c's slot): AppHeader + BottomNav on `/`, `/drops`, `/winners`, `/me`;
  none elsewhere. Bell count from `Me.unreadNotifications` only if the synced contract has it (0.13.x, F23); otherwise
  no count until F26/F32. Balance from the wallet query; signed out, the logo alone. V1 Home and Settings stop
  rendering their own BottomNav (and `/` decides whether V1 Home's own top bar yields to the AppHeader until F26).
- zustand v5: `src/state/toasts.ts`, `src/state/device-prefs.ts` over `src/state/storage.ts` (ADR-F11).
- The owner's answers 5 (axe best-practice rules on V2 routes and the shell only; V1 exempt until F36) and 6
  (`e2e/shell.spec.ts`: fixed slots, `aria-current`, F20f dropped).

## Acceptance criteria
F24's ACs 7, 8 and 10's shell part (zustand's share ≈ 1 KB, no route over 290 KB).
