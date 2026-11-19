# drop-frontend

Mini-app (telebirr, Next.js static export) and admin console for **DROP**.

- Start here: [KICKOFF.md](KICKOFF.md) · rules for Claude Code: [CLAUDE.md](CLAUDE.md)
- UI source of truth: [docs/design/design-spec.md](docs/design/design-spec.md) (+ `docs/design/frames/` once exported)
- API: [contracts/](contracts/) (synced from drop-backend)

Needs Node 22+ (`.nvmrc`) and pnpm. The repo pins pnpm 12 in `packageManager`; an older global pnpm
switches to it automatically for this folder (`.npmrc`).

```bash
cp .env.example .env.local
pnpm install
pnpm exec playwright install chromium   # once, for e2e and screenshots
pnpm dev          # mini-app http://localhost:3000 · admin http://localhost:3001
pnpm check        # typecheck, lint (boundaries), unit tests, Prettier, static-export guard
pnpm verify       # check + build + static export check + size budget + e2e + axe
pnpm screens      # every route at 360×800 in am and en → e2e/screenshots/
pnpm storybook    # packages/ui on http://localhost:6006
pnpm contract:sync           # copy ../drop-backend/contracts (or CONTRACTS_SRC) and regenerate the API + live types
pnpm contract:sync --check   # report drift against drop-backend; writes nothing
```

| Folder | What |
| --- | --- |
| `apps/miniapp` | telebirr mini-app — Next.js static export (`out/`), query-param routes |
| `apps/admin` | back office — Next.js server build, behind VPN |
| `packages/*` | `api` · `core-ts` · `live` · `ui` · `practice` · `i18n` · `telebirr` · `config` (each README says what it is and which task builds it) |
| `scripts/` | contract sync, static-export guard, nginx-like static server for e2e |
| `e2e/` | Playwright: smoke, axe, dev servers, screenshots |
