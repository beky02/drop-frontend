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
- Copy: no app copy added; the mock's demo ledger label is drop-backend's own ("Demo money" / "የሙከራ ገንዘብ"), shown by no screen in F25 (the PM's rule).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (after `ClockCapsule.test.tsx`'s refused index moved to 5) | `pnpm check` |
| build, size | PASS; largest `/drop/live` 282.11 kB (F23a 280.93), `/drop` 276.89, `/` 261.84 | `pnpm build`, `pnpm size` |
| live build e2e | PASS 37/37 (`/config` answered as a phase-1 backend, D9) | `playwright test --project=live` |
| static e2e | 663/664, then `session.spec.ts` fixed (its boot log now has `GET /config`): 10/10 | `playwright test --project=static` |
| smoke | PASS 5, 1 skipped (B20) | `pnpm smoke`, below |
| final `pnpm verify` | PASS in 353 s on `8cdce91` (`main` 9ea74de merged in, F24b's shell included), under the lock (removed): e2e live 37, static 682, dev 2, none flaky; size-limit 37/37, largest 282.37 kB (F24b 280.84) | `pnpm verify` |

## Acceptance criteria (F25's part; AC 3, 4 → F25a; AC 5's paging/bid log, AC 7 → F25b)
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `contract.test.ts` › GET /config's variants (F25) (7) and the core loop's 0.13 fixtures (F25) (21): every flag flipped, `money.demo`, `minAppBuild`, by-code, the lists, the live drop's phases, the four results, Me, the ledger, the demo account |
| 2 | PASS | `config/use-config.test.tsx` 9/9: fallback while loading and on a 503; one request in the fresh minute; reload once, not twice for the same value, again for a higher one, never at/below the build or when the tab can't store; no zustand import |
| 5 (by-code) | PASS | `contract.test.ts` › by-code finds the drop (4 spellings), is 404 (4); `queries/drops.test.ts` › normalizeDropCode (12), dropByCodeQuery (2); `use-drop-id.test.ts` 15/15; `e2e/drop-code.spec.ts` 3/3 (`?code=` as given and lower case without `dr-` open the TV's Detail; an unknown code is not available) |
| 6 | PASS | `contract.test.ts` › a new phone account: the ETB 1,000 TEST_CREDIT row validates and the balance agrees |
| 8 | PASS | `pnpm verify` on `8cdce91`, above |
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
| use-config › never hands out defaultDrop | (before the M1 fix) the fallback and answer carried it | failed; passes with `AppSettings` |
| use-config › a tab with no storage at all never reloads | (before the S1 fix) `store?.` calls | failed; passes |
| use-config › only the page load's first answer can reload; never in the live room | (before the L1 fix) any answer reloaded | 2 failed; pass |
| use-drop-id › V1 offline / live gate never suspends again | `retryOnMount: true` (the Q1 loop) | 2 failed; restored |
| use-drop-id › live mode before B19 is not available | the gate's code read as `error` | failed; restored |
| drops.test, contract › Crockford's look-alikes (4) | (before the C1 fix) look-alikes refused | 4 failed; pass |
| Phase.test › five segments, Last call as Final; PhaseBadge › Final · 0:10 | (before the change) `assertPhase` refused 5 phases | threw; passes with the fifth phase |

## Review findings
Panel on `51f5628`: security FAIL (S1 MAJOR), money FAIL (M1 BLOCKER), quality FAIL (Q1 BLOCKER, Q2, Q3 MAJOR);
spec-verifier, contract-keeper and live-clock stopped on an API error and ran again on the final diff (below). Fixes in
`6ee116a`, each proven red then green; they weren't re-reviewed (no re-review for fixes).

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| M1 | money | BLOCKER | `useConfig()` handed out the fallback's `defaultDrop` (ETB 10 / 168): a screen could show fees not the drop's | fixed: `useConfig()` returns `AppSettings` (no `defaultDrop`), the fallback has none; test "never hands out defaultDrop" |
| Q1 | quality | BLOCKER | a failed code lookup suspended V1 pages forever (`retryOnMount` refetched on every mount) | fixed: `retryOnMount: false`, no suspend once failed; tests "offline: … never suspends again", "live mode before B19 …" (both stuck before) |
| S1 = Q3 | security, quality | MAJOR | no tab store (blocked or off) → `reload()` on every load | fixed: no store, no reload; test "a tab with no storage at all …" |
| Q2 | quality | MAJOR | every failed lookup read "not available" (offline included) | fixed: `{ kind: "error", retry }` for offline/5xx; 404 and a malformed code stay unavailable, the B19 gate too (not served); V1 maps it to `""` (no retry on V1, F36 deletes them); test "offline … is an error the page can retry" |
| Q4 | quality | MINOR | 50 ms sleeps in negative tests | fixed: `qc.isFetching()` and a probe that shows the server's config |
| Q5 | quality | MINOR | the zustand check depended on the cwd | fixed: the test's own folder |
| Q6 | quality | MINOR | `rejects.toBeTruthy()` | fixed: the 503 itself |
| Q7 | quality | MINOR | the mock copied `normalizeDropCode` | fixed: imported |
| Q8 | quality | MINOR | two retry policies; an empty-code cache entry | retry: fixed (the client's one); the disabled entry: follow-up |
| M2, M3 | money | MINOR | the lost drop's winner figures and the demo amount checked loosely | fixed: 6 / 6300, 100000 and `DRP-0M5R0-B04` pinned |
| M4 | money | MINOR | `createDemoAccount()` kept Selam_42's spend and stats | fixed: it returns `me()` for a new account; test |
| S2 | security | MINOR | a failed smoke's trace held tokens and the OTP; the full number in a message | fixed: traces off, the last three digits |
| — | money, quality | note | fallback `paidBidding: true` vs an unseeded dev backend's false | kept: the owner's phase-1 flags; a seeded backend says true |
| — | money | note | the fallback's handle rule differed from the mock's (20, ASCII) | fixed: both serve drop-backend's own rule (C4) |

Second panel, on `fa759bc` (spec-verifier, contract-keeper and live-clock, which had stopped on an API error; the
0.13.5 delta included): spec PASS, contract PASS, live-clock FAIL (L1 MAJOR). Fixes in the commit after it, each
proven red then green; not re-reviewed.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | a focus refetch of `/config` (stale after 60 s) could reload the live room mid-drop, a bid on its way | fixed: the gate decides once per page load, on the first server answer, and never in the live room (the next load checks again); tests "only the page load's first answer can reload …", "never reloads in the live room …" |
| C1 | contract | MINOR | look-alikes (O → 0, I and L → 1) refused, while the contract reads them | fixed: `normalizeDropCode` reads them (the mock uses it too); tests flipped, a look-alike finds the drop |
| C2 = S3 | contract, spec | MINOR | `support.callsFrom` held opening hours; fallback links not the contract's | fixed: a number in the mock; the fallback has no support number (`""`: only the server's is shown) and the contract's example hosts |
| C3, C4 | contract | MINOR | `claimName` and `handle` looser than drop-backend's rules | fixed: the mock and the fallback build drop-backend's patterns (`app/core/text_rules.py`); a test keeps the fallback's rules equal to the mock's |
| C7 | contract | MINOR | the won drop's winning bid had two times | fixed: the ledger's; test |
| S1 | spec | MINOR | the plan promised `config:<flag>` scenarios; built: `db.config` state, and F25a's e2e needs a browser preset | fixed in the docs: plan Design; F25a's spec owns the config area and a config preset |
| S4 | spec | MINOR | the gate row and D2 still said B16a | fixed |
| S5 | spec | MINOR | the auth area's FLAG_OFF and the sync's files not listed outside owns | fixed (plan) |
| S6 | spec | MINOR | no Screens, Follow-ups or Contract requests sections | fixed (below) |
| S2 | spec | MINOR | F26, F27 and F29's specs credit F25 with paging, the join's order and the bid log (now F25b, F25a, F25b); README has no F25a/F25b rows | for the PM (lane rule: README and other tasks' specs are the PM's) |
| L2, L4 | live-clock | MINOR | the live room's four `PHASE_KEYS` (no banner for a fifth phase); the fake live drop and the bids mock on four phases | follow-up: written into F25b's spec (it owns the five-phase sim and fake drop) |
| L3 | live-clock | MINOR | `isFinalPhase` is the last index: in a five-phase drop, top-ups open during FINAL (drawn "Final") | for the owner, below |
| C5 | contract | MINOR | the mock sign-up doesn't credit demo money (0.13.5) | follow-up for F33 (sign-up handlers are F33's): apply `createDemoAccount()` when `money.demo` |
| C6 | contract | MINOR | `stats.monthWins: 1` fixed while the win is 3 days back | follow-up (F26 reads Me's stats) |
| C8 | contract | MINOR | the smoke's bodies are hand-typed | follow-up: type them from `paths` |

## Screens
None: `touches_ui: false`. The fifth phase draws as Final (unit tests: `Phase.test.tsx`, `ClockCapsule.test.tsx`);
every existing screen spec passed unchanged (static e2e 664/664).

## For the owner
- **L3, a five-phase drop's final phase:** today's live room stops offering top-ups only in the drop's last phase
  (`isFinalPhase`: index = count − 1). With five phases that is LAST, so during FINAL (45–60 min, drawn "Final" in red)
  top-ups are still offered. Should top-ups stop in FINAL and LAST, or in LAST only? Latent: top-ups are off in phase 1
  and nothing serves five phases to the room yet. F27/F28 build the V2 room by `kind`.

## Contract requests
None.

## Follow-ups
- For F33: the mock sign-up credits `createDemoAccount()` (wallet, ledger, Me) when `db.config.money.demo` (C5).
- For F25b: one five-phase Galaxy in the fake live server, the demo's align and the bids mock; the fifth phase's
  banner (L2, L4; in its spec).
- For F26: `stats.monthWins` from the won result's Addis Ababa month (C6).
- The smoke's request and answer bodies typed from `@drop/api`'s `paths` (C8).
- `useDropId()`'s disabled lookup keeps an empty-code cache entry (`skipToken` instead of `enabled`; Q8).
- For the PM: F26, F27 and F29's specs name F25 for work now in F25b / F25a (S2); README rows for F25a and F25b.

## Real-backend smoke (`pnpm smoke`, 27 Nov 2026, after the 0.13.5 sync)
drop-backend `main` `12a1bd2` (contract 0.13.5, B16a in) run locally and seeded (`tools.seed`: 6 users, 3 drops,
9 bids). This machine's own Postgres holds 5432, so the infra ran from a copy of drop-backend's compose file with
postgres on 5433 (same project and volume, migrated to head), and the processes as `tools/dev.sh` starts them with
`.env.example`'s dev defaults, the database URLs on 5433 and `CORS_ORIGINS` plus `http://127.0.0.1:27798` (this
worktree's smoke origin). Nothing in either repo changed.

```
Running 6 tests using 1 worker

/config: flags {"otpLogin":true,"paidBidding":true,"saferPlay":false,"telebirrLogin":false,"topup":false}, money {"demo":true}, minAppBuild 0
  ✓  1 e2e/live-backend.smoke.ts:83:1 › the live app reads drop-backend's /config at boot: phone login on, demo money (412ms)
GET ?status=upcoming: 1 drop(s)
  ✓  2 e2e/live-backend.smoke.ts:101:1 › the live app's Home lists drop-backend's drops (135ms)
signed up Smoke00558 (+251 9•• ••• •18): ETB 1,000 of demo money, one TEST_CREDIT entry
  ✓  3 e2e/live-backend.smoke.ts:116:1 › a new phone account signs up with the SMS code (123ms)
  ✓  4 e2e/live-backend.smoke.ts:160:1 › the same number logs in again with a new code (39ms)
joined Seed phone for 1000 santim; balance 99000 santim
  ✓  5 e2e/live-backend.smoke.ts:178:1 › the new account joins a drop with its demo money: charged once, a replay with the same key charges nothing (70ms)
  -  6 e2e/live-backend.smoke.ts:222:6 › the new account bids in a live drop it joined (B20: joining a live drop)

  1 skipped
  5 passed (1.8s)
```

Found by the smoke:
- **The bid can't run yet:** until B20 joining closes at the start, so the seed's LIVE drop can't be joined by a new
  account, and `POST /admin/drops` refuses a start under 30 minutes ahead (the create guardrail). Skipped, naming
  B20; no fake bid or drop.
- Unseeded, drop-backend's dev `/config` says `paidBidding: false` and lists no drops (`make seed` turns paid flags
  on): the README's steps seed first, and the smoke says so when it finds no drop.
- `make dev` can't start while another Postgres holds 5432 (its compose file pins it): the README names the ports.
