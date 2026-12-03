# @drop/config

Shared tooling config for every app and package.

- `eslint.mjs` — the flat config the root `eslint.config.mjs` uses: Next.js (core web vitals +
  TypeScript) and the **architecture rules**, enforced in `pnpm check`:
  - CLAUDE.md's boundaries: apps import packages only; no app → app; no package → app; `core-ts` pure
    (no React, no network, no `Date.now()`); `practice` → `core-ts`, `ui`, `i18n` only (rule 6); no
    `next/headers`/`next/server` in the mini-app (rule 1).
  - Per-package allow-lists that go further (F01 plan, "Changed while implementing"): admin → api, core-ts,
    i18n, live, ui; api → core-ts; live → api, core-ts; ui → core-ts, i18n; i18n → core-ts; telebirr →
    nothing. A task that needs another edge adds it in `ALLOWED` with its reason.
  - No `localStorage` in any app or package (access tokens never go there) except the locale cache in
    `packages/i18n/src/provider.tsx`, the client stores' wrapper and `apps/miniapp/src/lib/api.ts`, which hands it to
    the session for the kept refresh token alone (F63, "Stay signed in"); no network I/O or data libraries in `ui` and
    `practice`.
  - Named exports only, except Next pages/layouts and config files.
- `tsconfig/base.json`, `tsconfig/library.json`, `tsconfig/nextjs.json` — strict TypeScript bases.
- `vitest.ts` — `dropVitestConfig()`: jsdom, React, Testing Library matchers (`vitest-setup.ts`).

**Built in:** F01a. `eslint.test.ts` proves each boundary rule fails where it should.
