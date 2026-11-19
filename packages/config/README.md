# @drop/config

Shared tooling config for every app and package.

- `eslint.mjs` — the flat config the root `eslint.config.mjs` uses: Next.js (core web vitals +
  TypeScript) and the **boundary rules** from CLAUDE.md, enforced in `pnpm check`.
- `tsconfig/base.json`, `tsconfig/library.json`, `tsconfig/nextjs.json` — strict TypeScript bases.
- `vitest.ts` — `dropVitestConfig()`: jsdom, React, Testing Library matchers (`vitest-setup.ts`).

**Built in:** F01a. `eslint.test.ts` proves each boundary rule fails where it should.
