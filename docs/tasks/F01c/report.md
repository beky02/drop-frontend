# F01c — report (MSW mocks)

Branch `task/F01c-msw-mocks-api-mode`. F01c was split at its plan gate; the API mode, the browser worker and the
mock-free live build are F01d.

**Status: verified.** One review round: 4 MAJOR (2 quality, 2 money), 0 BLOCKER — all fixed, each with a test that
fails without the fix; 27 MINOR fixed; 2 follow-ups (F01d lint ban, F08 refund sample). The full gate is green on a
fresh clone.

## Review brief

- **What changed**: `@drop/api/mocks` + `@drop/api/mocks/node` (`packages/api/src/mocks/`): typed openapi-msw
  handlers for the 28 user-facing operations (`handlers.ts`, `operations.ts`); an in-memory server per
  `createMockApi()` seeded with the design's sample data (`fixtures.ts`, `store.ts`); the request log, the
  Idempotency-Key guard and replay, problem+json (`respond.ts`); overrides for every declared code plus NETWORK
  (`scenarios.ts`); Vitest's `setupMockServer()` (`node.ts`). Tests: `contract.test.ts` (AC 1: coverage + ajv
  validation of every fixture, answer and override), `store.test.ts` (behaviour), `fixtures.test.ts` (sample data vs
  design and golden CSVs), `src/entry.test.ts` (main entry mock-free). Docs: package README, `frontend-patterns`
  skill, contract requests 004 (amended), 007 and 008 (new).
- **Review round 1** (`4cec89d`): fixtures built at the test's clock; `<alias>:LOST` for every write; pending
  returns held, the cap counting pending top-ups; money inputs validated; in-flight duplicates wait, a reused key
  with another body is 422; overrides keep the key guard; the log redacts credentials and phones; unhandled requests
  fail the test; AC 1 refuses fields the contract lacks.
- **Where the risk is**: a mock looser than the contract (features pass against answers the backend never gives) —
  watch `respond.ts` (replay only of 2xx, keyed by method + path + key; 400 on a missing key), the money paths in
  `handlers.ts` (join, bid, top-up, return: santim, shortfall, free tokens, ledger), and the answers outside the
  contract (404 for unknown ids, 403 claim/callback — contract request 007). The bid `deadlineAt` is a stand-in,
  not the engine.
- **Your decisions** (plan gate, 20 Nov 2026): approve the plan with the split → F01d takes the API mode, the browser
  worker and the mock-free gate.
- **Not done here**: everything F01d owns (Part 2 of plan.md); one-feature scenarios and query hooks (their tasks);
  the fake WS server (F05); mock state across reloads (F04/F07).
- **Size**: ~3,600 changed lines in `packages/` (~1,830 source, of which ~400 are fixture data; ~1,720 tests, much
  of it data tables expanded by Prettier) — above the plan's ~1,800 estimate, still one area.
- Nothing in the mini-app, `contracts/` or generated files changed.

## Automated gate

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30 tasks; `@drop/api` 308 tests (was 67: + contract 187, store 43, fixtures 9, entry 2), live 16, config 18, i18n 6 |
| Script tests | PASS | `vitest run` — 53 tests (unchanged) |
| Generated types current | PASS | `node scripts/sync-contracts.mjs --check-generated` |
| Drift against drop-backend | PASS | `pnpm contract:sync --check` — in sync (VERSION 0.1.0) |
| Prettier | PASS | `prettier --check .` |
| Static export (source, out) | PASS | 14 routes |
| Build | PASS | `turbo run build` — miniapp + admin |
| Size budget | PASS | `pnpm size` — 211.96–212.20 kB of 300 kB per route (F01b: 211.96–212.20): the mocks don't reach the mini-app |
| e2e static | PASS | 58 passed, 0 flaky |
| e2e dev | PASS | 1 passed; ports 3000/3001/4173 were free before and after |
| Fresh clone | PASS | clone of `4cec89d` (after review round 1) → `pnpm install --frozen-lockfile` → `pnpm verify`, exit 0, 0 of 30 + 2 Turbo tasks from cache; also `547d454` before the review |

Final `pnpm verify` (fresh clone of `4cec89d`, nothing cached):

```
Tasks:    30 successful, 30 total   Cached: 0      (typecheck, lint, test: api 308, live 16, config 18, i18n 6)
Tests     53 passed (53)                           (scripts)
contract types OK: generated files match contracts/.
static export (source) OK: apps/miniapp, no server-only features.
Tasks:    2 successful, 2 total     Cached: 0      (build)
static export (out) OK: apps/miniapp, 14 routes exported.
size-limit: 14 routes, 211.96–212.20 kB of 300 kB
58 passed (3.8s)                                   (static)
1 passed (6.2s)                                    (dev)
exit 0
```

**Size** for the next perf review: unchanged against F01b.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 every fixture, handler answer and override validates; every user-facing op has a handler | MET, with documented exceptions | `packages/api/src/mocks/contract.test.ts` — 187 passed (coverage 5, fixtures 56, default answers 28, state-driven 31, overrides 27 + NETWORK 28 + LOST 12); every check also refuses a field the contract lacks; compile-time guards proven (Tests proven, Compile time). **Exceptions** — answers no contract operation declares, each problem+json with a contract code and each checked on every operation it applies to: 400 `VALIDATION` (missing/non-v4 key, unreadable body, malformed money amount, `GET /drops` without a tab), 422 `VALIDATION` (key reused with another body), 404 `NOT_FOUND` (unknown drop or order on 12 operations), 403 `FORBIDDEN` (claim/callback that isn't yours). Contract requests [004](../../contract-requests/004-idempotent-replay.md) and [007](../../contract-requests/007-not-found-and-forbidden.md) ask drop-backend to declare them. |
| 1 (scope) state, replay, log, overrides, sample data | MET | `store.test.ts` 43 passed, `fixtures.test.ts` 9 passed, `entry.test.ts` 2 passed |
| 2 | moved to F01d | plan gate, 20 Nov 2026 |
| 3 `pnpm verify` green on a fresh clone | MET | fresh clone run above, exit 0 |

## Self-review

- Server is right: n/a for screens (none); the mock never stores a refused answer for replay, and every state change
  happens only on a 2xx path.
- Money: santim integers only (`ETB(n)` = n × 100 in fixtures); no `/ 100`, `toFixed`, `parseFloat`, `Math.round`
  in the diff; the fee comes from the drop's `ladderSantim`, the shortfall from state (fee − balance), max spend =
  entry + ladder total from the fixture (= the golden CSV's 16800).
- Clock: the mock's clock is injected (`now`); `deadlineAfterBid()` is a documented stand-in in `packages/api`
  (core-ts rules don't apply there); no timers.
- Idempotency: tests assert the key in `mock.log` (`[k, k]` on the A4b re-join; `replayed` flags on join and bid
  replays); a missing or malformed key is refused.
- New values: `shortfallSantim` is fee − balance (join 400 in A4b, bid 600 in C9a); `balanceAfterSantim` is read
  after the charge; `todaySpentSantim`/`monthSpentSantim` move with every debit; `refundableSantim` never exceeds the
  balance.
- Async tests: every test awaits the request (and its preliminary requests) before asserting on state or the log.
- Static export: nothing in `apps/miniapp` changed.
- Boundaries and privacy: the mocks import only `@drop/api` internals, `msw`, `openapi-msw`; the main entry imports
  neither (entry test). Other bidders' `phoneMask` only when opted in, last 2 digits; Selam_42's full number only in
  her own claim (E1/E2); the log keeps `authenticated: true|false`, never the token.
- Copy: no UI string added; ledger labels are the design copy's three rows (am + en); problem titles are English and
  never shown (screens switch on `code`); none of the banned words.
- Screens: none (`touches_ui: false`).
- Docs: plan Files list ("Changed while implementing") and the AC → tests table match the code.

## Tests proven

Each new test was green, then the behaviour it guards was broken once (scratchpad `mutate/run.mjs`: one textual
change, run the named test or `tsc`, restore; the tree was clean after every batch). 67 mutations, all caught; two
first attempts missed, and each led to a fix (Claims and Compile time below):

- **Sample data** (`fixtures.test.ts`): 3 free bids; show-my-number ON; ladder top ETB 45; Hot resets to 1:30; Abel_77
  leads the Galaxy A17; Selam_42's own feed row masked; LG starts in 5:15:30; D2 won by Meron_19; ledger chain broken
  on bid #4; one absolute time instead of `now`-relative — each caught by its test.
- **Join** (`store.test.ts`): charges again when already joined; replay not stored (`replayed` flags); a refused join
  stored for replay (A4b re-join then gets the 409 back); closing time ignored.
- **Bid**: fee off by one; deadline not reset; replay key ignored; FEE_CHANGED / ALREADY_LEADING / NO_BIDS_LEFT /
  NOT_LIVE checks each removed; a free token also charges; shortfall = the whole fee.
- **Top-up**: PAID on the first poll; credits on every poll; FAILED credits anyway; cap ignored.
- **Guard and log**: any non-empty key accepted; the Authorization header kept in the log.
- **Overrides and state**: always `once`; `once` ignored; defaults win over extras; `reset()` keeps the state; raising a
  limit applies now; consent never required; 7d lasts 6 days; labels always Amharic; results oldest first;
  `isRegistered` for anonymous callers.
- **Claims** — **first attempt missed**: "everyone is the winner" stayed green, because only the winner has a claim,
  so the separate winner check was redundant. Removed the check (plan.md, Changed while implementing) and broke the
  claim lookup instead (a claim for anyone): caught.
- **Contract** (`contract.test.ts`): a handler on the wrong path; FLAG_OFF dropped from join's codes; an undeclared
  404 listed for `GET /me`; the support case without the key guard; no NETWORK scenario for `GET /me`; `kycLevel` 1.5;
  a product condition outside the enum; the wallet without its required cap; the CSV as `text/plain`; `GET /me`
  answering 201; a live drop's result with a string count; undeclared problems as `application/json`; problems
  without a title; `lateByMs` on every code; NETWORK answering a 503.
- **Entry** (`entry.test.ts`): the main entry re-exports `./mocks`; a browser entry exported early.
- **Compile time** (`tsc`): an operation missing from `OPERATIONS`; bid's 429 not listed; a handler missing from the
  table; a handler answering an undeclared status (404 on `GET /me`); the wrong body shape (`balanceSantim: "85"`); a
  fixture field the contract lacks; an unknown scenario name; a scenario for a code the operation doesn't declare
  (`join:TOO_LATE`). **First attempt missed** "an undeclared status listed for an operation without errors" (`GET /me`
  with a 404): the mapped type collapsed to `{}`, which accepts any key. Typed it `Record<string, never>`; caught, and
  so is an extra 422 next to bid's declared statuses.

## Screens

None: `touches_ui: false`, no frame, nothing in `apps/` changed. Smoke and axe still pass on every route.

## Review findings

Panel: spec-verifier, quality-reviewer, money-reviewer, security-reviewer, perf-budget, contract-keeper
(live-clock-reviewer, design-match and a11y-i18n not triggered: no live, UI or i18n code). Verdicts: spec,
security, perf, contract PASS; quality FAIL (Q1, Q2) and money FAIL (M1, M2) — all four MAJOR fixed in `4cec89d`,
each with a test that fails without the fix. No BLOCKER, so no re-review.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality | MAJOR | Sample data built when the mock is created or reset, before a test's fake clock: the live drop read ~6 h over | Fixed in 4cec89d: built on first use after creation/reset; README and skill say so |
| Q2 | quality | MAJOR | No scenario for "the server did it, the answer was lost" — the case rule 5 exists for | Fixed in 4cec89d: `<alias>:LOST` for the 12 writes (acts, stores, drops the answer) |
| M1 | money | MAJOR | An accepted return changed nothing: the same ETB 85 could be returned twice | Fixed in 4cec89d: a pending return holds its amount out of `refundableSantim`; debit timing → contract request 008 |
| M2 | money | MAJOR | Money inputs not checked against `integer, minimum` (ETB sent as santim, `19.99*100` credited) | Fixed in 4cec89d: 400 `VALIDATION` for top-up/return amounts and limits (outside the contract, 007) |
| Q3 | quality (also money M3) | MINOR | Two in-flight requests with one key both ran (two orders) | Fixed: a duplicate in flight waits for the first and gets its answer |
| Q4 | quality | MINOR | An unhandled request read as NETWORK and the test passed | Fixed: `mock.unhandled`, and `reset()` throws on any |
| Q5 | quality (also contract C10) | MINOR | `GET /drops` without/with an unknown tab answered 200 / threw a 500; a throw left `status: 0` | Fixed: 400 `VALIDATION`; an unreadable body is 400; any other throw is logged as 500 and rethrown |
| Q6 | quality (also contract C4, money M4) | MINOR | Overrides skipped the Idempotency-Key guard | Fixed: overrides on writes refuse a missing key first |
| Q7 | quality (also security SEC2, perf P1) | MINOR | The entry test missed side-effect imports (`import "./mocks/node"`) | Fixed: matched too; mutation proof below |
| Q8 | quality | MINOR | A case picked its client by matching its name | Fixed: the anonymous case calls the anonymous client itself |
| Q9 | quality | MINOR | `ErrorStatus` listed statuses by hand; a new 410/504 would compile | Fixed: any non-2xx status (`ErrorStatusOf`), with a type test |
| C1 | contract | MINOR | AC 1's ajv check accepted invented fields (the contract's objects are open) | Fixed: `unknownFields()` closes every schema (with `allOf`) in every fixture and answer check |
| C2 | contract | MINOR | `PATCH /me/preferences` stored and echoed any key | Fixed: only the five contract fields |
| C3 | contract | MINOR | An override took another code's extra (`shortfallSantim` on `TOO_LATE`) | Fixed: throws |
| C5 | contract (also money M6) | MINOR | A reused key with another body replayed the first answer, contradicting 004 | Fixed: 422 `VALIDATION`, as 004 proposes (a body fingerprint is stored, not the body) |
| C6 | contract | MINOR | 004's amendment: no per-op response, partial client list, v4 vs uuid, 400 vs 422 | Fixed: 004 amended |
| C7 | contract | MINOR | 007's 403 collided with 001's `CONSENT_REQUIRED`; codes in comments | Fixed: one 403 `FORBIDDEN | CONSENT_REQUIRED`, codes in descriptions; 400 for malformed requests added |
| C8 | contract (also spec note) | MINOR | The "outside the contract" test sampled 7 cases but claimed "only" | Fixed: every write × no key, all 12 drop/order ops × unknown id, claim/callback × other user and no session, the 400s and the 422 |
| C9 | contract | MINOR | Four bare-Problem codes cited 002, which names only three | Fixed in plan decision 10: named by their status, not 002 |
| C11 | contract | MINOR | No "Contract requests" section; README listed undeclared answers as plain behaviour | Fixed: section below; README "Answers outside the contract" |
| S1 | spec (also money M9) | MINOR | A free-token bid with no token is silently charged — a money reading with no contract request | Fixed: contract request 008; README tells F06 to read the charge from `paidWith`/`balanceAfterSantim` |
| S2 | spec | MINOR | AC 1 marked MET without its exceptions | Fixed: AC table names them and links 004/007 |
| S3 | spec | MINOR | "Follow-up below" for the deadline stand-in pointed nowhere | Fixed: Follow-ups (F02) |
| SEC1 | security | MINOR | The log kept `refreshToken`, `authCode` and full contact phones | Fixed: redacted / masked; test covers all three |
| SEC3 | security | MINOR | Awards answered anonymous callers with the full number | Fixed: a claim needs a session (403) |
| SEC4 | security | MINOR | `data:` image URIs would push an https-only allow-list to admit `data:` | Fixed: `https://cdn.drop.test/products/*.svg`; F01d serves `placeholderImageSvg()` |
| M5 | money | MINOR | The cap ignored pending orders (two ETB 500 orders from ETB 85) | Fixed: pending orders count |
| M7 | money | MINOR | Override shortfalls ignored the real balance | Fixed: the real shortfall when the balance is short, else the design's |
| M10 | money | MINOR | Leaving a free-entry drop after paid bids reset `bidsUsed` | Fixed: leave refused once anything was spent |
| M11 | money | MINOR | Two "already joined" 200s gave different `balanceAfterSantim` | Fixed: comment and README (screens refetch the wallet) |
| M8 | money | MINOR | Selam_42 isn't in D3, so the sample can't show D3's refunded amount | Follow-up (F08): needs a refund ledger label from the design (copy gap), not invented here |
| P2 | perf | MINOR | No lint ban on `@drop/api/mocks*`/`msw*` in the mini-app | Follow-up (F01d owns "mocks only in mock mode") |
| P3 | perf | MINOR | No size figures in the report | Fixed: Automated gate |
| — | contract-keeper note | MINOR | Invented copy/rules in fixtures: delivery terms, a 7-day claim window, the cancel reason | Fixed: `[DELIVERY TERMS]`, `[CANCEL REASON]` placeholders; claim deadline = closed + 14 days (TDD) |

Notes (no decision needed): `pnpm check` prints one `[MSW] Error` line — the unhandled-request test's expected
output; a bid after `deadlineAt` is accepted and `TOO_LATE` comes only from `bid:TOO_LATE` (the mock is not the
engine; F05/F06 drive the clock through the fake WS server); daily/monthly limits are scenario-only by decision 6;
the public bid log keeps only seq 301–312; F04 decides how A4b rounds the shortfall to a top-up preset; security's
forward notes (F01d exposes `window.__dropMocks` only in mock mode; F02's telebirr mock imports `@drop/api/mocks`
only behind the same gate) are in Follow-ups.

## Fix proofs

The 17 new behaviour tests were written first and run against `547d454` (scratchpad `before-fixes.txt`), then the
fixes made them pass (`4cec89d`):

| Finding | Test | Before | After |
| --- | --- | --- | --- |
| Q1 | clock › "test 1/2: the live Galaxy A17 has 0:47 left at the test's clock" | `expected -21134901 to be 47000` | pass |
| Q2 | lost answers › "join:LOST joins on the server but loses the answer; the retry with the same key gets the replay" | `Unknown mock scenario "join:LOST"` | pass |
| M1 | returns › "an accepted return holds what it returns…" | `expected 8500 to be +0` | pass |
| M2 | money inputs › "amounts must be integer santim at the contract's minimum…" | `[ '/wallet/topups', 201 ] … [ 400, 'VALIDATION' ]` | pass |
| Q5 | money inputs › "an unreadable JSON body is 400 VALIDATION, and GET /drops needs a known tab" | `expected 500 to be 400` | pass |
| M5 | money inputs › "the balance cap counts top-ups that are still pending" | `expected 201 to be 409` | pass |
| Q3 | idempotency › "two in-flight requests with one key make one order…" | `expected 'f…02' to be 'f…01'` | pass |
| C5 | idempotency › "the same key with a different body is refused (422 VALIDATION)…" | `expected 201 to be 422` | pass |
| Q6/C4 | idempotency › "an override on a write still refuses a missing key" | `[ 409, 'INSUFFICIENT_FUNDS' ] … [ 400, 'VALIDATION' ]` | pass |
| M10 | idempotency › "leaving after a paid bid is refused (CANNOT_LEAVE_PAID)…" | `expected 'UNKNOWN' to be 'CANNOT_LEAVE_PAID'` (204) | pass |
| M7 | overrides on state › "join:INSUFFICIENT_FUNDS takes its shortfall from the balance…" | first run read the problem without its response (a bug in the test, fixed); then proven by reverting the fix: `expected { status: 409, … } to match object { code: 'INSUFFICIENT_FUNDS', shortfallSantim: 300 }` | pass |
| C3 | overrides on state › "an extra that belongs to another code is refused" | `expected [Function] to throw an error` | pass |
| SEC1 | privacy › "the log keeps no credentials and no full phone number" | `…not to contain 'secret-auth-code'` | pass |
| SEC3 | privacy › "a claim needs a session…" | `expected 'UNKNOWN' to be 'FORBIDDEN'` (200) | pass |
| C2 | privacy › "PATCH /me/preferences keeps only the contract's fields" | `…to not have property "bogus"` | pass |
| Q4 | unhandled requests › "a request no handler answers is recorded, and reset() fails the test" | `expected undefined to deeply equal [ 'GET https://api.drop.test/v2/me' ]` | pass |

Fixes to tests themselves, proven by mutation (scratchpad `mutate/fixes.json`): the strengthened test catches the
bug, the test as committed before the fix (`547d454`, run from a temporary copy, deleted afterwards) misses it —

- C1: the wallet answer with a `bogus` field — new `checkAnswer`: caught (`not in the contract: [ '.bogus' ]`); old:
  missed. `Me` with a `nickname` — new: caught; old: missed.
- C8: POST bids without its unknown-drop check — new outside test: caught (500); old: missed.
- Q7: `import "./mocks/node";` in the main entry — new entry test: caught; old: missed.
- Q2 (contract rows): LOST answers delivered instead of dropped — caught. SEC4: images back to `data:` — caught.
  Claim deadline 7 days — caught. Q9: `ErrorStatusOf` back to a fixed list — `tsc` fails on the type test.

## Gaps

- **No browser yet**: everything here runs in Node (MSW's interceptor). The worker, the browser entry, the mini-app's
  mock mode and the proof that a live build ships no mock code are F01d's.
- **The real backend's answers are undocumented** where the mock had to choose: replay of bids, top-ups and returns;
  400 vs 422 for a missing key or a malformed request; a reused key with another body; a concurrent duplicate
  (the mock waits, 004 proposes `409 IN_PROGRESS`); unknown ids; free-token bids with no token left; the wallet
  while a return is pending. Each is in contract request 004, 007 or 008; features built on these readings may
  need a change when drop-backend answers.
- **Not the engine**: the bid `deadlineAt` is a stand-in (pauses ignored, not checked against
  `clock_cases.csv`); a bid after the deadline is accepted; limits and breaks are scenario-only.
- **Fake timers**: proven for `Date` (`toFake: ["Date"]`); a test faking timers too must still let MSW's promises
  resolve.
- **CI not run**: the repo still has no remote; the gate is proven locally and on fresh clones only.

## What changed

- `@drop/api/mocks` and `@drop/api/mocks/node`: typed openapi-msw handlers for the 28 user-facing operations, an
  in-memory mock server per test seeded with the design's sample data (Selam_42, ETB 85, the live Galaxy A17, the
  upcoming LG 55" TV, results D1–D4, a ledger that adds up), built at the test's clock.
- Money and idempotency as the server would: santim only, fees from the ladder, shortfalls from state, the cap and
  returns held, replay of 2xx answers by key (in-flight duplicates wait, a reused key with another body is 422),
  a refused action never stored.
- Overrides for every declared error code, `NETWORK` for every operation and `LOST` (acted, answer lost) for
  every write; a request log that keeps keys and bodies but no credentials or full phone numbers; unhandled
  requests fail the test.
- AC 1's proof: every fixture, answer and override validated against `openapi.yaml` (and closed against invented
  fields); the answers outside the contract listed and requested upstream (004, 007, 008).

## Deviations from the design

None (no UI). Sample data where the design or docs give no value is a visible placeholder in the design's own
style — `[STORE]`, `[SUPPORT NUMBER]`, `[DELIVERY TERMS]`, `[CANCEL REASON]` — and D3's refund isn't in the sample
data because the design copy has no ledger label for a refund (F08 follow-up).

## Contract requests

Written or amended by F01c (status `proposed`; each needs a drop-backend task, then `pnpm contract:sync` here):

- [004 — idempotent replay](../../contract-requests/004-idempotent-replay.md) — amended: 400/422 on the 12 writes,
  concurrent duplicates, v4 vs uuid, the full client list
- [007 — 404 for unknown ids, 403 on claim and callback, 400 for a malformed request](../../contract-requests/007-not-found-and-forbidden.md) — new
- [008 — free-token bids with no token left, and the wallet while a return is pending](../../contract-requests/008-free-tokens-and-pending-returns.md) — new

Still open from F01b, followed by the mocks as their "Until it lands" says: [001](../../contract-requests/001-auth-and-consent-errors.md),
[002](../../contract-requests/002-name-the-409-codes.md), [003](../../contract-requests/003-drop-detail-product-image.md).

## Follow-ups

- **F01d**: serve `https://cdn.drop.test/products/*.svg` from the worker with `placeholderImageSvg()`; lint ban on
  `@drop/api/mocks*` and `msw*` in the mini-app outside the mock-mode import (P2); `window.__dropMocks` only in mock
  mode; the browser's unhandled-request policy (API host → error, others bypass).
- **F02**: the bid deadline stand-in (`deadlineAfterBid`) uses core-ts's `newDeadline` once it exists (S3); the
  telebirr bridge mock imports `@drop/api/mocks` only behind the mock-mode gate.
- **F04**: how A4b rounds the shortfall to a top-up preset (money note); A4b re-join tests use `join:LOST` and
  `mock.log` keys.
- **F06**: read a bid's charge from `paidWith`/`balanceAfterSantim` (008); `TOO_LATE` only from `bid:TOO_LATE`.
- **F08**: D3 with Selam_42 refunded needs a refund ledger label from the design (M8).
- **F10**: the return's debit timing and ledger labels (008).

