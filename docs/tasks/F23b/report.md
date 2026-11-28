# F23b — report

## Review brief
- **The sync** (`ab9c1df`, script only): `contracts/` 0.13.5 → 0.13.9 (drop-backend main `ebcdb1c`); `schema.d.ts`,
  `implemented.gen.ts` (B16d, B16e, B19a, B19b marks gone), `ws-types.ts` (banner only).
- **Mocks** (`562fad9`, `packages/api/src/mocks`): every `DropResult` with the seven required fields
  (`winnerPhoneMask` = the winner's **current** opt-in, read time for the user); `closeDrop`'s result from the feed
  (D7: the winning bid is the log's last row); the bid log `order=desc` + `beforeSeq` and the 422 mixes with
  `errors[].loc` (`bids/handlers.ts`, `respond.ts`); the daily root by `endedAt`; `PATCH /me/handle` declares 503;
  summaries send `code`, `category`, `referencePriceSantim`; share links by code; `implemented.test.ts`'s marked query
  is the ledger's `group` (B24).
- **App** (`5471770`): `dayOf` and F4's day line (`drop-log.tsx`) read `endedAt ?? closedAt` (a drop cancelled after its
  start shows its day; an older server's close still works); live builds now send by-code — only a normalised code
  (`use-drop-id.test.ts`). Tests the sync forces (named in plan.md, Files).
- **Risk:** privacy (`winnerPhoneMask` only with the opt-in; by-code paths are logged), the deploy order (below).
- **Decisions:** the owner pre-approved "whatever drop-backend's main has"; the PM gave the bids mock's desc work to F23b
  (F25b's AC 1 overlaps: the PM's file). Not done: any screen, reading the log newest first in the app (F31), removing
  the 0.13.7 fallbacks (F36).

## Self-review
- Server is right: no screen change; the mocks answer as the 0.13.9 server does.
- Money: `winnerSpentSantim` in the mocks is integer santim (the user's own spend, or the entry plus the ladder's first
  `winnerBidsUsed` fees); no screen reads it yet.
- Clock: untouched (no WS change).
- Idempotency: untouched (`PATCH /me/handle`'s 503 is declared; its screen is F30's).
- New values: `endedAt` read in `dayOf` and F4's day line (both `?? closedAt`), the daily root mock; `winnerPhoneMask`
  only from the mock's opt-in; `code` on summaries and the share link.
- Async tests: the mock tests await each answer; the F4 test waits for the day line.
- Static export: untouched.
- Privacy: `winnerPhoneMask` null unless the winner opted in (user: read time; others: their bids' mask); by-code never
  sends text that isn't a code (test: a phone number).
- Copy: none added.
- Screens: none changed; the fairness `dayUnknown` state now models an older server (e2e passes).
- Docs: plan's Files and AC table match the commits.

## Automated gate
| Check | Result | Command |
|---|---|---|
| contract drift | PASS: no drift against drop-backend main | `pnpm contract:sync --check` |
| check | PASS (api 1,544, live 237, ui 785, miniapp, golden, i18n keys, contract types) | `pnpm check` |
| build, size | PASS; `/drop` 277.61 kB (277.81 before), `/settings/fairness` 270.08 kB, largest route 284.93 kB (285.14 before) | `pnpm build`, `pnpm size` |
| e2e | PASS 180/180: detail, drop-code, drops, fairness, home, live-demo, mocks, result (static) | `playwright test --project=static <specs>` |
| final `pnpm verify` | PASS on `990754e` (main with F30a merged in, no conflict), under the lock: check (api 1,551, miniapp 1,312, live, ui, golden 181, i18n keys, contract types, Prettier), both builds, size-limit 36/36 (`/drop` 278.19 kB, `/settings/fairness` 270.91 kB, largest route 285.75 kB: F23b took 0.21 kB off before the merge, 284.93 vs 285.14; the rest is F30a's), e2e live 36, static 700, dev 2, none flaky. The first run failed only on stale generated route types (`.next/types` still naming F30a's removed `/settings` page); cleared, not code | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `contracts/VERSION` 0.13.9; `pnpm contract:sync --check`: no drift against drop-backend main `ebcdb1c` (0.13.10 since: F31's, the PM's call) |
| 2 | PASS | `mocks/contract.test.ts` (every required field, 223 scenarios with `handle:INTERNAL`), the typed fixtures (`pnpm typecheck`), `areas/bids/bids.test.ts` (11: asc, desc + `beforeSeq`, 9 × 422 with `loc`) |
| 3 | PASS | `use-drop-id.test.ts` › live mode: a typed code (any case, spaces, no DR-) is sent normalised; a phone number is never sent; F25's 12 `normalizeDropCode` cases |
| 4 | PASS | the final `pnpm verify` above, under the lock; F23b's own size change is −0.21 kB |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| bids › newest first with order=desc, `beforeSeq`; 9 × 422 | written before the handler read them | 10 failed, then passed |
| store › winnerPhoneMask follows the winner's current choice | no read-time override | failed; restored |
| store › a close won by someone who opted in carries their mask… | the close's mask null for others | failed; restored |
| store › the daily root lists a drop cancelled after its start | the root by `closedAt` | failed; restored |
| fairness-view › the day it ended (endedAt) | written before `dayOf` read it | failed, then passed |
| fairness-view › an older server (no endedAt): the close's day | `endedAt` alone | failed; restored |
| fairness › a drop cancelled after its start shows its day's hash | written before `drop-log.tsx` read `endedAt` | failed, then passed |
| use-drop-id › live mode sends the normalised code; a phone number never | the raw text sent | 2 failed; restored |
| fairness › a drop cancelled after its start shows its day's hash (Q1) | the clock at 23:45 Addis, before the fix | failed; passes after |
| fairness › an older server (no endedAt): no day (Q2) | no day line | failed; restored |
| store › the user's win follows their opt-in after a rename, result and winners (Q5) | keyed on the handle; the winners list's stored mask | each failed; restored |
| me › the handle's refusals carry nextChangeAt / reason (C1) | no defaults | failed; restored |
| drops › dropByCodeQuery normalises; a phone number sends nothing (SEC2) | the raw code in the path | failed; restored |
| drops › `DR7K2Q9` is DR-7K2Q9 | written before the normaliser read it | failed, then passed |

## Screens
No new screen, and no layout change. **One visible change:** F4 (`/drop/fairness`) shows a drop cancelled after its
start with its day's hash ("This drop is in that day's hash.", the day's title and the verifier commands), where it
said "This drop was cancelled. Its day's hash can't be shown here yet." (an existing state; 0.13.9 retires that line
for it). Unit-tested (`fairness.test.tsx`); no screenshot covers it (no e2e state for it). The `dayUnknown` screenshot
now models a server older than 0.13.9 (e2e passes, same screen).

## Files outside `owns` (forced by the sync, each with its reason in plan.md, Files)
`scripts/sync-contracts.test.mjs`; `apps/miniapp/src/features/fairness/{drop-log.tsx, fairness.test.tsx}`;
`apps/miniapp/src/features/fairness/fairness-view.test.ts`; `apps/miniapp/src/features/drops/drop-card-action.test.ts`;
`apps/miniapp/src/features/result/{result-view.test.ts, result.test.tsx}`; `apps/miniapp/src/features/drop/detail.test.tsx`;
`apps/miniapp/src/lib/live-demo/sim.test.ts`; `packages/api/src/queries.test.ts`; `e2e/fairness.ts`.
`packages/api/src/queries/drops.test.ts` (with `drops.ts`, owned for by-code). Lane A's F30a also edits
`fairness.test.tsx`: a merge to watch.

## Review findings
Panel on `2be1852`: spec PASS, contract PASS, money PASS, security PASS, quality FAIL (Q1 MAJOR). Fixes in one commit
after this report; one pass, not re-reviewed (house rule for fixes).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | the new F4 test read the daily root on the real clock: red 23:35–24:00 Addis every day | fixed: the test's cancel two days back; proven red at 23:45 Addis (the reviewer's date shift) and green after |
| Q2 | quality | MINOR | the older-server `dayUnknown` branch lost its unit test | fixed: a test with no `endedAt` keeps the old assertions (proven: no day line → fails) |
| Q3 = M3 | quality, money | MINOR | close tests recomputed the formula | fixed: literal values (Meron_19: 3 bids, 2000 santim, the opted-in mask, 5 bidders; the user's win: 7, 2800) and the comment |
| Q4 | quality | MINOR | `endedAt ?? closedAt` twice; a stale comment | fixed: `endedAtOf()` in `fairness-view.ts`, used by `dayOf` and F4's day line |
| Q5 = SEC1 = C3 | quality, security, contract | MINOR | the user's mask decided in two places, by handle (stale after a rename), and not on `GET /winners` | fixed: `winnerMaskNow()` keyed on `mine.won`, for the result and the winners list (test after a rename, proven both ways) |
| Q6 = S2 | quality, spec | MINOR | plan said `endedAt: null` for `dayUnknown`; the code models an older server | fixed in plan.md (D3, Screens) |
| SEC2 | security | MINOR | `dropByCodeQuery` trusted callers to normalise | fixed: it normalises itself; a phone number sends nothing (test, proven) |
| C1 | contract | MINOR | the handle's 409/422 lacked `nextChangeAt` / `reason` | fixed: defaults (now + 30 days; `TOO_SHORT`), `nextChangeAt` a scenario option checked as RFC 3339 (tests, proven) |
| M1, M2 | money | MINOR | unreachable `winnerSpentSantim` in two test fixtures | fixed: 6300 and 3800 (and fairness-view's twin) |
| S1, S3 | spec | MINOR | report: verify pending, outside-owns list, F4's visible change | fixed here (Screens, Files outside owns; the verify row after the final run) |
| C2 | contract | MINOR | the `dayUnknown` state deletes a required field | kept on purpose (an older server); goes with the `?? closedAt` fallback at F36 |

Notes: `normalizeDropCode` now also reads `DR7K2Q9` (0.13.7, found while testing SEC2; the old code sent nothing for
it). The bids mock answers 422 before 404/401/403 (the contract gives no order).

## Gaps
- No live run against drop-backend (F23b has no screen; `make dev` was down for F27b).
- F4's cancelled-with-a-day state has no screenshot (unit-tested only).
- `GET /winners` is still marked (B23): its mask rule is mock-only until then.

## Contract
Synced to **0.13.9** (drop-backend main `ebcdb1c`; `--check` reported no drift then). drop-backend has since reached
**0.13.10** (B23a: `GET /winners` served): not synced here (the PM's call, 27 Nov 2026); that delta goes to the task
that builds Winners (F31), so `pnpm contract:sync --check` now reports it. **Deploy order:** drop-backend's server first, our sync with it or after: a mini-app on 0.13.6 or
older opens no new `?code=` share link, and the server no longer sends `?id=` links (0.13.7). The 0.13.7 fallbacks
stay (`dropHref`'s `?id=` for a drop without `code`, reading `?id=`, `imageSmall ?? image`) until F36. Reading the bid
log newest first waits for a server that answers 0.13.9 (F31).

## Contract requests
None. Status lines: 012 → synced (built in 0.13.7); 017 stays accepted (its `endedAt` half synced here; the receipts
are B23's).
