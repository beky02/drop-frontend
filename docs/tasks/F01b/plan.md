# F01b — plan

Branch `task/F01b-contract-api-msw`.

**Plan gate (19 Nov 2026): approved, with the split.** This run builds the contract pipeline and the API client
(spec AC 1, 2, 3, 6); the MSW mocks and the API mode move to the new task **F01c** (spec AC 4, 5). Part 2 below is
F01c's starting design; F01c's own plan settles it.

## Understanding

The frontend must speak exactly drop-backend's contract. `pnpm contract:sync` copies the backend's
`contracts/` into ours, records its version, and regenerates the TypeScript types for the REST API
(`schema.d.ts`) and the live socket (`ws-types.ts`), so a backend change shows up as a compile error where the
frontend uses the changed field. `packages/api` gives every later task one typed client: it adds the user's
bearer token, carries the caller's `Idempotency-Key`, and turns any failure into a typed problem with a stable
`code` that screens switch on (design-spec §6). Contract-true MSW mocks then let every later task run without the
backend (Part 2 / F01c).

## Doc conflicts and decisions

**No conflict needs your answer before building.** The points below are decisions and contract observations;
veto any of them at the gate.

**Decisions**

1. **Split F01b** (Sub-tasks): ~1,250 hand-written lines for the pipeline + client, ~1,300 for the mocks + API
   mode; together over the ~1,500-line review limit (`/task` Phase 1). The seam is clean: F01c only consumes the
   generated types and the client.
2. **Where the mocks live (spec asks this task to decide): `packages/api/src/mocks/`**, exported as
   `@drop/api/mocks`, `@drop/api/mocks/browser` and `@drop/api/mocks/node`. KICKOFF §3 puts MSW handlers in `e2e/`,
   but apps can't import `e2e/` (boundaries) and the mini-app must start the worker in mock mode; `packages/api`'s
   README already names "the MSW mocks". Vitest (node), Playwright and the browser worker all import the same
   handlers. Built in F01c.
3. **Generated files.** `schema.d.ts` by `openapi-typescript` (programmatic API, default options); `ws-types.ts`
   by `json-schema-to-typescript` with `additionalProperties: false` (no `[k: string]: unknown` index signatures
   on messages; extra fields from the server are simply not typed) and `ignoreMinAndMaxItems` (`recentBids` is
   `BidRow[]`, not a union of 21 tuples). Each starts with a banner naming its source, the contract VERSION and
   "do not edit". Output is deterministic (no timestamps), and both files stay Prettier- and ESLint-ignored.
4. **What is synced:** `openapi.yaml`, `ws-events.schema.json`, `golden/*.csv` (mirrored: a CSV the backend
   deleted is deleted here), and `VERSION` from `info.version` — exactly `contracts/SYNC.md`. drop-backend's own
   `README.md` and `CHANGELOG.md` are not copied.
5. **Version rule.** The new `info.version` must be semver; lower than `contracts/VERSION` → exit 1, nothing
   written. Same version but different content → sync and print a warning (the backend forgot to bump; the spec
   only fails on lower). Generation runs before any write, so a generator failure leaves `contracts/` untouched.
6. **Checks.** `pnpm contract:sync --check` compares `contracts/` with `CONTRACTS_SRC` *and* the generated files
   with `contracts/`, writes nothing, exits 1 on drift (2 if the source folder is missing). A second mode,
   `--check-generated`, needs no backend checkout and joins **`pnpm check`** (so CI runs it): it fails if
   `schema.d.ts`/`ws-types.ts` are stale against our `contracts/` or `VERSION` ≠ `info.version` — the rule in
   drop-backend's `contracts/README.md` ("the frontend CI fails if its generated types are older than its synced
   copy"). The drift check against drop-backend stays local (SessionStart hook + `--check`).
7. **`toProblem()` shape.** A union discriminated on `code`: every contract `ErrorCode`, plus `NETWORK` (fetch
   threw: offline, DNS, timeout → G3/C10) and `UNKNOWN` (non-problem body, missing or unknown code; keeps the HTTP
   `status` and the raw code). `shortfallSantim` exists only on `INSUFFICIENT_FUNDS`, `lateByMs` only on
   `TOO_LATE`, `breakUntil` only on `ON_BREAK` — exactly where the contract defines them — each optional (the
   contract doesn't require them) and kept only if well-formed (non-negative safe integers; a parseable date).
   `status` is the HTTP status. The field types derive from the generated `Problem` schema, so renaming one of
   them in the contract breaks typecheck here (AC 2). A hand-written `ERROR_CODES` list is checked against
   `ErrorCode` at compile time (adding a code to the contract fails typecheck until it's listed) and against the
   YAML enum in a test. `ApiError` (an `Error` with `.problem`) is what TanStack Query sees; `unwrap()` turns an
   openapi-fetch result into data or a thrown `ApiError`.
8. **Retry policy** (F01 follow-up P5/Q5, "next to `toProblem()`"). Queries: at most 2 retries, only on `NETWORK`
   or a 5xx; never on a coded 4xx (`NOT_FOUND`, `FORBIDDEN`… are answers, not glitches). Mutations: no global
   retry (TanStack's default). Chargeable mutations opt in with `shouldRetryMutation` — one retry, only on
   `NETWORK` — and carry their key in the mutation variables, so TanStack's retry re-sends **the same key**
   (CLAUDE.md rule 5). Wired into `apps/miniapp/app/providers.tsx` for queries.
9. **Auth.** `getToken()` is read on every request (sync or async); a token → `Authorization: Bearer …`; none →
   no header, which is what spectators send to `POST /live/ticket` (contract: `security: [{bearer}, {}]`).
   401/refresh is F02's session code.
10. **Idempotency helper.** `newIdempotencyKey()` returns a branded UUID v4; `idempotencyHeader(key)` builds the
    header param, which the generated types already make **required** on every state-changing operation, so a
    write without a key doesn't compile. `crypto.randomUUID` only exists in secure contexts; a phone testing over
    plain `http://<LAN IP>` falls back to `crypto.getRandomValues` (still v4). `isIdempotencyKey()` lets F04
    restore a pending key from `sessionStorage`.
11. **Late-bound `fetch`.** The client calls `globalThis.fetch` per request (openapi-fetch captures it at creation
    by default, which bypasses MSW's Node interceptor if the client is created before `server.listen()`).
12. **Dependencies** (latest stable, all published > 1 day ago; `minimumReleaseAge` stays strict):
    `openapi-typescript` 7.13.0, `json-schema-to-typescript` 16.0.0, `yaml` 2.9.1 (root, for the script);
    `openapi-fetch` 0.17.0 (`@drop/api`); `msw` 3.0.7 (`@drop/api` tests now, mocks in F01c); `ajv` 8.20.0 +
    `ajv-formats` 3.0.1 (`@drop/live` test now, fixture validation in F01c); `@tanstack/react-query` (already in
    the workspace) for the retry test. `openapi-typescript` declares `typescript ^5.x` as a peer; the spike in the
    scratchpad generated our contract cleanly with TS 6.0.3, so if pnpm 12 rejects the peer I add a
    `peerDependencyRules.allowedVersions` entry for it (recorded under "Changed while implementing"). MSW 3 and
    openapi-fetch 0.17 are newer than my training data: configured from their types and READMEs in `node_modules`.
13. `@drop/api` gets `"sideEffects": false` and joins the mini-app's `transpilePackages`, so importing the retry
    policy doesn't pull the client into a route that doesn't use it.

**Contract observations** (backend's to fix; none blocks F01b — I recommend raising them with a
`/contract-request` from the task that needs each, and list them as follow-ups):

- `CONSENT_REQUIRED` (design-spec §6 → A1), `VALIDATION` and `UNAUTHENTICATED` (except on `/auth/*`) are in
  `ErrorCode` but no user-facing operation declares a response carrying them; `ALREADY_JOINED` is unused (join
  answers 200 instead). → F02 (consent, 401), F09/F10 (validation).
- design-spec §6 maps `EXCLUDED` → G6 "with `breakUntil`", but the contract defines `breakUntil` only for
  `ON_BREAK` (`/me` has `excludedUntil`). `toProblem()` follows the contract. → F10.
- `DELETE …/registrations`, `POST /wallet/topups` and `POST /wallet/returns` answer a bare 409 Problem; the
  codes (`CANNOT_LEAVE_PAID`, `BALANCE_CAP`, `INSUFFICIENT_REFUNDABLE`) are only implied by their names. → F01c
  mocks them by name; F07/F10 confirm.
- `DropDetail` = `DropSummary` ∩ `{ product: Product }`, so a detail's `product` must carry both
  `image` (summary) and `images` (Product). → F01c fixtures carry both; probably unintended upstream.
- `ws-events.schema.json`'s `base` requires `type` without declaring it (each message declares it); ajv's strict
  mode flags it. Harmless; worth tidying upstream.
- Added in review round 1 (report.md, Contract requests): the contract documents a replay for a repeated key
  only on join, not on bids, top-ups or returns (money M4); `Problem.shortfallSantim`/`lateByMs` have no
  `minimum: 0`; live-protocol gaps for F05 — the snapshot carries no `you` (TDD §6.2 says it does), `paused` and a
  PAUSED snapshot carry no `pausedAt`, merged bid events under load (TDD §6.2) collide with "seq jumps by more than
  1 → sub again", a 3 s stale rule vs a 5 s ping with no server heartbeat, and no millisecond precision pinned on
  `serverTime`/`deadlineAt`.

**Settled, not raised:** TDD §7's `{code, message, details}` error body is superseded by the contract's
problem+json; TDD §9's Vite/`/drop/:id` by ADR-F01.

## Design

No screen, live field, ETB amount or i18n key is added in F01b.

**Contract pipeline** — `scripts/sync-contracts.mjs` (root devDeps `openapi-typescript`,
`json-schema-to-typescript`, `yaml`):

```
pnpm contract:sync                       copy CONTRACTS_SRC → contracts/, VERSION, regenerate both type files
pnpm contract:sync --check               report drift (source vs contracts/, contracts/ vs generated); write nothing
node scripts/sync-contracts.mjs --check-generated   generated files current with contracts/ (in pnpm check, CI)
--root <dir>                             workspace to act on (tests use a temp copy; default: the repo)
```

`CONTRACTS_SRC` defaults to `../drop-backend/contracts`, resolved from the root. The script exports its pieces
(`readVersion`, `compareSemver`, `generateApiTypes`, `generateWsTypes`, `plan`) for the tests.

**`packages/api`** (`src/`)

| File | Exports | Notes |
| --- | --- | --- |
| `schema.d.ts` | `paths`, `components`, `operations` | generated |
| `client.ts` | `createApiClient({ baseUrl, getToken, fetch? })`, `type ApiClient` | openapi-fetch `Client<paths>`; auth middleware; late-bound fetch |
| `problem.ts` | `toProblem(errorOrBody, response?)`, `type ApiProblem`, `class ApiError`, `unwrap(promise)`, `ERROR_CODES`, `type ErrorCode` | decision 7 |
| `idempotency.ts` | `newIdempotencyKey()`, `idempotencyHeader(key)`, `isIdempotencyKey(v)`, `type IdempotencyKey` | decision 10 |
| `retry.ts` | `shouldRetryQuery(failureCount, error)`, `shouldRetryMutation(failureCount, error)` | decision 8 |
| `index.ts` | the above + `type Schemas = components["schemas"]` | one entry point |

Usage the later tasks follow (README + `frontend-patterns` skill updated with it):

```ts
const api = createApiClient({ baseUrl, getToken: () => session.accessToken }); // F02 wires the session
const drop = await unwrap(api.GET("/drops/{dropId}", { params: { path: { dropId } } }));
// a chargeable action: the key is created at the tap and lives in the mutation variables
useMutation({
  mutationFn: ({ dropId, key }) =>
    unwrap(api.POST("/drops/{dropId}/registrations", { params: { path: { dropId }, header: idempotencyHeader(key) } })),
  retry: shouldRetryMutation, // a retry re-sends the same variables → the same key
});
// errors: switch (toProblem(error).code) { case "INSUFFICIENT_FUNDS": … }
```

**`packages/live`**: `src/ws-types.ts` (generated) and `src/index.ts` re-exporting the message types
(`ServerMessage`, `ClientMessage`, `Snapshot`, `You`, `Bid`, `BidRow`…). Behaviour is F05.

**Mini-app**: `app/providers.tsx` passes `retry: shouldRetryQuery` as the query default; `next.config.ts` adds
`@drop/api` to `transpilePackages`; `package.json` depends on `@drop/api`.

**Gates**: `pnpm check` gains `node scripts/sync-contracts.mjs --check-generated`; `turbo.json`
`globalDependencies` gains `contracts/**` (package tests read the contract, which lives outside the packages, so
their cache must follow it).

### Part 2 — MSW and API mode (F01c if split; kept so the plan stands either way)

- **Handlers** (`packages/api/src/mocks/handlers.ts`, openapi-msw on the generated `paths`, so path, params and
  every response body are type-checked against the contract) for the 28 user-facing operations — everything but
  `/webhooks/*` and `/admin/*`: auth ×2, `/me` ×5, drops ×9 (list, detail, join, leave, my state, bid, bid log,
  result, share), wallet ×5, awards ×3, support, live ticket, public ×2. A typed registry
  (`Record<UserOperation, …>`, the operation keys derived from `paths`) fails typecheck when the contract adds an
  operation without a handler; a test compares it with `openapi.yaml`.
- **Fixtures** (`fixtures.ts`), typed by `components["schemas"]`, from the design: `Selam_42` with
  `+251 9•• ••• •42` (§8.4), balance ETB 85, 2 free bids, show-my-number OFF (§8.3), limits ETB 300 / 2,000;
  **Galaxy A17** live (1,284 joined, ETB 10 entry, ladder 2…40, max ETB 168, my bids 1–4 = ETB 28 spent, leader
  `Meron_19`); **LG 55" TV** upcoming (2,140 joined, starts in 5:14:30); results for D1 won / D2 lost (`Abel_77`) /
  D3 cancelled / D4 no winner; a ledger whose rows add up to the ETB 85; times relative to an injected `now`.
- **State** (`db.ts`): one in-memory store per `createHandlers()` (balance, free tokens, registrations, bids,
  top-ups PENDING → PAID on poll, claims, preferences, limits). It checks balance only; limits, breaks, phases
  and late bids come from scenarios — the mock is not the engine. Same `Idempotency-Key` → the stored response
  is replayed. Every request is logged (method, path, key, body) for assertions.
- **Scenarios** (`scenarios.ts`): one override per (operation, declared status, code) — join: `JOIN_CLOSED`,
  `INSUFFICIENT_FUNDS` (+`shortfallSantim`), limits, `ON_BREAK` (+`breakUntil`), `EXCLUDED`, `FLAG_OFF`; bid: all
  12 codes (+`lateByMs`) and 429; leave `CANNOT_LEAVE_PAID`; top-up `BALANCE_CAP`; return
  `INSUFFICIENT_REFUNDABLE`; detail 404; award 403; auth 401 — plus a network failure for any operation. Vitest:
  `server.use(scenario("bids:TOO_LATE"))`; browser: names in `sessionStorage["drop.mocks"]` or
  `window.__dropMocks.use(name)`.
- **Contract validation** (AC 4): ajv (2020-12 + formats) against `openapi.yaml` validates every fixture, and the
  response of every handler and every scenario against the schema its operation declares for that status.
- **API mode** (AC 5): `next.config.ts` resolves `NEXT_PUBLIC_API_MODE` — unset means `mock` for `next dev`
  (CLAUDE.md) and **`live` for `next build`** (an unset production build never ships mocks); anything else fails
  the build. `scripts/mock-worker.mjs` (run by the mini-app's `dev` and `build`) copies `mockServiceWorker.js`
  into `public/` in mock mode and removes it in live mode (git-ignored). `src/lib/mocks.ts` dynamically imports
  `@drop/api/mocks/browser` only when the inlined mode is `mock`; the client waits for the worker before its first
  request (`ready` option), so rendering never blocks. Lint bans static imports of `@drop/api/mocks*` and `msw`
  in the mini-app.
- **Gates**: `scripts/check-mock-free.mjs` (+ tests) fails a build output containing `mockServiceWorker.js` or
  MSW code; `pnpm verify` builds **live** first (static guard, mock-free check, size budget) then **mock** for
  Playwright; `pnpm screens` builds mock; `e2e/mocks.spec.ts` proves the worker answers `/me` and that a scenario
  set in `sessionStorage` applies. The browser mock store is in memory (resets on reload); F04/F07 persist it if
  the telebirr return needs it.

## Screens and states

None: `touches_ui: false`, no frame, no visible change. `pnpm verify`'s smoke and axe runs cover the
providers change.

## Files

| File | Why |
| --- | --- |
| `scripts/sync-contracts.mjs` | contract sync, `--check`, `--check-generated` (AC 1) |
| `scripts/sync-contracts.test.mjs` | AC 1 and AC 2 tests (temp folders and a modified copy only) |
| `package.json` | `contract:sync` script; `check` runs `--check-generated`; root devDeps |
| `pnpm-lock.yaml` | new dependencies |
| `turbo.json` | `contracts/**` in `globalDependencies` |
| `contracts/*` | written only by `pnpm contract:sync`; identical bytes to drop-backend 0.1.0 (no drift today) |
| `packages/api/src/schema.d.ts` | generated |
| `packages/api/src/{client,problem,idempotency,retry,index}.ts` | the client (AC 3) |
| `packages/api/src/query-client.ts` | the mini-app's `QueryClient` defaults (review round 1, Q2) |
| `packages/api/src/{client,problem,idempotency,retry}.test.ts` | AC 3 tests (msw/node) |
| `packages/api/{package.json,vitest.config.ts,README.md}` | deps, `sideEffects: false`, node test env, usage |
| `packages/live/src/ws-types.ts` | generated |
| `packages/live/src/index.ts`, `packages/live/src/ws-types.test.ts` | re-exported types; one typed sample per message validated against the schema (the generated types match the schema, and a renamed field breaks typecheck here) |
| `packages/live/{package.json,vitest.config.ts,README.md}` | ajv devDeps, test env, status |
| `apps/miniapp/{package.json,next.config.ts,app/providers.tsx}` | `@drop/api` dependency + `transpilePackages`; query retry policy |
| `README.md` | contract sync in "how to run" |
| `.claude/skills/frontend-patterns/SKILL.md` | the API layer's real names and paths (the skill asks the task that builds each layer to update it) |
| `docs/tasks/F01b/{spec,plan,report}.md`, `docs/tasks/F01c/spec.md`, `docs/tasks/F01/spec.md`, `docs/tasks/README.md` | split and status |

**Changed while implementing** (each with its reason):

- No change to the root `vitest.config.ts`: the slow script tests set their own timeout (Vitest 5 takes test
  options as the second argument).
- No change to `pnpm-workspace.yaml`: pnpm 12 only *warns* about openapi-typescript's `typescript ^5.x` peer
  (like the existing ESLint 9 peers of eslint-config-next's plugins); generation on TS 6.0.3 is proven by the
  tests and `--check-generated`.
- `packages/api` and `packages/live` got a `vitest.config.ts` each (node environment).
- `ajv` + `ajv-formats` only in `@drop/live` for now (the WS sample test); `@drop/api` gets them with F01c's
  fixture validation. `yaml` is an `@drop/api` devDependency (the `ERROR_CODES` test reads the contract).
- `ws-types.test.ts` runs ajv with `strictRequired: false`: the schema's `base` lists `type` as required without
  declaring it (each message declares it) — valid JSON Schema, flagged by ajv's strict mode; added to the
  contract observations.
- `ERROR_CODES` is built from a `satisfies Record<ErrorCode, true>` object (a missing or extra code fails
  typecheck) rather than an array plus a helper type.
- The real `pnpm contract:sync` from drop-backend 0.1.0 wrote only the two generated files: `contracts/` was
  already byte-identical, so it has no diff.

**Review round 1 changes** (report.md, Review findings): `NETWORK` only from the client's fetch, anything else
`UNKNOWN` with its cause (Q1, amends decision 7); `query-client.ts` with `networkMode: "always"` (Q2, amends
decision 8); `isOutcomeUnknown()` and the "Try again keeps the key" rule (M1); token only to the API base, safe
path params (SEC1, SEC2, amends decision 9); symlink refusal and no remote `$ref`s in the sync (SEC3); regenerate
with `CONTRACTS_SRC=contracts` (Q5); RFC 3339 dates (Q4); `@tanstack/react-query` as a peer of `@drop/api`;
`Base`/`DropMessage` exported from `@drop/live`.

## Acceptance criteria → tests

Test names as in the code (`describe` › `it`).

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 sync copies, VERSION, regenerates, fails on lower; `--check` | `scripts/sync-contracts.test.mjs` › pnpm contract:sync › "copies the contract from CONTRACTS_SRC, writes VERSION from info.version and regenerates both type files" | temp workspace + temp source (version bumped to 0.2.0): files byte-equal the source, VERSION written, both type files regenerated with their banners; WS arrays and no index signatures |
| | › "deletes a golden CSV the backend removed" | mirror behaviour |
| | › "fails and writes nothing when the new VERSION is lower" | exit 1, every file unchanged |
| | › "fails on a version that is not semver"; versions › "reads info.version…", "orders versions by semver precedence" | exit 1; numeric and pre-release ordering |
| | › "warns when the contract changed but its version did not" | decision 5 |
| | pnpm contract:sync --check › "passes when contracts/ and the generated files match CONTRACTS_SRC", "reports each drifted file, exits 1 and writes nothing", "fails when CONTRACTS_SRC is missing" | exit codes 0 / 1 / 2, the drifted files named, every byte unchanged |
| | --check-generated › "fails when a generated file is stale or VERSION disagrees with info.version", "passes on this repo (needs no drop-backend checkout)" | stale temp copy → exit 1; the real repo → exit 0 (read-only); `pnpm check` runs it |
| 2 a contract change breaks typecheck where used | a contract change breaks typecheck… › "a renamed field in a modified copy passed as CONTRACTS_SRC breaks packages/api" | copy of the contract with `Problem.lateByMs` → `lateMs`; the real script, `CONTRACTS_SRC=<copy> --root <temp>`; a TypeScript program over the real `packages/api` with the temp `schema.d.ts` swapped in: errors in `problem.ts` naming `lateByMs`; the unmodified contract: zero errors |
| | › "…breaks packages/live" | `bid.deadlineAt` → `deadline` in the WS schema: errors in `ws-types.test.ts` |
| | Manual, recorded in report.md | fresh clone in the scratchpad: `CONTRACTS_SRC=<modified copy> pnpm contract:sync && pnpm typecheck` fails at the usage; the clone is discarded |
| 3 bearer, caller's key reused on retry, typed problems | `packages/api/src/client.test.ts` › createApiClient › "sends the bearer token getToken returns, read on every request", "accepts an async getToken" | MSW records `Authorization` across a token change; the client is created before MSW starts (late-bound fetch) |
| | › "sends no Authorization header without a token (spectator)" | |
| | › "sends the caller's Idempotency-Key unchanged" | |
| | › "unwrap gives the typed body, or an ApiError with the contract code" | |
| | one key per action… › "a retried action re-sends its key; the next action gets a new one" | TanStack `MutationObserver` + `shouldRetryMutation`: network failure then 201 → MSW saw `[k, k]`; the next action → `k2 ≠ k` |
| | › "does not retry an action the server rejected (409)" | MSW saw one request |
| | `packages/api/src/problem.test.ts` › toProblem › "maps the contract error code %s" (25 rows), "ERROR_CODES matches the contract's ErrorCode enum" | problem+json → `code`, `status`, `title`, `detail`; the list read from `contracts/openapi.yaml` |
| | › "INSUFFICIENT_FUNDS carries shortfallSantim", "TOO_LATE carries lateByMs", "ON_BREAK carries breakUntil", "keeps each extra field only on the code the contract defines it for" | runtime + `expectTypeOf` |
| | › "drops a malformed amount (santim and ms are non-negative integers)", "takes the status from the HTTP response, not from the body" | |
| | › "network failure (fetch threw) → NETWORK", "a body that isn't a problem → UNKNOWN with the status", "a code the contract doesn't have → UNKNOWN with rawCode", "returns the problem an ApiError already carries" | |
| | unwrap › "returns data on 2xx", "throws an ApiError with the problem otherwise", "turns a rejected request into a NETWORK ApiError" | |
| | `packages/api/src/idempotency.test.ts` › "a new UUID v4 per call", "falls back to getRandomValues where randomUUID is missing (plain-http LAN testing)", "isIdempotencyKey accepts a UUID v4 and rejects anything else", "idempotencyHeader builds the header param the contract requires", "only a made or checked key fits, and the contract makes the header required on writes" | |
| | `packages/api/src/retry.test.ts` › shouldRetryQuery › "retries a network failure or a 5xx at most twice", "never retries a coded 4xx: it is the server's answer", "never retries an error that didn't come from the API (a bug, not a glitch)"; shouldRetryMutation › "retries once, only on a network failure" | |
| — generated WS types match the schema | `packages/live/src/ws-types.test.ts` › "the %s sample is valid against ws-events.schema.json" (14 messages), "the schema rejects what the types reject" | ajv 2020-12 + formats |
| 6 `pnpm verify` green on a fresh clone | fresh clone → `pnpm install --frozen-lockfile` → `pnpm verify` | output in report.md |

## Risks

- **Contract integrity**: generated files are never hand-edited (protect-files hook); `--check-generated` in
  `pnpm check` catches a stale or edited one; tests act on temp copies only — `contracts/` is written solely by
  the real sync from drop-backend 0.1.0, byte-identical today.
- **Security** (security-reviewer): the token is read per request and only set as a header — never logged,
  stored or put in a URL; spectators send none. New dependencies: npm registry only, release age ≥ 1 day, no
  dependency install scripts approved (MSW's postinstall stays blocked; F01c copies the worker itself). No new
  `NEXT_PUBLIC_` variable in F01b.
- **Money**: no amount is shown; problem amounts are kept only as non-negative safe integers.
- **Bundle** (perf-budget): `@drop/api` reaches the mini-app only through the retry policy (`sideEffects: false`);
  `pnpm size` compared with F01a's 211.8–212.0 kB.
- **Tooling newer than my training** (MSW 3, openapi-fetch 0.17): APIs read from their installed types; the
  openapi-typescript TS-5 peer (decision 12).
- **AC 2 test cost**: building a TypeScript program takes a few seconds; one program per package, generous
  timeout.
- Live/clock, privacy, accessibility: not touched.

## Out of scope

Part 2 (F01c if split): MSW handlers, fixtures, scenarios, contract validation of mocks, `NEXT_PUBLIC_API_MODE`,
the worker. Also: per-feature query hooks (their tasks), session, refresh and 401 handling (F02), `packages/live`
behaviour and runtime WS validation (F05), production base URL and HTTPS rule (F12), a lint ban on hand-written
`fetch` outside `packages/api`/`packages/live` (follow-up), contract requests (see observations).

## Sub-tasks

F01b is ~2,550 hand-written lines (tests included; lockfile and generated files excluded) — over the ~1,500 limit
— so it is split:

- **F01b — Contract sync, generated types and API client** (this run): spec AC 1, 2, 3, 6.
- **F01c — MSW mocks and API mode** (`docs/tasks/F01c/spec.md`, depends on F01b): spec AC 4, 5, 6; Part 2 above.

F01 is done when F01a, F01b and F01c are; F02 and later still depend on F01.
