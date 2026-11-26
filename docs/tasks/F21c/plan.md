# F21c — plan

**Auto-approved** (chain mode, lane A, started by /pm in F21d's worktree, 26 Nov 2026). The owner's answers came with
the start message and count as gate answers (D1–D4). The owner's speed-up (docs/v2/plan.md §2) applies: no split under
~4 h; panel = spec-verifier, quality-reviewer, design-match, security-reviewer (links.ts reads the URL).

## Understanding
Every V2 route in docs/v2/routes.md gets its static page now, as a placeholder, and a row in `routes.ts`, so the two
lanes never add routes to the same files at once. Drop links get one builder and one reader (`links.ts`), and drop
pages one hook (`useDropId()`) that F25 will teach `?code=`. The providers get two pass-through slots, `<ConfigGate>`
(F25) around `<AppShell>` (F24). Nothing V1 changes on screen; the only new things a user could see are the 23
placeholders, reachable by URL only.

## Doc conflicts and decisions
- **D1 (the owner, 26 Nov):** links use `?id=` only; `?code=` waits for F23/F25 and 0.13.x.
- **D2 (the owner):** `features/wait/wait-screen.tsx` and `features/live/live-room-screen.tsx` keep `get("id")` until F23
  (out of owns).
- **D3 (the owner):** placeholder `h1` key names are the planner's: `placeholder.<route in camelCase>` (`/login/code` →
  `loginCode`, `/me/wallet` → `meWallet`). Two routes whose camelCase name is already a V1 key with word-for-word the
  same handoff copy in both languages share it: `/fairness` → `fairness`, `/help` → `help`. No V1 copy changes. Keys
  stay flat (e2e's `titleFor` reads `placeholder[titleKey]`).
- **D4 (the owner):** nothing from main reaches testers before F36; placeholder URLs are fine.
- **D5 (spec fix, AC2):** the `rg` list. `readDropRef` (`links.ts`) and `useDropId()` (`use-drop-id.ts`, which tells
  none from not available) are the two places that read the URL's `id`. `lib/live-demo/panel.tsx:169` (mock-only demo
  panel, F23 owns `lib/live-demo/**`) also reads it and stays until F23 (the lead). AC2's list becomes: `links.ts`,
  `use-drop-id.ts`, `wait-screen.tsx`, `live-room-screen.tsx`, `live-demo/panel.tsx` (the last three until F23).
  `IdPlaceholder.tsx` moves to `useDropId()`.
- **D6 (design):** `useDropId()` returns one of three: `{ kind: "none" }` (no `?id=`, no `?code=`), `{ kind: "id", id }`
  (a valid drop id), `{ kind: "unavailable" }` (an `?id=` that isn't a drop id, or a `?code=` until F25). Fairness shows
  its general page with no id and a not-found log for a bad one; a plain `id | null` would turn `?id=garbage` into the
  general page (a V1 change). The four V1 screens take a string, so their one line reads `useV1DropId()`: the id, `null`
  for none, `""` for unavailable (every V1 screen already treats a non-UUID string as "not available"). Same screens,
  same states, with one exception the spec asks for: a URL with only `?code=` reads "not available", so V1 Fairness
  shows its not-available log there instead of its general page (unreachable: no link writes `?code=` on 0.12.1;
  review S2/Q7).
- **D7 (smoke):** `urlFor` keeps `?id=demo-drop` (the V1 read states the e2e loops capture). A drop placeholder no longer
  echoes a non-drop id, so `smoke.spec.ts`'s placeholder branch asserts no `route-id` for `demo-drop` (garbage refused,
  in a browser), then opens it with a valid id and sees it (proof it hydrates and reads its URL; review S1/Q3).
- **D8 (spec fix):** `touches_security: true` (`readDropRef` reads the URL, `dropHref` writes hrefs).
- **D9 (spec fix):** the slots get an AC: `providers-slots.test.tsx` (the session gate and both slots as markers) shows
  the page renders inside `SessionGate` › `ConfigGate` › `AppShell`; `providers.test.tsx` (real slots, unchanged) fails
  if a slot drops its children.
- **D10 (gate fixes, the PM):** `docs/tasks/F21/spec.md` says F20c where F20e is meant (the area specs, `routes.spec.ts`,
  the verify wait); `docs/tasks/F21c/spec.md:27` becomes two sentences; F21c's `touches_ui` comment and Notes drop
  a11y-i18n and F20f (superseded).
- Assumptions: `/story?id=how|prices|claim` is a story slug, not a drop (`needsDrop: false`); V1 rows keep their task
  and frames (`RoutePlaceholder` prints them); `needsDrop: true` for the 5 new drop routes (`/drop/joining`,
  `/drop/joined`, `/drop/bids`, `/claim/called`, `/claim/status`).

## Design
No contract operation, query, idempotency key or amount.
- **`src/lib/links.ts`**: `dropHref(path, drop, query?)` → `/drop/joined/?id=<id>[&k=v]` (trailing slash, as the export
  writes pages; `URLSearchParams` encodes), or `null` when `drop.id` isn't a drop id (V1's rule: never linked, F09 Q8).
  `path` is typed to the routes with `needsDrop: true`. `readDropRef(params)` → `{ id }` through `isDropId`, else
  `null`.
- **`src/lib/use-drop-id.ts`**: `dropFromParams(params)` (pure) and `useDropId()` (`useSearchParams()` inside the page's
  `<Suspense>`), `useV1DropId()` for the V1 screens (D6).
- **V1 screens**: the one line in `detail-screen`, `result-screen`, `claim-screen`, `fairness-screen` becomes
  `const id = useV1DropId();`.
- **`routes.ts`**: `needsId` → `needsDrop`; 23 new rows (path, `titleKey`, routes.md's boards, its task).
- **Pages**: each new `page.tsx` is `<WithMessages add={PAGE_MESSAGES.placeholder}>` around `<RoutePlaceholder path>`, or
  `<IdRoute path>` for a drop route (Suspense + `IdPlaceholder`, which reads `useDropId()` and shows the id it read).
- **Slots**: `src/config/config-gate.tsx` `ConfigGate` and `src/shell/app-shell.tsx` `AppShell` return their children;
  `providers.tsx`: `<SessionGate><ConfigGate><AppShell>{children}</AppShell></ConfigGate></SessionGate>`.
- **i18n**: 21 new keys in `placeholder/{en,am}.json` from the handoff (`auth.phTitle`, `auth.cdTitle`, `auth.pfTitle`,
  `story.title`, `practice.qTitle`, `practice.dTitle`, `liveRoomEdgeCases.introTitle`, `join.workTitle`,
  `join.doneTitle`, `bidLog.title`, `drops.title`, `winners.title`, `me.title`, `myDrops.title`, `wallet.title`,
  `transactions.title`, `notifications.title`, `limits.title`, `claimCallBack.title`, `claimStatus.title`,
  `howItWorks.title`); `fairness` and `help` shared (D3).

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| — (placeholder) | each of the 23 new routes | its title, en and am | F20e's `e2e/routes.spec.ts` loop (`checkScreen()`), `e2e/messages.spec.ts`, `e2e/smoke.spec.ts` | F20e's names |
| — | every V1 state | unchanged | the V1 area specs with `checkScreen()` | unchanged |

## Files
- `apps/miniapp/app/<23 paths>/page.tsx` (new): the placeholders.
- `apps/miniapp/app/providers.tsx`: the two slots.
- `apps/miniapp/app/providers-slots.test.tsx` (new) — **outside owns** (D9): the slots' order.
- `turbo.json` — **outside owns** (review Q1): `docs/v2/routes.md` as a global dependency, so a routes.md-only edit
  re-runs `routes.test.ts` instead of replaying a cached pass.
- `packages/i18n/src/messages/notFound/{en,am}.json` — **outside owns** (review Q4): `notFound.home`, the 404 link's own
  words (the same as `placeholder.home`), so the boundary chunk carries no other namespace and the link isn't tied to
  the nav's label.
- `apps/miniapp/src/config/config-gate.tsx`, `src/shell/app-shell.tsx` (new): pass-through slots.
- `apps/miniapp/src/routes.ts`: `needsDrop`, 23 rows. `src/routes.test.ts` (new): routes.md ↔ `ROUTES`.
- `apps/miniapp/src/lib/links.ts`, `links.test.ts` (new): `dropHref`, `readDropRef`.
- `apps/miniapp/src/lib/use-drop-id.ts`, `use-drop-id.test.ts` (new): the hook.
- `apps/miniapp/src/components/IdPlaceholder.tsx`, `IdRoute.tsx`: `useDropId()`, the drop routes' type.
- `apps/miniapp/src/features/{drop/detail,result/result,claim/claim,fairness/fairness}-screen.tsx`: the one line.
- `apps/miniapp/app/not-found.tsx` — **outside owns** (found at the lean gate): Next loads the not-found boundary's
  chunk on every route, and it imported all of `placeholder`, which this task grows by 21 titles × 2 languages (+0.5 kB
  on every route). Its link reads `common.nav.drops` instead (word for word `placeholder.home` in both languages; the
  root has `common`). No copy change.
- `apps/miniapp/src/lib/page-messages.ts` — **outside owns** (comment only): `placeholder` serves every placeholder page.
- `packages/i18n/src/messages/placeholder/{en,am}.json`: 21 keys.
- `e2e/routes.ts`: `needsDrop`. `e2e/smoke.spec.ts`: `needsDrop` and the placeholder branch (D7, beyond "rename only").
- `docs/tasks/F21/spec.md` — **outside owns** (D10, the PM's gate fix). `docs/tasks/F21c/{spec,plan,report}.md`.

Lane B check: F20e owns `e2e/routes.spec.ts` and the area specs; none of these files is in its owns.

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 1 | `src/routes.test.ts` › every route with a task in routes.md is a row; every row is in routes.md or its "old routes" list | parses routes.md |
| 1 | `scripts/check-static-export.test.mjs` › lists every page in src/routes.ts (existing) | pages ↔ rows |
| 1 | F20e's `e2e/routes.spec.ts` (`checkScreen()`, en, am) in the final verify; `e2e/messages.spec.ts` | every row opens clean |
| 2 | `links.test.ts` › writes `?id=` (+ extra query), refuses a non-drop id, reads `?id=`, refuses garbage | |
| 2 | `use-drop-id.test.ts` › `?id=` resolves, none, garbage and `?code=` are "unavailable"; `useV1DropId` maps them | |
| 2 | `rg 'get\("id"\)' apps/miniapp/src` (report) | only the D5 list |
| 2 | `e2e/smoke.spec.ts` › a drop placeholder doesn't echo `?id=demo-drop` | garbage refused in a browser |
| 3 | every V1 area spec with `checkScreen()` in the final verify | no V1 change |
| 4 | `pnpm verify` (after F20e is merged, under the lock) | |
| 5 (slots) | `providers-slots.test.tsx` › every page renders inside the session gate › the config gate › the shell; `providers.test.tsx` | D9 |

## Risks
- V1 behaviour through `useV1DropId()`: fairness none vs bad id (D6), proven by the V1 fairness/detail/result/claim tests.
- Security: URL in (`readDropRef` validates through `isDropId`), hrefs out (`URLSearchParams` encodes extra query
  values; a non-drop id makes no link).
- Size: 23 more HTML files; no route's first load should move (placeholder chunks are their own).
- a11y/i18n: the 23 titles in en and am from the handoff; `checkScreen()` checks Amharic and targets.

## Out of scope
`?code=` (F23/F25), the V1 waiting and live rooms (F23), V2 components and the shell (F24), `/config` (F25), any
screen's copy, removing V1 routes.

## Sub-tasks
None (~M, ~1.5–2 h).
