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
| final `pnpm verify` | pending | under the lock |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `contracts/VERSION` 0.13.9; `pnpm contract:sync --check`: no drift |
| 2 | PASS | `mocks/contract.test.ts` (every required field, 223 scenarios with `handle:INTERNAL`), the typed fixtures (`pnpm typecheck`), `areas/bids/bids.test.ts` (11: asc, desc + `beforeSeq`, 9 × 422 with `loc`) |
| 3 | PASS | `use-drop-id.test.ts` › live mode: a typed code (any case, spaces, no DR-) is sent normalised; a phone number is never sent; F25's 12 `normalizeDropCode` cases |
| 4 | pending | the final `pnpm verify`; sizes unchanged or smaller (above) |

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

## Contract
Synced to **0.13.9**. **Deploy order:** drop-backend's server first, our sync with it or after: a mini-app on 0.13.6 or
older opens no new `?code=` share link, and the server no longer sends `?id=` links (0.13.7). The 0.13.7 fallbacks
stay (`dropHref`'s `?id=` for a drop without `code`, reading `?id=`, `imageSmall ?? image`) until F36. Reading the bid
log newest first waits for a server that answers 0.13.9 (F31).

## Contract requests
None. Status lines: 012 → synced (built in 0.13.7); 017 stays accepted (its `endedAt` half synced here; the receipts
are B23's).
