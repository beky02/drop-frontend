# F73 plan: a small trim of /drop/live's first load

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "start F73 in this worktree with /task F73 auto"). Branch
`task/F73-live-trim` from local main 3a2e912f. No project-lead scope in lane mode. Lean: the owner manages the weekly
limit.

## Understanding
`/drop/live` is at 288.97 kB on main (289.52 with F71) under the 290 kB gate, and F62 adds to the room next. Free at
least 3 kB from what the room's first load carries but never shows at first paint, without changing what anyone sees,
without a new dependency and without touching F71's and F62's files (`lib/live.tsx`, `packages/live/src/**`).

## Measurement (main 3a2e912f, live build)
`/drop/live` first load, gzipped (scripts/first-load.mjs's files; `noModule` polyfills left out, as size-limit does):

| what | KiB gz | only this route? |
|---|---|---|
| shared chunks (react-dom 62.4, Next's router ~25, use-intl's ICU parser 7.6, TanStack, session, live client…) | ~192 | no: every route |
| the font (preloaded woff2) | 47.3 | no: every route |
| CSS | 10.5 | no |
| **the room's own chunk** | **19.3** | yes |
| **the page's HTML** | **8.9** (of it, the RSC payload 7.8, mostly the page's copy in both languages) | yes |

The room's own chunk, by module (Next's analyzer, `next analyze -o` + `export --route /drop/live`): room-screen 4.5,
use-bid 1.7, bid-bar 1.2, room-state 1.1, leader-block 0.9, bid-feed 0.9, bid-button 0.8, phase-line 0.7, room-bar 0.6,
PrizeCard 0.6, Avatar 0.6, Banner 0.5, the rest under 0.5 each. All of it paints the room's first frame (the bar, the
leader, the feed, the clock) or its offline and error states, which must render with no network.

**The page's copy** is where the room carries what it never shows: `PAGE_MESSAGES.live` passed five namespaces in both
languages, `{ live, liveRoom, detail, join, topup }`. Of them:
- `join` and `topup` are read only by phase 2's top-up sheet (`topup-sheet.tsx`: `join.topup*`, `topup.*`), already a
  lazy chunk the room never renders in phase 1 (`flags.topup`);
- of `detail`'s 28 keys the room reads one, `detail.notFound` (RoomNotFound). Its heading is `live.roomTitle`
  (routes.ts); PhaseBadge, FeeTable and Chip, the kit's `detail` readers, aren't in the room.

## Doc conflicts and decisions
- **D1 The top-up sheet brings its own copy.** A new `features/live/room-topup-sheet.tsx` wraps `TopupSheet` in
  `<WithMessages add={{ join, topup }}>`. The room's `lazy()` loads it instead of the bare sheet, so both namespaces ride
  in the sheet's lazy chunk (as `story-screen.tsx` imports its own namespace). Phase 2 only; the sheet needed the
  network already (a top-up pays through telebirr), so loading its copy with it changes nothing offline.
- **D2 Of `detail`, only `notFound`.** `page-messages.ts` gets `only(namespace, keys)`, run at build in the page's
  server component: the payload carries `detail.notFound` alone. Typed as the whole namespace (as `inLocale` is): a key
  left out is a missing message, which the strict room test mounts and `e2e/messages.spec.ts` catch, the same net as
  for a namespace left out.
- **D3 Not taken:** the inactive locale on demand (bigger: every route, a loader, offline rules; the spec's own
  conditions), the font, `States`' G4 sheet (packages/ui, every route), and the live client or `lib/live.tsx` (F71's and
  F62's files). The room's own chunk has nothing safe to defer (above).
- **D4 Files outside `owns`:** `apps/miniapp/src/lib/page-messages.ts` (the page's namespace list; neither F71's nor
  F62's).
- **D5 Reviewers:** spec-verifier and quality-reviewer. No live-room import moves except the lazy top-up sheet's
  module (still lazy, phase 2 only), so no live-clock-reviewer. No smoke: no API, live, money or session path changes.

## Design
- `features/live/room-topup-sheet.tsx` (new): `RoomTopupSheet` = `TopupSheet` + its copy (D1).
- `features/live/room-screen.tsx`: the `lazy()` imports `./room-topup-sheet` (one line).
- `lib/page-messages.ts`: `live: { live, liveRoom, detail: only(detail, ["notFound"]) }` and `only()` (D2).
- No copy, key, screen or behaviour change; no new dependency; `.size-limit.js` untouched.

## Screens and states
None change. The room's states keep their `checkScreen()` runs (`e2e/live-room.spec.ts`, connection specs), and
`e2e/messages.spec.ts` checks no raw key or MISSING_MESSAGE on `/drop/live`.

## Files
- `apps/miniapp/src/features/live/room-topup-sheet.tsx` (new), `room-screen.tsx`, `room.test.tsx`.
- `apps/miniapp/src/lib/page-messages.ts` (D4).
- `docs/tasks/F73/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `pnpm size`: `/drop/live` before (main) vs after; every route compared |
| 2 | `room.test.tsx` "F73 — phase 2's room top-up brings its own copy": in en and am, on the trimmed page copy, the lazy sheet opens with its title and lines (red without the sheet's own copy); the room suite's not-found test on `only(detail, …)` (red without `notFound`); e2e live-room, connection, messages, live-demo, wait-room |
| 3 | `pnpm verify` (on AC or ≥ 50 % with caffeinate); re-measured after F71 by whoever merges second |

## Risks
- **A missing line on screen:** a room state reading a `detail`, `join` or `topup` key the page no longer carries. The
  strict room mounts throw on it; e2e messages.spec on the mock build; grep of every reader (above).
- **Live/clock:** none; nothing about when anything fires changes.
- **Bundle:** the lazy sheet's chunk grows by its copy (phase 2 only, after a tap).

## Out of scope
The inactive locale on demand; the waiting room's own copy of the same namespaces (its page reads `join` itself);
speed work beyond the gate.

## Sub-tasks
None.
