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
