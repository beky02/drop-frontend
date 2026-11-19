# drop-frontend

Mini-app (telebirr, Next.js static export) and admin console for **DROP**.

- Start here: [KICKOFF.md](KICKOFF.md) · rules for Claude Code: [CLAUDE.md](CLAUDE.md)
- UI source of truth: [docs/design/design-spec.md](docs/design/design-spec.md) (+ `docs/design/frames/` once exported)
- API: [contracts/](contracts/) (synced from drop-backend)

```bash
cp .env.example .env.local
pnpm i && pnpm dev     # after F01 (MSW mocks by default)
pnpm verify
```
