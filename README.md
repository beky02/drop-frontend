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
pnpm verify       # check + live build (mock-free check, size budget) + mock build + e2e + axe
pnpm screens      # every route at 360×800 in am and en (mock build) → e2e/screenshots/
pnpm --filter @drop/ui storybook   # packages/ui on http://localhost:6006 (out of the gate since F20a; goes in F38)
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

## API mode

`NEXT_PUBLIC_API_MODE=mock|live` picks where the mini-app's API calls go (`scripts/api-mode.mjs`). Unset, it is
`mock` under `pnpm dev` (`next dev`) and `live` for a build; any other value fails the build.

| Command | Mode | What you get |
| --- | --- | --- |
| `pnpm dev` | mock (unset) | the MSW worker answers every API request from the mocks (`@drop/api/mocks`) |
| `NEXT_PUBLIC_API_MODE=live pnpm dev` | live | drop-backend at `NEXT_PUBLIC_API_BASE_URL` |
| `pnpm build` | live | the production build: `out/` is cleaned, built, and checked to contain no MSW code and no `mockServiceWorker.js` |
| `pnpm build:mock` | mock | a mock build for e2e and screenshots (`pnpm screens` uses it) — never ship it |

A build fails closed: if the built code contains the mocks but the shell didn't set `NEXT_PUBLIC_API_MODE=mock`
(e.g. an `apps/miniapp/.env.local` set it — Next loads env files from `apps/miniapp/` only), the build stops.
`node scripts/api-mode.mjs check apps/miniapp --expect live` checks any `out/` before it is deployed.
`pnpm size` measures the live build only (run `pnpm build` first).

## Real-backend smoke

`pnpm smoke` runs the mini-app's live build against drop-backend running locally (F25): the app reads `/config`
across CORS and lists the drops; a new phone account signs up with the code from drop-backend's SMS sink, gets its
ETB 1,000 of demo money, logs in again and joins a drop with it. It is not part of `pnpm verify` (it needs the
backend). Each screen task from F25 on adds its own flow to `e2e/live-backend.smoke.ts` and runs it the same way.

1. Start drop-backend with this checkout's smoke origin allowed, and seed it once. The live build is served on the
   static port + 8 (`node scripts/ports.mjs static`, plus 8: `4181` in the main checkout):

   ```bash
   cd ../drop-backend && CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://127.0.0.1:4181 make dev
   ```

   ```bash
   cd ../drop-backend && make seed-drop
   ```

   `make dev` needs Docker and ports 5432, 6379, 9090 and 9091 free (or set `POSTGRES_HOST_PORT` in drop-backend's
   `.env`), and it applies drop-backend's migrations before the API starts (B27b). Run `make seed-drop` right before
   each smoke: it adds a SCHEDULED drop starting in 5 minutes (`MINUTES=…` to change it) and a LIVE drop with two seed
   bids, prints both codes, and runs `make seed` first when the database is empty.

   ```bash
   pnpm smoke
   ```

   It builds live (`pnpm build`, into `apps/miniapp/out`) and runs `playwright.smoke.config.ts`. `SMOKE_API_BASE_URL`
   (default `http://localhost:8000/v1`) and `SMOKE_SMS_SINK_URL` (default `http://127.0.0.1:9091`) point it
   elsewhere. Each run signs up a fresh number and spends ETB 10 of its demo money. Run `pnpm build:mock` again
   before the mock e2e.

The bid is skipped until B20: before it, joining closes at the start (so the seed's live drop can't be joined), and
a drop made through the admin API must start at least 30 minutes ahead. The smoke never fakes a balance, a drop or
a bid.
