# @drop/api

The typed client for the DROP API (ADR-F02). Paths, params, bodies and responses come from
`src/schema.d.ts`, generated from `contracts/openapi.yaml` by `pnpm contract:sync` — never edit it.

| Export | What |
| --- | --- |
| `createApiClient({ baseUrl, getToken, fetch? })` | openapi-fetch client; sends `Authorization: Bearer <token>` when `getToken()` returns one (read on every request), nothing for spectators |
| `unwrap(api.GET(…))` | the response data, or throws an `ApiError` — use it in every `queryFn` / `mutationFn` |
| `toProblem(error)` | `ApiProblem`: a contract `code` (`shortfallSantim` on `INSUFFICIENT_FUNDS`, `lateByMs` on `TOO_LATE`, `breakUntil` on `ON_BREAK`), `NETWORK` (fetch got no usable answer) or `UNKNOWN` (no contract code: `status`/`rawCode` when the server answered, none when the client itself failed — getToken, an unreadable body) |
| `newIdempotencyKey()`, `idempotencyHeader(key)`, `isIdempotencyKey(v)` | one key per user action (CLAUDE.md rule 5); the generated types make the header required on every write |
| `queryClientConfig()` | the mini-app's `QueryClient` defaults: query retry policy, `networkMode: "always"` (offline fails fast into `NETWORK` instead of pausing) |
| `shouldRetryQuery`, `shouldRetryMutation`, `isOutcomeUnknown` | queries retry a network failure or 5xx twice; chargeable mutations opt in to one retry on a network failure, which re-sends the same key; after `NETWORK`/`UNKNOWN` the outcome is unknown, so "Try again" re-sends the same variables |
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
| user | `Selam_42`, `+251 9•• ••• •42`, balance **ETB 85**, **2 free bids**, limits ETB 300 / 2,000, show-my-number OFF, locale `am` |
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
expect(mock.log.map((r) => r.idempotencyKey)).toEqual([key, key]);
```

- **What the mock decides**: balance (join, bid, top-up cap, return), registration, the bid number
  (`FEE_CHANGED`), the leader (`ALREADY_LEADING`), the 10-bid cap, free tokens, unknown ids (404), the winner's
  claim (403). **What it never decides**: limits, breaks, exclusion, `TOO_LATE`, `RATE_LIMITED`, `FLAG_OFF`, auth —
  use a scenario. It is not the engine (the bid deadline is a stand-in).
- **Scenarios**: `SCENARIO_NAMES` — `<alias>:<CODE>` for the 27 codes the contract declares (`join:JOIN_CLOSED`,
  `bid:TOO_LATE`…) and `<alias>:NETWORK` for every operation. Aliases are in `OPERATIONS`.
- **Idempotency**: a write without a UUID key gets 400 `VALIDATION`; a repeated key on the same method and path
  gets the stored 2xx back (join as 200, per the contract; marked `replayed` in the log); a refused answer is never
  stored, so the A4b re-join is re-evaluated (contract request 004).
- **Request log** (`mock.log`): op, method, path, query, Idempotency-Key, `authenticated`, JSON body, status,
  `replayed`, `scenario` — never the token.
- `MOCK_BASE_URL` is `https://api.drop.test/v1`: `.test` never resolves, so an unmocked request fails as `NETWORK`.

**Built in:** F01b (client, generated types), F01c (mocks). F01d adds `@drop/api/mocks/browser` and the mini-app's
API mode; feature query hooks arrive with their tasks.

**Rules:** May import nothing from `apps/` (and only `core-ts` among the packages). `schema.d.ts` is generated
— `pnpm check` fails if it is stale or edited. The main entry never imports the mocks or MSW (`src/entry.test.ts`).
