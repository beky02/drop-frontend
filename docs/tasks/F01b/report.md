# F01b — report (contract sync and API client)

Branch `task/F01b-contract-api-msw`. F01b was split at its plan gate; the MSW mocks and API mode are F01c.

**Status: verified.** One review round: 3 MAJOR (2 quality, 1 money), 0 BLOCKER — all fixed, each with a test that
fails without the fix; 16 MINOR fixed; the rest are follow-ups for the task that owns them. The full gate is green.

## Review brief

- **Contract pipeline** (`scripts/sync-contracts.mjs` + `.test.mjs`, root `package.json`): `pnpm contract:sync`
  copies `CONTRACTS_SRC` → `contracts/`, writes `VERSION` from `info.version` (refuses lower / non-semver),
  regenerates `packages/api/src/schema.d.ts` (openapi-typescript) and `packages/live/src/ws-types.ts`
  (json-schema-to-typescript); `--check` writes nothing; `--check-generated` now runs in `pnpm check` (CI).
- **API client** (`packages/api/src/{client,problem,idempotency,retry,index}.ts` + tests): bearer from
  `getToken()` per request, late-bound fetch, branded UUID v4 keys, `toProblem()`/`ApiError`/`unwrap()` with
  every contract code + `NETWORK`/`UNKNOWN`, retry policies (queries; opt-in one retry for chargeable mutations).
- **Live types** (`packages/live/src/{index,ws-types.test}.ts`): re-exported message types; one schema-checked
  sample per message. **Mini-app**: `providers.tsx` query retry default; `@drop/api` dependency + transpiled.
- **Where the risk is**: the retry of chargeable mutations (relies on the server replaying by key); token
  handling in the middleware; `--check-generated` being the only guard against a hand-edited generated file;
  `toProblem()` dropping fields the contract doesn't define for a code (e.g. `breakUntil` on `EXCLUDED`).
- **Your decisions** (plan gate, 19 Nov 2026): approve the plan with the split → F01c takes MSW + API mode.
- **Not done here**: MSW handlers/fixtures/scenarios and `NEXT_PUBLIC_API_MODE` (F01c); session/401/refresh
  (F02); `useLiveDrop` (F05); contract requests for the gaps in plan.md (deferred to F02/F10).
- `contracts/` has **no diff**: the real sync from drop-backend 0.1.0 was byte-identical.

## Self-review

- Server is right: n/a — no screen or state; `unwrap()` throws instead of returning partial data, so nothing
  can render a success the server didn't send.
- Money: santim/ms fields in problems are kept only as non-negative safe integers (`count()`); nothing is
  formatted; no `/ 100`, `toFixed` or `parseFloat` in the diff.
- Clock: n/a (types only; `lateByMs` passes through untouched).
- Idempotency: `newIdempotencyKey()` at the tap, `idempotencyHeader()` required by the generated types; a test
  asserts in MSW that a retried action re-sends the same key and the next action a new one.
- New values: `shortfallSantim`, `lateByMs`, `breakUntil` each appear only on their own code (runtime and
  type tests); the HTTP status, not the body's, is `status`.
- Async tests: every client test awaits the request before asserting what MSW recorded.
- Static export: only `providers.tsx` and `next.config.ts` (`transpilePackages`) changed in the mini-app; the
  guard passes on source and `out/` (14 routes).
- Boundaries and privacy: `@drop/api` imports only openapi-fetch; `@drop/live` only its own types; the mini-app
  → api edge was already allowed. No phone number handled.
- Copy: no user-facing string added.
- Screens: none (`touches_ui: false`); smoke + axe still pass on every route.
- Docs: plan Files list, "Changed while implementing" and the AC → tests names match the code.

## Automated gate

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30 tasks; api 67, live 16, config 18, i18n 6 tests (after review round 1) |
| Script tests | PASS | `vitest run` — 53 tests (contract sync 18, static-export guard 26, static server 9) |
| Generated types current | PASS | `node scripts/sync-contracts.mjs --check-generated` (new in `pnpm check`) |
| Drift against drop-backend | PASS | `pnpm contract:sync --check` — "contracts/ is in sync … (VERSION 0.1.0)" |
| Prettier | PASS | `prettier --check .` |
| Static export (source, out) | PASS | guard on source, in the mini-app build, and on `out/` — 14 routes |
| Build | PASS | `turbo run build` — miniapp + admin |
| Size budget | PASS | `pnpm size` — 211.96–212.19 kB of 300 kB per route after review round 1 (211.93–212.17 before; F01a: 211.77–212.01) |
| e2e static | PASS | 58 passed, 0 flaky (smoke, HTML heading, axe am + en, 404, en) |
| e2e dev | PASS | 1 passed (both apps); ports 3000/3001/4173 free afterwards |
| Fresh clone | PASS | clone of `ac830dc` (before review) and again of `8b30c7c` (after review round 1) → `pnpm install --frozen-lockfile` → `pnpm verify`, exit 0 both times, 0 of 30 + 2 Turbo tasks from cache |

Final `pnpm verify` (fresh clone of `8b30c7c`, nothing cached):

```
Tasks:    30 successful, 30 total   Cached: 0      (typecheck, lint, test: api 67, live 16, config 18, i18n 6)
Tests     53 passed (53)                           (scripts)
contract types OK: generated files match contracts/.
static export (source) OK: apps/miniapp, no server-only features.
Tasks:    2 successful, 2 total     Cached: 0      (build)
static export (out) OK: apps/miniapp, 14 routes exported.
size-limit: 14 routes, 211.96–212.20 kB of 300 kB
58 passed (3.9s)                                   (static)
1 passed (7.3s)                                    (dev)
exit 0
```

**Size** for the next perf review: +0.18 kB per route against F01a (`queryClientConfig`, the retry policy and
`ApiError` reach the mini-app through `providers.tsx`; the client and openapi-fetch don't, as nothing calls them yet).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 sync copies, VERSION, regenerates, refuses lower; `--check` | MET | `scripts/sync-contracts.test.mjs` — 18 passed (incl. the default `../drop-backend/contracts`); real run `pnpm contract:sync` from drop-backend 0.1.0 → generated files written, `contracts/` byte-identical; `--check` → in sync |
| 2 contract change breaks typecheck where used | MET | 2 tests ("…breaks packages/api", "…breaks packages/live") passed; manual proof below |
| 3 bearer, caller's key reused on retry, typed problems | MET | `packages/api` — 67 passed (client 16, problem 40, idempotency 5, retry 6) |
| 4, 5 | moved to F01c | plan gate, 19 Nov 2026 |
| 6 `pnpm verify` green on a fresh clone | MET | fresh clone run above, exit 0 |

**AC 2 manual proof** (the fresh clone in the scratchpad, discarded afterwards; this repo's `contracts/` untouched):

```
# copy of ../drop-backend/contracts with Problem.lateByMs → lateMs, info.version 0.1.1
$ CONTRACTS_SRC=<copy> pnpm contract:sync
contract sync: 0.1.0 → 0.1.1; contracts/openapi.yaml, contracts/VERSION, packages/api/src/schema.d.ts, packages/live/src/ws-types.ts
$ pnpm --filter @drop/api typecheck          → exit 1
src/problem.ts(44,34): error TS2339: Property 'lateByMs' does not exist on type '{ type: string; title: string; … lateMs?: number … }'.
src/problem.ts(104,51): error TS2551: Property 'lateByMs' does not exist on type 'Partial<Record<… | "lateMs", unknown>>'. Did you mean 'lateMs'?

# then bid.deadlineAt → deadline in ws-events.schema.json, info.version 0.1.2
$ CONTRACTS_SRC=<copy> pnpm contract:sync
contract sync: 0.1.1 → 0.1.2; …, contracts/ws-events.schema.json, …
$ pnpm --filter @drop/live typecheck         → exit 1
src/ws-types.test.ts(60,5): error TS2561: Object literal may only specify known properties, but 'deadlineAt' does not exist in type 'Bid'. Did you mean to write 'deadline'?
```

## Tests proven

Each test was green, then the behaviour it guards was broken once (scratchpad `mutate/run.mjs`: one textual
change, run the named test, restore; the tree was clean after every batch). All were caught:

- sync "copies … regenerates both type files" — generated files not written. Also: WS generator with
  `additionalProperties: true` (index signatures).
- sync "deletes a golden CSV the backend removed" — removal skipped.
- sync "fails and writes nothing when the new VERSION is lower" — comparison flipped.
- sync "fails on a version that is not semver" — semver check removed.
- sync "warns when the contract changed but its version did not" — condition inverted.
- `--check` "reports each drifted file, exits 1 and writes nothing" — always passes; and, separately, falls
  through to the write step.
- `--check` "fails when CONTRACTS_SRC is missing" — returns 0.
- `--check-generated` "fails when a generated file is stale…" — drift ignored.
- `--check-generated` "passes on this repo" — generator output changed (banner wording).
- versions "orders versions by semver precedence" — compared as text.
- AC 2 "…breaks packages/api" — **first attempt missed**: I removed only one of `problem.ts`'s two uses of the
  generated field (the `Extras` type still used `Problem["lateByMs"]`, so typecheck still broke — the test was
  right). Re-run removing both: caught.
- AC 2 "…breaks packages/live" — **first attempt missed**: index signatures still let the error message print
  `deadlineAt`. The real mutation — the samples no longer typed by `ws-types` (`satisfies` removed) — caught.
- client "sends the bearer token … read on every request" — token read once at creation; and, separately,
  openapi-fetch's captured `globalThis.fetch` instead of the late-bound one.
- client "no Authorization header without a token" — header always set.
- client "sends the caller's Idempotency-Key unchanged" — the client rewrites the key.
- client "a retried action re-sends its key…" — the client rewrites the key per attempt; and, separately,
  `shouldRetryMutation` never retries.
- client "does not retry an action the server rejected (409)" — mutation retries everything once (first run
  showed MISSED because the runner's `-t "rejected (409)"` was a regex matching no test; re-run with a literal
  filter: caught).
- problem "maps the contract error code %s" — no code recognised; "ERROR_CODES matches…" — one code dropped.
- problem "carries shortfallSantim / lateByMs / breakUntil" — each field dropped.
- problem "keeps each extra field only on its code" — `breakUntil` added to every other code.
- problem "drops a malformed amount" — any number kept; any date string kept.
- problem "takes the status from the HTTP response" — status read from the body.
- problem "network → NETWORK", "non-problem body → UNKNOWN", "unknown code → rawCode", "ApiError passthrough" —
  each swapped or removed.
- unwrap "throws an ApiError otherwise" — data returned below 500; "rejected request → NETWORK" — rethrown raw.
- retry query "at most twice" — three; "never a coded 4xx" — any UNKNOWN retried; "never a non-API error" —
  retried; mutation "once, network only" — 5xx retried too.
- key "falls back to getRandomValues" — version nibble not set; "isIdempotencyKey" — any string; "header" —
  key altered.

`ws-types.test.ts` "the %s sample is valid…" is a consistency check between the generated types and the schema
(no product code behind it); its typing is proven by the AC 2 live mutation above.

## Screens

None: `touches_ui: false`, no frame. The providers change is covered by the smoke and axe runs on every route.

## Review findings

Panel: spec-verifier, quality-reviewer, security-reviewer, contract-keeper, perf-budget, money-reviewer,
live-clock-reviewer (design-match and a11y-i18n not triggered: no UI, no i18n). Verdicts: spec, security,
contract, perf, live-clock PASS; quality FAIL (Q1, Q2) and money FAIL (M1) — all three MAJOR now fixed.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality (also money M2, security note, live-clock note) | MAJOR | Every non-ApiError rejection — a throwing `getToken`, an unreadable 2xx body — became `NETWORK`: shown as offline, retried, cause lost | Fixed in 8665174: only the client's fetch throws `NETWORK` (with `cause`); anything else is `UNKNOWN` with `cause`, not retried |
| Q2 | quality (also money, live-clock notes) | MAJOR | TanStack's default `networkMode: "online"` pauses offline queries (endless skeleton, never G3) and mutations (a locked bid fires on its own later) | Fixed in 8665174: `queryClientConfig()` with `networkMode: "always"`, used by `providers.tsx` |
| M1 | money | MAJOR | The pattern didn't say an unknown outcome (NETWORK after the retry, a 504) keeps the key; "Try again" as a new tap could return money twice | Fixed in 8665174: `isOutcomeUnknown()`; skill + README: an action ends only on a 2xx or a coded problem, "Try again" re-sends the same variables; test sees `[k, k, k]` |
| M2 | money | MINOR | NETWORK documented as "no answer" though a committed 2xx could land there; invalidate only on 201 | Fixed: NETWORK/UNKNOWN documented as "outcome unknown"; skill says invalidate on `onSettled` too, never "you weren't charged" |
| M3 | money | MINOR | "Clear the key once the server answers" would clear it at the A4b `INSUFFICIENT_FUNDS` | Fixed in the skill: keep it through `INSUFFICIENT_FUNDS` and the top-up; clear on 2xx or another coded answer; F04 checks reload vs relaunch |
| M4 | money | MINOR | Replay on a repeated key is documented only for join; auto-retry of top-up/return unsafe until it is | Fixed in docs (`retry.ts`, skill): only join opts in today; contract request below |
| M5 | money | MINOR | A raw `"Idempotency-Key"` header literal still compiles outside `idempotencyHeader()` | Follow-up (F04): ESLint rule in `packages/config` (not touched here) |
| SEC1 | security | MINOR | A per-request `baseUrl` would carry the bearer token to another host | Fixed: token only for URLs under the configured base (path boundary checked); test with another host and a look-alike prefix |
| SEC2 | security | MINOR | `..`/`.`/empty path params step out of the templated path | Fixed: `safePathSerializer` refuses them before fetch (UNKNOWN, no request sent); screens still validate `?id=` (F04, SEC3 of F01) |
| SEC3 | security | MINOR | The sync follows symlinks when copying and writing | Fixed: `lstat` check on every source and destination file; `$refOptions.resolve.http: false` |
| Q3 | quality | MINOR | Malformed-shortfall assertion too loose | Fixed: strict `toBeUndefined()` |
| Q4 | quality | MINOR | `Date.parse` accepts non-RFC 3339 strings, per engine | Fixed: RFC 3339 pattern first; space-separated and date-only cases tested |
| Q5 | quality | MINOR | `--check-generated` told CI to run a command that needs a backend checkout | Fixed: message says `CONTRACTS_SRC=contracts pnpm contract:sync`; test regenerates from our own copy |
| S1 | spec | MINOR | Most of report.md uncommitted | Fixed: committed with this triage |
| S2 | spec | MINOR | The default `../drop-backend/contracts` was never exercised by a test | Fixed: test with a sibling `drop-backend/contracts` and CONTRACTS_SRC unset |
| S3 | spec (also contract-keeper) | MINOR | Contract gaps tracked only in the plan | Fixed: Contract requests and Follow-ups below, each with its owner task |
| C1 | contract-keeper | MINOR | Bearer also sent on `security: []` operations (`/auth/refresh`…) | Follow-up (F02): leave it off public operations, or have drop-backend confirm it is ignored |
| C2 | contract-keeper | MINOR | Client test handlers answered `{}` for `Me`/`Wallet` | Fixed: bodies typed with `satisfies Schemas["Me"]` / `["Wallet"]` |
| C3 | contract-keeper | MINOR | Selam_42's WS sample row showed a masked number (show-my-number defaults OFF) | Fixed: `phoneMask: null` |
| C4 | contract-keeper | MINOR | `count()` drops a negative amount the contract doesn't forbid | Kept the guard (a shortfall/lateness is never negative); contract request for `minimum: 0` |
| L1 | live-clock | MINOR | Live-protocol gaps for F05 missing from the plan (no `you` in snapshot, no `pausedAt`, merged bid events vs gap rule, 3 s stale vs 5 s ping) | Fixed in plan.md contract observations; contract request below; F05 follow-up |
| L2 | live-clock | MINOR | README's "events in seq order" invites dropping non-bid events that share a seq | Fixed: README says only `bid` events dedupe by `seq` |
| L3 | live-clock | MINOR | WS samples not one timeline (phase vs elapsed, a bid shortening the clock) | Fixed: one timeline, checked by "the samples tell one consistent story" |
| L4 | live-clock | MINOR | Pong `t0` a year off `serverTime` | Fixed: 150 ms offset |
| L5 | live-clock (also contract-keeper, spec notes) | MINOR | Test name "schema rejects what the types reject" overstated | Fixed: renamed |
| L6 | live-clock | MINOR | `Base` not exported; F05 needs a seq-carrying message type | Fixed: `Base` and `DropMessage = Exclude<ServerMessage, Pong>` exported |
| P1 | perf-budget | MINOR | Focus refetch (`refetchOnWindowFocus`, `staleTime: 0`) left at TanStack's default | Follow-up (F04): the right default depends on the first queries and the wallet refresh after the telebirr return |

Notes (no decision needed): no request timeout yet — a hung 3G request never becomes NETWORK (live-clock; F04/F06
set one); TanStack's 1 s default `retryDelay` before a bid's retry (F06 decides); `"sideEffects": false` will apply
to F01c's mock entries (start the worker by explicit call); `@tanstack/react-query` is now a peer of `@drop/api`;
`--check-generated` can't catch a hand edit to `contracts/` itself plus a regenerate (only `--check` against
drop-backend does — the SessionStart hook runs it); `ws-events` `serverTime`/`deadlineAt` precision isn't pinned to
milliseconds (contract request).

**Fix proofs** (each new test run against the code before its fix, then after; `scratchpad/before-fixes.txt` and
`mutate/fixes.json`):

- Q1 "a fetch failure is NETWORK, with its cause" — before: `expected undefined to be an instance of Error`;
  "a failing getToken is UNKNOWN…" and "a 2xx whose body can't be read is UNKNOWN…" — before: `expected { code:
  'NETWORK' } to deeply equal { code: 'UNKNOWN' }`. After: pass.
- Q2 "a query gets NETWORK (G3)…" — before: `expected 'paused' to be an instance of ApiError`; "a chargeable
  action gets its answer…" — before: paused (no answer within 1 s). After: pass. Mutation (networkMode removed):
  caught.
- M1 "after no answer twice (NETWORK) / a gateway 504 (UNKNOWN) the outcome is unknown: Try again re-sends the
  same variables" — before: `expected false to be true` (no unknown-outcome notion). After: pass, MSW saw
  `[k, k, k]` / `[k, k]`.
- SEC1 "never sends the token to another host" — before: `expected [ 'Bearer access-1' ] to deeply equal [ null ]`;
  mutations (check removed; prefix without path boundary): caught.
- SEC2 "refuses a path param that would leave its path" — before: the request reached `${BASE}/registrations`.
- SEC3 "refuses a symlink…" — before: exit 0, the outside file copied in. Mutation (destination check removed):
  first **missed** (the scan of `contracts/golden/` also refused the link); added a symlinked `ws-types.ts` case
  → caught.
- Q5 "regenerates from our own copy…" — before: message without `CONTRACTS_SRC=contracts`. After: pass.
- S2 "defaults to ../drop-backend/contracts…" — passed before (the behaviour existed); mutation (another default
  folder): caught.
- Q3 strict check — mutation (shortfall coerced with `Number()`): caught. Q4 — mutation (RFC 3339 check removed):
  caught. L3/L4 "the samples tell one consistent story" — mutations (bid shortens the clock; pong a year off;
  wrong phase index): caught.

## Gaps

- **Real telebirr WebView / Android**: nothing in F01b runs there; `networkMode: "always"` and the token handling
  are proven in Node (MSW + TanStack), not on a phone.
- **CI not run**: the repo still has no remote; the new `--check-generated` step in `pnpm check` is proven locally
  and on a fresh clone only.
- **TypeScript peer**: openapi-typescript declares `typescript ^5.x`; pnpm warns, generation on 6.0.3 is proven
  by the tests and `--check-generated`. A future openapi-typescript or TS release may change output → `pnpm check`
  fails, regenerate with `CONTRACTS_SRC=contracts pnpm contract:sync`.
- **Replay semantics**: the key reuse is proven against MSW; whether drop-backend replays bids, top-ups and returns
  on a repeated key is undocumented (contract request).

## What changed

- `pnpm contract:sync` copies drop-backend's contract, writes `VERSION`, refuses a lower or non-semver version and
  symlinks, and regenerates the REST and live types; `--check` reports drift; `pnpm check` fails on stale types.
- `@drop/api`: the typed client (bearer per request, only to the API; safe path params), branded idempotency keys,
  `toProblem()`/`ApiError`/`unwrap()` with every contract code plus `NETWORK`/`UNKNOWN`, retry policies,
  `isOutcomeUnknown()` and the mini-app's `QueryClient` defaults (`networkMode: "always"`).
- `@drop/live`: generated message types, `Base`/`DropMessage`, one schema-checked sample per message.
- The `frontend-patterns` skill and package READMEs now describe the real API layer, including what to do when a
  chargeable action's outcome is unknown.

## Deviations from the design

None (no UI). `toProblem()` follows the contract over design-spec §6 for `EXCLUDED` (no `breakUntil`; plan.md
contract observations, F10 follow-up).

## Contract requests

None written yet — F01b needs no contract change. Gaps for drop-backend, with the task that needs each (write them
with `/contract-request` when you choose; contract-keeper recommends the first three before F01c):

1. 401 `UNAUTHENTICATED` on every bearer-secured operation, and which operations return `CONSENT_REQUIRED` (which
   status) — F01c mocks, F02 session/A1.
2. Name the codes on the bare 409s: leave `CANNOT_LEAVE_PAID`, top-up `BALANCE_CAP`, return `INSUFFICIENT_REFUNDABLE`
   — F01c scenarios, F07, F10.
3. `DropDetail.product` requires both `image` (summary) and `images` (Product) via `allOf` — F01c fixtures, F04 A3.
4. Idempotent replay (same key → same status and body) on bids, top-ups and returns, and the answer to a concurrent
   duplicate — F06, F07, F10 (money M4).
5. Live: a `you` right after every snapshot; `pausedAt` (or remaining time) on `paused` and PAUSED snapshots; a
   marker or `fromSeq` when bid events are merged under load; a heartbeat or stale timing that fits the 5 s ping;
   millisecond precision on `serverTime`/`deadlineAt` — F05.
6. `EXCLUDED` → G6 needs an end time (`breakUntil` exists only on `ON_BREAK`) — F10.
7. Tidy: `minimum: 0` on `Problem.shortfallSantim` and `lateByMs`; `ws-events` `$defs/base` requires `type` without
   declaring it.

## Follow-ups

- **F01c**: replay only committed results for a repeated key in the mock store (a stored 409 `INSUFFICIENT_FUNDS`
  would block the A4b re-join forever); start the worker by explicit call (`"sideEffects": false`); keep mocks out
  of the production import graph.
- **F02**: leave the bearer off `security: []` operations or confirm with drop-backend (C1); clear the session
  inside `getToken`/401 handling — a failing `getToken` surfaces as `UNKNOWN`, not as "offline".
- **F04**: request timeout (AbortSignal) so a hung request becomes `NETWORK`; focus-refetch/`staleTime` default (P1);
  ESLint rule banning a raw `"Idempotency-Key"` header outside `packages/api` (M5); `parseId()` for `?id=`; confirm
  whether telebirr reloads or relaunches the WebView (M3).
- **F05**: the live-protocol gaps (L1, contract request 5); only `bid` events dedupe by `seq` (L2).
- **F06**: `retryDelay` for a bid's automatic retry; the C8 toast without `lateByMs` (it's optional).
- **F07/F10**: opt top-up and return into `shouldRetryMutation` only once replay is documented (M4); G6 for
  `EXCLUDED`.
