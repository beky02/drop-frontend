# @drop/telebirr

The telebirr mini-app JS bridge as one typed interface (TDD §2), plus a browser mock.

| Export | What |
| --- | --- |
| `TelebirrBridge` | `isInTelebirr()`, `getAuthCode()`, `pay(payload)`, `close()` |
| `createTelebirrBridge(findNativeBridge())` | the real bridge for the live build; outside telebirr `isInTelebirr()` is false and every call fails as `unavailable` |
| `TelebirrError` (`reason`: `unavailable` / `cancelled` / `failed`) | a call without an answer; its message never quotes a code, payload or the native error |
| `@drop/telebirr/mock` → `createMockTelebirr({ msisdn?, payOutcome?, authOutcome? })` | "inside telebirr": `getAuthCode()` → drop-backend B04's `test-<msisdn>` (`MOCK_AUTH_CODE` = `test-+251912345142`, the sample user); `pay()` → `payOutcome`; `calls` records every call |

**Built in:** F02b. **The real bridge's names are a TODO:** `findNativeBridge()` returns `undefined` until Ethio
Telecom confirms the JS bridge's methods (drop-backend `docs/telebirr.md` Q1, Q2), so a live build has no session
yet. Wrap them in `TelebirrNative` there; nothing else changes.

**Rules:**
- Ask `getAuthCode()` for every sign-in (a code is used once); never store or log a code.
- `pay()` gets `telebirrPayload` from `POST /wallet/topups` as it came — the client never builds or edits it — and
  resolves to what the sheet said, not whether money arrived. After any outcome, poll
  `GET /wallet/topups/{orderId}` and show the server's balance (TDD §2.2). The mock behaves the same way: its
  outcome never touches the mock API's balance.
- The mock is only for mock builds and tests: the mini-app imports it in `src/lib/mocks.ts` only (lint), and a live
  build that contains `__dropTelebirrMock__` or `test-+251` fails (`scripts/api-mode.mjs`). The bridge is chosen at
  build time, never from `isInTelebirr()`.
- Imports no other workspace package (boundaries).
