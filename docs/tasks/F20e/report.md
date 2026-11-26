# F20e — report

## Review brief
- **What changed (e2e only, no app code):** `e2e/a11y.spec.ts` (axe) and `e2e/screens.spec.ts` (PNGs) are deleted;
  their 386 route-states run once each, ending in `checkScreen()` in en and am (am under `screenUse("am")`), from one
  spec per area: new `e2e/{routes,home,detail,topup,result,claim,settings,fairness}.spec.ts`, and a state loop at the
  end of the existing `e2e/{welcome,session,live-room,wait-room,live-demo}.spec.ts` (whose import moves to `./fixtures`;
  their behaviour tests are unchanged, plan D2).
- **Helpers:** `e2e/home.ts` — `homeSettled()` (balance chip + viewport photos) ends every Home state, and
  `reachHomeDemo()` moves the demo tab's states out of `screens.spec.ts` with that wait (F20b D1, plan D4).
  `e2e/result.ts` — under reduced motion `result-celebration` asserts no confetti with one count (D5). The other
  helpers' header comments now name their area spec.
- **Privacy:** `claim.spec.ts` passes `ownPhone: OWN_PHONE` in `claim-we-call` (E2) only (D6).
- **V1 exemptions:** one row, the mock build's 16 × 64 demo tab (`target`, the owner's F06h G3 call); its pin in
  `check-screen.spec.ts` lists it and accepts a `[data-drop-demo]` selector besides a V1 utility class (D8).
- **Names:** existing PNG names kept; the 11 built routes' first views are new, `route-<slug>-<locale>` (D1).
- **Risk:** a state lost in the move (counted below: 386 before = 386 after, none missing); `ownPhone` too wide.
- **Not done:** the story checks (now on the V2 screens: F24, F26, F27, F30), the e2e typecheck (F36), `checkScreen()`'s
  next edit (F20f superseded by the owner, 26 Nov; its backlog row needs a new home); `playwright.config.ts` and
  `.claude/` pointers to the deleted files (out of `owns`, follow-ups).

## Self-review
- Server is right, money, clock, idempotency, static export, boundaries: no app or package code changed (`git diff
  --stat main...HEAD -- apps packages` is empty).
- New values: `ownPhone` in one test (grep: only `claim.spec.ts`'s `we-call`); `OWN_PHONE` is the fixture claim's
  `contactPhone` (`packages/api/src/mocks/areas/awards/fixtures.ts:13`).
- Async tests: the chip wait runs after the state's own cards are asserted (`reachHomeState`'s branches, `reachHomeDemo`'s
  Enter link and winners heading), so the photo check never reads an empty list; the confetti count was the one test
  that asserted too late (a retrying `toHaveCount`), rewritten and proven.
- Privacy: every other claim state still fails on any full number; `edit`/`invalid-state` pass without `ownPhone`.
- Copy: none added. Screens: 386 PNGs written (`ls e2e/screenshots/*.png | wc -l`), 22 of them `route-*`.
- Docs: plan Files and AC table match the commits (the pin's regex is listed under Files, D8).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS | `pnpm check` (on main before the branch, and on 3c3de91) |
| build | PASS | `pnpm build` |
| size | PASS, unchanged vs main (before F21d): largest `/drop/live` 283.25 kB; `/` 269.36, `/wallet` 256.08 | `pnpm size` |
| area specs, no fake live | PASS 270/270 (49 s, `--retries=0`) | `playwright test --project=static e2e/{routes,home,detail,result,claim,settings,fairness,welcome,session}.spec.ts` |
| area specs, fake live + self-test | PASS 211/211 (2.5 min, `--retries=0`) | `… e2e/{live-room,wait-room,topup,live-demo,home,check-screen}.spec.ts` |
| flake check | PASS 342/342 (1.5 min) | `… e2e/{home,result,claim,routes}.spec.ts --repeat-each=3 --retries=0` |
| after review fixes | PASS 113/114 then 47/47 (the one red was the new self-test's fixture, fixed); home + demo states 96/96 `--repeat-each=3` | `… e2e/{home,live-demo,check-screen,routes}.spec.ts` |
| cross-check with F21d | PASS 524/524, no `MISSING_MESSAGE` (3.0 min, `--retries=0`) | a throwaway merge of `task/F21d-with-messages` (`d0506fb`) into this branch (`38206d8`), `pnpm build:mock`, `playwright test --project=static`; the branch then deleted |
| final `pnpm verify` | PASS in 221 s on `aa6e0ac` (`main` 5933872 merged in; F21d not on main yet, the PM's call), under the lock 16:14–16:18: e2e live 14, static 494, dev 2, none flaky; size-limit unchanged (largest `/drop/live` 283.25 kB, every route as on main) | `pnpm verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | Before: main's `screens.spec.ts` names (364) + `a11y.spec.ts`'s 11 built routes × 2 (22) = 386. After: `playwright test --list --project=static` has 386 of those names, none missing (script: the state arrays + `--list`). By spec: routes 28, session 4, welcome 10, home 28, detail 62, live-room 68, live-demo 4, wait-room 28, topup 26, result 28, claim 30, settings 38, fairness 32. All pass (run 1: 270 tests, run 2: 211, see Automated gate); each writes `e2e/screenshots/<name>-<locale>.png` (count below). |
| 2 | PASS | `playwright test e2e/home.spec.ts --grep home-demo-collapsed --repeat-each=3 --retries=0` → 6 passed; `home-demo-collapsed-en.png` shows the ETB 85 chip, the Galaxy A17 placeholder and both winners' thumbnails. |
| 3 | PASS | V1 exemptions below: one row. |
| 4 | PASS | `pnpm verify` green on `aa6e0ac` under the plan §2 lock (Automated gate); size-limit identical to main's figures (no app code changed). |

## V1 exemptions added (AC3)
| Rule | Selector | Screen that needs it | Why |
|---|---|---|---|
| target | `[data-drop-demo] > button[aria-label="Live room demo (mock mode)"]` | `home-demo-collapsed`, `live-demo-collapsed` (en, am) | The mock build's demo tab is 16 × 64 in the side gutter, narrower than 48 px by the owner's call for dev tooling (F06h plan G3); a live build can't contain the panel (`scripts/api-mode.mjs` fails on `DEMO_MARKER`). F23 or F28 rebuilds the panel. The pin's V1 check accepts a `target` row on `[data-drop-demo] > …` besides a V1 utility (inline styles, no V1 class); its self-test shows another label, or the same label outside the panel, still fails. |

The 22 built-route first views (never swept by F20c) pass every rule as they are.

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| `home-demo-collapsed-en` (D1's chip wait) | `/wallet` held for good (`holdRequests`) | fails: `getByRole('button', { name: 'Balance ' })` not visible |
| `claim-we-call-en` (`ownPhone` is what lets E2 pass) | `ownPhone` not passed | fails: `full phone number: "+251 912 345 142"` |
| `result-celebration` (no confetti under reduce) | the reduced branch forced in en (motion on) | first version (`toHaveCount(0)`, retrying) **stayed green**: it waited for the pieces to land. Rewritten to one `count()`: fails 3/3, `Expected: 0, Received: 1`; restored, en + am pass 3× each |
| `home-demo-collapsed-{en,am}` (the V1 row) | run before the row existed | fails: `touch target under 48 × 48: <button … aria-label="Live room demo (mock mode)" … is 16×64` |
| `V1: the mock demo tab passes the target rule; …` (Q2) | the demo row removed from `v1-exempt.ts` | fails: `touch target under 48 × 48: <button type="button" aria-label="Live room demo (mock mode)" … is 16×64`. Its first version **stayed green on every case**: the fixture page's `button{min-width:48px}` made the tab 48 wide; `min-width:0` added, then red as above, green restored (47/47) |
| `home-*` winners wait (Q1) | `empty` (no drops, no winners) added to `WITH_WINNERS` | `home-empty-en` fails: `getByRole('heading', { name: 'Recent winners' })` not attached; restored, home + demo states 96/96 with `--repeat-each=3` |

## Screens
No screen changes. Every state's PNG comes from `checkScreen()`; names are unchanged but for the 22 new
`route-<slug>-<locale>.png`. Differences from main's PNGs are expected only where the old test shot without
`animations: "disabled"` (placeholders, session, welcome, home) or am now runs with reduced motion.

## Review findings
Panel (on `22ff609`): spec-verifier PASS, quality-reviewer PASS, a11y-i18n PASS. No BLOCKER or MAJOR. Fixes in
`08830cb`, not re-reviewed (MINORs: no re-review), each proven below.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | Home's `live`, `upcoming`, `upcoming-joined`, `free`, `postponed` called the photo check before the winners strip (its own list) had rows | fixed in `08830cb`: every state with drops waits for the strip's heading first (`WITH_WINNERS`) |
| Q2 | quality (= a11y A2) | MINOR | the demo tab row had no self-test showing it is narrow | fixed in `08830cb`: `V1: the mock demo tab passes the target rule; another label, or the label outside the panel, fails` |
| A1 | a11y (= spec S2) | MINOR | the pin's V1 check accepted any `[data-drop-demo] ` selector, any rule | fixed in `08830cb`: only a `target` row on `[data-drop-demo] > …` (the panel's direct child) |
| Q3 | quality | MINOR | `route-<slug>` is checked at its h1, before data settles; its PNG can vary | fixed in `08830cb`: `routes.spec.ts`'s header says so (first view, not a reviewed state; the area spec settles it) |
| Q4 | quality | MINOR | the demo tab's name, its two looks and how it opens were written in two specs | fixed in `08830cb`: `DEMO_PILL`, `DEMO_PANEL_STATES`, `openDemoPanel` in `e2e/live-room.ts` |
| S1 | spec | MINOR | the Automated gate section was still "(filled at the end)" | fixed (this report) |
| A3 | a11y | MINOR (already in the code) | the demo panel is English-only with no `lang="en"` on its root inside am pages (WCAG 3.1.2) | follow-up: F23/F28 when they rebuild the panel (mock-only dev tooling) |

Notes: the verifier's AC4 is pending by design (the final verify); the stale pointers outside `owns` are follow-ups.

## Gaps
- The en states run with motion on, as before; `checkScreen()`'s motion rule only reads am.

## What changed
- `e2e/a11y.spec.ts` and `e2e/screens.spec.ts` are gone: their 386 route-states run once each, ending in `checkScreen()`
  in en and am (am with reduced motion), from one spec per area (8 new, 5 existing with a state loop).
- `e2e/routes.spec.ts` opens every `ROUTES` row through `e2e/routes.ts`'s exports, so F21c's rows join with no edit.
- Home settles before it is checked: chip, winners strip, photos (F20b D1); the demo panel's helpers in one place.
- `result-celebration` in am asserts no confetti; `claim-we-call` passes the user's own number (E2 only).
- One pinned V1 row (the mock demo tab, the owner's F06h call) with its own self-test.

## Deviations from the design
None: no screen changed.

## Contract requests
None.

## Follow-ups
- F23/F28: the demo panel's root gets `lang="en"` (English-only dev tooling inside am pages, WCAG 3.1.2; `F20e A3`).
- `playwright.config.ts:42`'s comment names `screens.spec.ts` (F20a's file; out of `owns`).
- `.claude/agents/design-match.md:32`, `.claude/skills/task/SKILL.md:161`, `.claude/skills/frontend-patterns/SKILL.md:275`
  name `e2e/screens.spec.ts` (`.claude/` asks first).
- F36's e2e typecheck (F20f's, superseded 26 Nov) will meet `e2e/fake-live-server.ts:206` (TS2367, a `"pong"` comparison with no overlap), found by
  a throwaway `tsc` over the 13 area specs (they type-check clean).
- `eslint e2e/` (not in the gate) reports `react-hooks/rules-of-hooks` on `useLiveScope` in 5 places (an e2e helper
  named like a hook): for F36's e2e typecheck, or an e2e lint config.
