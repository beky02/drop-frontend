# F43c — report (connection loss, the last cases)

## Review brief
- **The 4409 Try again, one hook** (2c5f62c8):
  - The room's `useRetryWhenOnline` moved verbatim to `apps/miniapp/src/lib/use-retry-when-online.ts`, with its own tests.
  - `features/wait/wait-screen.tsx`: a `WaitReplaced` uses it with `reloadPage`. Before, the tap did nothing offline.
  - `room-screen.tsx`: the import only. Its 4409 tests are unchanged.
- **Sign-in offline** (bc9ff81f, 9ea6071e): `lib/session.ts` `askTelebirr()`. Reproduced at 360×800: offline, a mock build's lazy mocks chunk fails. The sign-in reads it as no answer in two places:
  - the bridge didn't load;
  - `POST /auth/telebirr` waited for the mocks and never went out (UNKNOWN with no status: "a failure inside the client itself").

  A step with no answer is "offline" when `navigator.onLine === false`, else "failed" as before. This covers those two and telebirr's code failing or timing out. A user's decline (`cancelled`), a refusal, and an answer with a status (a gateway's page) keep "We couldn't sign you in".
- **The Drops page's cards:** e2e only (scenario 11b, Home's helper takes the path). No code change.
- **Risk:** the security of the classification (no refusal shown as offline), and the 4409 reloading once only.
- **Not done:**
  - a reload on the sign-in's Try again after a failed chunk (mock builds only; below);
  - the stale look (a design call);
  - drop-backend over wss (F44).
- **Spec changes at the plan (the lead):** owns gain `lib/session{,.test}.ts`, the hook's test and the two 4409 test files; `e2e/home.ts` dropped; `touches_security: true`.

## Tests proven
| test | what was broken | result |
|---|---|---|
| wait-room.test "4409, Try again while offline: busy…" | the old 4409 branch (`if (navigator.onLine) reloadPage()`) | red (no `aria-busy`), green after |
| use-retry-when-online.test "`online` and the check in the same tick…" | the `done` guard removed | red (`onBack` twice) |
| use-retry-when-online.test (offline, the check, no `onBack`, the latest `onBack`) | an offline tap reloading at once | red, 5 of 6 |
| session.test "the bridge that didn't load: the offline state…" and "telebirr's code that failed: the offline state" | the old classification (always "failed") | red, both |
| session.test "telebirr's code that failed while online: still the sign-in error" (added when a break stayed green) | a failed code always "offline" | red |
| session.test "the user declining in telebirr: still the sign-in error" | a decline counted as no answer | red |
| session.test "the server's refusal: still the sign-in error…" | a refusal counted as no answer | red |
| session.test "the mocks the sign-in's request waits for didn't start…: the offline state" | the request's catch as before (only NETWORK is offline) | red |
| session.test "a gateway's page with no contract code…: still the sign-in error" | any UNKNOWN counted as no answer (status ignored) | red |
| e2e "the waiting room's 4409 in en" | main's wait-screen.tsx, built | red (no busy button) |
| e2e "sign-in offline in en" | main's session.ts, built (and the build with only the bridge's half) | red ("We couldn't sign you in") |

## Self-review
- **Server is right:** the 4409 reload is the user's tap only, once; offline is shown only when no answer came.
- **Money, idempotency:** untouched.
- **Clock:** no new timer; the hook's 1 s check moved, unchanged.
- **New values:** `noAnswerHere()` in three places (the bridge, the code, the client's failure); SessionGate and A1 read `error` as before.
- **Async tests:** the sign-in e2e holds the chunk until offline (no race); the 4409 waits for busy, then the load event.
- **Static export, boundaries, privacy:** unchanged; no phone numbers.
- **Copy:** none added. The busy state is the shared Button's; the offline copy is G3's.
- **Screens:** the new states are drawn; the sign-in's offline screen was already drawn (`session-offline`).
- **Docs:** the plan's Files and AC→tests match.

## Automated gate (lean, HEAD 656bd334)
| check | result |
|---|---|
| `pnpm check` | turbo 30/30 (miniapp 1,872), root 248, i18n and generated types OK. Prettier flagged two script-edited files: formatted in 656bd334, then `prettier --check .` and the static-export check pass |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.81, `/drop` 284.51, `/` 282.71 kB gzipped (limit 290; F46's 284.71) |
| `pnpm build:mock` + e2e (connection-screens, connection-room, session, wait-room, drops, home, welcome) | PASS, 146 |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Waiting | 4409, Try again tapped offline: busy | `conn-wait-replaced-retrying-am.png` | `conn-wait-replaced-retrying-en.png` | yes: the generic error, the shared Button busy (spinner), no new copy, as the room's |
| V2Home (Drops) | cut off: the live clock frozen and dimmed | `conn-drops-stale-am.png` | `conn-drops-stale-en.png` | yes: as Home's (F43b) |
| V2Home (Drops) | offline: the banner over the list | `conn-drops-offline-am.png` | `conn-drops-offline-en.png` | yes: G3's line over the loaded list, the clock held |
| States (the gate) | sign-in offline | `session-offline-am.png` | `session-offline-en.png` | the existing screen (session.spec.ts), now reached by this path too |
