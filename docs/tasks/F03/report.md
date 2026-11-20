# F03 — report (F03a on `task/F03-ui-kit`)

_In progress — Phase 2._

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `tokens.test.ts` › every design-spec §2 token is in tokens.css with its value | `--c-mint` set to `#22ddb1` → "expected '#22ddb1' to be '#22ddb0'" |
| `tokens.test.ts` › the theme has no colour but the tokens | removed `--color-*: initial` and mapped `--color-tag` to a raw hex → fails on the missing reset |
| `use-now.test.tsx` › subscribers share one interval and it stops with the last | started an interval per subscriber → "called 2 times"; never cleared → "clearInterval … 0 times" |
| `use-reduced-motion.test.tsx` › follows prefers-reduced-motion, including a change while mounted | stopped listening for `change` → "Unable to find … reduce" |
| `Button.test.tsx` › two taps before the caller turns busy charge once | removed the latch check → "called 2 times" |
| `Button.test.tsx` › busy: aria-busy, keeps focus, a second tap does nothing | let a busy button call `onClick` (latch only) → 2 calls; native `disabled` instead of `aria-disabled` → focus lost |
| `Button.test.tsx` › taps work again as soon as the server has answered | stopped releasing the latch when `busy` changes → second tap ignored |
| `Chip.test.tsx` › BalanceChip reads Balance ETB 85 from santim | formatted `balanceSantim / 100` → "ETB 0.85" |
| `Chip.test.tsx` › AmountChips: one pressed, amounts as ETB, a tap picks another | pressed every chip once a value is set → `aria-pressed` all true |
| `Switch.test.tsx` › saving keeps the current value, is busy and ignores taps | removed the busy guard → `onChange` called while saving |
| `Sheet.test.tsx` › it can't be dismissed while the primary is busy | Escape closes regardless of busy → `onClose` called |
| `Sheet.test.tsx` › Escape and the scrim close it | any tap on the dialog closes → a tap inside the sheet closed it |
| `Sheet.test.tsx` › follows `open` … gives focus back to the opener | removed the focus restore → **stayed green** (fireEvent never moved focus); rewrote it to focus the sheet's button first, then it failed as it should |
| `Sheet.test.tsx` › a browser close while busy … reopens it | removed the reopen → dialog stays closed |
| `Sheet.test.tsx` › opens with focus on its title, not on the paid action | written first; failed until the title is focused after `showModal()` |
| `Toast.test.tsx` › toasts render inside a polite live region that is always mounted | dropped `role`/`aria-live` from the slot → no `status` region |
| `Banner.test.tsx` › phase banner times out after 3 s, once, even if the parent re-renders | timer keyed on the callback → restarted, fired late |
| `Banner.test.tsx` › slides down, but not under reduced motion | always added the animation class → present under reduced motion |
| `stories.test.tsx` › every state in the coverage table has a story | renamed the Switch `Saving` story → "expected [Off, On, Pending] … Saving" |
| `e2e/stories.spec.ts` › no axe violations | toast body in `text-text-2` on the dark toast → `color-contrast` on both toasts, am + en |
| `e2e/stories.spec.ts` › touch targets are at least 48 × 48 px | balance chip button `min-h-10` → "is 103.7×40" |
| `e2e/stories.spec.ts` › Amharic text is at least 13 px … | free-bids chip at 12 px → `"2 ነፃ ቢድ" is 12px` |
| `e2e/stories.spec.ts` › Sheet keeps focus off the page … | `show()` instead of `showModal()` → Tab reached the page's button ("page") |
| `e2e/stories.spec.ts` › Amount chips keep each amount on one line at 360 px | written after the screenshots showed "ETB 500" wrapping; fails with the old `px-2` and no `nowrap` (2 lines) |

**Found while proving:** the axe run once flagged the phase banner mid-fade (contrast measured at partial opacity);
`openStory` now waits for finite animations before checking. 88/88 story checks then passed twice with no retries.
