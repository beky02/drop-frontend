# F20e — plan

**Auto-approved** (chain + lane mode, lane B; the PM gave the owner's answers up front: none needed).

## Understanding
Today two loops check the screens: `e2e/a11y.spec.ts` runs axe on every route and every state list, and
`e2e/screens.spec.ts` shoots every state. This task folds both into one spec per area, each state test ending in
`checkScreen()` (F20c) in en and am, am under `test.use(screenUse("am"))`, so a V2 task that rebuilds an area edits one
file and gets every rule. `e2e/routes.spec.ts` loops over every `ROUTES` row, so F21c's placeholders join with no edit.
Three states need care: `home-demo-collapsed` races its photos and balance chip (F20b D1), `claim-we-call` shows the
user's own number (E2, rule 9), and `result-celebration` has no confetti under reduced motion. No app code changes.

## Doc conflicts and decisions
No conflict between the spec, docs/v2/plan.md §4–§5, CLAUDE.md rules 8–10 and the owner's answers. Decisions:
- **D1 — names.** The 364 PNGs that exist keep their names (`<area>-<state>-<locale>.png`); each test's title is that
  name, so `pnpm screens --grep <name>` still finds it. The 11 built `ROUTES` rows were axe-only (no PNG); in
  `routes.spec.ts` they are `route-<slug>-<locale>` (the lead's scope: no clash with an area state); the placeholders
  keep `<slug>-placeholder-<locale>`. Which one a row gets follows `"headingKey" in route`, as `screens.spec.ts` had it.
- **D2 — "each state test" in the 5 existing specs** (welcome, session, live-room, wait-room, live-demo) means the state
  loops folded into them (A1 → welcome, sign-in errors → session, `LIVE_STATES` → live-room, `WAIT_STATES` →
  wait-room, the room's demo panel → live-demo). Their behaviour tests stay as they are (the spec's Out: no V1 test
  migrated beyond `checkScreen()`). Each of those files imports `test`/`expect` from `./fixtures` (the auto fixture
  only listens, so the behaviour tests are unchanged).
- **D3 — areas.** home (A2 states + the Home demo panel, F06h), detail (Detail + join, F27 keeps the name), topup,
  result, claim, settings (Settings + My limits), fairness (How it works + Fairness), routes, plus the 5 above.
- **D4 — F20b D1, the Home load race.** `e2e/home.ts` gets one `homeSettled(page, locale)`: the balance chip (its
  accessible name `home.balanceChip`) visible and every photo in the viewport loaded. `reachHomeState` ends in it
  (replacing its photo wait: the same race exists for the chip in every Home state, the wallet is never held), and a
  new `reachHomeDemo(page, locale, state)` (the demo tab's states, moved from `screens.spec.ts`) waits for the live
  list's card and the winners strip first, so the photo check never runs over an empty list.
- **D5 — `result-celebration` in am** (the planner's call, the PM's brief): it runs in both locales. `reachResultState`
  asks the page whether it runs with reduced motion; under reduce it asserts no `[data-confetti]` once D1's outcome
  and photo are shown (Confetti renders in the same render as the outcome, `result-screen.tsx:255`, so the absence
  isn't read too early); with motion on it holds the confetti mid-fall as today. AC1's count stays equal.
- **D6 — `claim-we-call`'s `ownPhone`** is `OWN_PHONE` from the mock fixtures (the claim's `contactPhone`), passed in
  that one test only (E2 = DETAILS_CONFIRMED, F09 plan D1; design-spec §4 rule 9). Every other claim state, `edit`
  and `invalid-state` included, still fails on any full number.
- **D7 — what `checkScreen()` already proves** (so the old expects aren't repeated): `<html lang>` = locale and axe.
  The h1 text asserts of the route and sign-in tests stay (they prove the state was reached).
- **D8 — V1 exemptions.** F20c's sweep covered the 364; the 22 built-route first paints were never swept. A row a
  rule needs goes into `e2e/v1-exempt.ts` with its reason, its pin in `check-screen.spec.ts` and report.md (AC3).
  Found in Phase 2: the 22 first paints pass; the mock build's collapsed demo tab (`lib/live-demo/panel.tsx`, on Home
  and in the room) is 16 × 64, the owner's call for dev tooling (F06h plan G3), so it gets a `target` row. It carries
  no V1 utility class (inline styles), so the pin's "a V1 utility" check also accepts a selector under the panel's own
  `[data-drop-demo]` root, which only mock builds render (`scripts/api-mode.mjs` fails a live build with its marker).
- **D9 — stale pointers outside `owns`** (left, follow-ups): `playwright.config.ts:42`'s comment (F20a's file),
  `.claude/agents/design-match.md:32`, `.claude/skills/task/SKILL.md:161`, `.claude/skills/frontend-patterns/SKILL.md:275`
  (`.claude/` asks first). The helpers' header comments that name the two deleted files are fixed here (owned).

## Design
No contract operation, query, MSW handler, route, screen, money, idempotency key or i18n key: e2e only.
Each area spec is the same shape:
```ts
for (const locale of LOCALES) {
  test.describe(`<area> in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of <AREA>_STATES) {
      test(`<area>-${state}-${locale}`, async ({ page }, testInfo) => {
        await reach<Area>State(page, locale, state);
        await checkScreen(page, testInfo, { name: `<area>-${state}`, locale });
      });
    }
  });
}
```
`test` comes from `./fixtures`; messages only through `e2e/routes.ts`'s exports (`MESSAGES`, `ROUTES`, `urlFor`,
`titleFor`, `slugFor`, `userFor`, `presetLocale`), never `needsId` (F21c renames it). `animations: "allow"` only for
`result-celebration` (as today).

## Screens and states
Every state is the existing reach helper's; nothing on screen changes. Per locale (× 2 = PNGs):
| Spec | States (helper) | Names | Before → after |
|---|---|---|---|
| routes | 14 `ROUTES` rows | `<slug>-placeholder` (3), `route-<slug>` (11) | 3 shots + 14 axe → 14 |
| session | 2 sign-in errors | `session-{offline,error}` | 2 → 2 |
| welcome | 5 `A1_STATES` | `welcome-*` | 5 → 5 |
| home | 12 `HOME_STATES` + 2 demo | `home-*`, `home-demo-{collapsed,open}` | 14 → 14 |
| detail | 14 `DETAIL_STATES` + 17 `JOIN_STATES` | `detail-*`, `join-*` | 31 → 31 |
| live-room | 34 `LIVE_STATES` | `live-*` | 34 → 34 |
| live-demo | 2 | `live-demo-{collapsed,open}` | 2 → 2 |
| wait-room | 14 `WAIT_STATES` | `wait-*` | 14 → 14 |
| topup | 13 `TOPUP_STATES` | `topup-*` | 13 → 13 |
| result | 14 `RESULT_STATES` | `result-*` | 14 → 14 |
| claim | 15 `CLAIM_STATES` | `claim-*` | 15 → 15 |
| settings | 5 `SETTINGS_STATES` + 14 `LIMITS_STATES` | `settings-*`, `limits-*` | 19 → 19 |
| fairness | 2 `HOW_STATES` + 14 `FAIRNESS_STATES` | `how-*`, `fairness-*` | 16 → 16 |
Total 193 per locale, 386 `checkScreen()` calls (364 PNGs before, the 22 built-route ones new).

## Files
- `e2e/{routes,home,detail,topup,result,claim,settings,fairness}.spec.ts` (new): the area loops.
- `e2e/{welcome,session,live-room,wait-room,live-demo}.spec.ts`: their state loop added; import from `./fixtures`.
- `e2e/a11y.spec.ts`, `e2e/screens.spec.ts`: deleted.
- `e2e/home.ts`: `homeSettled`, `HOME_DEMO_STATES`/`reachHomeDemo` (D4); header comment.
- `e2e/result.ts`: celebration under reduce (D5); header comment.
- `e2e/{detail,topup,claim,settings,fairness,welcome,live-room,wait-room}.ts`: header comments.
- `e2e/v1-exempt.ts`: the demo tab's `target` row (D8).
- `e2e/check-screen.spec.ts`: the pin lists the row, and its V1 check accepts a `target` row on `[data-drop-demo] > …`;
  one self-test for the row (review Q2/A1). Both are outside "rows only" (D8; the reviewers asked for them).
- `e2e/live-room.ts` (review Q4): `DEMO_PILL`, `DEMO_PANEL_STATES`, `openDemoPanel` for the two demo-panel specs.
- `docs/tasks/F20e/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | Test / command | How it proves it |
|---|---|---|
| 1 | every area spec's state tests; `playwright test --list --project=static` before and after, by area | 386 `checkScreen()` tests (the table above), each writes its PNG; `ls e2e/screenshots | wc -l` |
| 2 | `home.spec.ts` › `home-demo-collapsed-{en,am}` with `--repeat-each=3` | 6/6 pass; proven by holding `/wallet` (the wait then times out) |
| 3 | report.md › V1 exemptions | each row added, its screen and reason (or "none") |
| 4 | `pnpm verify` under the plan §2 lock, `main` merged in | the summary and size-limit before/after in report.md |

## Risks
- **Privacy (rule 9):** `ownPhone` in one test only (D6); a wider pass would hide a leak.
- **Accessibility coverage:** a state dropped in the move loses axe and every rule; the before/after count by area
  (AC1) catches it.
- **Flakes:** the built-route first paints were never checked by the motion and target rules; Home's first paint races
  its lists (a skeleton). A rule that fails there is a finding, fixed in the test's wait or a V1 row, never by loosening
  a rule. Two lanes at once slowed the fake-live tests before (F20a): the final run is under the lock.
- Money, live/clock, bundle: untouched (e2e only; size-limit unchanged).

## Out of scope
The moved story checks, the e2e typecheck, the `LOCAL_LIVE_*` ban, `checkScreen()`'s next edit (F20f); axe's
best-practice rules (the owner's); the live room's not-found link (F23/F28); `playwright.config.ts`, root scripts,
`.claude/`; F21d's `e2e/messages.spec.ts`; any screen, copy or token change; the board files.

## Sub-tasks
None: M (~1.5–2 h, the lead's scope). If it runs long, the lead's split: part A moves home, detail, topup and routes out
of both files and deletes neither; part B moves the rest and deletes both.
