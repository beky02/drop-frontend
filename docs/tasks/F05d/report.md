# F05d — report

## Review brief
- **Diff:** `git diff task/F05c-live-close...HEAD`. F05c isn't merged, so don't review `main...HEAD`.
- **Bounds (H1, `session.ts`):** refresh and exchange 20 s, then NETWORK; `getAuthCode` 60 s, then the sign-in error.
  `within()` races and aborts.
- **Spent refresh token (H2, `session.ts`):** out of storage when sent. Back only with a new session, a 429 or a 503
  with `Retry-After`. Otherwise the next 401 signs in (a hand-over). It replaces F02b's rule, which reused the token.
- **Session wait (H3, H4):** `waitForSession` in `packages/live/src/client.ts`, wired to `session.pending()` in
  `live.tsx`: when the ticket's 10 s fire during session work, wait, then a fresh 10 s.
- **The user's decisions:** "spend it, defer login", 60 s for `getAuthCode`, and the plan approved.
- **Risk:** a token replayed or lost, a join sent for the next identity, a timer outliving teardown, more telebirr
  sign-ins.
- **Not done:** timeouts for other requests, the 429/503 automatic retry, `loadBridge`, the real bridge.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Gate before the review | PASS | `pnpm verify` |
| Unit tests | 1,571 passed: api 425, ui 427, miniapp 249, core-ts 140 (the golden CSVs), live 138, root 113, config 47, i18n 17, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright | 401 passed: live 14, static 165, dev 2, stories 220 | `pnpm e2e` |
| size-limit (gzip, first load) | `/` 255.27 kB (F05c 255.01), `/drop` 259.37 kB (F05c 259.11), `/welcome` 246.37 kB (F05c 246.11), every other route 242.35–242.53 kB, of 300 kB | `size-limit` |
| stderr | five "not wrapped in act" warnings, the same as in F05c's run (identity and Sheet tests) | |

## Self-review
- **Server is right:** nothing optimistic. A failed refresh fails the request as before.
- **Money:** no amounts touched. A join whose refresh got no answer isn't sent for the next sign-in (tested).
- **Clock:** no clock maths. The new timers are timeouts.
- **Idempotency:** re-sends keep their key; nothing new is re-sent.
- **New values:** `refreshSpent` is set before the send, reset by `adopt` or an answer that didn't use the token, and
  read by `write` and `refresh`. `pending()` is read only through `createAppLive`.
- **Async tests:** fake timers to the bound − 1 ms, then the bound; MSW tests wait for the request or the snapshot.
- **Static export, boundaries:** client-only; `packages/live` gets the wait as an option and imports nothing new.
- **Privacy:** no token or code is logged; `TelebirrError` carries its reason only.
- **Copy and screens:** none; existing states.
- **Docs:** the READMEs, frontend-patterns, contract request 001, F12 and the plan match the code.

## Tests proven
Each break was applied alone to the final code with Vitest's disk cache off, seen failing, and restored.

| What was broken | Failing tests |
| --- | --- |
| `getAuthCode` / the exchange / the refresh unbounded | 2 / 2 / 1 |
| `within`: abort only, no race / race only, no abort / timer never cleared | 5 / 3 / 1 |
| The token never spent / left in storage while sent | 8 / 8 |
| `write` ignores the spent flag | 1 |
| No sign-in for a spent token / `adopt` keeps it spent | 7 / 2 |
| 429 counts as used / 503 with `Retry-After` counts as used / any 429 or 503 counts as unused | 2 / 1 / 2 |
| An unused token not stored again / stored without the consent flag | 3 / 1 |
| `getToken` doesn't wait / D9 removed | 6 / 12 |
| `pending()` always null / the app doesn't wire the wait | 2 / 2 |
| The client never waits / never re-arms / aborts right after the wait / re-arms only on resolve | 5 / 2 / 4 / 1 |
| No `settled` guard / no `aborted` guard | 1 / 1 |

A reset of the flag in `clear()` changed nothing observable and was removed.

**Outside Vitest (one-off, not committed):** the real session, API client and live client on real timers with a fake
network, telebirr and socket. Before this task all six cases of the plan's table failed as listed there. On the final
code: 1a and 1b end in the sign-in error at 60 and 20 s, 1c is live on a new sign-in at 21.5 s, 2a and 2b are live at
13.0 and 12.0 s with no `offline`, and case 3 sends the refresh token once.
