# F79 report: the V3 sign-in sheet

## What changed
- A sign-in sheet over any page (`?sheet=signin&step&reason&next`), lazy behind a tiny host in the app shell: start
  (phone, or telebirr with its flag), code and nickname steps that keep A2–A4's calls, keys, waits and retries.
- The number in full only in its field while typed; the server's tries only; no Telegram or voice code; the phone login
  only with `flags.otpLogin`; a failed sheet chunk says offline instead of taking the app down.
- `/welcome` (consent view kept), `/login`, `/login/code`, `/signup` send a guest to the sheet on Home with the same
  `next`; the session gate does too; the Detail's guest Sign in opens it over the drop, on to its join sheet.
- `next` through `safeNext` and never the sheet again; the gate checks paths alone (`route-paths.ts`), so the route
  table left every first load (`/drop` and `/drop/live` 0.53 kB smaller).

## Deviations from the design
- The number masked on the code and nickname steps (D1; spec §4, §8); no Telegram, its divider or Call me (D2, the
  owner's calls of 5 Dec); "Pay with telebirr" only while top-ups are on (D3, rule 12); the verified strip without
  "verified with Telegram" (D4); Terms · Privacy under the 18+ tick (D5, F70b); the trust line's links on their own row
  and the footer's links as 48 px rows (rule 10); the kit's PhoneField (no flag, a clear × for the tick); a wrong code
  empties the boxes (A3's rule); the join line's "when" is the app's date line.

## Contract requests
None.

## Review brief
- **What:** the sign-in sheet `?sheet=signin&step=start|code|nickname&reason=join|general&next=` over any page
  (`features/auth/sign-in-sheet.tsx`, its own dialog `components/sign-in-dialog.tsx`), lazy from a tiny host mounted by
  one line in `shell/app-shell.tsx` (`sign-in-host.tsx`). Steps in `features/auth/steps/`: phone, code and nickname keep
  A2–A4's calls, keys, waits and retries (their tests ported); telebirr start behind `flags.telebirrLogin`.
- **URL and history:** `sign-in-url.ts` (`sheetNext` = `safeNext` + never the sheet again; `readSignIn`, `openSignIn`,
  `oldPageTarget`); `lib/back.tsx` lets a sheet own params (`signin`: step, reason, next) that leave with it;
  `sheet-entry.ts` moves the step in place and switches to the join sheet on the same page. The sheet is never stacked:
  openers push it, redirects land on it as one entry.
- **Old routes:** `/welcome` (consent view kept), `/login`, `/login/code`, `/signup` client-redirect to the sheet on `/`
  with the same `next` (`sign-in-redirect.tsx`); the gate sends a guest on a protected route straight there
  (`lib/session-gate.tsx`, `lib/sign-in-pages.ts`). The Detail's guest Sign in opens the sheet over the drop with `next`
  = its join sheet (`features/drop/detail-bar.tsx`, `drop-detail.tsx`).
- **Size:** the gate checks `next` against `route-paths.ts` (paths only) so the route table left every first load.
- **Risk:** open redirect via `next`; the full number (only in the field while typed: masked on the code and nickname
  steps; the trust line names its public mask); history (Back never dead, never leaving the app); the 290 kB gate.
- **Decisions:** the plan's D1–D14 (auto-approved). Not done: Telegram, the voice code, analytics, Home's own buttons
  (F77), Home's first visit (F80).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (turbo 30/30: miniapp 2,236 unit tests; root 431; i18n; generated; Prettier; static export) | `pnpm check` |
| build | PASS (live) | `pnpm build` |
| size | PASS, all under 290 kB | `pnpm size` |
| e2e (area) | PASS: auth 26; auth-stay, legal, acceptance, back, welcome, session, connection-room (sign-in parts) 118; route loops for the old pages 32 | `playwright test --project=static …` |
| smoke | PASS on e46a4529 against drop-backend (seed-drop first): 40 passed, 3 skipped (the admin-token steps F54, F12e, F50); the sign-up and the sign-in run through the sheet | `DROP_PORT_BASE=4173 pnpm smoke` |
| final verify | PASS on e46a4529 (main merged): miniapp 2,240 + api 1,759 unit, golden and i18n; e2e live 106, static 1,030, dev 2; none flaky | `pnpm verify` |

Size-limit (gzipped first load), main → final verify: `/` 288.83 → 289.32 kB (+0.49: the host, with its offline toast
after review Q1); `/drop` 289.60 → 289.07; `/drop/live` 289.82 → 289.29 (the route table left their first load). Largest others: `/me` 286.43, `/drop/wait`
283.86.

## Tests proven
- `code-step.test.tsx` "a wrong code without triesLeft…": broke it with `triesLeft ?? 0`, it failed; restored.
- `sign-in-url.test.ts` "refuses the sign-in sheet itself": dropped the sheet check in `sheetNext`, it failed; restored.
- `phone-step.test.tsx` "the full number only in the field while typed…": put the full number in the trust line, it
  failed; restored.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Screens of each step in en and am at 360×800, `checkScreen()` green | met | `e2e/auth.spec.ts` "the sign-in sheet in en/am": `signin-{start,start-join,code,code-wrong,code-locked,nickname,telebirr}-{en,am}` (14 PASS) |
| 2 guest Join → sheet → code → that drop's join sheet, `next` kept, one key | met | "a guest's Join: the sheet over the drop, the code, then that drop's join sheet; one key for the join" (from today's Detail Sign in: F77 links the Home card later) |
| 2 a new player → nickname → done → Home | met | "a new player: the nickname and the 18+ tick, then Home" |
| 2 a wrong code, then the lock answer | met | "a wrong code says the server's tries; the third locks the number for its wait" |
| 2 resend after the timer | met | "a new code only once its timer has run out" |
| 2 Back closes the sheet | met | "Back closes the sheet, from the start and from the code step" |
| 2 each old route lands on the sheet | met | "/welcome/ … /signup/ lands on the sheet over Home with the same next" (4 PASS), plus the route loops |
| 3 `next` refuses other origins, schemes and `//` | met | `sign-in-url.test.ts` "sheetNext (F79 AC 3)" (13 refusals, 4 keeps) |
| 3 phone normalisation | met | `phone.test.ts` (kept: `0911…`, `911…`, `+251911…`, `251…`, spaces and dashes) |
| 3 never a tries count the server didn't send | met | `code-step.test.tsx` "a wrong code without triesLeft…" (proven) |
| 4 `pnpm verify` green; `/` grows only by the trigger; the smoke | met | final verify PASS (Automated gate); `/` +0.49 kB, the host alone (the sheet is its own chunk); smoke 40 passed |

## Screens
| Board | State | am | en | Matches? |
|---|---|---|---|---|
| V3 Sign in · start | general | signin-start-am | signin-start-en | yes, with D1–D3 (no Telegram, mask, chips), the kit's PhoneField (no flag, a clear × in place of the tick) |
| V3 Sign in · start | join | signin-start-join-am | signin-start-join-en | yes ("Today/Tomorrow, 8:00 PM": the app's date line) |
| V3 Sign in · enter code | code typed | signin-code-am | signin-code-en | yes, the number masked (D1), no Call me (D2) |
| V3 Sign in · wrong code | wrong | signin-code-wrong-am | signin-code-wrong-en | yes |
| (no board) | locked | signin-code-locked-am | signin-code-locked-en | the lock's own line (A3's) |
| V3 New player · nickname & 18+ | ticked | signin-nickname-am | signin-nickname-en | yes, the strip without "verified with Telegram" (D4), Terms · Privacy under the tick (D5) |
| V3 Sign in · inside telebirr | flag on | signin-telebirr-am | signin-telebirr-en | yes, without Telegram and its "or" (D2) |

## Review findings
Panel on 57d2eec2 (security on HEAD at the time; contract and spec saw the main merge 7e293a27 land): security PASS,
design-match PASS (9 MINOR), contract-keeper FAIL (1 MAJOR), quality FAIL (1 MAJOR), spec-verifier FAIL (1 MAJOR: the
smoke not yet run, which runs at the end).

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| C1 | contract-keeper | MAJOR | The sheet stopped reading `flags.otpLogin` (A1 hid the phone login without it; its calls answer 404) | fixed in f32c8789: no phone form, no "Use another phone number" without the flag; test proven |
| Q1 | quality | MAJOR | `React.lazy` with no error boundary: a dropped chunk replaces the whole app with the root error screen | fixed in e6bcc716: the host loads the chunk itself; a failure says "You're offline" and takes the sheet away, the next opening tries again; test proven |
| S1 | spec-verifier | MAJOR | AC 4's smoke has no evidence; the diff rewrites its in-app login | the smoke runs after the final verify (the plan's order); result under Automated gate |
| SEC1 / Q5 | security, quality | MINOR | `checkScreen()` allowed the own number on every sheet step | fixed in f32c8789: the start step only |
| Q2 | quality (and security's note) | MINOR | The new-player mark stayed set after a failed or abandoned sign-up | fixed: reset when its sign-in fails (f32c8789, proven) and when a sheet opens afresh (e6bcc716) |
| Q3 | quality | MINOR | Step answers outlive the sheet (a late step write, the number left in the tab, ✕ mid telebirr) | fixed in e6bcc716: `setSheetParams` only while the sheet is open (test), the steps clear the tab at sign-in, telebirr holds the sheet |
| Q4 | quality | MINOR | The join line's lookup ran once per mount; only the by-code branch tested | fixed in e6bcc716: per code (`useMemo`); a list-row test. `initialData` rejected: it would write a list row into the by-code cache other readers expect as a full DropDetail |
| Q6 | quality | MINOR | `waitForTimeout(600)` past the tap latch; a real 3 s resend timer | rejected: the latch isn't in the DOM to wait on (other suites do the same); the 3 s timer keeps the journey real (8 s total) |
| Q7 | quality | MINOR | The host's "never stacked" comment vs Detail's `stackSheet` | rejected: Detail stacks only a sheet it draws (`drawn === null` for `signin`); the comment now says so |
| C2 | contract-keeper | MINOR | 403/404 on verify read as the generic error | follow-up (as A3 on main; a FORBIDDEN line needs owner copy) |
| C3 | contract-keeper | MINOR | Contract drift 0.13.38 → 0.13.40 (info text, admin wording; no F79 operation) | follow-up: its own `contracts: sync 0.13.40` |
| S2 | spec-verifier | MINOR | README's F79 row still `todo` | rejected: lane mode, the PM keeps the table |
| S3 | spec-verifier | MINOR | The plan's file list differs from what was built | fixed: plan Files updated |
| S4 | spec-verifier | MINOR | Gaps, the D1b ask and the Screens table missing from the report | fixed: below and above |
| DM1–DM9 | design-match | MINOR | The code-filled state at 5 digits; the nickname field's tick and help line; heading wraps; wrong digits cleared; lock boxes not red; no flag or tick in the phone field; footer rows taller than the board; no full stop after Terms; the fixture's picture | DM4 kept (A3's tested rule: a wrong code empties the boxes, focus stays); DM7 partly fixed (the "·" stays with its link); the rest are follow-ups (the kit's PhoneField and NicknameField are lane A's and F30c's; owner copy for punctuation) |

Notes: the design PNGs predate the last layout commits; the final verify regenerates them. Not re-reviewed: every fix
above (one review pass; each behaviour fix has a test that failed without it).

## Tests proven (review fixes)
- `sign-in-sheet.test.tsx` "the phone login only where it is served…": with the flag guard forced on, it failed.
- `nickname-step.test.tsx` "Create stays busy…; one that fails keeps the token": without the reset on failure, it failed.
- `sign-in-host.test.tsx` "a sheet whose chunk can't load…": with the failure handler emptied, it failed.

## Gaps
- A failed telebirr sign-in from the sheet shows the session gate's sign-in error (with its retry) in place of the page
  (D14); `flags.telebirrLogin` is off in phase 1, so it isn't reached.
- Between a tap and the sheet's chunk arriving on 3G nothing shows (the opener's 500 ms latch, then the sheet). Prefetching
  the chunk for guests on idle would close it: follow-up.
- The Home card's guest Join reaches the sheet through the Detail today; F77 links it directly.

## Follow-ups
- Owner copy (D1b): the trust line "Other players only see +251 9•• ••• •42" is an upper bound while the public mask is
  opt-in (off by default: others see "Verified · number hidden"). Reword, or keep.
- The other lazy sheets (the waiting room's and the room's top-up) have the same missing boundary Q1 fixed here.
- C2 (a FORBIDDEN line), C3 (contract sync 0.13.40), the design MINORs above, prefetching the sheet's chunk.
- Lane A: Home's buttons open the sheet with `openSignIn(reason, next)` (features/auth/sign-in-url.ts) on tap, not a link
  (a link would leave a second copy of the page under the sheet). Their interim links to the old routes keep working.
