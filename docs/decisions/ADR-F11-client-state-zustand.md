# Client-owned state lives in zustand stores; server data never does

**Status:** accepted · 25 Nov 2026 (the owner: "we should also choose base state management for us maybe zustand")

## Decision
V2 adds client-only state: toasts, device preferences (sound, hide balance) and UI memory (the Drops filter, the
Home checklist fold). It lives in **zustand** (v5, about 1 KB gzipped), one small store per concern, read through
selectors. Everything else keeps its owner:

| State | Owner | Why |
|---|---|---|
| Anything the server answers: Me, wallet, drops, results, `/config`, preferences | TanStack Query (`packages/api` queries) | Rule 2: the server is always right. A copy in a store goes stale and lies |
| Live and clock state | `packages/live` (`useLiveDrop`) and `core-ts` with the shared ticker | The snapshot + events protocol and the server-offset clock (rule 4) |
| The session, tab store (idempotency keys, kept orders) and locale | Their existing hand-written stores (`lib/session.ts`, `lib/tab-store.ts`, `@drop/i18n`) | Proven money and session code; migrating it buys nothing |
| An addressed sheet (`?sheet=join`, `prices`, `share`, `language`) | The URL | Android Back closes it, and links reach it |

## Rules
1. **No server data in a store**: not a copy of an answer, and nothing derived from one. Derive it in a selector
   over the query instead.
2. **No secret or personal data in a store**: no token, idempotency key, phone number or handle.
3. **Persistence only through the storage wrapper.**
   - The wrapper never throws (a WebView can refuse storage), uses a versioned key (`drop.<name>.v1`), checks the
     shape on read and falls back to the defaults.
   - A persisted store says so in its file header.
4. **Stores live in the app, never in `packages/*`.** A store sits in `apps/miniapp/src/features/<area>/` when one
   feature uses it, or in `apps/miniapp/src/state/` when it is shared. Packages stay framework-light and take values
   as props.

## Consequences
- A new dependency in the mini-app (`zustand`, added by F24). The perf-budget reviewer checks the size.
- Tests reset a store between cases with its `getInitialState()`. No global mocks.
- `frontend-patterns` gains a "client state" section that points here.
