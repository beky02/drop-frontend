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
