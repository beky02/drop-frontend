# F01c — plan

Branch `task/F01c-msw-mocks-api-mode`.

**Plan gate (20 Nov 2026): approved, with the split.** This run builds the contract-true mocks (spec AC 1, 3);
the mini-app's API mode, the browser worker and the mock-free gate move to the new task **F01d** (spec AC 2, 3).
Part 2 below is F01d's starting design.

## Understanding

Every later task (F02–F10) must run, test and screenshot without drop-backend. F01c gives them one set of MSW
handlers for the 28 user-facing operations, typed from `contracts/openapi.yaml` and proven against it at runtime:
each answer, fixture and error override validates against the schema the contract declares for that status.
Behind the handlers sits a small in-memory server — Selam_42 with ETB 85 and 2 free bids, the live Galaxy A17,
the upcoming LG 55" TV, results D1–D4 — that takes money only where the server would, replays a repeated
`Idempotency-Key`, logs every request for assertions, and can be told per test to answer any error code the
contract declares. The mock plays the server, but it is not the engine: limits, breaks, phases and late bids
come from overrides, never from rules it invents.

## Doc conflicts and decisions

**No conflict needed your answer before building.** At the gate you approved the plan with the split; the rest
are decisions and contract observations.

**Decisions**

1. **Split** (Sub-tasks): ~1,800 changed lines for the mocks alone (~1,150 source, much of it fixture data;
   ~600 tests), ~700 more for the API mode, worker and gates. Together ~2,500, over the ~1,500 review limit. The
   seam is clean: F01d only consumes `@drop/api/mocks` and adds the browser entry.
2. **Typed handlers with `openapi-msw` 2.1.1** (peer `msw ^2.10.5 || ^3.0.0`, published 27 Oct 2026, so it
   passes `minimumReleaseAge`). `createOpenApiHttp<paths>({ baseUrl })` type-checks each path, its params, query
   and request body, and `response(status).json(body)` only accepts a status and body the contract declares for
   that operation — so a handler that answers an undeclared status or a wrong shape fails typecheck. Problems go
   out as `application/problem+json`. (I installed it while reading its types; it is in the working tree, not
   committed. If you reject it I hand-write `http.*` handlers with `satisfies` instead.)
3. **Entries** (decided in F01b): `@drop/api/mocks` (environment-neutral: `createMockApi()`, scenarios,
   fixtures, `MOCK_BASE_URL`, types) and `@drop/api/mocks/node` (`setupMockServer()` for Vitest). The browser
   entry `@drop/api/mocks/browser` is F01d's (it needs the worker and the API mode to be tested). `msw` and
   `openapi-msw` move to `dependencies` of `@drop/api` (only the mock entries import them); a test proves the
   main entry's import graph contains neither `./mocks` nor `msw`.
4. **Mock base URL `https://api.drop.test/v1`** (`MOCK_BASE_URL`, overridable). `.test` never resolves, so a
   request that escapes the mock fails as `NETWORK` instead of reaching a real server.
5. **One state per `createMockApi({ now, baseUrl, liveUrl })`**: no module-level state, so parallel tests and
   the browser each get their own. Times are built from the injected `now` (default: the real clock).
6. **What the mock decides itself** (each from a contract field or description, recorded as "the mock's
   reading"): join — already registered → 200 with the original `JoinResult` (contract: "already joined"),
   `registrationClosesAt` passed → `JOIN_CLOSED`, balance < entry fee → `INSUFFICIENT_FUNDS` with the real
   `shortfallSantim`; bid — drop not `LIVE` → `NOT_LIVE`, not registered → `NOT_REGISTERED`, `expectedBidNumber` ≠
   next → `FEE_CHANGED`, already the leader → `ALREADY_LEADING`, 10 bids used → `NO_BIDS_LEFT`, `useFreeToken`
   with a token → `FREE_TOKEN` (no charge), else balance < fee → `INSUFFICIENT_FUNDS`; leave — entry paid →
   `CANNOT_LEAVE_PAID`; top-up — balance + amount > `balanceCapSantim` → `BALANCE_CAP`; return — amount >
   `refundableSantim` → `INSUFFICIENT_REFUNDABLE`; award — not the winner → 403 `FORBIDDEN`; unknown drop → 404.
   **Never decided by the mock** (overrides only): daily/monthly limits, breaks, exclusion, `FLAG_OFF`,
   `TOO_LATE`, `RATE_LIMITED`, auth failures. The fee is `ladderSantim[bidNumber − 1]` of the drop; a bid sets
   `deadlineAt = max(current, now + resetS of the phase for the elapsed time)` — a stand-in, not the engine
   (core-ts lands in F02; follow-up below).
7. **Idempotent replay.** Keys are scoped to (method, resolved path). Only a **2xx** answer is stored (F01b
   follow-up: a stored `INSUFFICIENT_FUNDS` would block the A4b re-join forever); the same key then gets the same
   body again — join as **200** (the contract's "idempotent replay"), the others with their original status
   (contract request 004: replay is documented only for join). Replays are marked in the log. A write without a
   valid UUID key answers **400 `VALIDATION`** — a guard, not a scenario (the contract requires the header but
   declares no answer for its absence; added to contract request 004). Request bodies are not validated beyond
   that (the generated types already shape them).
8. **Auth isn't enforced** (contract request 001: user operations declare no 401). A bearer header only changes
   what the contract says depends on it: `isRegistered` on `GET /drops` items. The log records
   `authenticated: true|false`, never the token.
9. **Request log**: `{ op, method, path, query, idempotencyKey, authenticated, body, status, replayed,
   scenario }` per request, in order, including override answers and network failures.
10. **Overrides ("scenarios")**: `"<alias>:<CODE>"` for every (operation, declared error status, code), 27 in
    all, plus `"<alias>:NETWORK"` (fetch rejects) for each of the 28 operations. Used as
    `mock.use("bid:TOO_LATE")` (until `reset()`) or `mock.use("join:NETWORK", { once: true })`; extras can be
    passed (`{ shortfallSantim }`). Default extras come from the design: join shortfall ETB 4 (A4b), bid
    shortfall ETB 6 (C9a: balance 4, next bid 10), `lateByMs` 400 (C8 "0.4 s"), `breakUntil` now + 24 h. Codes
    on bare-Problem statuses are the ones their names imply: leave `CANNOT_LEAVE_PAID`, top-up `BALANCE_CAP`,
    return `INSUFFICIENT_REFUNDABLE` (contract request 002), and, named by the status alone, award 403 `FORBIDDEN`,
    bid 429 `RATE_LIMITED`, auth 401 `UNAUTHENTICATED`, detail 404 `NOT_FOUND` (review round 1, C9). Override problems carry an English `title` (the UI switches on
    `code`, never shows it).
11. **Contract validation (AC 1)**: ajv 2020-12 + ajv-formats (new devDependencies of `@drop/api`, the versions
    `@drop/live` already uses) loads `openapi.yaml` once; each check compiles the JSON pointer of the schema the
    contract declares (components or inline), with the `example` keyword allowed and `strictRequired: false`
    (as in F01b). 204 must be empty; CSV must be `text/csv`; problems `application/problem+json`.
12. **Sample data** (fixtures, `satisfies Schemas[…]`, from design-spec §4/§5/§8, the PRD and the golden CSVs):
    - **Selam_42**, `phoneMasked` `+251 9•• ••• •42` (§8.4), own number `+251912345142` (F02's telebirr mock),
      KYC name `Selam Tesfaye` (private, E1 only), consented `2026-11-19`, locale `am`, show-my-number **OFF**
      (§8.3), reminders on, SMS off; limits ETB 300 / 2,000 (F5), no break; **balance ETB 85**, **2 free bids**,
      cap ETB 1,000 (contract example), refundable ETB 85.
    - **Galaxy A17** — `LIVE`, started 40 min ago (phase 3 "Hot · 1:00"; final phase in 5:00), deadline in 47 s
      (C5), entry ETB 10, ladder **2, 3, 5, 8, 10, 15, 20, 25, 30, 40** (= `fee_ladder_cases.csv`), max spend
      **ETB 168** (= the CSV's last cumulative), phases `[(0,300),(1200,180),(2100,60),(2700,30)]` (=
      `clock_cases.csv`), 3 h safety stop, **1,284 joined**, 312 bids, reference ETB 33,000 (PRD §9). Selam_42
      registered, bids 1–4 (spent **ETB 28**), next bid #5 at ETB 10, leader **Meron_19** (C5 "outbid by
      Meron_19"). Public log: the last 12 bids, Meron_19 last; `phoneMask` only for bidders who opted in, `null`
      for Selam_42 (OFF).
    - **LG 55" TV** — `SCHEDULED`, starts in **5:14:30** (A3), joining closes at the start, entry ETB 10, same
      ladder, **2,140 joined**, not joined by Selam_42 (A4: "ETB 85 → 75").
    - **Results**: D1 won — an earlier Galaxy A17 drop Selam_42 won (entry 10 + bids 1–2, ETB 15), claim
      `UNCLAIMED`; D2 lost — an earlier LG 55" TV drop (entry ETB 20 + bid 1, ETB 22) won by **Abel_77**;
      D3 cancelled (reason text, everyone refunded — Selam_42 wasn't in it, so `refundedSantim`/`mine` are
      `null`: the design copy has no ledger label for a refund, and I don't invent money copy); D4 no winner.
    - **Ledger** (newest first, one page): `Top-up · telebirr +100 → 100`, D1 entry/bids → 85, D2 → 63,
      `Top-up · telebirr +50 → 113`, Galaxy entry + bids 1–4 → **85**. Every row's `balanceAfterSantim` is the
      previous one plus its amount, from zero. Labels use only the design's three row templates
      (`wallet.topupRow`, `entryRow`, `bidRow`) in the user's locale (am/en; `om` → en).
    - Hashes are honest placeholders (`mock-…`), not a real chain; the share text is `<product> · DROP` (no
      invented copy); the support number is the design's `[SUPPORT NUMBER]` placeholder; the live ticket URL is
      `wss://api.drop.test/v1/live` until F05's fake server sets its own.
13. **State changes the mock makes** (and nothing else): consent; preferences; limits (lower → now, raise →
    pending + `pendingEffectiveAt` now + 24 h — the contract's summary); break (`breakUntil` = now + duration);
    join (balance, registration, entry ledger row, joined count); leave (free drops); bid (balance or free
    token, my state, leader, seq, deadline, public log, ledger row); top-up (order `PENDING`; after
    `db.topupPendingPolls` polls, default 1, it ends `db.topupOutcome`, default `PAID`, which credits the balance
    and adds the ledger row); return (202 `PENDING`, balance untouched — F10 decides with drop-backend); claim
    (`DETAILS_CONFIRMED`, phone); callback (`CALLBACK_REQUESTED`); support case (an id). Tests change anything
    else through `mock.db`.

**Contract observations** (new; none blocks F01c):

- The contract has no `operationId`s, so the scenario aliases (`join`, `bid`, …) are ours. Not worth a request.
- Which `DropStatus` values belong to the Home tabs is our reading: live = `LIVE`, `PAUSED`; upcoming =
  `SCHEDULED`, `POSTPONED`; results = the rest. F04 confirms with drop-backend if it matters.
- A missing or reused-with-another-body `Idempotency-Key` has no declared answer → added to contract request 004.
- Only `GET /drops/{dropId}` declares 404 and only `GET /awards/{dropId}` declares 403 → contract request 007
  (written while implementing).
- Still open from F01b: 001 (401/consent), 002 (409 codes), 003 (`image` + `images`), 004 (replay) — the mock
  follows the reading each one states under "Until it lands".

**Settled, not raised:** TDD §9's Vite and `/drop/:id` (ADR-F01); the mock answers with problem+json, not TDD
§7's `{code, message, details}`.

## Design

No screen, live field, i18n key or ETB amount on screen is added in F01c.

**`packages/api/src/mocks/`**

| File | Exports / role |
| --- | --- |
| `operations.ts` | `type UserOperation` (`"POST /drops/{dropId}/bids"` …, derived from `paths` minus `/admin`, `/webhooks`); `OPERATIONS`: op → alias and its declared error statuses and codes (`satisfies` a type that only allows statuses the op declares) |
| `fixtures.ts` | `createFixtures(now)` → `Me`, `Wallet`, drops (`DropDetail`), my drop states, public bids, results, claims, ledger, sessions; `FIXTURE_IDS` (stable UUIDs) |
| `store.ts` | `createMockDb(now)` (mutable state), the idempotency store, the request log |
| `handlers.ts` | `createHandlers(db, { baseUrl, liveUrl })`: one openapi-msw handler per `UserOperation` (`satisfies Record<UserOperation, …>`) |
| `scenarios.ts` | `SCENARIOS` (every `alias:CODE` and `alias:NETWORK` name), `scenarioHandler(name, extras)` |
| `index.ts` | `createMockApi(options)` → `{ handlers, db, log, scenario(name, opts), reset() }`; `MOCK_BASE_URL`; types |
| `node.ts` | `setupMockServer(options)` → the above + MSW `server`, `use(name, opts)`, `listen()`/`close()` |

```ts
// Vitest (any package that tests API behaviour)
const mock = setupMockServer();
beforeAll(() => mock.listen()); afterEach(() => mock.reset()); afterAll(() => mock.close());
const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
mock.db.wallet.balanceSantim = 600;              // A4b: balance ETB 6
mock.use("join:NETWORK", { once: true });          // first try gets no answer
// … then assert: mock.log.map((r) => r.idempotencyKey) → [k, k]
```

**Gates:** `pnpm check` runs the new tests through `turbo run test` (`@drop/api`). No new script.

### Part 2 — F01d: API mode, worker and the mock-free gate (starting design; F01d's plan settles it)

- `createApiClient({ …, ready })`: an optional `() => Promise<void>` awaited before every request (before the
  token); if it rejects the request fails as `UNKNOWN` with its cause.
- `NEXT_PUBLIC_API_MODE` is resolved in `next.config.ts` (function config, by phase): unset → `mock` for
  `next dev`, `live` for `next build`; anything else throws; the resolved value is inlined through `env`.
  `scripts/api-mode.mjs` holds the resolver and, run by the mini-app's `dev`/`build`, copies `msw`'s
  `mockServiceWorker.js` into `public/` (git-ignored) in mock mode and removes it in live mode.
- `apps/miniapp/src/lib/api.ts`: the app's one client (`MOCK_BASE_URL` in mock mode; `NEXT_PUBLIC_API_BASE_URL`,
  default the contract's local server, in live mode — F12 pins production); in mock mode `ready` lazily
  `import()`s `src/lib/mocks.ts` → `@drop/api/mocks/browser` and starts the worker once (warmed on mount).
  `getToken` returns null until F02.
- `@drop/api/mocks/browser`: `startMockWorker({ baseUrl })` → MSW `setupWorker`; unhandled requests to the API
  host error, everything else bypasses; scenario names from `sessionStorage["drop.mocks"]` are applied at start;
  `window.__dropMocks = { ready, use, reset, db, log }` for Playwright.
- Lint: in `apps/miniapp`, `msw*` and `@drop/api/mocks*` only from `src/lib/mocks.ts`.
- `scripts/check-mock-free.mjs` (+ tests): fails on `mockServiceWorker.js` or MSW/mock markers anywhere in
  `out/`; `--expect-mock` fails if a mock build lacks them (so the markers stay true when MSW changes).
  `pnpm verify`: check → clean + live build → static `--out` → mock-free → size → clean + mock build →
  `--expect-mock` → Playwright (smoke, a11y, new `e2e/mocks.spec.ts`) → dev. `pnpm screens` builds mock.
  If Turbopack keeps the dead `import()` chunk in a live build, live mode aliases the mocks module to a stub.

## Screens and states

None: `touches_ui: false`, no frame, nothing visible changes.

## Files

| File | Why |
| --- | --- |
| `packages/api/src/mocks/{operations,fixtures,store,handlers,scenarios,index,node}.ts` | the mocks (Design) |
| `packages/api/src/mocks/contract.test.ts` | AC 1: coverage and schema validation of fixtures, default answers, state-driven answers and overrides |
| `packages/api/src/mocks/store.test.ts` | money, replay, log, state, overrides, isolation |
| `packages/api/src/mocks/fixtures.test.ts` | the design sample data, golden ladder/phases, ledger chain, times from `now` |
| `packages/api/src/entry.test.ts` | the main entry never imports the mocks or msw |
| `packages/api/package.json`, `pnpm-lock.yaml` | `./mocks`, `./mocks/node` exports; `msw`, `openapi-msw` deps; `ajv`, `ajv-formats` devDeps |
| `packages/api/README.md` | the mocks: entries, sample data, scenarios, log, replay |
| `.claude/skills/frontend-patterns/SKILL.md` | Tests section names the real mock API (the skill asks each layer's task to update it) |
| `docs/contract-requests/004-idempotent-replay.md` | add: missing key and key reuse with another body |
| `docs/contract-requests/007-not-found-and-forbidden.md` | new (while implementing): 404 for unknown ids and 403 on claim/callback aren't declared; 400 for a malformed request (review round 1) |
| `docs/contract-requests/008-free-tokens-and-pending-returns.md` | new (review round 1): the free-token and pending-return readings the mock had to pick |
| `docs/tasks/F01c/{spec,plan,report}.md`, `docs/tasks/F01d/spec.md`, `docs/tasks/README.md`, `docs/tasks/F01/spec.md` | split and status |

**Changed while implementing** (each with its reason):

- `packages/api/src/mocks/respond.ts` (new): the request log, the Idempotency-Key guard and replay, and the problem
  helpers are shared by `handlers.ts` and `scenarios.ts`, so they live in their own module.
- An unknown drop or order on an operation that declares no 404, and a claim or callback by someone who isn't the
  winner (no 403 declared), answer `404 NOT_FOUND` / `403 FORBIDDEN` outside the contract: there is no declared
  answer, and inventing a success for a drop that doesn't exist would lie. `contract.test.ts` lists these as the
  only undeclared answers; contract request 007 asks drop-backend to declare them.
- `OPERATIONS` types an operation without error statuses as `Record<string, never>`: the mapped type collapsed to
  `{}`, which accepted any status (found by the mutation proof).
- The claim handlers check only that a claim exists: claims exist for the winner alone, so a separate winner check
  was redundant (found by the mutation proof).
- A bid with `useFreeToken` and no token left is paid from the balance; `feeSantim` on a free-token bid is the
  ladder fee and `paidWith` says it was a token (the contract doesn't say; PRD §4.2 "a token replaces the fee").
- `GET /drops/{dropId}/bids` pages over the bids the mock keeps (the last 12 of the Galaxy A17, seq 301–312), not
  the drop's whole history.

**Review round 1 changes** (report.md, Review findings; each amends a decision above):

- Decision 5: the sample data is built at the mock's clock on **first use** after creation or `reset()`, not at
  creation (Q1: fake timers set in `beforeEach` apply).
- Decision 7: a duplicate still in flight waits for the first answer (Q3); the same key with a different body is
  refused **422 `VALIDATION`** (C5, as contract request 004 proposes); an override on a write still refuses a
  missing key (C4); an unreadable JSON body is 400 `VALIDATION` (Q5).
- Decision 6: money inputs (top-up and return `amountSantim`, limits) must be integer santim at the contract's
  minimum, else 400 `VALIDATION` (M2 — an exception to "no body validation", for money only); `GET /drops` needs
  a known tab (Q5); an accepted return holds its amount out of `refundableSantim` (M1); the balance cap counts
  pending top-ups (M5); leaving is refused once anything was spent, not only the entry fee (M10); claims need a
  session (SEC3); `PATCH /me/preferences` keeps only the contract's fields (C2). The free-token and pending-return
  readings go to contract request 008 (S1, M9).
- Decision 10: `<alias>:LOST` for every write — the server acts and stores its answer, the answer is dropped (Q2);
  the shortfall default comes from the state when the balance is short (M7); an extra field on another code's
  scenario throws (C3).
- Decision 9: the log redacts `authCode`/`refreshToken` and masks `contactPhone` (SEC1); `setupMockServer()`
  records unhandled requests and `reset()` fails on any (Q4).
- Decision 12: product images are `https://cdn.drop.test/products/*.svg` (SEC4; F01d serves them);
  `deliveryTerms` and D3's `cancelReason` are placeholders (`[DELIVERY TERMS]`, `[CANCEL REASON]`) like the
  design's `[STORE]`; the claim deadline is the TDD's closed + 14 days (was 7).
- Decision 11: AC 1's check also refuses any field the contract doesn't declare (C1: its schemas don't set
  `additionalProperties: false`), and the answers outside the contract are checked on every operation they apply
  to (C8).

## Acceptance criteria → tests

Test names as in the code (`describe` › `it`); files under `packages/api/src/`.

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 every user-facing op has a handler | `mocks/contract.test.ts` › coverage › "every user-facing operation in openapi.yaml has a handler, and no other" | the 28 ops read from the YAML (minus `/admin`, `/webhooks`) = `USER_OPERATIONS` = the method + path of every MSW handler; typecheck also fails on a missing op or handler (`satisfies` / `Record<UserOperation, …>`) |
| | › "the error statuses and codes the mocks override are exactly the ones the contract declares" | each op's 4xx statuses from the YAML = `OPERATIONS[op].errors`; codes listed in a 409 description = ours; a bare Problem → one code; `ErrorCode` enum = `ERROR_CODES` |
| | › "the writes that need an Idempotency-Key are exactly the operations whose contract requires one" | `WRITES` = ops with the `IdempotencyKey` parameter |
| | › "there is a scenario for every declared code, a NETWORK one per operation and a LOST one per write" | 27 coded + 28 NETWORK + 12 LOST names |
| | › "any non-2xx status the contract adds counts as an error status (typecheck)" | `expectTypeOf` on `ErrorStatusOf` |
| 1 every fixture validates | › fixtures › "%s validates against components.schemas.%s" (56 rows) | Me, Preferences, Limits, 6 DropDetails, 4 DropResults, the claim, 12 PublicBids, 24 LedgerEntries (am + en), 6 MyDropStates |
| 1 every handler's answer validates | › default answers › "%s answers a status it declares, with a body that validates" (28 rows) | typed request through `createApiClient` against `setupMockServer()`; the raw response: status declared, content type, body vs the declared schema (204 empty, CSV text) |
| | › state-driven answers › "%s" (30 cases: join short/closed/already joined/replay, leave paid/free, every natural bid refusal, free-token bid, top-up cap/paid/failed, return over refundable, award 403, detail 404/anonymous, Home tabs, results D1–D4 and live, limits raised, 6-month break, ledger in English, an empty daily hash) | each answer validated the same way; the expected status and code |
| | › "answers outside the contract are problem+json with a contract code: 400 for a missing key or a malformed request, 404 for an unknown id, 403 for a claim that isn't yours, 422 for a reused key (contract requests 004, 007)" | every write without a key, every drop or order operation with an unknown id (12), claim/callback by another user and without a session, `GET /drops` without a tab, an unreadable body, birr sent as santim, a reused key — each valid problem+json with a contract code |
| 1 every error override validates | › overrides › "%s answers %d with code %s and validates" (27 rows) | status and code declared for that op; body vs `Problem`; `shortfallSantim`/`lateByMs`/`breakUntil` present on their code only |
| | › "%s makes fetch reject (NETWORK)" (28 rows) | `toProblem()` → `NETWORK` |
| | › "%s carries out the write, then loses the answer (NETWORK)" (12 rows) | `NETWORK` for the client, a 2xx in the log |
| 1 no field outside the contract | every `checkSchema`/`checkAnswer` above also runs `unknownFields()` | the contract's objects are open (`additionalProperties` unset), so this closes them, following `allOf` |
| 1 (scope) state, replay, log, overrides | `mocks/store.test.ts` › join › "takes the entry fee once: the same key replays 200 with the same body, a new key answers 200 already joined", "a refused join (INSUFFICIENT_FUNDS) isn't stored: after a top-up the same key joins (A4b)", "JOIN_CLOSED once joining has closed, and nothing is charged" | balance, ledger, joined count, my state and `replayed`/keys in the log |
| | › bid › "charges the ladder fee for the bid number and makes Selam_42 the leader", "the same key replays the accepted bid without charging again", "FEE_CHANGED when expectedBidNumber isn't the next one; nothing is charged", "ALREADY_LEADING after her own bid", "NO_BIDS_LEFT after 10 bids", "a free token pays instead of the balance", "INSUFFICIENT_FUNDS with the shortfall when the balance is short (C9a: balance ETB 4, next bid ETB 10)", "NOT_LIVE before the start, NOT_REGISTERED in a drop she didn't join" | exact santim, deadline, seq, public log, `GET /drops/{id}/me` |
| | › top-up › "is PENDING until polled, then PAID credits the balance once, with a ledger row in the user's locale", "a FAILED payment never credits", "BALANCE_CAP when the top-up would pass the cap" | |
| | › guard › "a write without a valid Idempotency-Key is refused (400 VALIDATION) and changes nothing" | no key and a non-UUID key |
| | › request log › "records op, path, query, key, body, status and replays — and never the token" | the whole log; the token string absent |
| | › overrides › "an override answers until reset, changes nothing and is logged with its name", "once: true answers once, then the mock server answers again", "extras replace the default amounts" | |
| | › state › "two mock APIs never share state, and reset() restores the sample data", "lowering a limit applies now; raising one waits 24 h (pending)", "consent: a first-time user gets consentRequired until POST /me/consent", "a break starts now and lasts the chosen duration", "the locale preference picks the language of the ledger labels" | |
| | › lists and claims › "Home tabs: live, upcoming and results (newest first); isRegistered only when signed in", "the winner confirms her details and asks for a call back; anyone else gets 403 FORBIDDEN" | |
| 1 (scope) review round 1 | `mocks/store.test.ts` › clock › "test %i: the live Galaxy A17 has 0:47 left at the test's clock"; lost answers › "join:LOST joins on the server but loses the answer; the retry with the same key gets the replay"; returns › "an accepted return holds what it returns: returning the same ETB 85 again is refused"; money inputs › "amounts must be integer santim at the contract's minimum (400 VALIDATION), and nothing moves", "an unreadable JSON body is 400 VALIDATION, and GET /drops needs a known tab", "the balance cap counts top-ups that are still pending"; idempotency › "two in-flight requests with one key make one order; the second gets the first one's answer", "the same key with a different body is refused (422 VALIDATION) and changes nothing", "an override on a write still refuses a missing key", "leaving after a paid bid is refused (CANNOT_LEAVE_PAID), even in a free-entry drop"; overrides on state › "join:INSUFFICIENT_FUNDS takes its shortfall from the balance when it is short, else the design's ETB 4", "an extra that belongs to another code is refused"; privacy › "the log keeps no credentials and no full phone number", "a claim needs a session: anonymous callers get 403 FORBIDDEN", "PATCH /me/preferences keeps only the contract's fields"; unhandled requests › "a request no handler answers is recorded, and reset() fails the test" | each failed before its fix (report.md, Fix proofs) |
| 1 (scope) design sample data | `mocks/fixtures.test.ts` › design sample data › "Selam_42: ETB 85, 2 free bids, limits ETB 300 / 2,000, number hidden (design-spec §8.3, §8.4)", "Galaxy A17: the golden fee ladder and phases, max spend ETB 168, 1,284 joined, live in the Hot phase", "Selam_42 placed bids 1–4 in the Galaxy A17 (ETB 28 with the entry) and Meron_19 leads (C5)", "LG 55\" TV: upcoming, starts in 5:14:30, 2,140 joined, ETB 10 entry, not joined by Selam_42 (A3, A4)", "results: D1 won by Selam_42, D2 won by Abel_77, D3 cancelled, D4 no winner", "the ledger starts from zero and adds up to the ETB 85 balance, row by row", "every time in the sample data follows the injected now", "the claim deadline is 14 days after the close (TDD: claim_deadline = closed_at + 14 days)", "product images are https URLs on the mock's .test host, never data: URIs" | ladder and phases read from `contracts/golden/fee_ladder_cases.csv` and `clock_cases.csv` |
| — main entry stays mock-free | `entry.test.ts` › @drop/api entry › "the main entry imports neither the mocks nor msw", "the mock entries are separate exports" | static and dynamic import graph from `src/index.ts`; `package.json` exports |
| 3 `pnpm verify` green on a fresh clone | fresh clone → `pnpm install --frozen-lockfile` → `pnpm verify` | output in report.md |

## Risks

- **Mocks that lie** (the main risk): a mock looser than the contract lets features pass against answers the
  backend never gives. Covered by AC 1's runtime validation of every answer and override, openapi-msw's
  compile-time status/body check, and decision 6's short list of what the mock decides (everything else is an
  explicit override). The contract requests 001–004 list where the contract is silent and what the mock does.
- **Money** (money-reviewer): santim integers only; the fee comes from the drop's ladder, the shortfall from
  state; a refused action is never stored for replay; a replay never charges twice (tests assert balance and
  ledger after each call). The mock is not a reference for product rules (decision 6).
- **Security** (security-reviewer): the log never stores the token; the mock base URL can't resolve; F01c
  adds no `NEXT_PUBLIC_` variable, no browser code and nothing to the mini-app; new deps are npm-registry,
  past the release-age rule, no install scripts. The live-build proof is F01d's.
- **Privacy**: other bidders' `phoneMask` only when they opted in; Selam_42's full number only in her own claim
  (E1/E2) — CLAUDE.md rule 9.
- **Bundle** (perf-budget): nothing reaches the mini-app in F01c (`sideEffects: false`; entry test); `pnpm size`
  compared with F01b's 211.96–212.20 kB.
- **Tooling newer than my training** (MSW 3, openapi-msw 2): APIs read from their installed types and README.
- Live/clock: the bid `deadlineAt` stand-in isn't golden-exact; nothing in F01c renders it, F05/F06 use the WS
  snapshot, and the follow-up moves it to core-ts.

## Out of scope

F01d (Part 2): `NEXT_PUBLIC_API_MODE`, the worker, the browser entry, the client's `ready`, the mock-free check,
the verify/screens wiring, `e2e/mocks.spec.ts`. Also: per-feature query hooks and one-feature scenarios (their
tasks), the fake WS server (F05), session (F02), mock state across reloads (F04/F07), admin mocks (F11), request
body validation in the mock.

## Sub-tasks

F01c is ~2,500 changed lines (tests included; lockfile excluded), over the ~1,500 limit, so it is split:

- **F01c — MSW mocks** (this run): spec AC 1 and 3; the Design above.
- **F01d — API mode and the mock-free live build** (`docs/tasks/F01d/spec.md`, depends on F01c): F01c spec AC 2
  and 3; Part 2 above.

F01 is done when F01a–F01d are.
