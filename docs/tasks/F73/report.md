# F73 report: a small trim of /drop/live's first load

## Review brief
- **What:** `/drop/live`'s page stops carrying copy it never shows at first paint. 288.97 → **285.41 kB** (−3.56); no
  other route's code changed (three show +0.01: the same HTML bytes, a renamed chunk reference gzipping 1–6 bytes
  differently; every first-load script identical).
- **How:**
  - phase 2's lazy top-up sheet brings its own `join` and `topup` (new `features/live/room-topup-sheet.tsx`; the room's
    `lazy()` points at it);
  - the page passes `detail` as `only(detail, ["notFound"])`, the one key the room reads (`lib/page-messages.ts`, built
    in the page's server component).
- **Measured first** (plan.md): the room's own chunk (19.3 KiB) is all first-paint or offline-state code; the page's
  copy was the room's dead weight.
- **Risk:** a room state reading a key the page dropped. Strict room mounts throw on a missing message;
  `e2e/messages.spec.ts`; grep of every reader (plan.md).
- **Not done:** the inactive locale on demand, the font, `States`' G4 sheet, F71's and F62's files.
- **Outside `owns`:** `lib/page-messages.ts` (neither lane A's nor F62's).
- **Smoke: not relevant** (no API, live, money or session path).

## Automated gate
| check | command | result |
|---|---|---|
| size | `pnpm build` + `pnpm size`, main 3a2e912f vs the branch | **PASS**: `/drop/live` 288.97 → 285.41 kB; 29 routes ±0.00; `/drop/wait`, `/help`, `/me/drops` +0.01 (HTML gzip noise, above) |
| lean gate | `pnpm check`; `playwright --project=live`; `pnpm build:mock`; `playwright --project=static` live-room, connection-room, connection-screens, messages, live-demo, wait-room, live-socket | **PASS**: turbo 30/30, mini-app 2,143 unit tests, root 429; the first run's only red was Prettier on the appended test (fixed db541f0a, `prettier --check .` clean); live e2e 106 passed; static e2e 218 passed, none flaky |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|

## Tests proven
| test | what was broken | result |
|---|---|---|
| `room.test.tsx` "F73 … in en/am: the room's page has no top-up lines, yet the lazy sheet opens with them" | the wrapper's `add={COPY}` → `add={{}}` | red, 2 (`MISSING_MESSAGE: topup.pay`) |
| `room.test.tsx` "R2: the socket's NOT_FOUND shows the room's not-found state" (existing) | `only(detail, ["notFound"])` → `only(detail, [])` | red (`MISSING_MESSAGE: detail.notFound`) |

## Screens
None change.

## Review findings

## Gaps

## Follow-ups

## What changed

## Deviations from the design
None.

## Contract requests
None.
