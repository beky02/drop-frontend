# F91 plan — the two red e2e tests

**Auto-approved** (chain mode, started by the PM, 7 Dec 2026). Lead's scope: READY TO PLAN yes once `e2e/live-room.ts` is
in `owns`; size S (~45–60 min); no split; no owner decisions.

## Understanding
Two e2e tests block a push. The real-backend smoke's Home step matches the first listed drop's name with
`getByText(name).first()`. Now that drop-backend lists a kit first, that first match is the hero's kit slide pill, and an
off slide at rest is hidden, so the step goes red. `live-joined-toast-{en,am}` flaked in six final verifies in a row.
F90 read it as the test's URL listener attaching too late; F62 and F75 read it as the join-while-live room bouncing back to
the sheet (F28a L3). This task proves which reading is right, fixes the test (not the app) if the test is wrong, and makes
C2's two e2e kit fixtures follow 0.13.45's kit rules. e2e only, no app code.

## Doc conflicts and decisions
- No conflict between sources. No product rule, copy or contract change.
- **The toast flake is the test, proven before planning** (the lead asked for a red under forced ordering):
  - Temporary in-page logging of every `history.pushState`/`replaceState` with its caller, plus the tap, ran under CDP
    `Emulation.setCPUThrottlingRate` 8 at 6 workers. The old test failed 12/20 and then 15/20, every time at the same
    assertion (`urls.filter(sheet=join)`, `e2e/live-room.ts:283` on main; 310 in the instrumented copy).
  - In all 27 failures the order was the same:
    1. Detail's `stackSheet` (`lib/back.tsx:256`, run in a `setTimeout(0)` after the sheet is drawn, `drop-detail.tsx:302`)
       replaces the entry without the sheet, then pushes `?sheet=join`.
    2. About 300 ms later (under throttle), Next's own history sync replaces it with the same `?sheet=join` URL.
    3. Then the tap, then exactly one write, the room's `/drop/live/`.
  - No `?sheet=join` write after the tap, none after the room. The listener, attached after the sheet is visible and a
    fake-live round trip, received the pre-tap writes late. The app never bounced.
- **The fix keeps the L3 guard.** The listener goes on before `page.goto`, so it records every URL in order and its
  timing never matters. The check moves to "no `?sheet=join` from the first room URL on", which is exactly the bounce
  (room-access sends a lobby-only room to `/drop/?…&sheet=join`).
- **C2 taken** (the lead). By the contract's rules: `imagesSmall` empty or one per photo (here one, equal to
  `imageSmall`); a KIT's `highlights` always empty. "No prize text" reads as `description: null`, `keyFacts: []` and
  `businessIdeas: []`, as `e2e/detail-mix.spec.ts` already does for its kits (review C1 there). Home draws none of these
  fields; no Home assertion reads them.
- **Smoke step.** Match the first listed name among visible elements: `getByText(name).filter({ visible: true }).first()`.
  If nothing visible carries it at load (the kit only in an off hero slide and the lazy kits row), the step checks the name
  in Home's own kit row instead. Decided by running it against drop-backend.
- Assumptions:
  - The verify's Playwright worker count is the default, half of the 12 cores: 6.
  - drop-backend stays up as the PM left it (B36 drops; a kit, DR-3CC6M, listed first).

## Design
- `e2e/live-room.ts`, `joined-toast` case only:
  - The `framenavigated` listener moves from just before the tap to just before `page.goto`.
  - The two final assertions become: a room URL was recorded, and `urls.slice(firstRoom)` has no `sheet=join`.
  - The comments say why.
- `e2e/home.spec.ts` and `e2e/home-hero.spec.ts` `addKits`: five overrides per kit (`imagesSmall`, `description`,
  `keyFacts`, `highlights`, `businessIdeas`).
- `e2e/live-backend.smoke.ts` "the live app's Home lists drop-backend's drops": the last line matches a visible element.
- No API call, query key, idempotency key, ETB amount or i18n key changes.

## Screens and states
None changed. Home's kit screens (`home.spec.ts` kits, `home-hero.spec.ts` kits) still end in `checkScreen()`; the
fixture fields C2 changes aren't drawn on Home.

## Files
- `docs/tasks/F91/{spec,plan,report}.md`: status, plan and report. The spec's `owns` gains `e2e/live-room.ts`.
- `e2e/live-room.ts` (added to owns: the `joined-toast` case lives here, not in `live-room.spec.ts`): the listener and the
  assertions.
- `e2e/home.spec.ts`, `e2e/home-hero.spec.ts`: C2's kit fixtures.
- `e2e/live-backend.smoke.ts`: the Home step's visible match.
- `docs/tasks/README.md`: the F91 row's status (chain mode). The lead's close-out edits BACKLOG and Next up.

## Acceptance criteria → tests
| AC | Test | How it proves the AC |
|---|---|---|
| 1 | `e2e/live-backend.smoke.ts` "the live app's Home lists drop-backend's drops" (`--grep "Home lists"`, `DROP_PORT_BASE=4173`, live build) | red before the fix with a kit listed first (DR-3CC6M), green after |
| 2 | `e2e/live-room.spec.ts` `live-joined-toast-{en,am}`, `--repeat-each=30 --workers=6 --retries=0` | 60/60 green. Also under 8× CPU throttling, where the old test failed 12/20 and 15/20: 30/30 |
| 2 (guard kept) | the same test with a temporary synthetic `?sheet=join` URL after the room | fails: the L3 bounce is still caught |
| 3 | `pnpm verify` | green, with no flaky retry on `live-joined-toast` |

## Risks
- **Live (the only e2e guard for the L3 bounce):** loosening the assertion could hide a real bounce. Covered: the slice
  starts at the room's URL, and a synthetic bounce there fails it (recorded under Tests proven).
- **Money, privacy, accessibility, bundle:** none touched (no app code).
- **Load:** one heavy job at a time (the 30× repeat, the smoke's live build, the verify). The smoke overwrites `out/`, so it
  never runs beside a mock e2e run.

## Out of scope
- Any app code. The full smoke on main before a push (the PM's step after F91).
- The other flakes in F90's row (`packages/live` 1013 backoff) and F86's `me-refetch`.
- F90b's Q2, D1 and the rest of "From F90b" outside the three F91 rows.

## Sub-tasks
None.
