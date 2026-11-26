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
- **Tests:** every `I18nProvider` mount passes `messages` (mostly `ALL_NAMESPACES`); `renderDetail` and the room's
  `renderLiveRoom` load only their page's set and throw on a missing message (plan D9). New `e2e/messages.spec.ts`: every
  route and the 404 in en and am, failing on a `MISSING_MESSAGE` console line.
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
