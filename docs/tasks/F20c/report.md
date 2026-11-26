# F20c — report

## Review brief
- **What changed (e2e only, no app code):**
  - `e2e/check-screen.ts`: `checkScreen(page, testInfo, { name, locale, ownPhone?, animations?, dir? })`.
    - In-page rules: touch targets, width, Amharic size and line-height, motion under reduce, and the text rules
      (TODO(am), raw key, phone).
    - Then the viewport, which is checked first and fails alone, the am-runs-with-reduce setup, axe, and the fixture's
      log. One `Error` lists every problem, one line each, with the rule's name first.
    - A pass writes the PNG; a failure attaches it to the test instead.
  - `e2e/fixtures.ts`: the auto fixture (console errors, page errors, `MISSING_MESSAGE`, from page creation), `screenLogOf`
    and `screenUse(locale)`.
    - The mock API's 4xx/5xx answers and this checkout's fake-live refusals are states the test chose.
  - `e2e/v1-exempt.ts`: the pinned V1 list (3 entries).
  - `e2e/check-screen.spec.ts`: 46 self-tests on `page.setContent` pages, each rule shown red on a break.
- **Docs:**
  - F20e and F20f specs, new, from the owner's split.
  - F20 parent's split table, F23's `depends_on` → `[F22, F20f]`, F21c → F20e.
- **Where the risk is:**
  - The rule definitions (plan D3–D7: what "visible", "Amharic text", "motion" and "a full number" mean). A rule too
    loose lets V2 ship below the bar; one too strict drowns F20e.
  - The console filter in `fixtures.ts`, which could hide a real error.
  - The V1 matching (`closest` plus the computed pair).
- **The owner's decisions (given up front):** the split; V1 exempt through a pinned list; one final verify at a time.
- **Not done here:**
  - F20e: area specs, `routes.spec.ts`, D1's home race, `ownPhone` on the claim's "we call" state, D1's confetti
    under reduce.
  - F20f: the moved story checks, the e2e typecheck, the `LOCAL_LIVE_*` ban.

## Automated gate
| Check | Result | Command |
|---|---|---|
| main before branching | PASS (39 s) | `pnpm check` on 2accc23 |
| self-test | PASS, 35/35 (6 s); after the review fixes 46/46 (7 s) | `playwright test --project=static e2e/check-screen.spec.ts` |
| new files typecheck and lint | PASS (strict, DOM + node; the e2e typecheck itself is F20f's) | `tsc -p <scratch tsconfig>` over the four files; `eslint` on them |
| `pnpm check` on the branch | PASS (36 s); again after the review fixes | `pnpm check` on 3976f6f's and 2f724a5's trees |
| build and size | PASS: every route under 290 kB; largest `/drop/live` 281.21 kB, the figure F21a recorded on main; no app code changed, so size is unchanged by construction | `pnpm build && pnpm size` |
| **final verify** on dca32c3 (main 45719ff, F21b, merged in) | **PASS, 255 s**, none flaky: check (30/30 tasks, root 179 tests), live build, size, live 14, mock build, static 847 (main's 801 + the 46 self-tests), dev 2. Size equals main's after F21b: every route as F21b's report has it, largest `/drop/live` 283.25 kB; F20c changes no app or package code (`git diff main -- apps packages` is empty) | `pnpm verify` under the plan §2 lock (taken 14:09:09, removed at the end) |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/check-screen.spec.ts`, 35/35: one page per rule, each asserting its rule's line is the only one (`only()`); a clean page passes in en and am and writes its PNG; each phone form fails and passes only as `ownPhone`; a mask, a hash, a 10-digit run inside an alphanumeric string, `DR-4P7ZK`, `DR-0911234142` and the copy's example pass; a running animation fails only under reduce and passes inside `[data-essential-motion]`; content inside a horizontal scroller passes. Every rule shown red on a break (Tests proven). |
| 2 | PASS | `V1_EXEMPT is pinned` (exact entries; each reason names V1 and the task that removes it); `V1: a heading in a listed V1 utility passes…` (Title 18/24 and Display 26/34 pass in their utility; a bare 18/24 fails; inside `.text-title`, 26/34, 20/24 and 18/26 fail); `V1: the live room's not-found link…` (passes; the same link to `/wallet` fails). Entries and reasons are in the V1 exemptions table below. |
| 3 | PASS | the final `pnpm verify` above, under the lock; size-limit unchanged against main |

## Tests proven
Each break was applied to `e2e/check-screen.ts` or `e2e/fixtures.ts` by a script, the named test run alone, and the
file restored. All 40 turned their test red. In the first round three tests stayed green; each was fixed and its break
re-run red:
- `visually hidden Amharic…`: two checks both catch the fixture's label. The break that turns off the whole check is
  red.
- `V1: a heading…` stayed green with the size match dropped. Added the 20/24 and 18/26 cases inside `.text-title`;
  dropping the size match or the line-height match is now red.
- `visible TODO(am)…` stayed green reading `textContent`. Added a page with only hidden TODOs; the break is now red.

| What was broken | Test (grep) | Result |
|---|---|---|
| axe violations ignored | axe: a violation fails | red |
| target threshold 48 → 8 | touch target: a visible target | red |
| a checkbox measured without its label | touch target: a visible target | red |
| wide threshold +100 | width: an element wider than 360 | red |
| width read as 2000 (as innerWidth grows) | width: an element wider than 360 | red |
| the scroller exception dropped | content inside a horizontal scroller | red |
| scroll threshold +100 | width: a horizontal scroll fails | red |
| Amharic size 13 → 12 | Amharic under 13 px fails | red |
| Amharic line-height 1.5 → 1.2 | Amharic line-height under 1.5 fails | red |
| the Ethiopic test matching any text | Amharic line-height under 1.5 fails (digits, Latin) | red |
| visually hidden never recognised | visually hidden Amharic | red |
| V1 match without the size | V1: a heading in a listed V1 utility | red |
| V1 match without the line-height | V1: a heading in a listed V1 utility | red |
| the V1 Amharic exemption not applied | V1: a heading in a listed V1 utility | red |
| the V1 target exemption not applied | V1: the live room | red |
| motion check off | a running animation fails under reduced motion | red |
| motion check on with motion on | a running animation passes with motion on | red |
| `[data-essential-motion]` not skipped | data-essential-motion | red |
| colour fades counted | a colour fade passes | red |
| transitions never counted | a transform transition fails | red |
| am without reduce allowed | Amharic without reduced motion fails | red |
| TODO marker misspelt | visible TODO | red |
| TODO read from `textContent` (hidden too) | visible TODO | red |
| raw keys: no namespaces | raw key | red |
| raw keys: any dotted word | raw key | red |
| phone: the +251 form dropped | phone: "+251 911 234 142" fails | red |
| phone: the spaced local form dropped | phone: "0911 234 142" fails | red |
| phone: a hyphen not part of a run | a mask, a hash… (`DR-0911234142`) | red |
| phone: `ownPhone` ignored | the user's own number passes | red |
| phone: the copy's examples not allowed | a mask, a hash… (`0912 345 678`) | red |
| viewport not checked | viewport: a page that isn't 360 × 800 | red |
| the PNG not written | a clean page passes and writes its PNG | red |
| a failing page's PNG written anyway | a failing page attaches its PNG | red |
| console errors not recorded | console error: fails | red |
| page errors not recorded | page error: an uncaught exception | red |
| a missing message filed as a console error | missing message | red |
| every console error a chosen state | console: a mock API answer… | red |
| a fake-live refusal not a chosen state | console: a mock API answer… | red |
| the mock API's answers not chosen | console: a mock API answer… | red |
| an unknown page vouched for | a page not from e2e/fixtures.ts is refused | red |

## Review findings
Panel on 4232730: spec-verifier PASS, quality-reviewer FAIL (3 MAJOR), a11y-i18n FAIL (3 MAJOR); no BLOCKER. Fixes in
2f724a5. They were not re-reviewed (no BLOCKER); each one is proved by a test that was red on the code before the fix and is
green after it (below).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| Q1 | quality (A1 a11y-i18n too) | MAJOR | The width rule skipped everything inside a vertical scroller: CSS computes `overflow-x: auto` there too, so the Sheet (`<dialog class="overflow-y-auto">`) and the live room's body were never width-checked | Fixed: a horizontal scroller is one meant to scroll sideways (`overflow-x-auto`/`-scroll` class, inline `overflow-x` alone, `[data-scroll-x]`). Tests: `width: content inside a vertical scroller is still checked…`, `…inside an open Sheet…`, and the scroller test across all three forms |
| Q2 | quality | MAJOR | The console filter hid MSW's "no handler" (a `[MSW]` warning, then a 500 that passed as a chosen state); `net::ERR_*` from the mock origin passed too | Fixed: `[MSW]` warnings are console errors; from the mock origin only a 4xx/5xx status or `net::ERR_FAILED` (a NETWORK scenario's answer) passes. Tests: `console: MSW's warning…`, `console: from the mock API a network failure the test chose passes; one that escaped the mocks fails` |
| Q3 | quality | MAJOR | `251911234142` (telebirr's form, no plus) passed the phone rule | Fixed: `\+?251`. Tests: `phone: "251911234142" fails`, `phone: "251 911 234 142" fails` |
| A2 | a11y-i18n (Q6 quality too) | MAJOR | The copy rules read only `innerText`: a TODO(am), a raw key or a number in `aria-label`, `alt`, `title` or `placeholder` passed | Fixed: those attributes, `aria-description` and a button input's value are read too, outside `aria-hidden`/`inert`. Test: `copy: a screen reader's text counts too…` |
| A3 | a11y-i18n | MAJOR | A V2 heading using V1's `text-title` (18/24) would pass under the V1 exemption | Rejected: `packages/ui/src/tokens.test.ts` › "other files use no V1-only name" (in `pnpm check`) fails any file outside `v1-files.txt` that uses `text-title`, `text-display` or `text-body`, so these classes only reach a screen from V1 code. Pinned: `V1_EXEMPT is pinned` asserts every selector names one of them |
| Q4 | quality | MINOR | The first modal in DOM order was taken as the top one | Fixed: the modal whose own centre hits it. Test: `touch target: in the top modal it counts; behind it, or inside [inert], it doesn't` |
| Q5 | quality | MINOR | A raw key at the end of a sentence passed | Fixed (lookahead). Test: `raw key…` (`Error: common.nav.drops.`) |
| Q7 | quality | MINOR | The fake-live pass has no cap or reason check | Follow-up |
| Q8 | quality | MINOR | The motion rule looks once; the log was read before the screenshot | The log is read after the screenshot now; motion's limit documented in `inspect`'s comment; deterministic motion is a follow-up (with A7) |
| Q9 | quality | MINOR | `locale` never checked against the page | Fixed: new rule "page language" (`<html lang>`). Test: `page language: a page not in the test's locale fails` |
| Q10 | quality | MINOR | `e2e/screenshots` relative to the working directory | Fixed: `screenshotsDir(testInfo)` from the project's `testDir` |
| Q11 | quality | MINOR | `only()` put string details into a RegExp unescaped | Fixed: strings are literal, a RegExp is a pattern |
| Q12 | quality | MINOR | n × depth cost; per-axis max of input and label boxes; the pure-data pin opened a page; `animations: "allow"` untested | Fixed the first three (cache; one box must be 48 × 48, test `touch target: one box must be 48 × 48…`; `plain`). `animations` test: follow-up |
| A4 | a11y-i18n | MINOR | Amharic in `placeholder`, input values, a select's option and `::before`/`::after` isn't size-checked | Follow-up |
| A5 | a11y-i18n | MINOR | Target gaps: pseudo-element hit areas, select/textarea labels, per-axis max, missing roles | Fixed: labels for select and textarea (test in `touch target…checkbox…`), one box, roles and `[tabindex='0']` (test `touch target: a slider and a focusable tabindex=0 count`). A pseudo-element's hit area: follow-up for F24 (the 40 px bell, design-spec O40); stated in the rule's comment |
| A6 | a11y-i18n | MINOR | rAF, SMIL, video motion not seen | Follow-up; stated in the comment |
| A7 | a11y-i18n | MINOR | A short transition is caught or not by timing; Tailwind's default 150 ms isn't tied to `--m-fast` | Follow-up (with Q8; the token tie is F24's) |
| A8 | a11y-i18n | MINOR | `[data-essential-motion]` is unpinned; the comment cited design-spec §3 for it | Citation fixed (plan §5). Pinning its uses: follow-up (nothing uses it yet) |
| A9 | a11y-i18n | MINOR | axe runs WCAG tags only (no `aria-dialog-name`, `empty-heading`…) | Follow-up: the rule set is an a11y/owner call and may fail V1 screens |
| S1 | spec-verifier | MINOR | The stale pointers left for the PM weren't listed in report.md | Fixed: "Left for the PM" |
| S2 | spec-verifier | MINOR | No Screens, Contract requests, Findings or Gaps sections | Fixed |
| S3 | spec-verifier | MINOR | F20e may need `check-screen.ts` for a new V1 rule but didn't own it | Fixed in F20e's `owns` |
| S4 | spec-verifier | MINOR | The spec's Scope stated the rules more strictly than built | Fixed: one line per carve-out in Scope |
| S5 | spec-verifier | MINOR | `ownPhone` shown passing for one form only | Fixed: loops over every full form |

Notes: A10 (inline links held to 48 px: kept, CLAUDE.md rule 10 and design-spec §2.2), A11 (skipping visually hidden
text is right), A12 (opacity fades count as motion), A13 (the raw-key rule follows the namespace list), S6 (the split
covers the original spec), S7 (D1–D10 against rules 8–10).

### Fixes proven
The 13 new or strengthened tests ran first against the code before the fixes (3976f6f plus the new tests): **13 red**
(slider/tabindex, one box, top modal, Sheet width, the select label, vertical scroller, MSW warning, screen-reader copy,
raw key at a sentence end, `251…` × 2, the network failure that escaped, page language); the other 33 green. After the
fixes: **46/46 green**.

## Sweep (plan D3)
`checkScreen()` over every route-state today's `screens.spec.ts` reaches (351, en and am; a throwaway spec, deleted):
- the first rules: 312 pass;
- with D3's decisions: 349;
- after the width fix (below): 349 again.

The two left are `claim-we-call` en/am, which shows the user's own `+251 912 345 142`: F20e passes `ownPhone`.
Separately, `result-celebration` am times out in its reach helper, because D1's confetti never renders under reduced
motion: F20e's.

The width fix: the rule first measured against `window.innerWidth`. On a phone-emulated page, content wider than
the screen makes Chrome zoom out, so `innerWidth` grows to match and hides the overflow. The width self-tests found
this. `checkScreen()` now measures against the fixed 360.

## V1 exemptions (`e2e/v1-exempt.ts`)
| Rule | V1 element | Why | Goes with |
|---|---|---|---|
| Amharic line-height | `.text-display` at 26/34 | V1 Display keeps 26/34 in Amharic (styles.css); V2's H1 is 26/39 | F36 |
| Amharic line-height | `.text-title` at 18/24 | V1 Title keeps 18/24 in Amharic; V2's `text-v2-title` is 18/27 | F36 |
| Touch target | `a.text-body.font-bold.text-link.underline[href="/?tab=live"]` | The V1 live room's not-found link is 24 px tall (`features/live/live-room-screen.tsx:972`; its twin at :760 has `min-h-12`) | F23 or F28 (replaces it), else F36 |

## Screens
None: no screen changes. The self-test's PNGs go to each test's output folder, not `e2e/screenshots/`.

## Contract requests
None.

## Left for the PM (board files, or files another lane may touch)
- `docs/tasks/README.md`: rows for F20e and F20f; F20c's title (`:117`); F23's depends cell → "F22, F20f" (`:127`);
  the lane B order (`:30–31`).
- `docs/v2/plan.md`: `:30` F20c's row ("checkScreen() and its self-test", S) and new rows for F20e and F20f; `:33`
  F23 depends on "F22, F20f"; `:146` §5's heading "(F20b, F20c)" → "(F20b, F20f)", and the "(F20c)" in `:151–154` → F20f.
- `docs/tasks/F21/spec.md:22, 90, 102–105`: F20c → F20e (as F21c now says).
- One-word "F20c" → "F20f": `F24/spec.md:23`, `F26/spec.md:83, 116`, `F27/spec.md:93`, `F28/spec.md:73`,
  `F30/spec.md:107`, `F38/spec.md:54` (→ "F20a, F20e, F20f").
- `F24`'s `depends_on` should include F20f: it edits `e2e/home.spec.ts`, which F20e creates and F20f adds to.
- BACKLOG: the F21a row on V1's Amharic headings is done (`e2e/v1-exempt.ts`); the F20b D1 row → F20e; the F20a Q7
  row → F20f; F12's row keeps only its fake-server half.

## What changed
- `checkScreen()` (`e2e/check-screen.ts`): the end of every route-state test from F20e on. It checks axe, 48 × 48
  targets, width at 360, Amharic size and line-height, motion under reduce, console and page errors, missing messages,
  TODO(am), raw keys, full phone numbers and the page's language, and writes the PNG.
- `e2e/fixtures.ts`: the `test` every screen spec imports. It records the console from page creation and gives
  `screenUse(locale)`, so am runs with reduced motion.
- `e2e/v1-exempt.ts`: V1's pinned exemptions (3), deleted by F36.
- `e2e/check-screen.spec.ts`: 46 self-tests, each rule shown red on a break.
- Specs for F20e and F20f (the owner's split); F23 now depends on F20f, F21c waits for F20e, and the F20 parent's
  table is updated.

## Deviations from the design
None: no screen changes.

## Gaps
- `e2e/` isn't typechecked by `pnpm check` until F20f. The four new files were typechecked by hand (a scratch strict
  tsconfig, DOM and node) and linted with the root config.
- The sweep over today's 351 states was a throwaway spec, not committed: F20e makes it permanent.
- The motion rule sees what runs at the moment of the check (Q8, A7). rAF loops, SMIL and video aren't seen (A6).

## Follow-ups
- **F20e:** `claim-we-call` passes `ownPhone` (the user's own number); `result-celebration` in am (D1's confetti never
  renders under reduced motion).
- **F23 or F28:** the V1 live room's not-found link (`features/live/live-room-screen.tsx:972`) gets `min-h-12` like
  its twin at :760, and its `e2e/v1-exempt.ts` row goes.
- **F24:**
  - Tailwind's `--default-transition-duration` follows `--m-fast`, so `transition*` utilities without a duration
    stop under reduced motion (A7).
  - The 40 px bell's 48 px hit area: either the element's own box, or teach the target rule `::before`/`::after`
    (A5).
- **checkScreen() (a later e2e task):**
  - deterministic motion: a non-colour `transition-duration` or `animation-duration` above 0 under reduce, or await
    finite animations (Q8, A7);
  - rAF, SMIL and video motion (A6);
  - Amharic in `placeholder`, input values, a select's option and pseudo-elements (A4);
  - cap the fake-live refusals and check their reason (Q7);
  - pin the `[data-essential-motion]` uses like `V1_EXEMPT` once one exists (A8);
  - a test for `animations: "allow"` (Q12).
- **The owner or a11y:** whether axe should also run chosen best-practice rules (`aria-dialog-name`, `empty-heading`,
  `heading-order`, `landmark-unique`); they may fail V1 screens (A9).

## Merge of main (before the final verify)
`main` 45719ff (F21b) merged in as dca32c3. One conflict, in `docs/tasks/F21c/spec.md:27` (docs only): F21b changed
F21c's "Depends on" to F21d, and this task changed its wait from F20c to F20e, both on the same line. Resolved as the
union, keeping each side's words exactly: "F21d (lane A's order …); its final `pnpm verify` waits for F20e
(`e2e/routes.spec.ts` on F20c's `checkScreen()`, lane B)". The PM may want to check it.

After the merge the self-test still passes 46/46 with F21b's per-namespace `MESSAGES` (read from `e2e/routes.ts` as
before).
