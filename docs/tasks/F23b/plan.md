# F23b — plan

**Auto-approved** (chain + lane mode, lane B; the owner pre-approved "whatever drop-backend's main has", the PM's
message of 27 Nov 2026 gives the scope).

## Understanding
Bring `contracts/` from 0.13.5 to drop-backend main's 0.13.9 in one sync, and make everything that is typed or mocked
from it honest again: the mocks answer as the 0.13.9 server does, the gate (`implemented.gen.ts`) no longer refuses
what B16d, B16e, B19a and B19b built, and the few places that read the new fields read them. No screen changes: F28,
F29, F30 and F31 build on this.

## Doc conflicts and decisions
- **D1 — the lead's brief (scope F23b):** M (~1.5 h), no split, ready to plan. Its spec fixes:
  - **Bids mock overlap with F25b:** F25b's AC 1 also covers `order=desc`, `beforeSeq` and the 422s. The PM's message
    gives them to F23b (the changelog pairs them with the sync); **F25b's AC 1 should drop its desc half** (the PM's
    file, not mine).
  - **AC 3 is already met by F25's `normalizeDropCode`** (12 cases in `queries/drops.test.ts`). What changes now: the
    gate stops refusing by-code in live mode, so a live build sends by-code — only with a normalised code. The test is
    `use-drop-id.test.ts`'s two "live mode before B19" cases, rewritten as "live mode sends only the normalised code".
  - **`dayOf` reads `endedAt ?? closedAt`**, not `endedAt` alone: a server older than 0.13.9 doesn't send `endedAt`
    (deploy order: server first), and `?? closedAt` keeps every closed drop's day then. On 0.13.9 they agree for every
    closed drop, and `endedAt` adds the day of a drop cancelled after its start.
  - **The 0.13.7 fallbacks stay** (the deploy order): `dropHref`'s `drop.code ?` fallback to `?id=`, reading `?id=`,
    `imageSmall ?? image`. They can go at F36.
  - **Files outside `owns`** that the sync forces (below, "Files", each named in report.md).
- **D2 — `winnerPhoneMask`:** the mock gives the winner's **current** opt-in (0.13.9): for the user,
  `Me.preferences.showMaskedPhone ? Me.phoneMasked : null` at read time; for the sample winners (Selam_42, Abel_77, both
  opted out in the bids fixtures) `null`; null without a winner.
- **D3 — the daily root mock lists a drop by `endedAt`** (0.13.9: "its Africa/Addis_Ababa day is the daily root that
  holds `finalHash`, and it equals that root's `drops[].endedAt`"), so the cancelled sample now appears on its day.
  Fairness's `dayUnknown` view stays for a server older than 0.13.9 (no `endedAt`; on 0.13.9 a result with a final
  hash always has one); the e2e state that shows it is the cancelled sample without `endedAt` (review S2/Q6). **F4 now
  shows a drop cancelled after its start with its day's hash** (an existing state; 0.13.9 retires the "can't be shown
  here yet" line for it).
- **D4 — the bids mock's 422s** carry `errors[].loc` naming the parameter (the contract's `Problem.errors`), so
  `ProblemExtras` takes `errors`. Cases: `afterSeq` with `order=desc` (even 0), `beforeSeq` without `order=desc`,
  `beforeSeq` < 1, `order` not asc/desc, `afterSeq` < 0, `limit` outside 1–500 or not an integer.
- **D5 — the share mock's `url`** is `/drop/?code=<code>` (0.13.7).
- **D6 — contract requests:** 012 → `synced` (built in 0.13.7, synced here); 017 stays `accepted` with a note: its
  `endedAt` half synced in 0.13.9, the receipts (`MyDropState.bids`) are B23's. Status lines only.
- No owner decision needed: no product rule, copy or money rule changes.

## Design
- `pnpm contract:sync` (CONTRACTS_SRC = drop-backend's main checkout, clean at `ebcdb1c`): `contracts/openapi.yaml`,
  `VERSION` 0.13.9, `schema.d.ts`, `implemented.gen.ts` (B16d, B16e, B19a, B19b marks gone), `ws-types.ts` (banner only).
- Mocks (`packages/api/src/mocks`):
  - `areas/drops/fixtures.ts`: every `DropResult` with `winnerPhoneMask: null` (D2).
  - `areas/drops/store.ts` `closeDrop`: the result a mock close builds carries the seven fields (code, endedAt =
    closedAt, the winning bid = the feed's last, distinct bidders, the winner's bids used and spend from the feed and
    the ladder, the winner's mask by D2).
  - `areas/drops/handlers.ts`: `summary()` sends `code`, `product.category` and `referencePriceSantim` (now required);
    the result's `winnerPhoneMask` by the user's current opt-in (D2); share `url` by code (D5).
  - `areas/bids/handlers.ts`: `order=desc` newest first, `beforeSeq` (exclusive), the 422s (D4); `respond.ts`'s
    `ProblemExtras` takes `errors`.
  - `areas/public/handlers.ts`: the daily root by `endedAt` (D3).
  - `areas/me/operations.ts`: `PATCH /me/handle` declares `503: ["INTERNAL"]`.
- `packages/api/src/implemented.test.ts`: the marked-query case moves to `GET /wallet/ledger?group` (B24).
- `apps/miniapp/src/features/fairness/fairness-view.ts`: `dayOf` = `endedAt ?? closedAt` (D1).
- `apps/miniapp/src/lib/use-drop-id.test.ts`: live mode sends by-code with the normalised code (AC 3).
- No query key, error-code mapping, idempotency key, ETB amount on screen or i18n key changes.

## Screens and states
No screen changes. One e2e state's setup changes (fairness `dayUnknown`, D3); its screen is the same.

| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| F4 (fairness) | /drop/fairness | dayUnknown | the cancelled sample without `endedAt` (a server older than 0.13.9) | fairness-dayUnknown (unchanged) |

## Files
- `contracts/**`, `packages/api/src/schema.d.ts`, `packages/live/src/ws-types.ts`, `packages/api/src/implemented.gen.ts`:
  the sync (script only).
- `packages/api/src/mocks/{respond.ts, areas/drops/{fixtures,store,handlers}.ts, areas/bids/handlers.ts,
  areas/public/handlers.ts, areas/me/operations.ts}` and a new `areas/bids/bids.test.ts`: the mocks (above).
- `packages/api/src/implemented.test.ts`: the marked-query case.
- `apps/miniapp/src/lib/use-drop-id.test.ts`: live-mode by-code.
- `apps/miniapp/src/features/fairness/fairness-view.ts` (+ its test): `dayOf`.
- `docs/contract-requests/012-*.md`, `017-*.md`: status lines.
- **Outside `owns`, forced by the sync** (type-only or a test the changelog names):
  - `scripts/sync-contracts.test.mjs`: its `"PATCH /me/handle": "B16d"` mark check (the changelog: it goes);
  - `apps/miniapp/src/features/fairness/fairness-view.test.ts`: the cancelled drop now has a day (D1, D3);
  - `apps/miniapp/src/features/drops/drop-card-action.test.ts` (F26b's, lane A's done task): `code` now required on
    the test drops;
  - `apps/miniapp/src/features/result/result-view.test.ts`, `result.test.tsx`: the seven fields on their test results;
  - `e2e/fairness.ts`: the `dayUnknown` state's setup (D3);
  - `apps/miniapp/src/features/fairness/drop-log.tsx`: F4's day line reads `endedAt ?? closedAt` as `dayOf` does (it
    keyed on `closedAt`, so a cancelled drop's day never showed); `fairness.test.tsx`: the cancelled drop now shows its
    day's hash (lane A's F30a also edits this file: a merge to watch);
  - `apps/miniapp/src/features/drop/detail.test.tsx` (V1 Detail's share tests) and `packages/api/src/queries.test.ts`:
    the share link by code (D5);
  - `apps/miniapp/src/lib/live-demo/sim.test.ts`: the simulated close's result with the seven fields.
- **D8 — review fixes:** the mocks decide the user's `winnerPhoneMask` in one place (`winnerMaskNow`, keyed on
  `mine.won`, which a rename doesn't change), for the result and `GET /winners`; `dropByCodeQuery` normalises what it's
  given (a phone number sends nothing); `normalizeDropCode` reads `DR7K2Q9` too (0.13.7: "with or without DR-"); the
  handle's refusals carry `nextChangeAt` / `reason` (always present with their codes).
- **D7 — the mock's winning bid is the log's last row** when the winner bid it (the mock's feed numbers its seqs on
  from the seeded count, so `seq` = `totalBids` only on the real server); else `totalBids` and the close.

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 | `pnpm contract:sync --check` (and `--check-generated` in `pnpm check`) | VERSION 0.13.9, no drift |
| 2 | `mocks/contract.test.ts`, the typed fixtures (`pnpm typecheck`), `areas/bids/bids.test.ts` | every required field in every mock answer; desc, `beforeSeq`, each 422 with its `loc` |
| 3 | `use-drop-id.test.ts` › live mode sends by-code with the normalised code; `queries/drops.test.ts` (F25's 12 cases) | only a normalised code reaches the path, now also in live mode |
| 4 | `pnpm verify` under the lock; size-limit | green; sizes unchanged (no app code ships changed but `dayOf`) |
| — | `fairness-view.test.ts` › `dayOf`; `areas/drops` › `winnerPhoneMask` by opt-in; `closeDrop`'s result | D1, D2, the mock close |

## Risks
- **Privacy:** `winnerPhoneMask` only with the winner's current opt-in (D2, tested both ways); by-code now leaves a live
  build, with a normalised code only (logged paths, AC 3).
- **Money:** `winnerSpentSantim` in the mocks is the entry plus the winner's bid fees from the ladder (integer santim);
  no screen reads it yet.
- **Live/clock:** none (WS schema unchanged).
- **Bundle:** only `dayOf` changes in shipped code; size-limit should be unchanged.
- **Lanes:** lane A's F30a touches fairness-screen/fairness.test, not `fairness-view.ts`; lane A's F30b waits for this sync.

## Out of scope
Any screen (F28–F31); reading the bid log newest first in the app (F31, once the server answers 0.13.9); removing the
0.13.7 fallbacks (F36); `PATCH /me/handle`'s screen (F30).

## Sub-tasks
None.
