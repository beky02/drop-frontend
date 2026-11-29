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
| 3 | MET (lean gate; the final verify below) | `node_modules` 772M → 735M |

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

## Follow-ups
- F36 removes the 19 V1 components no app imports with their tests (the moved states included), and the V1 practice
  variants with `live.practiceBanner`/`practiceStatus`.
- F21d's `owns` row in BACKLOG names `stories.test.tsx` and `.storybook/preview.tsx`, both gone (the PM's board).
