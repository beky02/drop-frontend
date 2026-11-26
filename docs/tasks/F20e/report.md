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
- **Not done:** the story checks, e2e typecheck, `checkScreen()`'s next edit (F20f); `playwright.config.ts` and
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
(filled at the end)

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | Before: main's `screens.spec.ts` names (364) + `a11y.spec.ts`'s 11 built routes × 2 (22) = 386. After: `playwright test --list --project=static` has 386 of those names, none missing (script: the state arrays + `--list`). By spec: routes 28, session 4, welcome 10, home 28, detail 62, live-room 68, live-demo 4, wait-room 28, topup 26, result 28, claim 30, settings 38, fairness 32. All pass (run 1: 270 tests, run 2: 211, see Automated gate); each writes `e2e/screenshots/<name>-<locale>.png` (count below). |
| 2 | PASS | `playwright test e2e/home.spec.ts --grep home-demo-collapsed --repeat-each=3 --retries=0` → 6 passed; `home-demo-collapsed-en.png` shows the ETB 85 chip, the Galaxy A17 placeholder and both winners' thumbnails. |
| 3 | PASS | V1 exemptions below: one row. |
| 4 | (pending) | the final `pnpm verify` under the lock |

## V1 exemptions added (AC3)
| Rule | Selector | Screen that needs it | Why |
|---|---|---|---|
| target | `[data-drop-demo] > button[aria-label="Live room demo (mock mode)"]` | `home-demo-collapsed`, `live-demo-collapsed` (en, am) | The mock build's demo tab is 16 × 64 in the side gutter, narrower than 48 px by the owner's call for dev tooling (F06h plan G3); a live build can't contain the panel (`scripts/api-mode.mjs` fails on `DEMO_MARKER`). F23 or F28 rebuilds the panel. The pin's V1 check accepts `^[data-drop-demo] ` besides a V1 utility (inline styles, no V1 class). |

The 22 built-route first views (never swept by F20c) pass every rule as they are.

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| `home-demo-collapsed-en` (D1's chip wait) | `/wallet` held for good (`holdRequests`) | fails: `getByRole('button', { name: 'Balance ' })` not visible |
| `claim-we-call-en` (`ownPhone` is what lets E2 pass) | `ownPhone` not passed | fails: `full phone number: "+251 912 345 142"` |
| `result-celebration` (no confetti under reduce) | the reduced branch forced in en (motion on) | first version (`toHaveCount(0)`, retrying) **stayed green**: it waited for the pieces to land. Rewritten to one `count()`: fails 3/3, `Expected: 0, Received: 1`; restored, en + am pass 3× each |
| `home-demo-collapsed-{en,am}` (the V1 row) | run before the row existed | fails: `touch target under 48 × 48: <button … aria-label="Live room demo (mock mode)" … is 16×64` |

## Screens
No screen changes. Every state's PNG comes from `checkScreen()`; names are unchanged but for the 22 new
`route-<slug>-<locale>.png`. Differences from main's PNGs are expected only where the old test shot without
`animations: "disabled"` (placeholders, session, welcome, home) or am now runs with reduced motion.

## Review findings
(after the panel)

## Gaps
- The en states run with motion on, as before; `checkScreen()`'s motion rule only reads am.

## What changed
(at the end)

## Deviations from the design
None: no screen changed.

## Contract requests
None.

## Follow-ups
- `playwright.config.ts:42`'s comment names `screens.spec.ts` (F20a's file; out of `owns`).
- `.claude/agents/design-match.md:32`, `.claude/skills/task/SKILL.md:161`, `.claude/skills/frontend-patterns/SKILL.md:275`
  name `e2e/screens.spec.ts` (`.claude/` asks first).
- F20f's e2e typecheck will meet `e2e/fake-live-server.ts:206` (TS2367, a `"pong"` comparison with no overlap), found by
  a throwaway `tsc` over the 13 area specs (they type-check clean).
- `eslint e2e/` (not in the gate) reports `react-hooks/rules-of-hooks` on `useLiveScope` in 5 places (an e2e helper
  named like a hook): for F20f's e2e lint/typecheck.
