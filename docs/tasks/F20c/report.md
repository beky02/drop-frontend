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
  - `e2e/check-screen.spec.ts`: 35 self-tests on `page.setContent` pages, each rule shown red on a break.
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
| self-test | PASS, 35/35 (6 s) | `playwright test --project=static e2e/check-screen.spec.ts` |
| new files typecheck and lint | PASS (strict, DOM + node; the e2e typecheck itself is F20f's) | `tsc -p <scratch tsconfig>` over the four files; `eslint` on them |
| `pnpm check` on the branch | PASS (36 s) | `pnpm check` on 3976f6f's tree |
| build and size | PASS: every route under 290 kB; largest `/drop/live` 281.21 kB, the figure F21a recorded on main; no app code changed, so size is unchanged by construction | `pnpm build && pnpm size` |
| final verify | (below) | `pnpm verify` under the plan §2 lock |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `e2e/check-screen.spec.ts`, 35/35: one page per rule, each asserting its rule's line is the only one (`only()`); a clean page passes in en and am and writes its PNG; each phone form fails and passes only as `ownPhone`; a mask, a hash, a 10-digit run inside an alphanumeric string, `DR-4P7ZK`, `DR-0911234142` and the copy's example pass; a running animation fails only under reduce and passes inside `[data-essential-motion]`; content inside a horizontal scroller passes. Every rule shown red on a break (Tests proven). |
| 2 | PASS | `V1_EXEMPT is pinned` (exact entries; each reason names V1 and the task that removes it); `V1: a heading in a listed V1 utility passes…` (Title 18/24 and Display 26/34 pass in their utility; a bare 18/24 fails; inside `.text-title`, 26/34, 20/24 and 18/26 fail); `V1: the live room's not-found link…` (passes; the same link to `/wallet` fails). Entries and reasons are in the V1 exemptions table below. |
| 3 | (final verify) | below |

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
