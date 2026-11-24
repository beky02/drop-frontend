# @drop/api

The typed client for the DROP API (ADR-F02). Paths, params, bodies and responses come from
`src/schema.d.ts`, generated from `contracts/openapi.yaml` by `pnpm contract:sync` — never edit it.

| Export | What |
| --- | --- |
| `createApiClient({ baseUrl, getToken, fetch? })` | openapi-fetch client; sends `Authorization: Bearer <token>` when `getToken()` returns one (read on every request), nothing for spectators |
| `unwrap(api.GET(…))` | the response data, or throws an `ApiError` — use it in every `queryFn` / `mutationFn` |
| `toProblem(error)` | `ApiProblem`: a contract `code` (`shortfallSantim` on `INSUFFICIENT_FUNDS`, `lateByMs` on `TOO_LATE`, `breakUntil` on `ON_BREAK`, `retryAfterS` on `RATE_LIMITED`), `NETWORK` (fetch got no usable answer) or `UNKNOWN` (no contract code: `status`/`rawCode` when the server answered — and `retryAfterS` on a busy 503, the contract's global rule — none when the client itself failed: getToken, an unreadable body). The contract's `INTERNAL` (an unhandled 500, contract 0.1.1) arrives as `UNKNOWN` with `rawCode: "INTERNAL"`: the server may have committed first, so it never ends an action (`ANSWER_CODES` are the codes that do) |
| `newIdempotencyKey()`, `idempotencyHeader(key)`, `isIdempotencyKey(v)` | one key per user action (CLAUDE.md rule 5); the generated types make the header required on every write |
| `queryClientConfig()` | the mini-app's `QueryClient` defaults: query retry policy, `networkMode: "always"` (offline fails fast into `NETWORK` instead of pausing; a retry still pauses while the page is hidden, so it can be sent late) |
| `shouldRetryQuery`, `shouldRetryMutation`, `isOutcomeUnknown` | queries retry a network failure or 5xx twice; chargeable mutations opt in to one retry on a network failure, which re-sends the same key; after `NETWORK`/`UNKNOWN` the outcome is unknown, so "Try again" re-sends the same variables |
| `queryKeys`, `meQuery(api)`, `dropMeQuery(api, id)`… | shared query keys and options: `["me"]` → `GET /me` (F02b); `["drop", id, "me"]` → `GET /drops/{id}/me`, under the drop's prefix (F05b: the live socket's snapshots and a cancelled or postponed drop invalidate it). After a write, invalidate the key, never patch it |
| `paths`, `components`, `operations`, `Schemas` | the generated contract types (`Schemas["DropDetail"]`) |

```ts
const api = createApiClient({ baseUrl, getToken: () => session.accessToken }); // F02 wires the session

const drop = await unwrap(api.GET("/drops/{dropId}", { params: { path: { dropId } } }));

// A chargeable action: the key is made at the tap and lives in the mutation variables.
useMutation({
  mutationFn: ({ dropId, key }: { dropId: string; key: IdempotencyKey }) =>
    unwrap(
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId }, header: idempotencyHeader(key) },
      }),
    ),
  retry: shouldRetryMutation, // a retry re-sends the same variables, so the same key
});

switch (toProblem(error).code) {
  case "INSUFFICIENT_FUNDS": // problem.shortfallSantim → A4b / C9a
  case "NETWORK": // G3, or C10 in the live room
}
// A chargeable action whose outcome is unknown keeps its key: "Try again" → mutate(mutation.variables).
if (isOutcomeUnknown(error)) retryButton.onClick = () => mutation.mutate(mutation.variables!);
```

## Mocks (`@drop/api/mocks`, `@drop/api/mocks/node`)

Contract-true MSW handlers for all 28 user-facing operations (everything but `/admin` and `/webhooks`), typed by
openapi-msw from `schema.d.ts` and validated against `openapi.yaml` at runtime (`src/mocks/contract.test.ts`).
Behind them sits a small in-memory server — one per `createMockApi()` / `setupMockServer()`, never shared — seeded
with the design's sample data, every time relative to the injected `now`:

| Sample | Data |
| --- | --- |
| user | `Selam_42`, `+251 9•• ••• •42`, balance **ETB 85**, no free bids (`freeTokens: 0`, ADR-F09), limits ETB 300 / 2,000, show-my-number OFF, locale `am` |
| `FIXTURE_IDS.galaxy` | Galaxy A17, **live** for 40 min (Hot · 1:00), 0:47 left, entry ETB 10, ladder ETB 2–40, max ETB 168, 1,284 joined; Selam_42 placed bids 1–4 (ETB 28), **Meron_19** leads (C5) |
| `FIXTURE_IDS.lgTv` | LG 55" TV, **upcoming**, starts in 5:14:30, entry ETB 10, 2,140 joined, not joined |
| `won` / `lost` / `cancelled` / `noWinner` | D1 won by Selam_42 (claim `UNCLAIMED`) · D2 won by Abel_77 · D3 cancelled · D4 no winner |
| ledger | top-ups, entry fees and bids that add up to ETB 85, labelled in the user's locale |

```ts
import { FIXTURE_IDS, MOCK_BASE_URL } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";

const mock = setupMockServer();                  // { now: () => new Date(…) } to fix the clock
beforeAll(() => mock.listen()); afterEach(() => mock.reset()); afterAll(() => mock.close());
const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });

mock.db.wallet.balanceSantim = 600;              // any state (A4b: balance ETB 6)
mock.use("join:INSUFFICIENT_FUNDS", { shortfallSantim: 400 }); // any declared code, until reset()
mock.use("bid:NETWORK", { once: true });         // fetch rejects, once
mock.use("join:LOST", { once: true });          // joined on the server, answer lost
expect(mock.log.map((r) => r.idempotencyKey)).toEqual([key, key]);
```

- **Clock**: the sample data is built at the mock's `now` on first use after creation or `reset()`, so fake
  timers set in `beforeEach` apply (`vi.useFakeTimers({ toFake: ["Date"] })`). Always read `mock.db` through the
  mock: `reset()` replaces it.
- **What the mock decides**: balance (join, bid, top-up cap counting pending orders, returns held while pending),
  registration, leaving (refused once anything was spent), the bid number (`FEE_CHANGED`), the leader
  (`ALREADY_LEADING`), the 10-bid cap, the winner's claim. Paid bids only (ADR-F09): every bid is paid from the
  balance (`paidWith: "BALANCE"`), whatever `useFreeToken` says — proposed request 018, ahead of 0.12.0 (which pays
  a usable token when asked; the fixtures hold none, so both agree); check again at its sync. **What it
  never decides**: limits, breaks, exclusion, `TOO_LATE`, `RATE_LIMITED`, `FLAG_OFF`, auth — use a scenario. It is
  not the engine (the bid deadline is a stand-in).
- **Scenarios** (`SCENARIO_NAMES`): `<alias>:<CODE>` for the 27 codes the contract declares (`join:JOIN_CLOSED`,
  `bid:TOO_LATE`…); `<alias>:NETWORK` for every operation (the request never arrives); `<alias>:LOST` for every
  write (the server acts and stores its answer, the answer never arrives — test "Try again" with the same key
  against it, CLAUDE.md rule 5). A shortfall defaults to the real one when the balance is short; an extra field on
  the wrong code throws. Aliases are in `OPERATIONS`.
- **Idempotency**: a repeated key on the same method and path gets the stored 2xx back (join as 200, per the
  contract; marked `replayed` in the log), and a duplicate still in flight waits for the first; a refused answer is
  never stored, so the A4b re-join is re-evaluated.
- **Answers outside the contract** (problem+json, contract requests 004 and 007): 400 `VALIDATION` for a write
  without a UUID v4 key (overrides too), an unreadable body, an amount that isn't integer santim at the
  contract's minimum, or `GET /drops` without a known tab; 422 `VALIDATION` for a key reused with another body;
  404 `NOT_FOUND` for an unknown drop or order; 403 `FORBIDDEN` for a claim that isn't yours or has no session.
  Don't build UI on them as if the contract declared them.
- **Sessions** (F02b, outside the contract — contract request 001): a user operation called with an expired mock
  token (`mock-access-<n>` below `db.auth.accessTokensValidFrom`) answers **401 `UNAUTHENTICATED`** before anything
  runs (no state change, nothing stored; a `LOST` scenario waits for the retry) — on every operation but `/auth/*`,
  the public ones included (what the backend does there is asked in 001). Any other token passes. Expire every
  session so far with `mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1`. `/auth/refresh` rotates:
  only a refresh token the mock issued works, once; reusing one answers 401 and revokes every token issued so far
  (drop-backend B04).
  `/auth/*` never answer 401 for an expired access token; force a failed sign-in or refresh with `auth:UNAUTHENTICATED`
  / `refresh:UNAUTHENTICATED`.
- **The user's own record** (F02b): `createMockApi({ user: { consentVersion: null } })` presets consent and
  preferences (checked: only those fields, with the contract's values) for a first-time user; `onUserChange` gets
  them after `POST /me/consent` and `PATCH /me/preferences`.
- **Request log** (`mock.log`): op, method, path, query, Idempotency-Key, `authenticated`, JSON body, status,
  `replayed`, `scenario` — never the token; `authCode`/`refreshToken` are `[redacted]` and a `contactPhone` is
  masked. `mock.unhandled` lists requests no handler answered, and `reset()` fails the test on any.
- `MOCK_BASE_URL` (exported by the main entry too) is `https://api.drop.test/v1`: `.test` never resolves, so an
  unmocked request fails as `NETWORK`. Product images are `https://cdn.drop.test/products/*.svg`
  (`placeholderImageSvg()`), answered by the browser worker.

### In the browser (`@drop/api/mocks/browser`, F01d)

`startMockWorker({ baseUrl })` registers MSW's service worker (`/mockServiceWorker.js`) on the same mock server and
sets `window.__dropMocks` for Playwright: `ready`, `use(name, options)`, `reset()`, `db`, `log`, `unhandled`. A
test picks scenarios before the page loads with `sessionStorage["drop.mocks"] = JSON.stringify(["drop:NOT_FOUND"])`
(names, or `[name, options]` pairs) in `addInitScript`, or at runtime with `window.__dropMocks.use(…)`. The user's
consent and preferences come from `sessionStorage["drop.mocks.user.v2"]` (`{"consentVersion": null}` for a first-time
user, `{"preferences": {"locale": "en"}}`) and are written back there after every change, so they survive a reload
like a server's (F02b); `reset()` puts back the preset the page started with. An unmocked API request is refused by the worker (a 500 naming it; it never reaches a network) and listed in
`unhandled`; other requests (the app's files) pass through. Everything else is in memory:
every page load starts from the sample data. Only the mini-app's mock mode loads this entry (`apps/miniapp/src/lib`).

`createApiClient({ …, ready })` waits for `ready()` before every request: the mini-app passes its mock-worker start.

**Live tickets (F05b):** the browser mock's `POST /live/ticket` points at the local fake live server,
`LOCAL_LIVE_URL` = `ws://127.0.0.1:4175/v1/live` (`startMockWorker({ liveUrl })` to change it), in the scope a
Playwright test put in `sessionStorage["drop.mocks.live"]` (1–64 letters, digits, `-`, `_`; anything else fails the
start). Node tests keep `MOCK_LIVE_URL` unless they pass `liveUrl`. `mock.fetch(request)` answers one request from the
mock without patching the network (MSW's `getResponse`), for a Node test that also opens real sockets
(`e2e/fake-live-server.test.ts`).

**Built in:** F01b (client, generated types), F01c (mocks), F01d (browser entry, `ready`); feature query hooks arrive
with their tasks.

**Rules:** May import nothing from `apps/` (and only `core-ts` among the packages). `schema.d.ts` is generated
— `pnpm check` fails if it is stale or edited. The main entry never imports the mocks or MSW (`src/entry.test.ts`).
