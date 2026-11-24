# F10a — report

## Review brief
F10a = F2 Settings, F5 My limits and G6 (split from F10; plan gate 24 Nov 2026). Diff `git diff main...HEAD`, ~2,850 lines
(≈1,250 tests, ≈450 docs).
- **Settings (F2)** `apps/miniapp/src/features/settings/`: profile from `/me` (own `phoneMasked`), Play/App rows, two
  switches via `useSavePreference` (`PATCH /me/preferences`, new key per tap, busy until `/me` is re-read), language via
  the existing `useChangeLocale`.
- **My limits (F5)** `apps/miniapp/src/features/limits/`: `LimitBar` cards, `LimitSheet` (whole birr → santim, D5's
  notes, `PUT /me/limits`), `BreakSheet` (`POST /me/break`, 24h/7d/30d, 6m caution sheet), `useKeyedWrite` (one key per
  action, kept after an unknown outcome, re-read before closing), `LIMIT_MAX_SANTIM` checked against openapi.yaml.
- **G6** `packages/ui/src/states/States.tsx`: `serverOffsetMs: null` → end as a date in Addis (user's gate Q2);
  `excluded` → "Your account is paused" (gate Q3). Wired in `join-view.ts` + `detail-screen.tsx` (re-reads `/me` after
  `ON_BREAK`/`EXCLUDED`) and the live room's `RoomBreak`.
- **Mocks** `packages/api/src/mocks/handlers.ts`: limit maximums, raise ≤ pending keeps its time, a break never shortens.
- **Risk:** the limit sheet's rule display (D5) and key reuse; G6's date (no server clock: request 010 still open);
  privacy of the masked number. **User's decisions:** split, G6 as a date, the drafted copy (am drafted).
- **Not done:** F3/F4/F6 (F10b), F1 (F10c), Terms/Privacy links (009), a G6 countdown outside the live room.

## Self-review
- Server is right: switches and limit cards show `/me` only; every write stays busy until `/me` is re-read (proven by tests).
- Money: santim end to end; whole birr × 100 in `wholeEtbToSantim` (integers); no `/ 100`, `toFixed`, `parseFloat`;
  the only literal is `LIMIT_MAX_SANTIM`, tested against the contract.
- Clock: no countdown or clock maths outside the live room (date only); no new timers; the live room's G6 unchanged.
- Idempotency: key at the confirm/tap; the same key after an unknown outcome (limits, breaks); a new key per preference
  tap; `mock.log` keys asserted.
- New values: the cards use the limit in force, never the pending one (tested); the status line uses the PUT's answer.
- Async tests: each waits for the data it asserts (`waitFor`/`findBy`, held requests).
- Static export: client pages only, no `useSearchParams`, the build writes both routes.
- Boundaries and privacy: no practice/live imports added; `phoneMasked` from the API only.
- Copy: every string in am and en; no banned words (grep).
- Screens: every plan row has am + en (outside telebirr: unit-tested; a mock build always signs in).
- Docs: plan Files updated (e2e/settings.ts, src/test/screen.tsx, icons, contract.test.ts).

## Automated gate
| Run | Commit | Result |
| --- | --- | --- |
| `pnpm verify` #1 | cdef706 | FAIL: 357 passed, 11 failed — axe `label-content-name-mismatch` on /settings (the rows named by their label only) and the live-demo test expecting the break's title for EXCLUDED; fixed in 2fa500b |
| `pnpm verify` #2 | 2fa500b | PASS: check (unit, golden, i18n, contract types, format, static export), build, size-limit, live 14, static 368 (e2e + axe), dev 2, stories 260 |
| `pnpm verify` #3 (after the review fixes) | 4f73997 | PASS, no retries: unit 2,529 (core-ts 164 incl. the golden CSVs, api 474, ui 499, miniapp 961, live 222, others 209), live 14, static 370 (e2e + axe), dev 2, stories 260; largest first load 271.27 kB (`/drop/live`); `pnpm screens` for the touched frames: 78 passed |

Size-limit, live build, gzipped first load (budget 300 kB; run #2, perf-budget's comparison with F09): `/drop/live` 271.22
(+1.56), `/drop` 270.16 (+1.61), `/drop/wait` 262.24, `/drop/result` 262.08, `/` 261.91, `/claim` 261.85, `/welcome`
252.63, `/settings` 260.09 (+12.9 over its placeholder), `/settings/limits` 260.78 (+13.6), placeholders 248.58–248.61.
Every route +~1.45 kB: the new strings (both locales are bundled on every route, P1).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | MET | `limits.test.tsx` raise / lower / lower-cancels-pending / nothing-before-the-answer / D5 notes / key rules (all pass); `store.test.ts` mock rules; `limit-input.test.ts`; screens `limits-pending`, `limits-sheet-raise`, `limits-sheet-lower`, `limits-sheet-restarts` |
| 2 | MET | `settings.test.tsx` OFF for a new user, ON from the server, no switch before `/me`, save only on the answer and the re-read, failure (all pass); screens `settings-default`, `settings-number-on`, `settings-saving`, `settings-save-failed` |
| 3 | MET | `limits.test.tsx` break with one key and Try again, focus on G6; self-exclusion caution sheet; e2e `limits-break-taken` (focus in Chromium); screens `limits-break-sheet`, `limits-exclude-sheet` |
| 4 | MET | `States.test.tsx`, `join.test.tsx` ON_BREAK / EXCLUDED (with and without an end), `bid.test.tsx` EXCLUDED (countdown), `limits.test.tsx` on a break / excluded; screens `join-break`, `join-excluded`, `limits-on-break`, `limits-excluded` |
| 5 | MET (design-spec only, no frames) | every row of the plan's Screens table in am and en; design-match FAIL on D1, fixed in dc9c528 (not re-reviewed) |

## Screens
| Frame | State | am | en | Matches design-spec? |
| --- | --- | --- | --- | --- |
| F2 | default, number-on, saving, save-failed, offline | ✓ | ✓ | yes (D7 language row, D8 no Terms/Privacy — deviations); save-failed fixed after D1 |
| F2 | outside telebirr | — | — | unit-tested only (a mock build always signs in) |
| F5 | default, near, at, pending | ✓ | ✓ | yes |
| F5 | sheet-lower, sheet-raise, sheet-restarts, sheet-invalid, sheet-failed | ✓ | ✓ | yes |
| F5 | break-sheet, exclude-sheet, break-taken | ✓ | ✓ | yes; the caution sheet has no visual caution cue (D5, follow-up) |
| F5 + G6 | on-break, excluded | ✓ | ✓ | G6's end as a date (gate Q2) |
| G6 on Detail | join-break, join-excluded | ✓ | ✓ | as above |
| G6 stories | G6OnBreakDate, G6Excluded, G6ExcludedNoEnd | ✓ | ✓ | story-screens |

## Review findings
One review pass, on 2fa500b (nine reviewers in parallel, started while gate run #2 was running; it passed). The
fixes below were proven by tests (red, then green) and **not re-reviewed** (the user's standing rule).

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| D1 | design-match | BLOCKER | F2's save failure drawn under the bottom nav: no visible feedback | fixed in dc9c528: under the switches, scrolled above the nav; e2e asserts it's in the viewport (red on the old build) |
| A1 | a11y-i18n | MAJOR | after a break, focus returns to "7 days", not G6's title (dialog closes after G6 focuses) | fixed in dc9c528: `Sheet` `focusOnClose`; unit test with a queued close event and e2e `limits-break-taken` (both red before) |
| Q1 | quality (+ money M1) | MAJOR | `me.isError` checked before `me.data`: a failed re-read replaces the page, the sheet and the kept key | fixed in 7c0bdae: data first; two tests red before |
| S1 | spec-verifier | MINOR | "lowering clears a pending raise" not proven | test added (7c0bdae) |
| Q2 | quality | MINOR | no test that a definitive answer ends the action | test added and proven (7c0bdae) |
| Q6 | quality | MINOR | F5's G3 untested | test added (7c0bdae) |
| Q7 | quality | MINOR | the EXCLUDED-without-end test asserted before the re-read rendered | strengthened and proven (48c9d29) |
| C2 | contract-keeper | MINOR | the limits mock accepted an empty or unknown-key body | fixed and proven (48c9d29) |
| D2 | design-match | MINOR | F2's error in the final-phase red | fixed: warning amber (dc9c528) |
| A3, A4, D7 | a11y-i18n, design-match | MINOR | hard-coded "·" between translations; "telebirr" orphaned | fixed: one key `limits.nowRange`; the number and "signed in with telebirr" on two lines (48c9d29) |
| D4 | design-match | MINOR | Amharic G6 date line leaves the verb alone | fixed: `text-balance` (48c9d29) |
| S2, D8 | spec-verifier, design-match | MINOR | plan text drifted from the build | plan updated ("As built", AC→tests) |
| C1 | contract-keeper | MINOR | no Contract requests section | added below |
| L2 | live-clock | MINOR | an older cached exclusion end could flash while `/me` is re-read | follow-up |
| A2 | a11y-i18n | MINOR | the sheet's error isn't tied to the input; the alert fires while typing | follow-up |
| A5 | a11y-i18n | MINOR | the switch says nothing while busy (TalkBack ignores aria-busy) | follow-up (existing `Switch`) |
| Q3, S3 | quality, spec-verifier | MINOR | every refusal reads "check your connection" (FORBIDDEN, a long 429, 5xx) | follow-up (plan accepted it; copy needs product) |
| Q4 | quality | MINOR | the status line copies the PUT's answer and can go stale | follow-up |
| Q5 | quality | MINOR | one alert for three switches | follow-up |
| M2 | money | MINOR | with both a break and an exclusion, G6 shows the exclusion's end even when the break ends later | **the user's call**: D3 says the exclusion wins; showing the later end is safer |
| M3 | money | MINOR | "with your pending raise" doesn't say the pending value is replaced | follow-up (copywriter) |
| M4, C3, C4 | money, contract-keeper | MINOR | mock maximum literals; the mock's 6 months in UTC; every 422 shows the range | follow-ups |
| D3, D6 | design-match | MINOR | Amharic dates lack a separator ("ዲሴም 1 8:00"); G3's "Wi-Fi" splits | backlog (existing Amharic-date and G3 rows) |
| D5 | design-match | MINOR | the self-exclusion's caution sheet looks like the break's | follow-up (design) |
| L1 | live-clock | MINOR | G6 as a date has no end event | follow-up with request 010 |
| SEC1 | security | MINOR | `SettingsRow` accepts `//host` paths | follow-up for F10b's external links |
| P1 | perf-budget | MINOR | both locales bundled on every route | backlog idea |

Verdicts: security PASS, live-clock PASS, perf-budget PASS, contract-keeper PASS, spec-verifier PASS, money PASS,
quality FAIL (Q1), a11y-i18n FAIL (A1), design-match FAIL (D1) — all on 2fa500b; their blockers and majors were fixed
afterwards and not re-reviewed.

## Gaps
- Outside telebirr (no session) has no screenshot: a mock build always signs in. Unit-tested.
- No exported frames: compared with design-spec §4 only.
- G6 outside the live room can't count down until request 010 lands; after its date passes it stays until `/me` is
  read again (L1).

## Tests proven
| Test | What was broken to see it fail |
| --- | --- |
| `store.test.ts` › "a raise at or below the pending one keeps its time; a new raise restarts the shared wait" | red before the fix: every raise restarted `pendingEffectiveAt` |
| `store.test.ts` › "a break never shortens the one already running" | red before the fix: a 24 h break replaced a 30-day one |
| `store.test.ts` › "amounts must be integer santim within the contract's range" (30001, 200001 added) | red before the fix: no maximum, 200 |
| `States.test.tsx` › "without a server clock: the end as a date and time in Addis, no timer and no ticker" (+ its Amharic twin) | the date branch replaced by the countdown on offset 0 (the phone's clock) |
| `States.test.tsx` › "an exclusion by DROP: the account is paused, its end or none" | the break's title shown for `excluded` |
| `LimitBar.test.tsx` › "amber from 80 % of the limit, red at it…" | `≥ 80 %` changed to `> 80 %` |
| `SettingsRow.test.tsx` › "a link named by its label, described by its subtitle…" | `aria-labelledby` removed (the name then includes the subtitle) |
| `join.test.tsx` › "ON_BREAK shows G6 with the problem's breakUntil as a date in Addis…" | the problem's `breakUntil` ignored (only `/me.breakUntil`, null) |
| `join.test.tsx` › "EXCLUDED shows the paused account with /me.excludedUntil, read again after the answer" (+ "without an end time") | the `/me` invalidation after `ON_BREAK` / `EXCLUDED` removed |
| `bid.test.tsx` › "EXCLUDED: G6 for a paused account, counted down to /me.excludedUntil" | `excluded={false}` in the live room |
| `settings.test.tsx` › "a tap saves with a new key and the switch moves only once the server answered and /me was read again" | (a) the switch shown flipped while saving (optimistic); (b) `onSettled` not waiting for the re-read |
| `settings.test.tsx` › "OFF for a new user…", "ON when the server says so…" | the switch's `checked` inverted from the server's value |
| `settings.test.tsx` › "no switch before /me has answered…" | defaults (`showMaskedPhone: false`…) shown while `/me` loads |
| `settings.test.tsx` › "a save that fails leaves the server's value and says so" | the switch's failure left out of the alert |
| `limit-input.test.ts` › "is the contract's maximum for each limit" | the monthly maximum changed to 300 000 |
| `limit-input.test.ts` › "with a pending raise: … at most the pending one keeps its time" | `≤ pending` changed to `< pending` |
| `limit-input.test.ts` › "\"2.5\" is not a whole amount" | decimals let through the parser |
| `limits.test.tsx` › "a raise shows the pending value and when it takes effect; the limit stays until then" | the pending raise shown as the limit in force |
| `limits.test.tsx` › "nothing changes before the server answers and /me is read again" | `onSettled` not waiting for the re-read (the sheet closed on the answer) |
| `limits.test.tsx` › "no answer: … the same key …" and "a break is taken only from its sheet, with one key (the same on Try again)…" | a new key on every confirm |
| `SettingsRow.test.tsx` › "a link named by all its visible text, label then subtitle (WCAG 2.5.3)…" (gate attempt 1: axe `label-content-name-mismatch` on /settings) | the old row, named by its label alone (`aria-labelledby`) |
| `limits.test.tsx` › "no answer and a failed re-read of /me: the page and the sheet stay, and the same amount again sends the same key" (Q1/M1) | the old order (`me.isError` before `me.data`): red, G3 replaced the sheet and its key |
| `settings.test.tsx` › "a save and the re-read of /me both fail: the page stays…" (Q1) | the old order: red |
| `limits.test.tsx` › "the server's 422 says the range, and ends the action…" (Q2) | the kept key never cleared on a definitive answer |
| `Sheet.test.tsx` › "focusOnClose wins over an opener still on the page…" (A1) | red before `focusOnClose` existed (focus went back to "7 days") |
| `limits.test.tsx` › "a break is taken only from its sheet… then G6…" with a queued close event, as a browser fires it (A1) | red before the fix: focus on the "7 days" button |
| e2e `limits-break-taken-{am,en}` (A1, Chromium) | red on the old build: G6's title "inactive" |
| e2e `settings-save-failed-{am,en}`: the alert is in the viewport, above the nav (D1) | red on the old build (under the nav); am still red with the alert only moved, green once it scrolls into view |
| `store.test.ts` › "amounts must be integer santim…" with `{}` and an unknown key (C2) | red before the mock checked the body's fields |
| `join.test.tsx` › "EXCLUDED without an end time: … not the user's own break's end" (Q7) | a fallback from `excludedUntil` to `breakUntil` on Detail |

## What changed
- F2 Settings: profile from `/me`, Play and App rows, two switches that move only on the server's answer and its
  re-read, the language (A1's control).
- F5 My limits: limit cards and a change sheet (lower now / raise in 24 h, by the contract's rules), breaks and the
  6-month self-exclusion from confirm sheets, one key per action, G6 at the top while paused.
- G6: the end as a date in Addis where no server clock exists; "Your account is paused" for `EXCLUDED`; wired into the
  join and the live room.
- Mocks: the limit maximums, an exact limits body, a raise ≤ the pending one keeps its time, a break never shortens.
- `packages/ui`: `LimitBar`, `SettingsRow`, `ChevronRightIcon`, `Sheet` `focusOnClose`.

## Deviations from the design
- G6 outside the live room shows its end as a date, not a countdown (gate Q2; no server clock, request 010).
- F2's language row: A1's toggle with full names ("አማርኛ | English"), not "አማ/EN" (plan D7, backlog `F02c`).
- F2 has no Terms and Privacy rows (D8, request 009 has no URLs).
- F2's profile shows the number and "signed in with telebirr" on two lines (review A4, D7).
- F5's break options are stacked full-width (at 360 px "24 hours" and "30 days" wrapped in three columns).
- The 6-month self-exclusion keeps G6's break copy (`/me` can't tell it from a break; D4).

## Contract requests
- [010 — a server time on REST](../../contract-requests/010-server-time-on-rest.md) (open since 0.4.0): G6 shows a
  date outside the live room until it lands.
- [009 — consent version, Terms and Privacy links](../../contract-requests/009-consent-version.md): the F2 rows wait for
  its URLs.
- None new.

## Follow-ups
- M2 (the user's call): show the later of `breakUntil` / `excludedUntil` in G6 when both are set.
- With request 010: a G6 countdown and an end event outside the live room (L1).
- L2: hide the exclusion's end line until the `/me` re-read lands.
- A2: tie the limit sheet's error to the input; show the range error on confirm, not per keystroke.
- A5: a spoken busy text in `Switch` while saving.
- Q3/S3: error copy by code (FORBIDDEN, long 429, 5xx), with product copy for a suspended account.
- Q4: build the saved line from the mutation / `/me` rather than a copy.
- Q5: a failure per switch, not one alert for three.
- M3 (copywriter): say a pending raise is replaced ("becomes ETB 250, still on …").
- M4: the mock's limit maximums checked against openapi.yaml; C3: the mock's 6 months in Addis calendar months.
- C4: the range message only for a VALIDATION on the limit fields.
- D5 (design): a caution cue on the self-exclusion sheet.
- SEC1 (F10b): `SettingsRow` external links (`https:` only, never `//host`).
- P1 (backlog idea): load the inactive locale on demand.
- Amharic for the copywriter: a11y-i18n's notes (`breakStart`'s informal imperative, "ከ" in `dailyUsed`, `{time}` without
  "በ", `excludedEndsAt`, question forms), D3 (date separator).

