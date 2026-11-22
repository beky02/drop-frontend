# F05c — report

## Review brief
- **Diff:** `git diff main...HEAD`. One source file: `packages/live/src/client.ts`; the rest is tests and docs.
- **G1, abort:** `connect()` keeps its controller in `ticketAbort`, `teardownSocket()` aborts it, and an attempt's
  `finally` clears only its own.
- **G2, final close:** `close()` sets `closed`. `subscribe` then opens nothing, and `schedulePhase` arms nothing (a
  `close()` from inside a callback returns into the frame handler).
- **The user's decisions:** G1–G3 approved at the plan gate. The plan had missed that G2 reverses F05a's documented
  "`close()` isn't terminal" and its Q3 test. The user was asked during Phase 2 and chose the final close. AC 3 was
  amended and Q3 is now two tests.
- **Risk:** an abort hitting the current attempt (a stranded client); a caller that closes and reuses a client
  (StrictMode); work re-armed after a re-entrant close.
- **Not done:** the mini-app's live store, the session and the contract are untouched.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| Gate before the review (this table) | PASS | `pnpm verify` |
| Unit tests | 1,543 passed: api 425, ui 427, miniapp 229, core-ts 140 (the golden CSVs), live 130, root 113 (the fake-server tests included), config 47, i18n 17, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright | 401 passed: live 14, static 165, dev 2, stories 220 | `pnpm e2e` |
| size-limit (gzip, first load) | `/` 254.99 kB (F02e 254.95), `/drop` 259.08 kB (F02e 259.04), `/welcome` 246.09 kB (F02e 246.05), every other route 242.07–242.25 kB, of 300 kB | `size-limit` |

**Final gate, after the review fixes: `pnpm verify` PASS.**
- 1,547 unit tests (live 133, miniapp 230, the rest as above) and 401 Playwright tests; the live build is clean.
- size-limit: `/` 255.01 kB, `/drop` 259.11 kB (+0.07 over F02e), `/welcome` 246.11 kB, every other route
  242.09–242.27 kB, of 300 kB.
- A reviewer's mutation harness had written into Vitest's disk cache, so every suite was also run again with
  `--no-fsModuleCache`: the same 1,547 pass.

## Self-review
- **Server is right, money, idempotency:** not touched. `POST /live/ticket` takes no key.
- **Clock:** no clock maths changed. The guard in `schedulePhase` only acts on a closed client.
- **New values:** `ticketAbort` is set in `connect`, cleared by its own attempt, aborted in `teardownSocket`. `closed`
  is set in `close`, read in `subscribe` and `schedulePhase`.
- **Callers:** the only non-test `close()` of a live client in the mini-app is `live.tsx` `follow()`, on the client it
  has already replaced. `LiveProvider` never closes one.
- **Async tests:** each waits on fake timers for the request or socket it asserts on. The timer test uses in-memory
  tickets, because fetch keeps timers of its own.
- **Static export, boundaries, privacy, copy, screens:** not touched.
- **Docs:** the package README, the plan and the F02d/F02e follow-up rows match the code.

## Tests proven
Each break was applied alone to the final code, the live and mini-app live suites were run with Vitest's disk cache
off (`--no-fsModuleCache`), and the source was restored.

| What was broken | Failing tests |
| --- | --- |
| No abort in `teardownSocket`; separately, the controller never kept | 6 each: close in flight, close waiting for the token, last follower leaving, outdated attempt, hidden 30 s, the mini-app's hand-over |
| The abort only in `shutDown` (Q4) | hidden 30 s |
| Any attempt's end clears `ticketAbort` | outdated attempt |
| The timeout timer outlives the abort (P1, L2) | close waiting for the token; also seen red before the fix |
| No outdated-attempt check (Q2) | outdated attempt; a token wait that fails after `close()` |
| `subscribe` ignores `closed` | closed client stays closed; Q3 after `close()`; `useLiveDrop` on a closed client |
| `close()` never sets `closed` | the same three; close from inside a callback |
| No guard in `schedulePhase` | close from inside a callback |
| Later listeners still called (L1, S2, Q3) | close from inside a callback; also seen red before the fix |
| Window listeners never removed (Q9) | close() removes the window listeners |
| A closed `subscribe` still watches visibility (S1) | `useLiveDrop` on a closed client |
| Both late-unsubscribe defences removed (as F05 proved its Q3) | Q3 after a release |

An early return for a second `close()` had no effect, so it was removed before the review.

**Outside the mocks (one-off, not committed):** the real client, the real API client and Node's native fetch against
a loopback HTTP server.

| Case | Requests reaching the server | Cut by the client |
| --- | --- | --- |
| Control: waiting for its token, not closed | 1 | 0 |
| Waiting for its token, then closed | 0 | 0 |
| In flight, then closed | 1 | 1 |

This didn't cover a ticket request that gets a 401 and is re-sent after a refresh (see Gaps).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | MET | `client.test.ts`: aborted in flight, never sent while waiting for the token, no retry, socket or `onTicketError`. `react.test.tsx`: the 30 s hide. `live.test.tsx`: a hand-over mid-request leaves one socket |
| 2 | MET | `client.test.ts`: nothing opens, the stop is safe, the view is idle, no timer or later listener after a re-entrant close. `react.test.tsx`: no window listeners added, and all three removed on close |
| 3 | MET, as amended | No existing test body changed but Q3's. The shared slow-ticket helper now also refuses a request aborted on arrival, as `fetch` does, and the tests using it pass unedited. The fake-server and mini-app suites pass |
| 4 | MET | the final gate: PASS; `/drop` 259.11 of 300 kB |

## Screens
None.

## Review findings
Panel: spec-verifier, quality-reviewer, live-clock-reviewer, perf-budget. All PASS; no BLOCKER or MAJOR.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| L1 | live-clock (S2 spec, Q3 quality) | MINOR | A later listener was still called after an earlier one closed the client | Fixed in 903c5fc; proven |
| L2 | live-clock (P1 perf, Q8 quality) | MINOR | The 10 s ticket timer outlived `close()` during a token wait | Fixed in 903c5fc; proven |
| Q1 | quality (L4 live-clock) | MINOR | `close()` doesn't tell mounted readers, and the README no longer warned | Fixed in 903c5fc: the README and the interface doc say it. No caller in the app closes without replacing |
| Q2 | quality | MINOR | The outdated-attempt check was untested | Fixed in 903c5fc; proven |
| Q4 | quality (L5 live-clock) | MINOR | The abort on a 30 s hide, and a hand-over mid-request through the store, were untested | Fixed in 903c5fc; proven |
| Q5 | quality | MINOR | Two copies of the slow-ticket helper | Fixed in 903c5fc: one helper |
| S1 | spec (Q9 quality) | MINOR | The window-listener test checked one of three events, and no test checked their removal | Fixed in 903c5fc; proven |
| S3 | spec | MINOR | F05b's spec still advised close-and-reuse | Fixed: marked superseded, as is F05's follow-up (S5) |

Notes, no decision needed:
- Q7 / S4: the release guard's comment described the old rule. Reworded.
- Q6 (quality): `attemptGen` is now redundant with `ticketAbort`. Left as it is, so the attempt bookkeeping the
  live-clock review swept stays as reviewed; follow-up.
- L3 / P2 / spec note: the 10 s timeout can't end a wait for the token (pre-existing). Follow-up.
- P3 (perf): on HTTP/1.1 an abort costs a connection. Noted in F12.
- P4 (perf): Node's `request.clone()` can lose the abort on a re-send after a 401. See Gaps.
- S6: the report was a draft. Completed.

## Gaps
- **A ticket re-sent after a 401:** the perf reviewer measured that in Node the cloned request escapes the abort and
  is sent, while in headless Chromium it is aborted. No test here covers it, and it wasn't re-measured by the author.
  The result is one unused ticket at most.
- **No real device:** the abort wasn't tried in an Android WebView or over 3G (F12).
- A request aborted after it reached the server may still have issued a ticket, which expires unused after 60 s.

## What changed
- Every teardown aborts the ticket request in flight and its timeout timer; one still waiting for its token is never
  sent.
- `close()` is final: nothing opens, is armed or is called afterwards. Following again takes a new client.
- F05a's "`close()` isn't terminal" rule is reversed, by the user's decision, in the README, Q3 and the old advice.

## Deviations from the design
None.

## Contract requests
None.

## Follow-ups
- **packages/live and the session, before the live room ships:** bound a wait for the token. Today a sign-in or
  refresh that never answers leaves `connecting` with no retry, and one slower than 10 s shows a false `offline` for
  about half a second before it connects (L3, P2). Done in F05d.
- **packages/live, cleanup:** drop `attemptGen` in favour of `ticketAbort` (Q6).
- **F12:** HTTP/2 for the API host; the abort on real devices (P3, P4).
