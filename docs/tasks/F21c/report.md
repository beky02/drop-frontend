# F21c — report

## Review brief
- **Routes:** 23 new placeholder pages (`apps/miniapp/app/<path>/page.tsx`, each `<WithMessages add={PAGE_MESSAGES.placeholder}>`
  around `RoutePlaceholder`, or `IdRoute` for the 5 drop routes); 23 rows in `src/routes.ts` (`needsId` → `needsDrop`);
  21 titles in `packages/i18n/src/messages/placeholder/{en,am}.json` from the handoff (`/fairness`, `/help` share V1's
  identical keys); `src/routes.test.ts` keeps routes.ts and docs/v2/routes.md in step.
- **Links:** `src/lib/links.ts` (`dropHref` writes `?id=`, `null` for a non-drop id; `readDropRef` reads it);
  `src/lib/use-drop-id.ts` (`useDropId()`: none / id / unavailable; `useV1DropId()` for the four V1 screens' one line).
  `IdPlaceholder` reads `useDropId()`.
- **Slots:** `src/config/config-gate.tsx`, `src/shell/app-shell.tsx` (pass-through), wired in `app/providers.tsx`;
  `app/providers-slots.test.tsx` proves the nesting.
- **Outside owns** (plan Files): `not-found.tsx` (its link reads `common.nav.drops`, same words, so the boundary chunk
  on every route stops carrying `placeholder`), `page-messages.ts` comment, `e2e/smoke.spec.ts`'s drop-placeholder
  branch, `docs/tasks/F21/spec.md` (F20c → F20e).
- **Risk:** V1 drop screens now read their id through `useV1DropId()` (fairness: none ≠ bad id, plan D6); the URL is
  outside input (`readDropRef` validates through `isDropId`; `dropHref` encodes extra query and can't duplicate `id`).
- **The owner's:** `?id=` only; wait/live rooms keep `get("id")` until F23; key names mine; placeholder URLs fine.
- **Not done:** `?code=` (F23/F25), V2 shell/config (F24/F25). The final `pnpm verify` waits for F20e.

## Size (`pnpm size`, gzipped first load, kB; before = main after F21d, `334b61f`)
| Route | main | F21c | Δ |
|---|---|---|---|
| `/` | 255.69 | 255.29 | −0.40 |
| `/claim` | 256.57 | 256.32 | −0.25 |
| `/drop` | 270.38 | 270.14 | −0.24 |
| `/drop/live` | 275.11 | 274.71 | −0.40 |
| `/drop/result` | 259.19 | 258.91 | −0.28 |
| `/drop/wait` | 267.54 | 267.14 | −0.40 |
| `/practice` | 242.06 | 242.62 | +0.56 |
| `/settings` | 254.07 | 253.67 | −0.40 |
| `/settings/fairness` | 261.88 | 261.62 | −0.26 |
| `/settings/help` | 242.09 | 242.65 | +0.56 |
| `/settings/how` | 248.94 | 248.54 | −0.40 |
| `/settings/limits` | 256.23 | 255.83 | −0.40 |
| `/wallet` | 242.06 | 242.61 | +0.55 |
| `/welcome` | 246.42 | 246.03 | −0.39 |
| 23 new placeholders | — | 242.61–242.98 | new |

Before the `not-found.tsx` fix every route was +0.50 (the not-found boundary loads on every route and imported all
of `placeholder`, which grew by 21 titles × 2); the V1 placeholders' +0.56 is the longer `routes.ts` in their chunk;
the drop screens' extra −0.15 vs others' −0.40 is `links.ts` + `use-drop-id.ts`.

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| check | PASS (miniapp 1082 + slots test; check-static-export 26) | `pnpm check` |
| build | PASS (37 HTML routes) | `pnpm build` |
| size | PASS (largest `/drop/live` 274.71) | `pnpm size` |
| e2e | PASS 1044 (smoke, messages, a11y, screens, check-screen, welcome, session, live-room, wait-room) | `playwright test … --project=static` |

`rg 'get\("id"\)' apps/miniapp/src`: `lib/links.ts:28`, `lib/use-drop-id.ts:19`, `lib/live-demo/panel.tsx:169`,
`features/wait/wait-screen.tsx:70`, `features/live/live-room-screen.tsx:96` (AC2's list).

## Tests proven
| Test | Broken to see it fail |
|---|---|
| `routes.test.ts` › every route with a task in routes.md has a row | before the 23 rows: listed all 23 missing paths |
| `links.test.ts` › makes no link for an id that isn't a drop id | `dropHref` linking any non-empty id: 1 failed |
| `use-drop-id.test.ts` › useV1DropId maps none/unavailable; V1 `fairness.test.tsx` › an id that isn't a UUID reads nothing and links nothing | `useV1DropId` folding "unavailable" into `null`: 2 failed (fairness would show its general page) |
| `providers-slots.test.tsx` › every page renders inside the config gate › the shell | slots swapped in `providers.tsx`: 1 failed |
| `providers.test.tsx` (real slots) | `AppShell` dropping its children: the hand-over test failed |

## Screens
No frames (placeholders). Every new route's am and en screenshot from `screens.spec.ts` (`<slug>-placeholder-<am|en>.png`):
the title from the handoff, then its boards and task; drop placeholders show no id for `?id=demo-drop`. Checked by
eye: `login-code` am, `drop-joined` en.

## Self-review
- Server is right, money, clock, idempotency: not touched. Static export: no dynamic segment; `useSearchParams` only
  inside `<Suspense>` (`IdRoute`, the V1 `*FromUrl`); 37 HTML routes. Boundaries, privacy: no phone or data in a URL.
- Copy: 21 titles in en and am from the handoff (design-match: 46/46 identical); the 404's `notFound.home` repeats
  `placeholder.home`'s words. New values: each page's `titleKey` and `needsDrop` checked against routes.md.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | routes.md-only edits replayed a cached `routes.test.ts` pass | fixed: `turbo.json` global dependency; task hash unchanged on a routes.md edit before (`654f789…` both), changes after (`d8990ee…` → `2e70150…`) |
| Q2 | quality (spec note) | MINOR | parser let G6's share row overwrite `/drop`'s task; old-routes section read to EOF | fixed: first row wins, section ends at its blank line; guard red on the old parser ("F31" for "F27") |
| Q3, S1 | quality, spec | MINOR | smoke's "no id" check passed on the pre-JS fallback | fixed: also opens a valid id and sees it; red when `IdPlaceholder` shows no id |
| Q4 | quality (design note) | MINOR | 404 link borrowed the nav label; tests looked it up by `placeholder.home` | fixed: `notFound.home` (same words); both e2e specs use it |
| Q5 | quality | MINOR | slots test didn't prove "inside the session gate" | fixed: session gate as a marker too; red with ConfigGate above SessionGate |
| S2, Q7 | spec, quality | MINOR | `?code=`-only on V1 Fairness reads "not available" | accepted (the spec's rule; unreachable on 0.12.1), recorded in plan D6 |
| S3 | spec | MINOR | README row | rejected: lane mode, the PM's |
| S4, S5 | spec | MINOR | docs named the wrong slots test; no self-review | fixed in this commit |
| SEC1–3, Q6, Q8, D1–D3 | security, quality, design | NOTE | follow-ups below; no action | — |

All fixes after the panel are proven by breaks and not re-reviewed (none was a BLOCKER).

## Follow-ups
- F25: when `?code=` arrives, refuse `code` in `dropHref`'s extra query too (SEC1); never pass a non-literal `path` (SEC2).
- A 404 screenshot state in `screens.spec.ts` (design D1).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | MET | `routes.test.ts` 5/5; `check-static-export.test.mjs` 26/26; F20e's `e2e/routes.spec.ts` in the final verify: 52 placeholder runs (26 placeholders × en, am) pass `checkScreen()` |
| 2 | MET | `links.test.ts` 7/7, `use-drop-id.test.ts` 6/6; `rg 'get\("id"\)'` = AC2's list; smoke: a drop placeholder shows a valid id and not `demo-drop` |
| 3 | MET | every V1 area spec with `checkScreen()` in the final verify (344 area-spec runs passed) |
| 4 | MET | final `pnpm verify` below |
| 5 | MET | `providers-slots.test.tsx` (session gate › config gate › shell, red when reordered); `providers.test.tsx` (real slots) |

## Final `pnpm verify`
On `09dfbbc` (this branch with main `28321c6`, F20e, merged in), under the cross-lane lock (taken 20:21:40, removed at
the end): **exit 0, 3 m 50 s**. check PASS (miniapp 1082, ui 522, i18n 30, api 1305, live 222, core-ts 164, config 57,
telebirr 15, scripts 179); build PASS (37 routes); size PASS (largest `/drop/live` 274.73 kB, smallest 242.63); e2e live
37, static 662, dev 2 passed; no flaky test. A first `pnpm check` after the merge timed out one `packages/ui` test
(`tokens.test.ts`, 5.9 s against 5 s, load average 11 while lane B worked); alone it passes in 1 s and the re-run of
`pnpm check` was green.

## What changed
- 23 V2 routes as placeholders with their handoff titles (en, am), each in `routes.ts` with its boards and task.
- `links.ts` (`dropHref`, `readDropRef`) and `useDropId()` (+ `useV1DropId()` for the four V1 screens' one line).
- The `ConfigGate` and `AppShell` slots in the providers, for F25 and F24.
- Every built route 0.24–0.40 kB smaller than main (the 404 boundary carries only `notFound`).

## Deviations from the design
None: placeholders only.

## Contract requests
None.

## Gaps
- `?code=` links and reads wait for F23/F25 (0.13.x); a `?code=`-only URL reads "not available" (plan D6).
