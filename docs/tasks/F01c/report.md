# F01c — report (MSW mocks)

Branch `task/F01c-msw-mocks-api-mode`. F01c was split at its plan gate; the API mode, the browser worker and the
mock-free live build are F01d.

**Status: verifying.**

## Review brief

- **What changed**: `@drop/api/mocks` + `@drop/api/mocks/node` (`packages/api/src/mocks/`): typed openapi-msw
  handlers for the 28 user-facing operations (`handlers.ts`, `operations.ts`); an in-memory server per
  `createMockApi()` seeded with the design's sample data (`fixtures.ts`, `store.ts`); the request log, the
  Idempotency-Key guard and replay, problem+json (`respond.ts`); overrides for every declared code plus NETWORK
  (`scenarios.ts`); Vitest's `setupMockServer()` (`node.ts`). Tests: `contract.test.ts` (AC 1: coverage + ajv
  validation of every fixture, answer and override), `store.test.ts` (behaviour), `fixtures.test.ts` (sample data vs
  design and golden CSVs), `src/entry.test.ts` (main entry mock-free). Docs: package README, `frontend-patterns`
  skill, contract requests 004 (amended) and 007 (new).
- **Where the risk is**: a mock looser than the contract (features pass against answers the backend never gives) —
  watch `respond.ts` (replay only of 2xx, keyed by method + path + key; 400 on a missing key), the money paths in
  `handlers.ts` (join, bid, top-up, return: santim, shortfall, free tokens, ledger), and the answers outside the
  contract (404 for unknown ids, 403 claim/callback — contract request 007). The bid `deadlineAt` is a stand-in,
  not the engine.
- **Your decisions** (plan gate, 20 Nov 2026): approve the plan with the split → F01d takes the API mode, the browser
  worker and the mock-free gate.
- **Not done here**: everything F01d owns (Part 2 of plan.md); one-feature scenarios and query hooks (their tasks);
  the fake WS server (F05); mock state across reloads (F04/F07).
- **Size**: ~2,900 changed lines of code (1,580 source, of which ~400 are fixture data; ~1,350 tests, expanded by
  Prettier's table formatting) — above the plan's ~1,800 estimate, still one area.
- Nothing in the mini-app, `contracts/` or generated files changed.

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
