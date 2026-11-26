# F21d — report

## Review brief
- **What:** each page loads only the copy it shows. `@drop/i18n` gains `<WithMessages add={{ … }}>` (a nested use-intl
  provider; `packages/i18n/src/with-messages.tsx`, `namespaces.ts`); `I18nProvider` takes its namespaces as a required
  `messages` prop and no longer imports `all-messages.ts`, which is now test-only (`@drop/i18n/testing`, new `exports`
  entry in `packages/i18n/package.json`).
- **Mini-app:** the root loads `common`, `session`, `states` (`src/lib/root-messages.ts`, imported by
  `app/providers.tsx`); the 14 `page.tsx` wrap their screen in `<WithMessages add={PAGE_MESSAGES.<page>}>`
  (`src/lib/page-messages.ts`, one documented set per page); `not-found.tsx` imports its two namespaces itself. Admin:
  `layout.tsx` loads `common` + `admin`; its pages are unchanged (plan D5).
- **Tests:** every `I18nProvider` mount passes `messages`. Since the review (Q1), the page mounts load their page's
  own set and throw on a missing message (`src/test/copy.tsx`): Detail, the room and its top-ups, the waiting room,
  result, claim, settings, limits, fairness; `"all"` only for routers over several screens and generic mounts. New
  `e2e/messages.spec.ts`: every route and the 404 in en and am, failing on a `MISSING_MESSAGE` console line.
- **Risk:** a page set that misses a namespace a rarely reached state reads (raw key on screen). Where it's covered: the
  plan's per-page table, the strict mounts, the e2e spec and the one-off sweep (below). Second risk: the page's copy now
  rides in its RSC payload (plan D6): a client navigation fetches it again; numbers below.
- **The owner's (26 Nov 2026):** both languages per page; not-found and `packages/ui`'s mounts in owns; F21b's +2 kB
  accepted. **Mine:** `session` in the root (D4), `States`' `live`/`claim` keys only where the variant renders (D7),
  `PAGE_MESSAGES` in one module (D8), the payload route (D6).
- **Not done:** loading only the active locale (F12); moving `live.dailyLink` / `claim.editPhone` into `states` (V1
  copy, F36 if wanted).

## Size (`pnpm size`, gzipped first load, kB)
"2accc23" and "F21b" are `docs/tasks/F21b/report.md`'s columns (main before F21b, and F21b as merged: main `eae2757`
has only board commits after it). "F21d" is this branch's live build.

| Route | 2accc23 | F21b (main) | F21d | Δ vs F21b | Δ vs 2accc23 |
|---|---|---|---|---|---|
| `/` | 267.32 | 269.36 | 256.71 | −12.65 | −10.61 |
| `/claim` | 267.21 | 269.25 | 256.51 | −12.74 | −10.70 |
| `/drop` | 275.41 | 277.45 | 270.32 | −7.13 | −5.09 |
| `/drop/live` | 281.21 | 283.25 | 275.06 | −8.19 | −6.15 |
| `/drop/result` | 267.59 | 269.63 | 259.14 | −10.49 | −8.45 |
| `/drop/wait` | 273.23 | 275.27 | 267.49 | −7.78 | −5.74 |
| `/practice` | 254.06 | 256.10 | 242.01 | −14.09 | −12.05 |
| `/settings` | 265.50 | 267.54 | 254.02 | −13.52 | −11.48 |
| `/settings/fairness` | 267.15 | 269.19 | 261.83 | −7.36 | −5.32 |
| `/settings/help` | 254.08 | 256.12 | 242.04 | −14.08 | −12.04 |
| `/settings/how` | 259.95 | 261.99 | 248.88 | −13.11 | −11.07 |
| `/settings/limits` | 266.21 | 268.25 | 256.17 | −12.08 | −10.04 |
| `/wallet` | 254.05 | 256.08 | 242.00 | −14.08 | −12.05 |
| `/welcome` | 258.01 | 260.05 | 246.37 | −13.68 | −11.64 |

(This table is from the build before Home's set lost `detail`; the final figures are in the Automated gate.)

Final live build (`fa3ebff`, Home without `detail`): `/` 255.63 (−13.73 vs F21b, −11.69 vs 2accc23); every other route
within 0.01 kB of the table. Largest `/drop/live` 275.05 kB (budget 300, stop line 290).

**No other page's copy ships** (probe: six long strings per namespace, en and am, searched in each route's HTML and
every script it loads): `/wallet` and `/` carry none of `live`, `fairness`, `limits`, `detail`, `how`; `/settings/how`
carries `how` only (one `detail` probe, "Each bid restarts the clock", is also `how`'s own wording); `/drop/live` carries
`live` and `detail`, not `fairness`/`limits`; `/settings/fairness` carries `fairness` and `live`. `all-messages.ts` is in
no chunk (`provider.tsx` and `index.ts` no longer import it).

**The 404's copy** (`notFound` + `placeholder`, both languages, ≈ 0.43 kB gzipped) is in the not-found boundary's chunk,
which Next loads on every route, as before F21d (then every namespace was).

**Client navigation (plan D6):** a page's copy now rides in its RSC payload (`__next.<route>.__PAGE__.txt`, gzipped):
`/` 1.84 kB, `/wallet` 1.52, `/drop` 7.33, `/drop/live` 7.37, `/drop/wait` 7.74, `/settings/fairness` 8.15. Of those, the
namespaces are `/drop` 6.08, `/drop/live` 6.08, `/drop/wait` 6.50, `/settings/fairness` 6.90, Home 0.97, a placeholder
0.43 (gzipped JSON, both languages). Before, a navigation fetched no copy (it was all in the first load). Net: a cold
load saves 7–14 kB; Home → Detail → room fetches ≈ 12 kB of copy it used to have. A follow-up for F12 (below).

## Self-review
- Server is right, money, clock, idempotency: not touched (no API, amount, timer or key changes).
- New values: each `page.tsx` reads its own `PAGE_MESSAGES` key (claim→claim, drop→drop, wait→wait, live→live,
  result→result, `/`→home, welcome→welcome, settings→settings, limits→limits, how→how, fairness→fairness, the three
  placeholders→placeholder); checked by reading all 14.
- Async tests: the e2e spec waits for the `h1` and network idle before it asserts the console; the unit tests render
  synchronously.
- Static export: `page.tsx` stays a server component (no `"use client"`, no dynamic segment); the build writes one HTML
  per route (`static export (out) OK`).
- Boundaries and privacy: no new cross-package import beyond `@drop/i18n/testing` from tests; lint passes.
- Copy: no string added or changed; `check-i18n` OK (47 namespaces).
- Screens: no screen changes; the sweep below ran every V1 state in am and en.
- Docs: plan Files and AC→tests match the code (Home's set corrected in the plan).

## Tests proven
| Test | Broken to see it fail |
|---|---|
| `with-messages.test.tsx` › keeps the parent's namespaces, and a namespace the parent already loaded | merge order flipped (`{ ...parent, ...added }`): 1 failed |
| › gives the same messages for a new `add` literal with the same namespace objects | cache disabled (always merge anew): 1 failed |
| › renders a namespace it was given, in en and am; › switching the locale re-renders… | added namespaces always English: 2 failed |
| › a namespace it wasn't given is a missing message | `placeholder` merged in regardless of `add`: 2 failed |
| (cache key's locale) | removed the locale from the key: stayed green, because the parent's messages object already changes with the locale. The locale was taken out of the key rather than kept untested. |
| `renderDetail` strict mount (D9) | `join` dropped from `PAGE_MESSAGES.drop`: 216 tests in 5 files failed with `MISSING_MESSAGE: join.range` |
| `renderLiveRoom` strict mount (D9) | `topup` dropped from `PAGE_MESSAGES.live`: 69 tests in 2 files failed with `MISSING_MESSAGE: topup.pay` |
| `e2e/messages.spec.ts` › `/` loads its copy (en, am) | Home's set emptied: both failed (`h1` read `home.title`) |
| `e2e/messages.spec.ts` › the console check alone | `common` dropped from the root: `/settings` (whose `h1` is fine) failed on `MISSING_MESSAGE: common.nav` in en and am |
| (Home's `detail`) | `detail` dropped from Home's set: stayed green. Not a weak test: Home never reads `detail` (`TagChip`, the only `detail` reader in `Chip.tsx`, is Detail's). My scan works per file; Home's set was corrected to `{ home }`. |
| Review Q1: `wait-room.test.tsx` strict (`PAGE_MESSAGES.wait`) | `topup` dropped from `wait`: 22 failed (`topup.pay`) |
| Review Q1: `room-topup.test.tsx` strict (default room set with a custom route) | `topup` dropped from `live`: 6 of 6 failed (`topup.pay`) |
| Review Q1: `result.test.tsx` strict | `claim` dropped from `result`: 1 failed (`claim` namespace) |
| Review Q1: `claim.test.tsx` strict | `claim` set emptied: 38 failed (`claim.pageTitle`) |
| Review Q1: `limits.test.tsx` strict | `settings` dropped from `limits`: 3 failed (`settings.saveFailed`, the limit sheets) |
| Review Q1: `fairness.test.tsx` strict | `live` dropped from `fairness`: 11 failed (`live.verified`, the drop log) |
| Review Q1: `settings.test.tsx` strict | `settings` set emptied: 11 of 11 failed (`settings.title`) |
| Review P1: › a page's fresh namespace objects replace its cached set | the old keying (names + identities): `expected 3 to be 1` |
| Review Q2b: › a parent that keeps one messages object across locales | before the fix: `expected 'Wallet' to be 'ዋሌት'` |
| › keeps the parent's time zone and error handling | nested provider given `timeZone="UTC"` and its own `onError`: 2 failed |

**AC3 sweep (throwaway, not committed):** `e2e/screens.spec.ts` with a fixture that fails any test whose page logs
`MISSING_MESSAGE`, plus `e2e/messages.spec.ts`, on the mock build of `4021e95`: **394 passed** (every V1 screen state in
am and en, 364, and the 30 route checks), none logged a missing message. The fixture was reverted before the next
commit.

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| check | PASS (typecheck, lint, unit: i18n 27, ui 522, miniapp 1063, api 1305…; golden; i18n keys 47 namespaces; prettier; static export source) | `pnpm check` |
| build | PASS (live; one HTML per route) | `pnpm build` |
| size | PASS: every route 7–14 kB smaller than main, largest `/drop/live` 275.05 kB | `pnpm size` |
| e2e (area) | PASS 434 (messages, smoke, session, welcome, screens) | `playwright test … --project=static` |

A first re-run of those specs failed 13 tests at "16 min" each: the Mac went into Deep Idle mid-run (pmset: 15:11 →
15:15, on battery at 14%); the heading had rendered and the timeout hit `waitForLoadState`. The re-run on AC passed whole.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | MET | `packages/i18n/src/with-messages.test.tsx` (8 tests: en/am render, missing message, locale switch, kept namespaces, time zone and `onError` inherited, literal → same messages, fresh payload replaces its entry, a constant parent across locales); each proven by a break (Tests proven). The strict page mounts (D9) fail on a missing namespace (7 breaks). |
| 2 | MET | Size table: every route smaller than `2accc23` (−5.09 to −12.05 kB) and than F21b; the probe shows no other page's copy in a route's first load, `all-messages.ts` in no chunk. perf-budget confirmed. |
| 3 | MET | `e2e/messages.spec.ts` 30/30; the AC3 sweep over every V1 state (394, no `MISSING_MESSAGE`); every V1 e2e spec in the final `pnpm verify` (below). |
| 4 | MET | final `pnpm verify` on `c4d8db1` (main `e20419f` merged in), under the lock: exit 0 in 4 m 40 s (below) |

## Screens
No frames and no screen changes (`frames: []`). Every V1 state's am and en screenshots were re-taken by the lean gate's
`screens.spec.ts` run (434 with the other area specs); design-match opened 23 across every area: no raw key, no missing
string, Amharic throughout.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality-reviewer (also spec-verifier and a11y-i18n A1, as notes) | MAJOR | strict mounts depended on "no custom route", so the room's top-up, the waiting room, result and claim tests (and every `openScreen` page) mounted every namespace | fixed in `55f5528`: `src/test/copy.tsx`; `renderLiveRoom` defaults to the room's set whatever the route; wait, result, claim, settings, limits, fairness pass theirs; `"all"` only for routers. Proven: 7 breaks red (Tests proven) |
| P1 | perf-budget (also quality Q2a, a11y-i18n note) | MINOR | the merge cache gained an entry per fresh RSC payload, held for the session | fixed in `55f5528`: one entry per namespace-name set per parent, replaced on new objects; test red on the old keying (size 3, expected 1) |
| Q2b | quality-reviewer (also spec-verifier's note) | MINOR | the locale wasn't part of the cache check (correct only because the root's messages object is per locale) | fixed in `55f5528`: the entry keeps its locale; test with a constant parent across en → am red before ("Wallet" for "ዋሌት") |
| SEC1, Q3 | security-reviewer, quality-reviewer | MINOR | `@drop/i18n/testing` and `page-messages.ts` are "never from app code" by comment only | follow-up: a `no-restricted-imports` rule in `packages/config/eslint.mjs` (not a file this task touches; flat config needs the other patterns restated) |
| Q4 | quality-reviewer | MINOR | `waitForLoadState("networkidle")` in `e2e/messages.spec.ts` | rejected for now: the "hang" was the Mac's Deep Idle (pmset 15:11–15:15), not network idle; no route polls over HTTP (all 30 settle in < 1 s); V1 screens share no settled-screen marker to wait on instead. Follow-up: reuse F20c's settled-screen wait once it lands |
| P2 | perf-budget | MINOR | a page's copy rides in its RSC payload: each client navigation re-fetches it (≈ 22 kB over Home → Detail → wait → room → result) | follow-up for F12 (D6 kept: it is what wins the 5–12 kB first load) |
| S1 | spec-verifier | MINOR | README's F21d row still `todo` | rejected: lane mode, the PM owns `docs/tasks/README.md` |
| S2, S3 | spec-verifier | MINOR | report sections missing; plan's cache-key line out of date | fixed in this commit (report sections, plan Design and D9) |
| S4 | spec-verifier | NOTE | the spec's Scope said the root is `common`, `states` | fixed: Scope names `session` (plan D4) |

Notes (no decision needed): design-match N1–N4 (mock data on screen, no main baseline for a pixel diff); security SEC2
(the `out/` it read was a mock build: my briefing's error; its conclusions hold, a mock build is a superset); perf P3
(the 404's copy rides in the not-found chunk on every route, as before) and P4 (no re-render on the room's tick);
a11y-i18n A2 (`States`' `live` / `claim` keys, plan D7) and A3; spec-verifier S5 (the sweep predates Home losing
`detail`; three independent scans show no Home screen reads it).

## Gaps
- Home, How, A1 and the placeholders have no strict unit mount (one namespace each); `e2e/messages.spec.ts` covers their
  first screen, F20c's `checkScreen()` (fails on any console error) every state once it merges.
- The AC3 sweep was one run, not committed; F20c's `checkScreen()` is the permanent guard.
- The navigation cost of D6 is measured from the payload files, not on a 3G device.

## What changed
- `@drop/i18n`: `<WithMessages>`, `type Namespaces`, `I18nProvider`'s required `messages` (+ `onError` for tests);
  every-namespace set only at `@drop/i18n/testing`.
- The mini-app root loads `common`, `session`, `states`; each of the 14 pages loads its own set (`PAGE_MESSAGES`); the
  404 its two; the admin root `common` + `admin`.
- Every route's first load is 7–14 kB smaller (gzipped) than main.
- Test mounts load their page's copy and fail on a missing message; `e2e/messages.spec.ts` checks every route in en and
  am.

## Deviations from the design
None: no screen changes.

## Contract requests
None.

## Follow-ups
- F12 (performance pass): a page's copy rides in its RSC payload and is re-fetched per client navigation (≈ 6–7 kB
  gzipped per drop-flow page); measure a `"use client"` per-page messages wrapper (one hashed chunk shared by `/drop`,
  `/drop/wait`, `/drop/live`) against first load and the journey's bytes. Also the existing "load only the active
  locale" row (`F07a P4` = `F10a P1`).
- Lint (F21c, which adds 23 pages, or a small task): `no-restricted-imports` for `@drop/i18n/testing` outside tests and
  for `@/lib/page-messages` outside `app/**/page.tsx` and tests (SEC1, Q3).
- `e2e/messages.spec.ts`: replace `networkidle` with F20c's settled-screen wait once it lands (Q4).
- F36 (or whoever owns `States`): move `live.dailyLink` and `claim.editPhone` into `states`, so G6/G7 need no other
  namespace (plan D7).
- frontend-patterns skill (`.claude/`, asks first): a page wraps its screen in `<WithMessages add={PAGE_MESSAGES.<page>}>`
  and adds its row to `page-messages.ts`; a page's test mount passes `copy: PAGE_MESSAGES.<page>`.
- For F21c: each new page gets a `PAGE_MESSAGES` row and its wrapper (`packages/i18n/README.md`).

## Final `pnpm verify`
On `c4d8db1` (this branch with main `e20419f`, F20c, merged in), under the cross-lane lock (taken 15:37:25, removed at the
end): **exit 0, 4 m 40 s**. check PASS (i18n 30, ui 522, miniapp 1063, api 1305, live 222, core-ts 164, config 57,
telebirr 15); build PASS; size PASS; e2e live 14 passed, static 877 passed, dev 2 passed; no flaky test.

| Route | final (kB gz) |
|---|---|
| `/` | 255.69 |
| `/claim` | 256.57 |
| `/drop` | 270.38 |
| `/drop/live` | 275.11 |
| `/drop/result` | 259.19 |
| `/drop/wait` | 267.54 |
| `/practice` | 242.06 |
| `/settings` | 254.07 |
| `/settings/fairness` | 261.88 |
| `/settings/help` | 242.09 |
| `/settings/how` | 248.94 |
| `/settings/limits` | 256.23 |
| `/wallet` | 242.06 |
| `/welcome` | 246.42 |

(+0.05–0.06 kB on every route against the review build: main's own changes merged in; still 5–12 kB under `2accc23`.)
The static run includes F20c's `checkScreen()` self-tests and every V1 spec, with `e2e/messages.spec.ts`.
