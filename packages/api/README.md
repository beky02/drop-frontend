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

**Built in:** F01b (client, generated types). F01c adds the MSW mocks (`@drop/api/mocks`); feature query
hooks arrive with their tasks.

**Rules:** May import nothing from `apps/` (and only `core-ts` among the packages). `schema.d.ts` is generated
— `pnpm check` fails if it is stale or edited.
