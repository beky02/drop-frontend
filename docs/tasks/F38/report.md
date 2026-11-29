# F38 — report

## Review brief
- **Moved checks:** every story's state now lives in its component's own test, in a closing
  `describe("<Component>'s states (were stories, F38)")` built with `itRendersEachState` (`packages/ui/src/test/
  states.tsx`, new): each state renders in am and en, shows some text (unless it shows none by design), no `TODO(am)`,
  and passes its old `STATE` check verbatim. 119 states in 29 test files (`product-row/ProductRow.test.tsx` new); all
  99 `STATE` checks; the old `NO_TEXT` ones keep `noText`. `DesignSystem/Tokens › Board` goes (no component; plan).
- **Storybook out:** the 32 stories, `stories.test.tsx`, `.storybook/`; the `storybook`/`build-storybook` scripts and
  `storybook`, `@storybook/react-vite`, `vite`, `@tailwindcss/vite`, `@fontsource-variable/inter` (lockfile −1,067
  lines, 106 packages); tsconfig's `.storybook`, the eslint ignore and default-export exception, the ignore files, CI's
  telemetry line, the esbuild comment, `styles.css`'s header and `@source not "*.stories.tsx"`; README, KICKOFF,
  `packages/ui/README.md` (its "States and checks" section rewritten); one comment in `e2e/check-screen.ts` (AC 1).
- **Risk:** a check that weakens in the move (args not copied, a fake clock lost): names kept, checks verbatim, one
  break per component (below), a script cross-check (every story and every `STATE` key has its case with a `check`).
- **Decisions:** D1 — all 32 titles move, the 19 no app imports too (they stay tested until F36 deletes them); the V1
  practice variants stay (F36). No screen, app code or copy changes.

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (@drop/ui 66 files; miniapp 113; golden 183) |
| `pnpm build` | PASS |
| `pnpm size` | PASS, unchanged: `/` 282.37 kB, `/drop/live` 284.18, `/practice/live` 275.33, `/story` 264.93 |
| AC 1: `rg -il --hidden storybook` (outside docs/, .claude/, .git/, CLAUDE.md, node_modules) | nothing |
| AC 1: `pnpm why storybook` | empty |
| AC 3: `du -sh node_modules` | 772M before → 735M after (`pnpm install` then `pnpm prune`) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | the two outputs above (empty) |
| 2 | MET | the coverage table below; one break per component (Tests proven) |
| 3 | MET | `node_modules` 772M → 735M; the final `pnpm verify` below |

## Self-review
- Server, money, clock, idempotency, static export, privacy: not touched (no app code; tests only render components).
- New values: `itRendersEachState` is the one new helper; every states block calls it; names match the old stories.
- Async tests: the moved cases are synchronous renders; the time-dependent ones read the clock at mount, as before.
- Boundaries: tests import only their own component and `../test/*`; no new dependency (five removed).
- Copy: none added; no `TODO(am)` in text or in `aria-label`/`alt`/`title` (the helper checks both).
- Docs: plan's Files and the AC table match the diff; the two files outside the first `owns` are in the spec's.

## Coverage (AC 2): every old check → the test that proves it now
Each row's tests are `"<State> renders in am"` and `"… in en"` in the named file's states block; "STATE" = the old
check, verbatim.
| old story (`DesignSystem/…`) | test file | STATE |
|---|---|---|
| ActionBar › Join | action-bar/ActionBar.test.tsx | yes |
| Banner › Phase · Reconnecting · Practice | banner/Banner.test.tsx | Phase |
| BidButton › Ready · Back · Sending · Leading · Topup · TopupPaused · AllUsed · Daily · Monthly · Off · Syncing · Paused · Ended · Practice | bid-button/BidButton.test.tsx | all 14 |
| BottomNav › Drops · Wallet · Settings | bottom-nav/BottomNav.test.tsx | all 3 |
| Button › Primary · Busy · Dark · Secondary · Text · Disabled | button/Button.test.tsx | Busy, Secondary, Disabled |
| Checkbox › Unchecked · Checked · Disabled | checkbox/Checkbox.test.tsx | all 3 |
| Chip › Balance · Tag · Amounts | chip/Chip.test.tsx | Amounts |
| ClockCapsule › Live · Phases · Final · Offline · Paused · PausedNoTime · Ended | clock-capsule/ClockCapsule.test.tsx | all 7 |
| Confetti › Celebrate (noText) | confetti/Confetti.test.tsx | yes |
| DropCard › Join · JoinFree · Enter · Joined · Busy · Result · Details · AsLink | drop-card/DropCard.test.tsx | all 8 |
| FeeTable › Priced · Free | fee-table/FeeTable.test.tsx | both |
| FeedRow › Feed · Bots | feed-row/FeedRow.test.tsx | both |
| LeaderRow › Other · You | feed-row/FeedRow.test.tsx | both |
| LedgerRow › History | ledger-row/LedgerRow.test.tsx | yes |
| LimitBar › Daily · Near · AtLimit · Pending | limit-bar/LimitBar.test.tsx | none existed (render checks) |
| PhaseBadge › All | phase/Phase.test.tsx | yes |
| PhaseBar › WarmUp · Heating · Hot · Final · Offline (noText) | phase/Phase.test.tsx | all 5 |
| ProductPhoto › WithTag | product-photo/ProductPhoto.test.tsx | yes |
| ProductRow › Live | product-row/ProductRow.test.tsx (new) | yes |
| SettingsRow › List | settings-row/SettingsRow.test.tsx | none existed |
| Sheet › Summary · Busy | sheet/Sheet.test.tsx | both |
| SpendBar › Start · Midway · Maxed · NearLimit · AtLimit | spend-bar/SpendBar.test.tsx | all 5 |
| StartCountdown › Counting · Days · Starting · NoOffset | start-countdown/StartCountdown.test.tsx | all 4 |
| States › G1Loading (noText) · G1Slow · G2Empty · G2AlertsOn · G3Offline · G4PaymentFailed · G4Retrying · G4NoRetry · G5JoinClosed · G6OnBreak · G6OnBreakDays · G6OnBreakDate · G6Excluded · G6ExcludedNoEnd · G7Unreachable | states/States.test.tsx | 12 (G6OnBreakDate, G6Excluded, G6ExcludedNoEnd had none) |
| StatusLine › NotYet · Practice · Leading · Outbid · Topup · AllUsed · Daily · Monthly · Paused · Ended · Offline | status-line/StatusLine.test.tsx | Leading, Outbid, Topup, Daily, Monthly, Offline |
| Stepper › First · Middle · Done | stepper/Stepper.test.tsx | all 3 |
| Switch › Off · On · Saving | switch/Switch.test.tsx | all 3 |
| Tabs › Live · Results | tabs/Tabs.test.tsx | both |
| Toast › Info · Success | toast/Toast.test.tsx | both |
| ToggleGroup › LanguageSwitch · Disabled | toggle-group/ToggleGroup.test.tsx | both |
| WinnerRow › Recent | winner-row/WinnerRow.test.tsx | yes |
| Tokens › Board | — (no component: a visual board; `tokens.test.ts` and `contrast.test.ts` check every token's value and contrast) | — |

Script cross-check before the stories went: 120 stories in `COVERAGE` (119 + Tokens), 99 `STATE` keys; every story has
its case and every `STATE` key a case with a `check`; no component source changed (`git diff` over `packages/ui/src`
outside `*.test.tsx`: empty). With the stories still there, `packages/ui`'s whole suite passed: 67 files, 1,023 tests.

## Tests proven (one break per component, in its source, restored after)
| component | break | ported tests that failed |
|---|---|---|
| ActionBar | the button's price (ETB 10 → 20) | Join am/en |
| Banner | `role="alert"` removed | Phase am/en |
| BidButton | `aria-busy` always undefined | Sending, Syncing am/en |
| BottomNav | `aria-current` removed | Drops, Wallet, Settings am/en |
| Button | `aria-busy` removed | Busy am/en |
| Checkbox | `aria-disabled` removed | Disabled am/en |
| Chip | `aria-pressed` removed | Amounts am/en |
| ClockCapsule | the pulse on `live` instead of `final` | Final am/en |
| Confetti | the layer's `aria-hidden` removed | Celebrate am/en |
| DropCard | `data-live-dot` removed | Enter am/en |
| FeeTable | `data-last-total` removed | Priced, Free am/en |
| FeedRow / LeaderRow | `data-you` off / always on | Feed am/en / Other am/en |
| LedgerRow | a credit without its plus sign | History am/en |
| LimitBar | the used line as a hard-coded "TODO(am)" | Daily, Near, AtLimit, Pending am/en |
| PhaseBar / PhaseBadge | "past" as `i <= current` / the reset ×100 | WarmUp–Final am/en / All am/en |
| ProductPhoto | no image | WithTag am/en |
| ProductRow | `referrerPolicy` removed | Live am/en |
| SettingsRow | the label and description removed | List am/en |
| Sheet | the primary button not busy | Busy am/en |
| SpendBar | the fill always `bg-indigo` | Maxed am/en |
| StartCountdown | `data-days` → `data-day` | Days am/en |
| States | the loading list's `aria-busy` removed | G1Loading am/en |
| StatusLine | leading `text-leading` → `text-indigo` | Leading am/en |
| Stepper | `aria-current` removed | First, Middle am/en |
| Switch | `aria-busy` removed | Saving am/en |
| Tabs | `aria-selected` removed | Live, Results am/en |
| Toast | the slot's `role="status"` removed | Info, Success am/en |
| ToggleGroup | `aria-disabled` removed | Disabled am/en |
| WinnerRow | the handle and product swapped | Recent am/en |

## Notes on the port
- Storybook-only settings: `parameters.bare` only dropped the preview's padding, which the old test never applied;
  BottomNav's meta (its page wrapper, hrefs and link) is reproduced in a local `NavPage`. The G6 stories fix "now" at
  mount, as before; the time-dependent ones run on the real clock, as the old test did.
- The F20b-renamed stories get their first render since the rename here (BACKLOG, F20b Gaps).

## Review findings (panel of three, 29 Nov: spec PASS, quality PASS, a11y-i18n PASS; fixes proven, not re-reviewed)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| A1 / Q2 | a11y-i18n, quality | MINOR | `src/test/setup.ts` still said Chromium checks run in the long-gone `e2e/stories.spec.ts` | fixed: points at `e2e/detail.spec.ts`, `share.spec.ts` and `checkScreen()` |
| A2 | a11y-i18n | MINOR | the `TODO(am)` guard read text only, not `aria-label`/`alt`/`title` | fixed: the helper checks those too; proven by a `TODO(am)` aria-label on PhaseBar (its 10 renders red) |
| Q1 | quality | MINOR | `noText: true` without a `check` type-checked (the old meta-rule lost) | fixed: `StateCase` is a union; a `noText` case without `check` fails `tsc` (proven); `StateCase`/`STATE_LOCALES` unexported |
| Q5 | quality | MINOR | PhaseBadge › All's check keys on the test wrapper's `rounded-card` | commented at the check (it stays verbatim) |
| S2 | spec | MINOR | `packages/config/README.md` still named the stories' default-export exception | fixed (one line; outside the first `owns`, a doc of the exception this task removed) |
| S1 / S4 / S5 | spec | MINOR | AC 3 marked met before the verify; no self-review; Tokens › Board not under Deviations | fixed in this report |
| S3 | spec | MINOR | KICKOFF's versions line still names `@tailwindcss/vite` | rejected: a dated record ("checked 19 Nov 2026") of what F01 installed |
| A3 | a11y-i18n | MINOR | nothing catches a deleted states case now (the old file's three meta-tests went) | follow-up (a per-component list guard, after F36 shrinks the set) |
| Q3 | quality | MINOR | the time-dependent states read the wall clock (loose regexes) | follow-up: fake timers in those blocks, exact digits (the brief was "verbatim") |
| Q4 | quality | MINOR | some moved checks repeat stronger behaviour tests in the same file | follow-up with F36's pass |
| Q6 | quality | MINOR | the blocks' titles name their origin ("were stories, F38") | follow-up with F36's pass |
| S6 | spec | MINOR | README's F38 row reads `in_progress` | the PM's board |

Notes: `packages/ui/src/v1-files.txt` still lists the deleted stories files and lacks the new `ProductRow.test.tsx`
(F36 deletes the list); axe, 48 px and Amharic in Chromium for the 19 V1 components no app imports stopped with F20a
(not F38's); the lockfile marks `esbuild` optional (pnpm's own, via vite@8.3.8; `allowBuilds` still approves it).

## Deviations
- `DesignSystem/Tokens › Board` has no moved render test (the spec asks one per `COVERAGE` render): it's a visual board
  of the tokens, no component; `tokens.test.ts` and `contrast.test.ts` check every value and contrast (the plan).

## Contract requests
None.

## Follow-ups
- F36 removes the 19 V1 components no app imports with their tests (the moved states included), and the V1 practice
  variants with `live.practiceBanner`/`practiceStatus`.
- F21d's `owns` row in BACKLOG names `stories.test.tsx` and `.storybook/preview.tsx`, both gone (the PM's board).

## Final verify (under the lock, 29 Nov, HEAD 510acab; main d6624de, unchanged since the branch)
`pnpm verify`: PASS (exit 0), first run — e2e 31 passed (5.6s); 874 passed (4.4m); 2 passed (8.1s). Size
unchanged (dev-only deps removed).
