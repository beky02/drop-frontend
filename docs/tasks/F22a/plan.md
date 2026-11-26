# F22a — Mocks per area: plan

**Auto-approved** (chain mode, lane B, `/task F22 auto`; the owner's answers up front: none).

## Understanding
The mock server is four big shared files (`handlers.ts` 699 lines, `fixtures.ts` 541, `store.ts` 310, `operations.ts`
314) plus the `REQUESTS` table in `contract.test.ts`. Every V2 task that adds an answer would edit them, so two lanes
would collide. F22a moves each operation's row, handler, sample data, state and test request into
`mocks/areas/<area>/`, one folder per area of the contract (13, three of them empty until 0.13.x), and turns the four
files into composers that list every area once. Nothing a user, a test or the browser sees changes: same exports, same
answers, same state.

## Doc conflicts and decisions
- **Split (project-lead scope, 25 Nov 2026):** F22 is ~3 h (L), not S: F22a mocks (this task), F22b queries and the
  abort signal, F22c the `x-implemented` generator. Specs in `docs/tasks/F22{a,b,c}/spec.md`; the parent's spec says so.
  The three own disjoint files, so the PM may run F22b or F22c in the other lane. The README table rows are the PM's
  (lane mode).
- **The parent's mark list vs drop-backend's `_markable` (lead, spec fix 1):** settled, not asked. The parent's spec
  sends us to `tools/contract_marks.py` for where marks may sit, drop-backend owns the marks, and a narrower list would
  fail the 0.13.x sync. F22c's spec follows `_markable` and says why. Keys stay ours (F23 looks them up), one table per
  kind (lead, fix 2).
- **F06h SEC1 (`drop.mocks.sim` in `api-mode.mjs`):** left in the backlog. `scripts/api-mode.mjs` is not F22's to edit,
  and the lead found it needs flag.ts proved lazy first. It isn't in BACKLOG.md yet (only F06h's report): for the PM.
- **`touches_money: true`** on F22a (lead, fix 7): the move splits one balance's handlers (join, bid, wallet) across
  three areas, so money-reviewer checks it.
- **Path → area for 0.13.1** (lead, fix 3): `/me/notifications…` → notifications (not me), `/handles…` → auth (sign-up
  picks a handle, F33), `/me/drops` → me (F30), `/drops/by-code/…` → drops, `/awards/{dropId}/photo-consent` → awards,
  `/winners` → winners, `/config` → config. Written in `areas/index.ts` now, so F23 never edits it.
- **D1. No import cycles.** The composers import each area's file directly; `areas/index.ts` holds the list, the path
  rule and `build` (D3) only, and imports nothing. Area files import `respond.ts`, `chain.ts`, the shared `areas/sample.ts` and `areas/kit.ts`, and each
  other's helpers (`book` from wallet in join and bids), and the composers only as `import type`.
- **D2. Shared, not per area:** `areas/sample.ts` (the design's story that several areas' sample data share: the ids,
  the user's own number, time units, the default rules, the live drop's timeline), `areas/kit.ts` (what handlers
  share: `HandlerKit`, `unknownDrop`, `badAmount`, `mockUuid`) and `areas/request-kit.ts` (`key()`, `drop()` for the
  test requests). Each is written once; a later task adds to its own area.
- **D3. One shape for every area**, empty ones too: `operations.ts` exports `OPERATIONS` (`satisfies
  Partial<OperationTable>`, so a row's error statuses are still checked exactly); `fixtures.ts` `createFixtures(sample)`;
  `store.ts` `createStore(fixtures)` and `createCounters(fixtures)`; `handlers.ts` `createHandlers(kit)` `satisfies
  Record<its operations, HttpHandler>`; `requests.ts` `REQUESTS` `satisfies Record<its operations, Send>`. A part
  that doesn't read its input takes no argument (no unused `_fixtures`), and the composers call every part through
  `build(part, input)`, so filling an empty area later never edits a composer. The
  composers' types (`Record<UserOperation, …>`, `OperationTable`) still fail typecheck on a missing operation.
- **D4. Order:** the composed `OPERATIONS` (so `USER_OPERATIONS`, `SCENARIO_NAMES`) and `createMockDb`'s keys come in
  area order, not today's: `GET /drops/{dropId}/result` and `/share` now come with `drops`, before the registrations.
  Nothing reads them in order (tests sort; MSW routes don't overlap); the snapshot compares them sorted, and the order
  change is listed in the report.
- **D5. `me`'s limits** (today's and this month's spend) are read from `join`'s sample registrations: `me/fixtures.ts`
  calls `join`'s `createFixtures(sample)`, the same pure function the composer calls, so the numbers can't drift.
- **D6.** `WRITES` and `AUTH_OPERATIONS` stay in `respond.ts`: they change only at a contract sync, which is one task.
- **Assumption:** no frame, no copy, no i18n (the mock's ledger labels move as they are).

## Design
No contract operation, query hook, screen or i18n key changes. The mocks, by module:

| Area | Operations | Sample data (`fixtures.ts`) | State and helpers (`store.ts`) |
|---|---|---|---|
| auth | `POST /auth/telebirr`, `/auth/refresh` | — | `auth` (sessions); counter `session` |
| me | `GET /me`, `POST /me/consent`, `PATCH /me/preferences`, `PUT /me/limits`, `POST /me/break` | `me`; `CONSENT_VERSION`, `consentRequiredOf` | `MockUser`, `checkMockUser`, `applyMockUser`, `mockUserOf` |
| drops | `GET /drops`, `GET /drops/{dropId}`, `…/result`, `…/share` | `drops`, `results`; products, `PLACEHOLDER_IMAGE_BASE`, `placeholderImageSvg` | `closeDrop`, `DropClose` |
| join | `POST`/`DELETE /drops/{dropId}/registrations`, `GET /drops/{dropId}/me` | `myDrops`; `MyDrop` | `myDropState` |
| bids | `POST`/`GET /drops/{dropId}/bids` | `bids`, `leaders` | `deadlineAfterBid`; counter `bid` |
| wallet | `GET /wallet`, `/wallet/ledger`, `POST /wallet/topups`, `GET /wallet/topups/{orderId}` | `wallet`, `ledger`; `LedgerRow` | `topups`, `topupPendingPolls`, `topupOutcome`, `book`, `ledgerEntry`, `TopupOutcome`; counters `order`, `ledger` |
| awards | `GET /awards/{dropId}`, `…/claim`, `…/callback` | `claims` | — |
| support | `POST /support/cases` | — | `supportCases`; counter `case` |
| live | `POST /live/ticket` | — | counter `ticket` |
| public | `GET /public/drops/{dropId}/log.csv`, `GET /public/hash/daily/{date}` | — | — |
| config, winners, notifications | — (0.13.x) | — | — |

Composers keep today's exports: `operations.ts` (types, `OPERATIONS`, `USER_OPERATIONS`, `Alias`, `splitOperation`,
plus the `AreaOperations` type), `fixtures.ts` (`createFixtures`, `Fixtures`, `FIXTURE_IDS`, `OWN_PHONE`,
`CONSENT_VERSION`, `consentRequiredOf`, `PLACEHOLDER_IMAGE_BASE`, `placeholderImageSvg`, `LedgerRow`, `MyDrop`),
`store.ts` (`createMockDb`, `MockDb`, `LoggedRequest`, `StoredAnswer`, `TopupOutcome`, `MockUser`, `checkMockUser`,
`applyMockUser`, `mockUserOf`, `mockUuid`, `ledgerEntry`, `book`, `myDropState`, `DropClose`, `closeDrop`,
`deadlineAfterBid`, `LedgerRow`, `MyDrop`), `handlers.ts` (`createHandlers`). `index.ts`, `respond.ts`, `scenarios.ts`,
`browser*.ts`, `node.ts`, `chain.ts` don't change.

## Screens and states
None: no screen changes (`touches_ui: false`). The e2e suites run unchanged in `pnpm verify` (mock build).

## Files
- `packages/api/src/mocks/areas/index.ts` (new): the 13 areas, `areaOf(path)`, and how to add an answer.
- `packages/api/src/mocks/areas/sample.ts`, `kit.ts`, `request-kit.ts` (new): D2.
- `packages/api/src/mocks/areas/<area>/{operations,fixtures,store,handlers,requests}.ts` × 13 (new): the moved code,
  as it is (comments kept with it).
- `packages/api/src/mocks/areas/requests.ts` (new): composes `REQUESTS` for `contract.test.ts`.
- `packages/api/src/mocks/areas/areas.test.ts` (new): AC2.
- `packages/api/src/mocks/{operations,fixtures,store,handlers}.ts`: become composers.
- `packages/api/src/mocks/contract.test.ts`: its `REQUESTS` table → `import { REQUESTS } from "./areas/requests"`.
- `docs/tasks/F22/spec.md` (split note, owns, flags), `docs/tasks/F22{a,b,c}/spec.md` (new), this plan and
  `report.md`. Outside `owns:` only these task docs.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | every existing Vitest file, `pnpm check`; `contract.test.ts` "every user-facing operation in openapi.yaml has a handler, and no other" (27) | unchanged files pass; `git diff --stat main -- '*.test.*'` lists only `contract.test.ts` (rows moved) and the new `areas.test.ts` |
| 2 | `areas/areas.test.ts`: "the 13 areas are listed, each with its five files, and no other folder"; "every operation row, handler and test request sits in the area its path belongs to"; "the composed tables are exactly the areas' rows, none in two areas"; "no two areas share a sample, state or counter name, and the mock's state is exactly theirs"; "0.13.1's user-facing paths map to their areas, and a path no area claims throws" | reads the folders, imports each area, checks each key's path with `areaOf` |
| 3 | scratch snapshot (`zz-snapshot`, not committed) on main and on the branch at a fixed clock | the key-sorted JSON of `createMockDb`, `OPERATIONS`, `SCENARIOS`, `WRITES` and the handlers' routes is identical; only the state's top-level key order differs (D4) |
| 4 | `pnpm verify`; `pnpm size`; `node scripts/api-mode.mjs check` in the live build | green; size-limit figures equal to main's |

## Risks
- **Money:** a slice copied instead of shared would split the balance (join, bid, top-up). Every area reads and writes
  the one `ctx.db()`; store slices are fields of one object. Guards: `store.test.ts` (1,067 lines, unchanged), the
  snapshot, money-reviewer.
- **Live/clock:** none (the live socket's fake server and `packages/live` aren't touched).
- **Privacy/security:** the request log's redaction is in `respond.ts`, unchanged. The mocks stay behind
  `@drop/api/mocks*` (`entry.test.ts`, `api-mode.mjs check`).
- **Bundle:** the live build never imports the mocks; the mock build's size may move a few bytes (more modules): not
  in size-limit's live figures.
- **Import cycles:** D1; a cycle would show as `undefined` at module load in Vitest and the mock build.

## Out of scope
Queries and the abort signal (F22b); the marks generator (F22c); any answer, fixture field or handler change; syncing
0.13.x (F23); F06h SEC1 (F12 or a chore); `packages/api/README.md` (the area guide is in `areas/index.ts`).

## Sub-tasks
F22 → F22a (this), F22b, F22c (above). Only F22a is built here.
