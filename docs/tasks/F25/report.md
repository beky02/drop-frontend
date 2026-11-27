# F25 — report

## Review brief
- **`/config`** (`packages/api/src/queries/config.ts`, `apps/miniapp/src/config/**`): `configQuery` (public, no token,
  60 s fresh); `useConfig()` = the answer, else the bundled phase-1 `FALLBACK_CONFIG`; `ConfigGate` reloads once when
  `minAppBuild > APP_BUILD` (1, hand-raised, the owner's rule), remembering the value in `sessionStorage`
  (`drop.config.reloadedFor`), never reloading when it can't remember. MSW `/config` is db state (`db.config`).
- **Fixtures** (`mocks/areas/{drops,me,wallet}`): codes, `joinOpen`, `postponedFromStartAt`, product category and
  images, five named phases on the Galaxy drop with `maxDurationS: null` (D4), results' 0.13 fields, Me's 0.13 fields,
  ledger `group`/`reference`/`dropCode`; a new account's ETB 1,000 `TEST_CREDIT` as `createDemoAccount()` (D6: the
  sample keeps ETB 85). `dropCode()` fixed: every fixture shared one code (D7).
- **By-code** (`queries/drops.ts` `dropByCodeQuery`, `normalizeDropCode`; `lib/use-drop-id.ts`): any case, `DR-`
  optional; `useDropId()` gains `resolving`; `useV1DropId()` suspends while resolving. Live mode gates it (B19, D8).
- **Phase components** (`packages/ui/src/phase`): a fifth phase drawn as Final (D4).
- **Smoke** (`e2e/live-backend.smoke.ts`, `playwright.smoke.config.ts`, `pnpm smoke`, README): API sign-up/login
  with the SMS sink's code, the app's `/config` across CORS and Home's list (D10). Out of `pnpm verify`.
- **Outside owns** (plan): `fixtures.test.ts`, `contract.test.ts`, `queries.test.ts`, `e2e/live-build.spec.ts` (D9),
  `e2e/drop-code.spec.ts`, the smoke files, root `package.json`, `README.md`.
- **Risk:** security (`/config` public and drives a reload; `sessionStorage`), money (fixture amounts, the demo
  credit), contract (every new field). Split: F25a and F25b (plan D3).

## Self-review
- Server is right: nothing optimistic added; `/config` only read; the reload follows the server's `minAppBuild`.
- Money: every fixture amount in santim from `ETB()`/`LADDER`; `winnerSpentSantim` = entry + the ladder's first bids;
  the demo row's `balanceAfterSantim` = the wallet's balance (test).
- Clock: nothing added; five phases go through core-ts unchanged (`maxDurationS: null` never clamps).
- Idempotency: the smoke sends a fresh v4 key per verify and sign-up; no app action added.
- New values: `APP_BUILD` read only by `ConfigGate`; `minAppBuild` compared only there; codes from `dropCode()` only.
- Async tests: the staleness test first passed with `staleTime` removed (asserted before a refetch could start):
  rewritten to wait, then proven.
- Static export: no route or config change; `useSearchParams` stays inside each page's `<Suspense>`, which now also
  catches the code lookup.
- Privacy: `phoneMaskedOwn` shows the last three digits only (the contract's pattern); the smoke checks `/me` never
  carries the number and logs only the mask.
- Copy: no app copy added; the mock's demo ledger label is the server's text (money-copy §10, pending).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (after `ClockCapsule.test.tsx`'s refused index moved to 5) | `pnpm check` |
| build, size | PASS; largest `/drop/live` 282.11 kB (F23a 280.93), `/drop` 276.89, `/` 261.84 | `pnpm build`, `pnpm size` |
| live build e2e | PASS 37/37 (`/config` answered as a phase-1 backend, D9) | `playwright test --project=live` |
| static e2e | 663/664, then `session.spec.ts` fixed (its boot log now has `GET /config`): 10/10 | `playwright test --project=static` |
| smoke | PASS 4, 1 skipped (B16a) | `pnpm smoke`, below |
| final `pnpm verify` | pending | under the lock |

## Acceptance criteria (F25's part; AC 3, 4 → F25a; AC 5's paging/bid log, AC 7 → F25b)
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `contract.test.ts` › GET /config's variants (F25) (7) and the core loop's 0.13 fixtures (F25) (21): every flag flipped, `money.demo`, `minAppBuild`, by-code, the lists, the live drop's phases, the four results, Me, the ledger, the demo account |
| 2 | PASS | `config/use-config.test.tsx` 9/9: fallback while loading and on a 503; one request in the fresh minute; reload once, not twice for the same value, again for a higher one, never at/below the build or when the tab can't store; no zustand import |
| 5 (by-code) | PASS | `contract.test.ts` › by-code finds the drop (4 spellings), is 404 (4); `queries/drops.test.ts` › normalizeDropCode (12), dropByCodeQuery (2); `use-drop-id.test.ts` 15/15; `e2e/drop-code.spec.ts` 3/3 (`?code=` as given and lower case without `dr-` open the TV's Detail; an unknown code is not available) |
| 6 | PASS | `contract.test.ts` › a new phone account: the ETB 1,000 TEST_CREDIT row validates and the balance agrees |
| 8 | pending | the final `pnpm verify` |
| smoke | PASS | below |

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| use-config › reloads once …, never again for the same value | the stored-value check removed | failed; restored |
| use-config › a tab that can't store never reloads | reload despite the failed write | failed; restored |
| use-config › never reloads at or below this build | `>` → `>=` | failed; restored |
| use-config › fresh for a minute | `staleTime: 0` | first stayed green (asserted too early): rewritten to wait, then failed; restored |
| contract › by-code lower case (2) | the handler's `toUpperCase()` removed | 2 failed; restored |
| contract › by-code without DR- (2) | the `DR-` prefixing removed | 2 failed; restored |
| contract › every sample ledger row has its group | TEST_CREDIT → OTHER | failed; restored |
| contract › a new phone account … the balance agrees | `balanceAfterSantim` off by one | failed; restored |
| contract › every sample drop has its own code | F23's `dropCode()` (first 25 bits) | the by-code e2e opened Galaxy for the TV's code; the test added with the fix |
| use-drop-id › four spellings, no-request cases (5) | `normalizeDropCode` skipped | 5 failed; restored |
| use-drop-id › suspends while a ?code= is looked up | the suspend removed | failed; restored |
| use-drop-id › offline / live-mode gate (2) | `isError` not read as unavailable | 2 failed; restored |
| Phase.test › five segments, Last call as Final; PhaseBadge › Final · 0:10 | (before the change) `assertPhase` refused 5 phases | threw; passes with the fifth phase |

## Real-backend smoke (`pnpm smoke`, run once, 27 Nov 2026)
drop-backend `main` `12a1bd2` (contract 0.13.5) run locally. This machine's own Postgres holds 5432, so the infra ran
from a copy of drop-backend's compose file with postgres on 5433 (same project and volume; migrated to head), and the
processes as `tools/dev.sh` starts them with `.env.example`'s dev defaults, the database URLs on 5433 and
`CORS_ORIGINS` plus `http://127.0.0.1:27798` (this worktree's smoke origin). Nothing in either repo changed.

```
Running 5 tests using 1 worker

/config: flags {"otpLogin":true,"paidBidding":false,"saferPlay":false,"telebirrLogin":false,"topup":false}, money {"demo":true}, minAppBuild 0
  ✓  1 e2e/live-backend.smoke.ts:78:1 › the live app reads drop-backend's /config at boot: phone login on, demo money (125ms)
GET ?status=results: 0 drop(s)
  ✓  2 e2e/live-backend.smoke.ts:96:1 › the live app's Home lists drop-backend's drops (127ms)
signed up Smoke94905 (+251 9•• ••• •39); balance 100000 santim
  ✓  3 e2e/live-backend.smoke.ts:107:1 › a new phone account signs up with the SMS code (87ms)
  ✓  4 e2e/live-backend.smoke.ts:141:1 › the same number logs in again with a new code (35ms)
  -  5 e2e/live-backend.smoke.ts:154:6 › join a drop and bid (B16a: the sign-up's demo credit)

  1 skipped
  4 passed (1.0s)
```

Found by the smoke:
- drop-backend `main` already credits a new account **ETB 1,000** (B16a landed there; our 0.13.4 still marks it
  pending). Join and bid stay skipped as briefed until the 0.13.5 sync, and until the dev backend has a drop.
- Its dev `/config` says `paidBidding: false` (paid flags start off; `make seed` turns them on) and no drop is seeded,
  so a join/bid step also needs `make seed` in its setup.
- `make dev` can't start while another Postgres holds 5432 (its compose file pins it): README says the ports it needs.
