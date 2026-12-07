# F91 report — the two red e2e tests

## Review brief
- **What changed (e2e only, no app code):**
  - `e2e/live-room.ts`, `joined-toast` case: the `framenavigated` listener moves before `page.goto`, so it records every
    URL in order. The bounce check (F28a L3) reads only from the first `/drop/live/` URL on.
  - `e2e/live-backend.smoke.ts` Home step: the first listed name is matched on a visible element
    (`.filter({ visible: true })`).
  - `e2e/home.spec.ts`, `e2e/home-hero.spec.ts` `addKits` (C2): one small photo, `description: null`, empty `keyFacts`,
    `highlights` and `businessIdeas`, as `e2e/detail-mix.spec.ts` already does.
- **Where the risk is:** the toast test is the only e2e guard for the join-while-live bounce, so the check must still
  catch a `?sheet=join` after the room. A synthetic one there fails it (Tests proven).
- **The flake's cause was proven before the fix** (plan.md, "Doc conflicts and decisions"): the old test failed 12/20 and
  15/20 under 8× CPU throttling. Every `?sheet=join` write came before the tap: Detail's `stackSheet`, then Next's sync.
  None came after the room.
- **Decisions:** none of the owner's (auto mode, no conflicts). `e2e/live-room.ts` was added to `owns` (the lead's scope).
- **Not done:** any app code; the full smoke on main (the PM's step).

## Automated gate
| Check | Result | Command |
|---|---|---|
| `pnpm check` on main before the task | PASS | `pnpm check` |
| area e2e on the mock build (after the toast fix and C2) | PASS, 122/122 | `playwright test --project=static e2e/home.spec.ts e2e/home-hero.spec.ts e2e/live-room.spec.ts` |
| `pnpm check` (lean gate) | PASS | `pnpm check` |
| live build, then size | PASS: `/` 288.85 kB, `/drop` 290.06 kB (both as F90b), every route under 300 | `DROP_PORT_BASE=4173 pnpm run build && pnpm size` |
| the smoke's Home step on local drop-backend | PASS 3/3 (red before) | `DROP_PORT_BASE=4173 playwright test -c playwright.smoke.config.ts --grep "Home lists" --repeat-each=3` |
| final `pnpm verify` (`fb668703`, on main 3e907a85) | **PASS** (exit 0), attempt 1: check 30/30 tasks; unit miniapp 2,510, api 1,795, ui 512, live 296, core-ts 187, practice 137, config 59, i18n 37, telebirr 15; golden 431; build; size as F90b (`/` 288.85 kB, `/drop` 290.06); e2e live 106 passed, static **1,094 passed, no flaky** (`live-joined-toast-am` ✓ 1.1 s, `-en` ✓ 1.2 s, first run), dev 2 passed; turbo cache pruned (233 MB freed, 3.0 GB kept) | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | met | drop-backend lists the Game zone kit (DR-3CC6M) first. Before: `getByText('Game zone kit').first()` resolved 14 times to the hidden hero pill `<span class="truncate">Game zone kit · Tomorrow, 6:00 PM</span>`, red. After: 1/1, then 3/3 green, `DROP_PORT_BASE=4173`, live build. The visible matches: the kit cards (two links and a span), and the hero pill while its slide is on. |
| 2 | met | `--repeat-each=30 --workers=6 --retries=0`: **60/60** (30 en, 30 am), load average 6.6. Under 8× CPU throttling (temporary hook), 30/30, where the old test failed 12/20 and 15/20. |
| 3 | met | the final `pnpm verify` above: green on its first attempt, 1,094 static passed with no flaky test; both `live-joined-toast` lines passed on their first run (no retry). |

## Tests proven
- `live-joined-toast-{en,am}`, the old test, under `Emulation.setCPUThrottlingRate` 8 at 6 workers: failed 12/20, then
  15/20, all at `e2e/live-room.ts:283` on main (`urls.filter(sheet=join)`; 310 in the instrumented copy).
  - In-page logging of every `history.pushState`/`replaceState`, with its caller and the tap, showed the same order in
    all 27 failures:
    1. Detail's `stackSheet` replaces the entry without the sheet, then pushes `?sheet=join`.
    2. About 300 ms later, Next's own sync replaces it with the same URL.
    3. The tap, then exactly one write, the room's.
  - The fixed test under the same throttle: 30/30.
- `live-joined-toast-en`, the new check: a temporary synthetic `?sheet=join` URL after the room (`history.replaceState`
  once the room shows "joined") fails it with `Received ["…/drop/?code=DR-0M5R0&sheet=join"]`. The L3 guard holds.
- The smoke's Home step: red with the old `.first()` against drop-backend (the hidden hero pill), green with the
  visible filter.
- C2: no behaviour to break. Home draws none of the changed fields, and the kit screens still end in `checkScreen()`
  (122/122).

## Self-review
- Server is right, money, clock, idempotency, static export, boundaries, privacy, copy: untouched (no app code).
- New values: the toast's `urls` now hold Detail's own entries before the room; only `urls.slice(inRoom)` is checked
  for `sheet=join`, and `inRoom > -1` is asserted first.
- Async tests: the toast check runs after the room's toast, its Bid button `ready` and the `joined` tone, as before. The
  smoke's filter waits for a visible match (expect's timeout).
- C2's fixtures follow the contract (`imagesSmall` one per photo with the first equal to `imageSmall`; a KIT's
  `highlights` empty).
- Screens: none changed. Docs: plan's Files and AC→tests match the commits.

## Screens
None changed (no app code). Home's kit states still pass `checkScreen()` in am and en.

## Review findings
Panel: spec-verifier PASS, quality-reviewer PASS (both on `979b943f`). No BLOCKER or MAJOR.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| S1 | spec-verifier | MINOR | AC 3 (the verify, no flaky retry on the toast) had no evidence yet | filled in from the final verify (Automated gate, AC 3) |
| S2 | spec-verifier, quality (note) | MINOR | README's In flight line said "planning" while the spec and table said verifying | fixed (the review-fix commit) |
| S3 | spec-verifier | MINOR | the old assertion's line was the instrumented copy's 310, not main's 283 | fixed: "`e2e/live-room.ts:283` on main" (plan, report) |
| Q1 | quality | MINOR | `addKits` is the same ~40 lines in `home.spec.ts` and `home-hero.spec.ts`; the comment "one small photo per photo" was unclear | comment reworded in both (the review-fix commit); the shared module (a new file outside `owns`) is a follow-up |

Notes:
- quality: the new check is at least as strong as before. A bounce can only come from the room, so it lands after the first
  room URL. Events can't be delivered late past the `tone()` poll (same channel). A bounce after the last assertion was
  possible before this change too, and `room.test.tsx:480` covers it as a unit test.
- quality: `.filter({ visible: true })` makes the smoke step stronger: the server's first name must be on screen, not
  merely first in the DOM.
- quality: "no prize text" for the kits is the spec's own wording (C2), not a contract rule; detail-mix's kit page fixture
  has key facts and business ideas on purpose.
- Fixes S2, S3 and Q1 are docs and a comment: nothing to prove red, and not re-reviewed.

## Gaps
- The 30× run was at load average ~6.6, not the ~16 of the past final verifies. The throttled run (8×) stands in for that
  load: the old test failed there, the new one didn't.
- The bounce check after the last assertion (a Next replace committed after the room shows "joined") is the unit test's,
  not the e2e's (as before F91).

## What changed
- `live-joined-toast-{en,am}` records every URL from the page's first load and checks for `?sheet=join` only from the
  room on: Detail's own late sheet entries no longer fail it, and the F28a L3 bounce still does.
- The smoke's Home step matches the first listed drop's name on a visible element (the hero's off slides carry it
  hidden); green against local drop-backend with a kit listed first.
- C2: Home's two e2e kit fixtures follow 0.13.45's kit rules (one small photo, no highlights, no prize text).

## Deviations from the design
None (no screen changed).

## Contract requests
None.

## Follow-ups
- Q1 (quality): one shared `addKits` (a new `e2e/home-kits.ts`) for `e2e/home.spec.ts` and `e2e/home-hero.spec.ts`, so
  the next kit rule is one edit (`e2e/detail-mix.spec.ts`'s page-level kits could share its base). Outside F91's `owns`.
- The older flake rows answered by F91 (F62/F66b, F75, F86, F90's toast half): the cause was the test, not the
  join-while-live room. F90's `packages/live` 1013 backoff watch stays open.
