# DROP frontend — project kickoff

**Repo:** `drop-frontend` · **Owner:** Bereket · **Date:** 19 Nov 2026
**Companion repo:** `drop-backend` (FastAPI) — owns `contracts/`; we sync a copy.

## 1. What we are building
- **Mini-app** (`apps/miniapp`): the 49-screen design (Amharic + English) from Claude Design — Home, Drop detail, Join (entry fee), Practice drop, Waiting room, Top-up, **Live room** (every state), Results, Prize claim, Wallet, Settings, Limits, Fairness, Help, and edge states. Runs inside the telebirr WebView as static files.
- **Admin** (`apps/admin`): products, drop scheduler with ladder guardrails, live monitor, claims call desk, reports, feature flags.

## 2. Stack decisions
| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js 16.4 App Router (latest stable); React 19.3 (latest); TypeScript strict** | Your choice; static export fits the WebView |
| Mini-app build | `output: 'export'`, `trailingSlash: true`, `images.unoptimized: true` | Flat files for telebirr/nginx; no Node server in the WebView path |
| Routing | Query params (`/drop/live?id=…`), no dynamic segments | Static export can't serve unknown `[id]` routes |
| Styling | Tailwind CSS 4.3 (latest) + design tokens as CSS variables (`packages/ui`) | Fast, consistent with the design system board |
| Data | `openapi-typescript` → `openapi-fetch` + TanStack Query (`packages/api`) | Typed from the backend contract; ~6 kB runtime |
| Live | Native WebSocket in `packages/live` (`useLiveDrop`) | Snapshot + seq-gap recovery + time sync |
| i18n | `use-intl` (no locale routing), messages in `packages/i18n` | Works with static export; `am` default |
| Tests | Vitest + Testing Library, MSW, Playwright (360×800), axe-core, size-limit | Same checks Claude Code can run |
| Components | Storybook for `packages/ui` | Visual check against design frames |
| Admin | Next.js server build, Auth via backend admin JWT, TanStack Table, react-hook-form + zod | Internal tool; server features allowed |

Monorepo: **pnpm workspaces + Turborepo**.

**Versions** (latest stable on npm, checked 19 Nov 2026): `react` / `react-dom` 19.3.1, `@types/react` / `@types/react-dom` 19.3.0, `next` 16.4.6 (peer range `react ^19`), `tailwindcss` / `@tailwindcss/postcss` / `@tailwindcss/vite` 4.3.5. F01 installs these, or a newer stable if one has shipped by then; `pnpm-lock.yaml` pins the exact versions. Later upgrades are deliberate, in their own PR.

## 3. Repository structure (target after F01)
```
drop-frontend/
├─ CLAUDE.md · KICKOFF.md · README.md · package.json · pnpm-workspace.yaml · turbo.json · .nvmrc (Node 22) · .env.example
├─ .claude/
│  ├─ skills/                          # task (/task <ID> [auto]) · contract-request · frontend-patterns
│  ├─ agents/                          # spec-verifier · quality-reviewer · money-reviewer · live-clock-reviewer · security-reviewer
│  │                                   # design-match · a11y-i18n · perf-budget · contract-keeper
│  ├─ hooks/                           # session-start · protect-files · format-file · stop-gate
│  └─ settings.json · launch.json
├─ contracts/                          # SYNCED from drop-backend — never edit by hand
│  ├─ openapi.yaml · ws-events.schema.json · golden/*.csv · VERSION · SYNC.md
├─ docs/
│  ├─ prd.md · tdd.md
│  ├─ design/
│  │  ├─ design-spec.md                # tokens, components, screens → routes, states, gaps
│  │  ├─ frames/                       # export of the Claude Design project (.dc.html per screen) — see design/README.md
│  │  └─ copy/am.json · en.json        # starter strings taken from the design
│  ├─ decisions/                       # ADR-F01 … ADR-F06
│  ├─ contract-requests/               # NNN-<slug>.md, written by /contract-request for drop-backend
│  └─ tasks/README.md (status table) · _template.md · <ID>/spec.md · plan.md · report.md
├─ apps/
│  ├─ miniapp/                         # Next.js static export → out/
│  │  ├─ app/
│  │  │  ├─ layout.tsx · page.tsx      # Home (A2) + tabs
│  │  │  ├─ welcome/page.tsx           # A1
│  │  │  ├─ drop/page.tsx              # A3 (+ A4/A4b sheets, G5) ?id=
│  │  │  ├─ drop/wait/page.tsx         # B1 ?id=
│  │  │  ├─ drop/live/page.tsx         # C1–C11, F7 ?id=
│  │  │  ├─ drop/result/page.tsx       # D1–D4 ?id=
│  │  │  ├─ practice/page.tsx          # A5a–c
│  │  │  ├─ claim/page.tsx             # E1–E3, G7 ?id=
│  │  │  ├─ wallet/page.tsx            # F1 (+ B2–B4, G4 sheets)
│  │  │  └─ settings/{page,how,fairness,limits,help}/page.tsx   # F2–F6, G6
│  │  ├─ src/features/                 # home, drop, join, topup, live, result, claim, wallet, settings, practice
│  │  ├─ src/lib/                      # session (telebirr auth → JWT), query client, analytics, error→screen map
│  │  └─ next.config.ts                # output: 'export'
│  └─ admin/                           # Next.js (server) — products, drops, live monitor, claims desk, reports, flags
├─ packages/
│  ├─ api/                             # src/schema.d.ts (generated) · client.ts (openapi-fetch + auth + Idempotency-Key) · hooks/ · problem.ts
│  ├─ core-ts/                         # clock, phases, fees, limits, phone mask, formatEtb — golden CSV tests
│  ├─ live/                            # useLiveDrop · time sync · ws types generated from ws-events.schema.json
│  ├─ ui/                              # tokens.css · tailwind preset · components + Storybook
│  ├─ practice/                        # local engine + labelled bots (no api/live imports)
│  ├─ i18n/                            # messages am/en, IntlProvider, formatters
│  ├─ telebirr/                        # JS bridge wrapper (auth code, pay, close) + browser mock
│  └─ config/                          # eslint (boundaries), tsconfig, vitest, tailwind base
└─ e2e/                                # Playwright specs, MSW handlers, screenshots per design frame
```

## 4. Commands (root package.json scripts to create in F01)
| Command | Does |
|---|---|
| `pnpm dev` | miniapp :3000 + admin :3001 with MSW mocks (or `NEXT_PUBLIC_API_MODE=live`) |
| `pnpm check` | tsc, eslint (boundaries), vitest, golden tests, i18n missing-key check |
| `pnpm verify` | check + `next build` (static export) + size-limit + Playwright e2e + axe |
| `pnpm contract:sync` | copy contracts from `../drop-backend/contracts` (or `CONTRACTS_SRC`), regenerate `packages/api` + ws types, fail if VERSION older |
| `pnpm --filter @drop/ui storybook` | component workbench for `packages/ui` (out of the gate since F20a; goes in F38) |
| `pnpm check-changed` | lint + typecheck changed files (hook) |

## 5. How to run this kickoff with Claude Code
1. Create the repo, copy this pack in, `git init`, first commit.
2. **Export the Claude Design project** into `docs/design/frames/` (see `docs/design/README.md`). Optional but strongly recommended — Claude Code can read every screen's layout and copy from those files.
3. Open Claude Code in the repo and paste:

> Read CLAUDE.md, KICKOFF.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9 and contracts/. Then run `/task F01`. Stop after the plan for my approval.

4. Order: F01 → F02 → F03 → (F04 ∥ F05) → F06 → F07 → F08 → F09 → F10 → F11 → F12. Until the backend reaches B08, everything runs on **MSW mocks generated from the contract**; switch to `live` per feature as backend tasks land.

## 6. Task backlog
| ID | Task | Design frames | Depends |
|---|---|---|---|
| F01 | Monorepo skeleton, Next apps (miniapp static export, admin), tooling, CI, contract sync + API codegen, MSW base | — | — |
| F02 | `packages/core-ts` (golden CSVs) + `packages/i18n` + `packages/telebirr` mock + session/auth flow | A1 | F01 |
| F03 | `packages/ui`: tokens + all components and states from the design-system boards, in Storybook | DesignSystem, DesignSystem2 | F01 |
| F04 | Home, Detail, Join sheets, Welcome, edge states G1/G2/G3/G5 | A1–A4b, G1–G3, G5 | F02 F03 |
| F05 | `packages/live` (socket, snapshot, seq gap, time sync, reconnect) with a fake WS server | — | F02 |
| F06 | **Live room** — all states C1–C11 + F7, spectator mode | C1–C11, F7 | F03 F05 |
| F07 | Waiting room + top-up sheet + telebirr hand-off + payment failed | B1–B4, G4 | F04 |
| F08 | Results D1–D4 + Practice drop (`packages/practice`) | D1–D4, A5a–c | F06 |
| F09 | Claim flow E1–E3 + G7 | E1–E3, G7 | F08 |
| F10 | Wallet, Settings, How it works, Fairness, Limits, Help, On a break | F1–F6, G6 | F04 |
| F11 | Admin app: products, scheduler (guardrails), live monitor, claims desk, reports, flags | — | F01 F03 |
| F12 | Hardening: perf budget on low-end Android, a11y audit, Amharic copy review, e2e of full journeys, telebirr UAT run | all | all |

## 7. Definition of done (every task)
- Every acceptance criterion → a test (unit, component or e2e) listed in `plan.md`.
- `pnpm verify` green; static export builds; size-limit passes.
- UI matches the design frame for every listed state (screenshots in `report.md`, Amharic and English).
- Reviewer panel per `/task` Phase 3c: `spec-verifier` and `quality-reviewer` always; `money-reviewer` (joins, bids, fees, wallet, limits), `live-clock-reviewer` (clock, socket, bid lock), `security-reviewer` (session, telebirr, privacy, config), `design-match` + `a11y-i18n` (UI), `perf-budget` (mini-app bundle) and `contract-keeper` (API usage) when touched. Every BLOCKER and MAJOR fixed, with a test, or rejected with a reason in `report.md`.
