# F21d — plan

**Auto-approved** (chain mode, lane A, started by /pm, 26 Nov 2026). The owner's three answers came with the start
message and count as gate answers (Doc conflicts and decisions, D1–D3).

## Understanding
Since F21b every namespace lives in its own folder, but the root `I18nProvider` still loads all 47 of them in both
languages (`all-messages.ts`), so `/wallet` ships the live room's copy. F21d adds `<WithMessages add={{ … }}>` to
`@drop/i18n`: a nested use-intl provider that merges the namespaces it is given into the parent's messages for the
current locale. The mini-app root loads only what its shell reads on every route (`common`, `session`, `states`); each
of the 14 pages wraps its screen in `<WithMessages>` with the namespaces that page renders; the admin root loads
`common` and `admin`. Nothing a user sees changes. The win is first-load size, recorded per route against two
"befores".

## Doc conflicts and decisions
- **D1 (the owner, 26 Nov):** both languages per page. "Load only the active locale" (`F07a P4` = `F10a P1`) stays in
  the backlog for F12's performance pass.
- **D2 (the owner, 26 Nov):** owns gains `apps/miniapp/app/not-found.tsx` and `packages/ui`'s provider mounts
  (`src/test/render.tsx`, `States.test.tsx`, `ClockCapsule.test.tsx`, `StartCountdown.test.tsx`, `stories.test.tsx`,
  `.storybook/preview.tsx`). The no-namespace `useT()` calls are mapped to pages below (Design, the per-page table).
- **D3 (the owner, 26 Nov):** F21b's +2 kB per route is accepted; AC2 records before/after.
- **D4 (this plan, the spec's own rule):** the root is `common` + `session` + `states`, not `common` + `states`. The
  spec's rule is "what the shell reads on every route", and `SessionGate` (in the root, around every page) reads
  `session.errorTitle` / `session.errorBody` for a failed sign-in. `session` is 139 B of English. `LocaleSync` and
  `AppLiveProvider` read no copy; `LiveDemoSlot` is mounted by two pages, not the root, and its panel reads no copy.
- **D5:** the admin's 2 `page.tsx` need no wrapper: the root has `common` + `admin`, `/` reads nothing and `/login`
  reads `admin`. They stay unchanged (smaller diff; the scope's "2 pages" is the admin root's 2 pages).
- **D6:** pages pass namespaces as props from server components (`page.tsx` has no `"use client"`): the namespaces'
  JSON reaches the browser in the page's RSC payload (inline in its HTML, and the `.txt` a client navigation fetches),
  not in a JS chunk. That is the App Router's idiomatic way (a server component picks the messages, a client provider
  receives them) and `pnpm size` counts it (`scripts/first-load.mjs` measures the HTML with its inline payload). The
  root's set stays a client import (`providers.tsx`), one cached chunk for every route. The cost — a page's namespaces
  ride in each navigation's payload instead of a cached chunk — is recorded in report.md with the `.txt` sizes.
- **D7:** `States` reads `live.dailyLink` (G6's limits link, only when `onLimits` is passed) and `claim.editPhone` (G7).
  A page loads `live` / `claim` for those only when it renders that variant: G6 with `onLimits` is rendered by Detail
  and the live room (both load `live` anyway), G7 only by Claim. Moving the two keys into `states` would change V1 copy
  files and `States.tsx` (outside owns, on `v1-files.txt`): not done; a follow-up for F36 if wanted.
- **D8:** the page sets live in one module, `apps/miniapp/src/lib/page-messages.ts` (`PAGE_MESSAGES`), not inline in
  each `page.tsx`: a `page.tsx` can't export extra names, and the Detail and room test mounts must load the same set
  their page loads (else they guard nothing). Imported only by `page.tsx` (server) and tests; a client import would
  bundle every page's JSON (header comment; the built-chunk grep below proves none does).
- **D9:** test mounts (revised after review Q1). One helper, `src/test/copy.tsx`: a mount loads a page's own set (the
  root set in `I18nProvider`, the page's `PAGE_MESSAGES` set in a `WithMessages` around the route, `onError` throws on
  `MISSING_MESSAGE`) or `"all"` (every namespace through the test-only `@drop/i18n/testing`). `renderDetail` always
  loads `/drop`'s; `renderLiveRoom` takes `copy` (default `/drop/live`'s, whatever `route` is): the waiting room,
  result and claim tests pass their page's set, only the routers over several screens pass `"all"`; `openScreen` takes
  `copy` (default `"all"`: it mounts any screen): the settings, limits and fairness tests pass their page's set. The
  sheet-on-its-own top-up tests, Home, How, A1 and the session gate keep every namespace (their pages read one
  namespace each, covered by `e2e/messages.spec.ts`). A late state (join sheets, top-ups, limit sheets, the drop log,
  claim's G7, room edge cases) with a missing namespace fails its test.
- Assumptions: the F21b column of `docs/tasks/F21b/report.md` is main `eae2757` (the commits after F21b's merge
  `45719ff` are board-only); `2accc23` figures come from the same table. use-intl's production `onError` is
  `console.error(error)` (checked in `dist/esm/production`), so the e2e console check sees a missing message.

## Design
No contract operation, query, idempotency key or amount changes.

**`packages/i18n`**
- `src/namespaces.ts` (new): `type Namespaces = { [K in keyof Messages]?: Record<Locale, Messages[K]> }` (what each
  `@drop/i18n/messages/<ns>` exports, keyed by namespace) and `inLocale(namespaces, locale)` → that locale's messages.
- `I18nProvider` gets a required `messages: Namespaces` prop and no longer imports `all-messages.ts`; it memoises
  `inLocale(messages, locale)` on both. Optional `onError` (tests only: throw on a missing message).
- `src/with-messages.tsx` (new, `"use client"`): `WithMessages({ add, children })` reads `useLocale()` and
  `useMessages()`, merges `{ ...inLocale(add, locale), ...parent }` (a namespace already loaded is kept) and renders a
  nested `IntlProvider` with only `locale` and `messages` (use-intl takes time zone, `onError`, formats from the parent).
  The merged object is cached per parent messages object (WeakMap), one entry per set of namespace names, kept while
  the namespace objects (identities, a WeakMap counter) and the locale are the same: a new `add={{…}}` literal with the
  same objects gives the same messages, so the nested provider's value only changes with the locale or the parent; a
  page's fresh RSC payload replaces its entry instead of adding one (review P1/Q2).
- `src/testing.ts` (new): `ALL_NAMESPACES` (from `all-messages.ts`, every folder, typechecked against `Messages`).
  `package.json` `exports` gains `"./testing"`. `index.ts` exports `WithMessages` and `type Namespaces`, never the
  full set.

**Per-page namespaces** (beyond the root's `common`, `session`, `states`; from an import-closure scan plus what each
page renders, D7):

| Route | `PAGE_MESSAGES` key | Namespaces | Who reads them |
|---|---|---|---|
| `/` | `home` | home | home screen, winners, `BalanceChip`, `DropCard` (`detail` is only `TagChip`'s, which only Detail shows: found in Phase 2, the scan works per file) |
| `/welcome` | `welcome` | welcome | A1 |
| `/drop` | `drop` | detail, home, join, live, topup | Detail, join sheets (`live.dailyLink`, topup), `PhaseBadge` (live), `Chip` |
| `/drop/wait` | `wait` | wait, detail, home, join, live, topup | waiting room, `StartCountdown`, top-up sheet, `Chip` |
| `/drop/live` | `live` | live, detail, home, join, topup | room, bid sheet, top-up sheet, ui live parts, `PhaseBar`, `Chip` |
| `/drop/result` | `result` | result, claim, detail, home | result screen (claim CTA, home, detail), `DropCard`, `Chip` |
| `/claim` | `claim` | claim | claim screen, G7 (`claim.editPhone`) |
| `/settings` | `settings` | settings | settings screen |
| `/settings/limits` | `limits` | limits, settings | limits screen and sheets, `LimitBar`; its G6 has no `onLimits` |
| `/settings/how` | `how` | how | How it works |
| `/settings/fairness` | `fairness` | fairness, detail, live, result | fairness screen, drop log (`live.verified`, `detail.*`, `result.*`) |
| `/practice`, `/settings/help`, `/wallet` | `placeholder` | placeholder | `RoutePlaceholder` |
| 404 | (in `not-found.tsx`) | notFound, placeholder | not-found page |

`page.tsx`: `<WithMessages add={PAGE_MESSAGES.live}><LiveRoute /><LiveDemoSlot room /></WithMessages>` (outside any
`<Suspense>` in the screen, so fallbacks are covered). `not-found.tsx` stays `"use client"` and imports its two small
namespaces directly. Admin `layout.tsx`: `<I18nProvider locale="en" messages={{ common, admin }}>`.

i18n keys added: none.

## Screens and states
No frame and no screen changes (`frames: []`). Every V1 state keeps its e2e and screenshot run unchanged; the check is
that none shows a raw key or logs `MISSING_MESSAGE`.

| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| — | every route + 404 | first screen, en and am | `e2e/messages.spec.ts` (new) | none (console check) |
| — | every V1 state | as today | the V1 e2e specs, `pnpm screens` | unchanged names |

## Files
- `packages/i18n/src/namespaces.ts` (new): `Namespaces`, `inLocale`.
- `packages/i18n/src/with-messages.tsx` (new) + `with-messages.test.tsx` (new): AC1.
- `packages/i18n/src/provider.tsx`: `messages` prop, `onError`, no `all-messages` import.
- `packages/i18n/src/all-messages.ts`: exports `ALL_NAMESPACES` (the folder map) instead of per-locale objects.
- `packages/i18n/src/testing.ts` (new): the test-only path.
- `packages/i18n/src/index.ts`: export `WithMessages`, `Namespaces`.
- `packages/i18n/src/provider.test.tsx`, `messages.test.tsx`: pass `messages`.
- `packages/i18n/package.json` — **outside the spec's owns**: `exports["./testing"]` (the perf note's test-only path).
- `packages/i18n/README.md`: `WithMessages`, the root set, `@drop/i18n/testing`, a new page's rule.
- `apps/miniapp/src/lib/page-messages.ts` (new) — **outside owns**: the per-page sets (D8).
- `apps/miniapp/src/lib/root-messages.ts` (new) — **outside owns**: the root set, shared by `providers.tsx` and tests.
- `apps/miniapp/app/providers.tsx`: `messages={ROOT_MESSAGES}`.
- `apps/miniapp/app/**/page.tsx` (14): the `<WithMessages>` wrapper only.
- `apps/miniapp/app/not-found.tsx` (D2): its wrapper.
- `apps/admin/app/layout.tsx`: `common` + `admin`.
- `apps/miniapp/src/test/{screen,detail,live-room}.tsx` and `copy.tsx` (new) — **outside owns** (D9): the mounts.
- `apps/miniapp/src/features/{wait/wait-room,result/result,claim/claim,limits/limits,settings/settings,fairness/fairness}.test.tsx`
  — **outside owns** (D9, review Q1): each passes its page's set to the mount.
- `apps/miniapp/src/features/{home/home,how/how,locale/locale,welcome/welcome,welcome/consent-version}.test.tsx`,
  `src/lib/session-gate.test.tsx` — **outside owns**: their own `I18nProvider` mounts get `messages`.
- `packages/ui/src/test/render.tsx`, `src/states/States.test.tsx`, `src/clock-capsule/ClockCapsule.test.tsx`,
  `src/start-countdown/StartCountdown.test.tsx`, `src/stories.test.tsx`, `.storybook/preview.tsx` (D2): `messages`.
- `e2e/messages.spec.ts` (new) — **outside owns**: AC3's console guard. Lane B (F20c) owns `e2e/fixtures.ts`,
  `check-screen.spec.ts`, `v1-exempt.ts`; this is a new file, no shared path.
- `docs/tasks/F21d/{spec,plan,report}.md`.

Lane B check: none of these is in F20c's owns (`e2e/fixtures.ts`, `e2e/check-screen.spec.ts`, `e2e/v1-exempt.ts`).

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `packages/i18n/src/with-messages.test.tsx` › "renders a namespace it was given, in en and am" | a key of an added namespace renders the English, then the Amharic copy |
| 1 | › "a namespace it wasn't given is a missing message" | `onError` gets `MISSING_MESSAGE` for a key outside the root and `add` |
| 1 | › "switching the locale re-renders the added namespaces in the new language" | `store.setLocale("am")` → the added key reads Amharic |
| 1 | › "keeps a namespace the parent already loaded" and "same namespace objects in a new literal keep the same messages" | merge rule; the memo on identity, not the literal |
| 1 | `apps/miniapp` Detail, room, room top-up, wait, result, claim, settings, limits, fairness tests (strict sets, D9) | a page set missing a namespace fails them (proven by a break per set) |
| 2 | `pnpm build && pnpm size` before/after table in report.md; `grep` of `/wallet`'s chunks and HTML for a `live` / `fairness` string | none grows against `2accc23`; non-live pages shrink; no other page's copy ships |
| 3 | `e2e/messages.spec.ts` › "<route> loads its copy in <locale>" (14 routes + 404, en and am) + every V1 e2e spec in `pnpm verify` | no `MISSING_MESSAGE` in the console; the V1 specs' text assertions unchanged |
| 4 | `pnpm verify` (under the lock) | passes |

## Risks
- **i18n / a11y:** a missing namespace shows a raw key in a rarely reached state. Covered by the strict Detail and room
  test mounts (throw), `e2e/messages.spec.ts`, the V1 specs' text assertions, and F20c's `checkScreen()` once merged.
  `AppConfig.Messages` can't catch it at compile time (F21b quality note).
- **Bundle:** `all-messages.ts` must leave every route: the built-chunk grep. The RSC payload must not inflate (escaped
  Amharic): the size table counts the HTML. Re-renders: the nested provider's value depends only on locale, parent and
  namespace identity (test).
- **Live / clock:** none changes; `WithMessages` sits above the room, not under its tick.
- **Money, privacy, security:** none (no API, amounts or phone numbers).

## Out of scope
- Loading only the active locale (D1, F12).
- Moving `live.dailyLink` / `claim.editPhone` into `states` (D7).
- Any copy, V2 screen, route or slot (F21c and the screen tasks); the frontend-patterns skill's i18n line (`.claude/`,
  after merge).

## Sub-tasks
None: one reviewable change (~400 lines, mostly one-line mount edits).
