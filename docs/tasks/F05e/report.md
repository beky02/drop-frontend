# F05e — report

**Done in the scope the user re-decided after the review ("Safe core", 22 Nov 2026).** The reviewed commit `1d875a9`
had a money blocker and was cut back. **Nobody reviewed the final code (`f73f6a9`)**: the user's rule is one review
pass. Its fixes are confirmed by tests red then green, the money probes against main, and `pnpm verify`.

## Review brief

- **Diff:** `git diff main...HEAD`. Finding ids without a prefix in "What changed" are F05d's.
- **The user's decisions:** 3 automatic sign-ins in 15 minutes (G2). "Reset after sign-in" (G1 A) was chosen at the plan
  gate and withdrawn after the review showed its premise ("money as today") was false.
- **Risk:** the session's storage and token guards, and the limit. The hand-over's timing and the live client are main's.
- **Not done, in F05f:** L1, L3, SEC4, C4, and a busy sign-in's screen.

## What changed

- **C1:** a 2xx without a usable session, or with the refresh token just sent, is never adopted or stored.
- **SEC3:** at most 3 automatic sign-ins in any 15 minutes, then the existing sign-in error with "Try again".
- **SEC6:** only problem+json 429 `RATE_LIMITED`, or 503 `INTERNAL` with `Retry-After`, leaves a token unused.
- **Storage:** a refused removal is overwritten, and a throwing getter still signs in.
- **Tests:** S1, S2, S4, Q3, Q4, Q7, L5, and the review's money blocker as five regression tests.
- **No change** to money code, `packages/live` source, copy, routes, the contract or dependencies.

## Automated gate

| Check | Result |
| --- | --- |
| `pnpm verify` on `f73f6a9` | PASS, exit 0, one flaky e2e test (Gaps) |
| Unit tests | 1,903 passed: miniapp 577, ui 427, api 425, live 140, core-ts 140 (golden CSVs), root 113, config 47, i18n 19, telebirr 15 |
| Playwright and axe | 406: 405 passed first time, 1 on retry |
| Static export | live build without mocks, OK |
| size-limit (300 kB) | `/drop` 262.59 kB (main 262.37), `/` 255.76 (255.55), `/welcome` 246.72 (246.50) |

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 (L3) | re-decided: open, in F05f | main's behaviour, now limited |
| 2 (SEC3) | MET | `session` "ten refreshes in a row …", "the window slides …"; `session-gate` "at the limit …"; merge probe: 10 → 3 |
| 3 (C1) | MET | `session` "a refresh answered 2xx …", "an exchange answered 2xx …", "a spent token stays out of storage"; merge probe: 3 sends → 1 |
| 4 (L1, S2) | L1 NOT MET, moved to F05f by the user. S2 MET | `token-wait` "a hung ticket is abandoned at 10 s through the app" |
| 5 (S1, S4) | MET | literal 19,999 / 20,000 and 59,999 / 60,000; the spent rows assert sends and code |
| 6 (money) | MET in the cases run | `refresh-handover`; 12 probe cases equal main except the limit's intended screen; merge probe M1, M2, M4 equal main |
| 7 (triage, F05d) | MET | plan.md's triage as amended; F05d stays blocked, on L1 and L3 |
| 8 (verify) | MET | the gate above |

## Tests proven

| Tests | Seen failing on |
| --- | --- |
| five money cases (cancelled sheet × 4, create during a sign-in) | `1d875a9`: 5 failed. Green on `f73f6a9` |
| bad-bearer tokens, the repeated token, refused removal, throwing getter | `1d875a9`: failed. Green on `f73f6a9` |
| C1, SEC6, the limit | main's code before each fix, then one mutation per guard |
| S1, S2, S4 | mutations that passed all 137 lib tests on main (25 s, 45 s, always busy, a re-send) |

The mutations ran before the cut and weren't repeated on `f73f6a9`. D9 is held by the session's own tests: the money
file's D9 cases went with G1.

## Screens

None: no state, copy or layout changed.

## Review findings

One pass on `1d875a9`. PASS: contract, perf, security. FAIL: money, live-clock, quality, spec. "SV" is spec-verifier's S.

| Id | Severity | Summary | Decision |
| --- | --- | --- | --- |
| money M1 | BLOCKER | a cancelled top-up's order released: a second payable order | fixed in f73f6a9 by undoing G1, SEC4 and C4; reproduced, tested |
| money M2 | MAJOR | pay sheet opens during a sign-in | fixed in f73f6a9 (G1 undone); tested |
| money M3 | MAJOR | the money test file missed M1 and pinned M2 | fixed for M1 and M2; its other survivors are covered by the older top-up suites or left to F04e |
| LC3, Q1, SV2, money M4 | MAJOR | one tap chains three sign-ins, up to 4 minutes | fixed by undoing G1 (probe: 1 sign-in, as main) |
| LC4, perf P2 | MAJOR | backoff spends the limit in seconds | fixed by undoing G1 (the exchange's failure is the error screen at once, as main) |
| LC1, Q2, SV1 | MAJOR | false offline with work under 1 s | timer undone; L1 to F05f |
| LC2 | MAJOR | 9 s slower recovery after a freeze | fixed by undoing the timer |
| SV3, LC7, CK1 | MAJOR | a busy sign-in shows the error | as main; F05f, the user's decision |
| SV4, Q4 | MAJOR | tap tests couldn't fail | removed with G1 |
| perf P1 | MINOR | refetches pile up during the sign-in | fixed by undoing G1 |
| LC5, LC6, CK2 | MINOR | 20 s bound, `Retry-After` wait | undone with L1 and C4; F05f |
| CK3, SEC-E2 | MINOR | repeated refresh token un-spends | fixed in f73f6a9 |
| CK4, SEC-E3 | MINOR | unusable bearer stored | fixed in f73f6a9 |
| SEC-E1 | MINOR | refused removal replays after reload | fixed in f73f6a9 |
| SEC-E4 | MINOR | throwing storage getter | fixed in f73f6a9 |
| CK5, CK6, CK7 | MINOR | request 010's wording, its link, a test fake | fixed |
| Q3, Q7 | MINOR | shared-sign-in test, stale comments | moot: SEC4 and G1 undone |
| Q5 | MINOR | `retry()` during other work | sign-in case moot; during a refresh: follow-up (no caller today) |
| Q6 | MINOR | a throwing session listener skips the others | follow-up |
| LC8, Q8 | MINOR | a settled ticket's timer has no test | follow-up (main's code) |
| SV5 | MINOR | plan's test names don't match | the names above replace them; the earlier claim was wrong |
| SV6 | MINOR | L5 is held by two guards | noted: one guard's removal alone isn't caught |
| SV7 | MINOR | login 429 and prompt triage incomplete | F05f (CK1), F12 |

## Deviations from the design

design-spec §6 and §1.3: a failed refresh still costs the room its clock during the sign-in (L3). It is main's
behaviour, left to F05f by the user.

## Contract requests

[010](../../contract-requests/010-server-time-on-rest.md): `Retry-After` must be readable on the auth operations.
Amended here, not sent to drop-backend. Contract stays 0.5.0.

## Gaps

- The final code wasn't re-reviewed.
- **Real top-ups still aren't cleared:** on main and here a cancelled sheet with a healthy session, or whose own poll
  got no answer, releases the order and allows a second one (F04e part B, reproduced again: probes e and f).
- Flaky, older than this task: `live-socket.spec.ts` "a dropped socket shows stale …" (`11842729` ms). `scopeFor()`
  repeats between runs and a long-lived fake live server never forgets a scope. A fresh server: 170 of 170, three runs.
- Nothing ran on a device or against telebirr.

## Follow-ups

- F05f (blocks F06). F04e part B. Q5, Q6, LC8. The e2e scope reuse (a run id in `scopeFor`).
