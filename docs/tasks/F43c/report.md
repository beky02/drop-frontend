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
| session.test "Try again while still offline: the offline state again…" (review Q1) | the old classification | red |
| e2e "the waiting room's 4409 in en" | main's wait-screen.tsx, built | red (no busy button) |
| e2e "sign-in offline in en" | main's session.ts, built (and the build with only the bridge's half) | red ("We couldn't sign you in") |
| e2e scenario 11 on the Drops page (`conn-drops-stale`, `conn-drops-offline`) | — (no code change: the Drops page passed as is) | green, as Home's |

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

## Final verify (HEAD d059a772, main daa71662 merged, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test |
| `pnpm check` | turbo 30/30 (miniapp 1,873, live 237, practice 137), root 248, i18n, generated types, format, static export |
| size-limit | PASS, 31 entries: largest `/drop/live` 284.81, `/drop` 284.51, `/` 282.71 kB gzipped (limit 290) |
| Playwright | live 67, static 959, dev 2 |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Waiting | 4409, Try again tapped offline: busy | `conn-wait-replaced-retrying-am.png` | `conn-wait-replaced-retrying-en.png` | yes: the generic error, the shared Button busy (spinner), no new copy, as the room's |
| V2Home (Drops) | cut off: the live clock frozen and dimmed | `conn-drops-stale-am.png` | `conn-drops-stale-en.png` | yes: as Home's (F43b) |
| V2Home (Drops) | offline: the banner over the list | `conn-drops-offline-am.png` | `conn-drops-offline-en.png` | yes: G3's line over the loaded list, the clock held |
| States (the gate) | sign-in offline | `session-offline-am.png` | `session-offline-en.png` | the existing screen (session.spec.ts), now reached by this path too |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: both 4409 Try again buttons answer offline and reload once back online (one hook, tests on both) | MET | use-retry-when-online.test (6); wait-room.test "4409, Try again while offline…" (red before); room.test's 4409 tests unchanged and green; e2e `conn-wait-replaced-retrying-{en,am}` (red on main's build) |
| 2: sign-in offline shows the offline state; a server refusal still shows the sign-in error | MET | session.test "with no answer while the device is offline" (10, each red under its break); e2e "sign-in offline (en, am)" (red on main's build); the screen `session-offline-{en,am}` |
| 3: the Drops page's cards pass the cut-off and offline cases | MET | e2e scenario 11b `conn-drops-stale/offline-{en,am}` |
| 4: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below; the panel: 5 PASS, MINORs only |

## Review findings
Panel: spec-verifier, quality-reviewer, live-clock-reviewer, design-match, security-reviewer. All PASS, no BLOCKER or MAJOR. The MINOR fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | the e2e's "Try again while still offline" step asserted before the retry ended | fixed in 6389e9f4: the step dropped; session.test "Try again while still offline" (red under the old rule) |
| Q2 | quality | MINOR | the chunk hold kept fetching through Playwright (no offline emulation) after the hold; no timeout | fixed in 6389e9f4: `route.continue()` after the hold; a 15 s timeout naming the chunk |
| Q3 | quality (spec S1, security the same) | MINOR | UNKNOWN without a status is also an unreadable 2xx body (an answer); in a live build that is its only trigger | comment corrected in 6389e9f4; the edge accepted (plan; a body stream dying offline, never a refusal). Classifying the mock gate's failure at its source (`lib/api.ts`, outside owns): follow-up |
| Q4 | quality (spec, live-clock notes) | MINOR | WaitReplaced inserted between NotFound and its doc | fixed in 6389e9f4 |
| Q5 | quality | MINOR | scenario 11b copied 11 line for line | fixed in 6389e9f4: one loop over Home and the Drops page |
| Q6 | quality | MINOR | `noAnswerHere` vs `noAnswer`: a confusing pair | fixed in 6389e9f4: `unansweredSignIn` |
| S2 | spec | MINOR | the plan missed the third no-answer place and its tests | fixed in 6389e9f4 (plan's rule, Design, AC 2) |
| S3 | spec | MINOR | the owns record: `e2e/wait-room.ts` dropped unrecorded; the misnamed test file | fixed in 6389e9f4 (plan's Spec fixes) |
| S4 | spec | MINOR | the report had no ACs or Gaps | fixed here |
| D1 | design-match | MINOR | SessionGate's sign-in error screen isn't G3 (no icon, top-left, a black title, a raw 48 px button whose busy is opacity only): F02b's, outside the diff and owns | follow-up (with F43 D2's centring) |

Notes:
- live-clock: no findings. The 4409 reloads once, only from the user's tap, and never reconnects by itself; the Drops cards freeze, dim and catch up from the server.
- security: no findings. Every answer carries its status, a decline stays "failed", nothing stored or sent changes, and there is no retry loop (retries are taps only).
- quality (note): a real telebirr `failed` that carried a refusal would read offline while the device says offline. telebirr can't answer without the network, so accepted.
- a11y (design's note): SessionGate's busy Try again has no busy label: F02b's, with D1.

## Gaps
- **A mock build can't recover from a failed bridge chunk without a reload.** The page keeps the dynamic import failed, so Try again once back online gives the sign-in error. A live build's bridge is no chunk.
- **telebirr's WebView:** does it report `navigator.onLine` and fire `online`? Unknown (F12b, a device). If it never reads false, the sign-in keeps today's error.
- **The sign-in e2e has no checkScreen:** its console holds the outage's own failures. The screen is drawn by session.spec.ts.

## What changed
- The room's `useRetryWhenOnline` lives in `lib/` and serves both 4409 screens; the waiting room's Try again is heard offline and reloads once back.
- A sign-in that got no answer while the device is offline shows the offline state; a decline and every server answer keep "We couldn't sign you in".
- The Drops page's live cards are proven end to end, cut off and offline (no code change).

## Deviations from the design
None. The screens are the existing ones (the generic error with the shared Button's busy; G3's copy at the gate).

## Contract requests
None.

## Follow-ups
- SessionGate's sign-in error drawn as G3 (StateFrame, the icon, `text-indigo`, the shared Button with its busy label): D1, with F43 D2's centring.
- Classify the mock gate's failure where it happens (`lib/api.ts`'s `ready()`), so session.ts needs no UNKNOWN-without-status rule: Q3.
- A mock build's Try again after a failed bridge chunk could reload (mock only; a new rule, so the PM's call).
