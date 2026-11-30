# F43c — plan (auto-approved, lane A, chain mode)

## Understanding
Three connection cases F43 and F43b left outside their files.
1. **The waiting room's 4409 Try again** does nothing offline. The room's `useRetryWhenOnline` moves to `lib/` and serves both: busy while offline, then a reload once back online.
2. **Sign-in going offline** shows "We couldn't sign you in" instead of the offline state.
3. **The Drops page's live cards** get the end-to-end cut-off and offline cases Home has.

No new copy, and no `client.ts` change.

## Doc conflicts and decisions
- **Part 2's cause, reproduced** (a throwaway e2e at 360×800 on the mock build):
  - The page loads, the device goes offline, then the session's first sign-in loads the bridge's lazy chunk (`import("./mocks")` in a mock build): `net::ERR_INTERNET_DISCONNECTED`.
  - `askTelebirr()` (lib/session.ts) turns any failure other than a NETWORK answer from `POST /auth/telebirr` into `"failed"`, so the gate shows the sign-in error.
  - Holding that chunk until the device is offline reproduces it every time.
- **The rule** (lib/session.ts, not client.ts): a sign-in that got no answer counts as offline when the device says it is offline (`navigator.onLine === false`):
  - the bridge didn't load;
  - telebirr's code failed (reason `failed`, or the code timeout);
  - `POST /auth/telebirr` never went out: a failure inside the API client, UNKNOWN with no `status` (the mock build's ready gate whose mocks chunk failed: the path the e2e found, 9ea6071e).
  - Everything else keeps "We couldn't sign you in": a user who declined (`cancelled`), any answer with a status (a refusal, a gateway's page), and a 2xx without a session.
  - **Accepted edge (review S1, security agreed):** `unwrap`'s "unreadable 2xx body" is also UNKNOWN with no status. If it happens while the device says offline, the offline state shows. That is a body stream dying with the network; it never hides a refusal, and both states share the same Try again.
  - `navigator.onLine` only breaks the tie when no answer came; a wrong `true` leaves today's error. Whether telebirr's WebView reports it is F12b's (backlog).
- **The mock build can't recover from a failed bridge chunk without a reload.** The browser keeps that dynamic import failed for the page's life, so Try again back online gives the sign-in error again. A live build's bridge is no chunk (`createTelebirrBridge(findNativeBridge())`), so this is mock-only. The e2e stops at the offline state; the unit test proves a retry signs in once the bridge loads. Gaps; no fix (a reload on Try again would be a new rule).
- **Spec fixes (the lead, at the plan):**
  - owns: `lib/session{,.test}.ts`, the hook's test, and the two screens' 4409 test files (`features/live/room.test.tsx`, `features/wait/wait-room.test.tsx`: the lead had suggested `wait-screen.test.tsx`, which doesn't exist);
  - `e2e/{wait-room,home}.ts` dropped: `home.ts` doesn't exist (Home's helpers live in connection-screens.spec.ts), and `wait-room.ts` is only imported (`openWait`), never edited;
  - `touches_security: true` (the auth path).
  Told to the PM in the summary.
- **Taken from the backlog:**
  - F43's Q8 (the hook to lib, the waiting room's 4409);
  - F43's sign-in screen offline;
  - F43b's S6 (the Drops page's cards).
- **Left in the backlog:**
  - `StateFrame` centred (packages/ui);
  - telebirr's WebView and `online` (F12b, a device);
  - one stale look (a design call);
  - My drops' and Me's stale screenshots (outside the owns);
  - the stuck room's busy Try again test (F12f L2: another mechanism);
  - drop-backend over wss (F44, lane B: `e2e/live-backend.smoke.ts` untouched).

## Design
- **`lib/use-retry-when-online.ts`:** the room's hook, verbatim, exported.
  - room-screen.tsx imports it (RoomOffline, RoomReplaced unchanged).
  - wait-screen.tsx's 4409 branch becomes a small `WaitReplaced` that uses it with `reloadPage`: GenericError `busy` while offline, then one reload on `online` or the 1 s `navigator.onLine` check.
- **`lib/session.ts`:** `askTelebirr()` returns `"offline"` instead of `"failed"` when the bridge didn't load, telebirr's code failed or timed out, or the request never went out (UNKNOWN, no status), while `navigator.onLine === false`. SessionGate and A1 already show G3's copy for `offline`.
- **The Drops page:** tests only, unless one goes red. `drops-screen.tsx` already has the banner, and its cards use Home's `LiveCardClock`.
- No API calls, keys, money or copy change.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Waiting | /drop/wait | 4409, Try again tapped offline: busy | fake WS 4409, `context.setOffline` | conn-wait-replaced-retrying-{en,am} |
| V2Auth / States | / (the gate) | the sign-in went offline: G3 | the bridge's chunk held until offline, then aborted | the screen is `session-offline-{en,am}` (session.spec.ts, checkScreen); this e2e proves the way to it (its console holds the outage's own failures) |
| V2Home (Drops) | /drops/ | cut off: every live clock frozen and dimmed | fake WS `refuse` + `drop` | conn-drops-stale-{en,am} |
| V2Home (Drops) | /drops/ | offline: the banner over the cards | `context.setOffline` | conn-drops-offline-{en,am} |

## Files
- `apps/miniapp/src/lib/use-retry-when-online.ts` (new) and `.test.tsx` (new): the hook and its rules (online reloads at once; offline busy, then once on `online` or the check; one reload).
- `apps/miniapp/src/features/live/room-screen.tsx`: the import only.
- `apps/miniapp/src/features/wait/wait-screen.tsx`: `WaitReplaced` with the hook.
- `apps/miniapp/src/features/wait/wait-room.test.tsx`: the 4409 offline test.
- `apps/miniapp/src/features/live/room.test.tsx`: unchanged unless the move breaks it (its 4409 tests stay green: AC 1's "the room").
- `apps/miniapp/src/lib/session.ts`: the classification. `session.test.ts`: offline and online cases each way.
- `e2e/connection-screens.spec.ts`: the waiting room's 4409 offline, sign-in offline, and Drops' cards (Home's helpers take a path).
- `docs/tasks/F43c/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | use-retry-when-online.test (online → reload; offline → busy, then one reload on `online`; the 1 s check); wait-room.test "4409 … Try again while offline turns busy…"; room.test's two 4409 tests (unchanged, green); e2e conn-wait-replaced-retrying | red with the waiting room's old `if (navigator.onLine) reloadPage()` |
| 2 | session.test "with no answer while the device is offline": the bridge not loaded (offline → offline, then the retry signs in; online → failed); the mocks the request waits for didn't start (offline → offline, then signs in; online → failed); the code failed (offline → offline; online → failed); declined → failed; a gateway's page → failed; a refusal → failed. e2e "sign-in offline" (en, am) | red with today's classification, each under its break |
| 3 | e2e conn-drops-stale, conn-drops-offline (en, am) | as Home's (scenario 11) |
| 4 | `pnpm verify`; the panel: spec, quality, live-clock, design-match, security | |

## Risks
- **Security:** widening "offline" must never hide a real refusal. Tests: a server refusal, and a user's decline, stay the sign-in error while offline.
- **Live:** the waiting room's 4409 reloads once and only once (the hook as is); no reconnect by itself (the contract).
- **Flake:** Home's scenarios run on real timers (~40 s each). The Drops copies add four. The sign-in e2e holds a chunk by its content (`__dropTelebirr`), so it doesn't race.
- **Money, budget:** untouched (one hook moved; a few lines in session.ts).

## Out of scope
- The stale look (a design call).
- A reload on the sign-in's Try again after a failed chunk (mock-only).
- drop-backend over wss (F44).
- client.ts, core-ts, contracts, admin.
- Speed work.

## Sub-tasks
None.
