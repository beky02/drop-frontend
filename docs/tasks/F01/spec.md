---
id: F01
title: "Monorepo skeleton, apps, tooling, CI, contract sync"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: []
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F01 — Monorepo skeleton, apps, tooling, CI, contract sync

**Design frames:** —  
**Depends on:** —  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- pnpm workspaces + Turborepo; Node 22; folder layout exactly as KICKOFF §3 (stub packages with index.ts + README).
- `apps/miniapp`: Next.js App Router, React 19, TS strict, Tailwind v4, `next.config.ts` with `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`; a page per route in KICKOFF §3 rendering a placeholder; root layout with fonts (Inter + Noto Sans Ethiopic via `next/font/google`, subset), `IntlProvider`, `QueryClientProvider`.
- `apps/admin`: Next.js (server build) skeleton with login placeholder.
- Versions (KICKOFF §2): `react` + `react-dom` ^19.3.1, `@types/react` + `@types/react-dom` ^19.3.0, `next` ^16.4.6 in both apps; `tailwindcss` + `@tailwindcss/postcss` ^4.3.5 for the apps (PostCSS plugin, CSS-first config: `@import "tailwindcss"` and the `packages/ui` `@theme`, no `tailwind.config.js`) and `@tailwindcss/vite` ^4.3.5 for Storybook. Use the latest stable if newer when F01 runs, and record what was installed in `report.md`. One version of each across the workspace.
- `packages/config`: eslint flat config incl. boundaries rules from CLAUDE.md, tsconfig bases, vitest preset.
- `pnpm contract:sync` script (`scripts/sync-contracts.mjs`): copies from `CONTRACTS_SRC` (default `../drop-backend/contracts`), writes `contracts/VERSION` from `info.version`, runs `openapi-typescript contracts/openapi.yaml -o packages/api/src/schema.d.ts` and `json-schema-to-typescript` for `packages/live/src/ws-types.ts`. Fails if the new VERSION is lower.
- `packages/api`: `createApiClient({ baseUrl, getToken })` with openapi-fetch, auth middleware, `Idempotency-Key` helper, `toProblem()` mapping problem+json to a typed error with `code`.
- MSW: handlers generated or hand-written from the contract for every endpoint used by F02–F10, with fixtures matching the design sample data (Galaxy A17, LG 55" TV, balance ETB 85, 2 free bids, Selam_42…). `NEXT_PUBLIC_API_MODE=mock|live`.
- Scripts: `dev`, `check`, `check-changed`, `verify`, `storybook`, `contract:sync`; size-limit config (miniapp first load < 300 KB gz); Playwright config (360×800, Pixel 5 UA); GitHub Actions running `check` on push and `verify` on PR.
- Scripts the `/task` workflow relies on (`.claude/skills/task/SKILL.md`): `pnpm screens [--grep <frame>]`, a Playwright run of `e2e/screens.spec.ts` that saves every frame/state at 360×800 in am and en to `e2e/screenshots/<frame>-<state>-<am|en>.png` (git-ignored); `pnpm size`, size-limit on its own; `pnpm contract:sync --check`, which exits non-zero if `contracts/` differs from `CONTRACTS_SRC` without copying anything. Prettier at the workspace root (the format-on-write hook uses it) with a `format` script.
- `.gitignore`: `node_modules`, `.next`, `out`, `.turbo`, `.env*` except `.env.example`, `test-results`, `playwright-report`, `e2e/screenshots`, `storybook-static`, `.DS_Store`, `.claude/settings.local.json`.
- `docs/` already present; keep `contracts/` as delivered.

## Acceptance criteria
1. `pnpm dev` serves miniapp on :3000 and admin on :3001.
2. `pnpm --filter miniapp build` produces `apps/miniapp/out/` with one HTML per route and **no** server-only features (build fails if someone adds one — prove with a temporary Server Action).
3. `pnpm contract:sync` regenerates `schema.d.ts`; changing a field in the contract breaks typecheck where used (prove with a temp usage).
4. Importing `packages/api` from `packages/practice` fails lint.
5. `pnpm verify` green on a fresh clone.

## Notes
- 19 Nov 2026: split into [F01a](../F01a/spec.md) (workspace, apps and gates) and [F01b](../F01b/spec.md)
  (contract sync, API client and MSW) — see `plan.md`, Sub-tasks. F01 is done when both are.
- 19 Nov 2026: F01b split again at its plan gate: [F01c](../F01c/spec.md) takes the MSW mocks and API mode.
  F01 is done when F01a, F01b and F01c are.
- 20 Nov 2026: F01c split again at its plan gate: [F01d](../F01d/spec.md) takes the API mode and the
  mock-free live build. F01 is done when F01a–F01d are.
- 20 Nov 2026: done — F01a, F01b, F01c and F01d are all verified (each one's `report.md`).
