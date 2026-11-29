# F33 — report

F33 is one task again (the owner, 29 Nov 2026). Part 1's report (the session, the gate, A1, the consent view,
logout): `docs/tasks/F33a/report.md`. This file covers parts 2–3 (A2, A3, A4) and the whole task's gate and review.

## Review brief (the whole of F33)
- **Part 1** (`docs/tasks/F33a/report.md`): the phase-1 session (`lib/session.ts`: start anonymous, `signIn`,
  `signOut` + bounded logout also with a rotated token, a refused refresh signs out, a late refresh never re-adopts;
  SEC1–SEC3), the gate (`lib/session-gate.tsx`: protected list, `safeNext`, consent → `/welcome?next=`, sign-in pages
  left alone on an error), A1, the consent view (busy 503 resent with the same key), Me's Log out.
- **Part 2**: A2 (`login-screen.tsx`, `phone.ts`), A3 (`code-screen.tsx`, `components/otp-input.tsx`); the login state
  (`login-state.ts`: phone and times in the tab store, the sign-up token in memory), server-clock countdowns
  (`use-countdown.ts` on core-ts, `timed.ts` for `X-Server-Time`), `next` carried through (`use-with-next.ts`).
- **Part 3**: A4 (`signup-screen.tsx`), the handle check's Signup-Token mode (`packages/api/src/queries/auth.ts`,
  `features/handle/use-handle-check.ts`).
- **Mocks**: stateful auth (`packages/api/src/mocks/areas/auth`: code 123456, tries, lock, expiry, sign-up tokens);
  `toProblem` keeps `triesLeft`/`lockedUntil`.
- **Risk**: the phone in sessionStorage (spec'd) and on A2/A3 only; the sign-up token never stored; one v4 key per code
  and per sign-up; `next` as an open redirect; countdowns on the server's clock; the gate on every protected route.
- **Owner decisions**: D1 copy (approved), D2 sign-out on a refused refresh, F33 one task again, the A2–A4 copy
  (approved; six new Amharic lines are lane drafts marked TODO(am-review) in § Copy).
- **Not done**: telebirr login and linking (phase 2), voice codes (off), log out of every device.

## Automated gate (lean, before review; parts 1–3)
| check | result | command |
|---|---|---|
| typecheck, lint, i18n, format, contract types, static source | PASS | `pnpm check` steps (its unit step: two load timeouts in untouched files, both green alone and in full: `handle-sheet.test.tsx` + `money-actions.test.tsx` 80/80) |
| unit, touched areas | PASS | `vitest run src/features/auth src/features/handle src/features/me src/lib` (496), `packages/api` (1641) |
| live build, size | PASS: largest `/drop/live` 284.20 kB, `/drop` 282.97, `/` 281.60, `/me` 278.37; `/welcome` 266.79, `/signup` 266.65, `/login/code` 266.27, `/login` 266.25 (limit 300, stop 290) | `pnpm build && pnpm size` |
| e2e, auth area | PASS 38/38 (A1, A2, A3, A4 in en + am, the flows) | `playwright test e2e/auth.spec.ts --project=static` |
| e2e, the loops and welcome | PASS (smoke 72, routes/messages/welcome 246 before parts 2–3; smoke, routes, messages 213 + 72 after) | `playwright test e2e/{smoke,routes,messages,welcome}.spec.ts` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | `phone.test.ts` (the five inputs → `911 234 142` / `+251911234142`; `812345678` invalid at once, `91234` once the field is left: `login-screen.test.tsx` "a short number …") |
| 2 | MET | `login-screen.test.tsx`: the number never in the URL or the router; RATE_LIMITED and OTP_LOCKED waits (the lock on the server's clock, the device an hour off) |
| 3 | MET | `otp-input.test.tsx` (paste, one hand-over, WebOTP fills and is aborted on leave); `code-screen.test.tsx` (a wrong code clears, focus kept) |
| 4 | MET | `code-screen.test.tsx`: one v4 key per code (two codes, two keys), the same after a lost answer; triesLeft 2 and 1 in en and am; the lock from `lockedUntil` with a skewed clock; resend after `resendAvailableAt`; no Call me while voice is off; expiry and 429 waits |
| 5 | MET | `signup-screen.test.tsx`: Signup-Token on check and Suggest; each reason's line (and Create's own 409/422 under the field); Create waits for the tick; the body (`smsReminders`, the consent version, no `newDropAlerts`); SIGNUP_TOKEN_INVALID and the token's 401 → `/login` |
| 6 | MET | `session.test.ts` phase 1 and `query-client.test.ts` (F33a report: SEC1–SEC3, retry, logout failures; each red first) |
| 7 | MET | `session-gate.test.tsx` (the protected list, `next` checks, consent with `next`, from a sign-in page too) |
| 8 | MET | `consent-view.test.tsx` and the auth unit tests on fake timers; 3.28 s → 1.39 s (F33a report) |
| 9 | MET | `e2e/auth.spec.ts` (A1–A4 in en + am, the flows) and `e2e/welcome.spec.ts` (the consent view and offline), `checkScreen()` each |
| 10 | MET | § Final verify (green) and § Real-backend smoke (F33's steps green). F33 closes F04f's SEC1–SEC3 rows (for the PM's board) |

## Screens (360 × 800, en and am; `e2e/screenshots/`)
auth-welcome, auth-welcome-telebirr, auth-welcome-error (A1); consent-unchecked, -checked, -sending, -error, -offline;
login-empty, -valid, -sending, -error, -limited (A2); code-typing, -filled, -wrong, -expired, -locked (A3);
signup-default, -taken, -invalid, -ticked (A4). Each matches its board (design-match's findings fixed; D6 and D11 are
follow-ups); Amharic body ≥ 13 px and 1.5 by `checkScreen()`.

## Gaps
- The mock's verify and sign-up replays are its generic ones (C9): the app's keys are right, the real backend's replay
  rules are the smoke's to meet.
- The A2–A4 Amharic drafts wait for a native review (TODO(am-review), § Copy).

## Contract requests
None.

## Copy (the owner, 29 Nov 2026; money-copy.md on main d5e1934)
The handoff's lines are copied by key, by script; the four number swaps (`resendIn`, `expiry`, `cdHelpBad`,
`nickHelp`) were made by script on the handoff's text in both languages. The new lines' Amharic was drafted by the lane
from phrases the app already ships (ማስታወሻዎች, እንደገና ይሞክሩ, ጊዜው አልፏል, ያስገቡ, የተሳሳቱ), for money-copy.md:

| key | en (approved) | am (draft) | note |
|---|---|---|---|
| `auth.cdHelpBad` (one try) | That code isn't right. You have 1 try left. | ኮዱ ትክክል አይደለም። 1 ሙከራ ቀርቶዎታል። | the handoff's sentence with 1 (ICU `plural, other {#}`). TODO(am-review) |
| `auth.phRateLimited` | Too many codes for now. Try again in {time}. | ለአሁን ብዙ ኮዶች ተጠይቀዋል። በ{time} ውስጥ እንደገና ይሞክሩ። | A2, 429 RATE_LIMITED. TODO(am-review) |
| `auth.otpLocked` | Too many wrong codes. Try again in {time}. | ብዙ የተሳሳቱ ኮዶች ገብተዋል። በ{time} ውስጥ እንደገና ይሞክሩ። | A2/A3, 429 OTP_LOCKED. TODO(am-review) |
| `auth.signupExpired` | That took too long. Enter your number again for a new code. | ጊዜው አልፏል። አዲስ ኮድ ለማግኘት ቁጥርዎን እንደገና ያስገቡ። | A2 after SIGNUP_TOKEN_INVALID. TODO(am-review) |
| `auth.consentChanged` | The terms were updated. Tick the box again to accept them. | ደንቦቹ ተሻሽለዋል። ለመቀበል ሳጥኑን እንደገና ምልክት ያድርጉ። | A4, 422 VALIDATION (an old consent version). TODO(am-review) |
| `auth.smsLabel` | SMS reminders | የSMS ማስታወሻዎች | A4's switch (`smsReminders`); kept apart from Me's "Drop alerts" የጨረታ ማሳወቂያ. TODO(am-review) |
| `auth.smsSub` | A text before a drop you joined starts | የተቀላቀሉት ጨረታ ከመጀመሩ በፊት የሚላክ SMS | O14: drop starts only. TODO(am-review) |

## Tests proven (parts 2–3)
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| phone › 0911234142 shows 911 234 142 and sends +251911234142 | a leading 0 kept as a digit |
| login-screen › sends the number in the body only — never the URL … | the number put in A3's URL |
| login-screen › 429 RATE_LIMITED: its Retry-After counts down … | RATE_LIMITED not read as a wait |
| login-screen › 429 OTP_LOCKED: the time to lockedUntil on the server's clock … | the answer's server-clock offset ignored |
| otp-input › a paste fills every box … once | non-digits kept |
| otp-input › typed digit by digit: the last one submits, once … | the code handed over on every complete change |
| otp-input › WebOTP's code fills and submits; leaving the screen aborts the wait | no abort on unmount |
| code-screen › a lost answer: the same code goes again with the same key … | a new key on every send |
| code-screen › wrong codes in en: … focus stays, triesLeft reads right | the input disabled while checking (focus lost); `triesLeft` fixed at 2 |
| code-screen › locked: counts down to lockedUntil on the server's clock … | the offset ignored |
| code-screen › resend only after resendAvailableAt … no Call me while voice is off | resend always offered; Call me always shown |
| signup-screen › the check and Suggest send the Signup-Token header, and no session | the header dropped from the check |
| signup-screen › Create account waits for the tick and a free name; the body … | the tick not required; `smsReminders` always true |
| signup-screen › SIGNUP_TOKEN_INVALID: back to A2 … | no navigation on the refusal |
| signup-screen › an older consent version (422 VALIDATION): unticked … | the box left ticked |
| code-screen › a new number gets a sign-up token … and goes to A4 | the "leaving" guard removed: clearing the tab sent the user to /login after /signup |

## Tests proven (review fixes)
| test | what was broken |
|---|---|
| login-state › reads epoch ms and takes the offset at the round trip's middle | the header parsed as a date |
| code-screen › locked: counts down to lockedUntil on the server's clock … | the same (Retry-After now disagrees) |
| login-screen › a short number shows the red line once the field is left … | the short-number error removed |
| login-screen › 422 VALIDATION without PHONE_INVALID … is the generic error | every VALIDATION read as the number |
| login-screen › back from A3 (Change): … a new code drops an older sign-up's token | the token not dropped |
| login-screen › a short number … (the example on one line) | `noBreak` removed |
| session-gate › signed in on A3 but must consent: /welcome keeps A3's own next | `next` built from the sign-in page |
| session › A1's telebirr button after a logout … a sign-in of its own | the button joining any work in flight |
| code-screen › wrong codes in en: … two distinct v4 keys | one key per screen, never reset |
| code-screen › the code's lifetime running out on screen … | the on-screen expiry removed |
| code-screen › an expired code: … Verify locked until a new code | the boxes kept the dead code, Verify unlocked |
| code-screen › 429 RATE_LIMITED on verify … | RATE_LIMITED fell to the generic error |
| signup-screen › the token refused on the check (401) … back to A2 at once | the 401 read as an unanswered check |
| signup-screen › a 422 VALIDATION while the consent version is still current … | every VALIDATION read as a new version |
| signup-screen › Create refused with 409 HANDLE_TAKEN … under the field | HANDLE_TAKEN not mapped |
| retry › busyDelayMs: the busy 503's Retry-After only | any problem's `retryAfterS` read |
| problem › VALIDATION carries PHONE_INVALID only | any reason kept |

## Review findings (one panel over the whole of F33: spec, quality, design-match, security, contract)
Fixed in the commit after a6c9532 unless said otherwise; each fix's test went red with the fix undone (§ Tests proven,
review fixes). Not re-reviewed (the owner's rule for fixes).

| id | reviewer | sev | summary | decision |
|---|---|---|---|---|
| C1 | contract | BLOCKER | `X-Server-Time` read as a date; it is epoch ms, so every countdown ran on the phone's clock | fixed: epoch ms, offset `serverTime − (sentAt + rtt/2)`; tests send epoch ms |
| S1 | spec | MAJOR | `91234` never showed the red line (AC 1, the board's error state) | fixed: shown once the field is left, not while typing |
| C2 / Q5 | contract, quality | MAJOR | A3: 429 RATE_LIMITED (verify, resend) and the resend's 503 fell to the generic error | fixed: the wait from `Retry-After`, the code and buttons locked; the approved A2 line "Too many codes for now. Try again in {time}." reused (no new copy) |
| C3 | contract | MAJOR | A4: the token's 401 on the check or Suggest left Create stuck; an unanswered check blocked Create | fixed: back to A2 with its line; an unknown check no longer blocks (signup decides) |
| Q1 | quality | MAJOR | signed in on A3/A4 but must consent: `next` lost (Home instead of the drop) | fixed: the sign-in page's own `next` carried to `/welcome` |
| Q2 | quality | MAJOR | no test that two codes get two keys | fixed: the wrong-codes test asserts two distinct v4 keys |
| D1 | design | MAJOR | expired: the dead code stayed, Verify enabled, a red line | fixed: empty boxes, Verify locked until a new code, the grey line |
| S2 | spec | MINOR | `expiresAt` passing on screen didn't expire | fixed: the code's countdown on the server's clock expires it |
| S3 / Q14 | spec, quality | MINOR | no test of signup's own 409/422 under the field; dead `void client` | fixed: test added, dead code gone |
| S4 | spec | MINOR | "a new code takes a new key" unasserted | fixed with Q2 |
| SEC1 | security | MINOR | the sign-up token outlived leaving A4 | fixed: dropped on a new code (A2) and on SIGNED_IN (A3) |
| Q3 | quality | MINOR | the tab/token cleared before `signIn`, a throw left a blank screen | fixed: `signIn` first |
| Q4 | quality | MINOR | the key kept after a definitive answer or a new code | fixed: a new key after wrong/expired/locked and a new code |
| Q6 | quality, security note | MINOR | A2 read sessionStorage in a `useState` initialiser (hydration) | fixed: `useLoginState()` (server-safe) until the user types |
| Q8 | quality | MINOR | the busy-503 helper copied three times | fixed: `busyDelayMs` in `@drop/api` beside `rateLimitDelayMs` |
| Q9 | quality | MINOR | `grid-cols-6` against `config.otp.codeLength` | fixed: columns from `length` |
| Q10 | quality | MINOR | the lock tests' `Retry-After` agreed with `lockedUntil` | fixed: they disagree on purpose |
| Q11 / Q12 | quality | MINOR | timing-dependent waits in two tests | fixed: wait for each answer / for the refresh in flight |
| Q13 | quality | MINOR | `shouldAdvanceTime` with exact countdown text | fixed: the assertions allow the second real time can take under load |
| Q15 | quality | MINOR | A1's telebirr button joined a logged-out session's refresh | fixed: it joins only a sign-in |
| C4 / C6 | contract | MINOR | every 422 read as "wrong number"; the mock left out PHONE_INVALID | fixed: `toProblem` keeps VALIDATION's PHONE_INVALID; the mock sends it |
| C5 | contract | MINOR | every signup 422 read as "terms updated" | fixed: only when `/config`'s version moved on |
| C7 / C8 / C10 / C11 / C12 | contract | MINOR | mock: no Signup-Token 401; sign-up session `consentRequired`; the resend window; suggestions' shape; no `X-Server-Time` | fixed in the mock |
| D2 / D3 / D4 / D5 / D7 / D8 / D9 / D10 | design | MINOR | filled-box ring; the filled line while sending; bold red line; the board's icons; the example number wrapping; the legal line and Change spacing; the banner's corners; Suggest's icon | fixed |
| D6 | design | MINOR | a double ring on errored fields (the kit's PhoneField/TextField) | follow-up: the kit (packages/ui), not this task's files |
| D11 | design | MINOR | "This nickname is free" replaces the privacy line | follow-up: NicknameField is shared with the rename sheet (F30c) |
| Q7 | quality | MINOR | Suggest is a GET run as a mutation | partly: its errors now show (offline/generic, a 401 starts again); a query of its own is a follow-up |
| C9 | contract | MINOR | the mock's generic replay vs the contract's verify/signup replay rules | follow-up: a known mock limitation (the app's keys are right; the real backend's replay is the smoke's) |
| C13 | contract | MINOR | contracts/ at 0.13.21, drop-backend 0.13.22 | expected: lane B syncs (F34b); no contract request needed |
| C14 | contract | MINOR | `/me/consent` sends the constant `CONSENT_VERSION` | rejected here: request 009's follow-up, before F33 |

Notes: the security reviewer passed the branch (one MINOR, fixed). The consent view's V1 lines ("right inside
telebirr", "Cancelled = every birr back") were raised again by design-match: the owner's question, already sent to the
PM. Me's Log out row has no screenshot of its own (below the fold on `me-*`); its e2e (`auth.spec` Log out) runs it.

## After the review
- **Merge of main** (c934c1f: F34b with contract 0.13.22, the live-join fix, the owner's copy answers). Conflicts in
  five files, resolved as unions: `room.test.tsx` (main's live-join test and F33's signed-out room test both kept),
  `e2e/routes.ts` (main's `redirectFor` and F33's `landsOn`), `e2e/{routes,messages,smoke}.spec.ts` (main's
  `/me/limits` redirect checked first, then F33's `/signup` → `/login` landing).
- **The owner's F34c answers** (main e5cfeab): Me's "Lost your phone? Help can log you out of every device." returns
  under Log out — `me.logoutSub` from the handoff by script, en and am — as a link to `/help/`, where lane B's F34c
  answers "Lost your phone?" (the PM, 29 Nov). Proven: me › the lost-phone note under it links to Help (red as plain
  text, and with the note removed).

## Final verify (under the lock, task/F33-login at 0579f34, after the merge of main)
`pnpm verify`: check, build, size, `playwright --project=live` **31 passed**, build:mock, `--project=static` **844
passed**, `--project=dev` **2 passed** (exit 0). Size: largest `/drop/live` 284.18 kB, `/drop` 282.87, `/` 281.50;
`/signup` 267.14, `/login/code` 266.82, `/welcome` 266.69, `/login` 266.35 (limit 300, stop 290).
Three runs before it stopped on what the merge of main and F33 met for the first time, each fixed and listed in the
plan: F34b's `/me/limits` signed-out unit test (now protected), the live-build loop (a live build starts signed out),
and `checkScreen()`'s self-test number (A2's approved line now carries the copy's example 911 234 142).

## Real-backend smoke (`make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke`; drop-backend main 36af30a, told first)
16 passed, 1 failed:
- **F33: a new phone account signs up in the app — A2, the SMS code on A3, A4's nickname and tick — with ETB 1,000 of
  demo money**: passed (a fresh random number; "signed up Smoke82758 (+251 9•• ••• •83) in the app").
- **F33: the same number logs in again in the app, then logs out from Me**: passed (drop-backend refuses the logged-out
  session's refresh token: 401).
- Every later step that uses that session (F30c rename, F27c join, F29b, 0.13.13 bid, F31b inbox, F34a, F34b): passed.
- **F32b (the seed's winner claims the prize)**: failed before the app — `POST /auth/otp/request` for the seed winner
  +251900000005 answered 429 "too many codes for this number" (drop-backend's per-number daily OTP cap, already used up
  by today's runs). Not F33's step or code; it can't be run again until the rolling 24 h passes.

## Follow-ups (for the PM's backlog)
- D6: the kit's PhoneField/TextField draw a focus ring outside the error ring (packages/ui).
- D11: A4 keeps nickHelp under a free nickname (NicknameField is shared with the rename sheet).
- Q7: Suggest as a query of its own (`suggestHandlesQuery`).
- C9: the mock's verify/sign-up replays per the contract (fresh session or token, 503 while the first runs).
- C14 / request 009: `/me/consent` sends the app's `CONSENT_VERSION`, not `Me.currentConsentVersion`.
- The owner's copy question: the consent view's V1 lines ("right inside telebirr", "Cancelled = every birr back").
- A native review of the A2–A4 Amharic drafts (TODO(am-review), § Copy); F04f's SEC rows close with F33.
- The smoke's F32b step after the seed winner's OTP cap resets.

## 0.13.25 check (`fix/auth-retry-0.13.25`, 29 Nov 2026; the PM's brief, BACKLOG §3)
- **Sync 0.13.25** (7545680): drop-backend cda591f (B21h part A), wording only on verify's and sign-up's 503; no mark
  change.
- **A3 and A4: no behaviour change needed** (790a09f, six pins and a comment by each retry):
  - a busy 503 (status 503 + `INTERNAL` + `Retry-After`; `toProblem` never reads `detail`) goes again with the same key
    and body after the wait, up to 3 times; a gateway's 503 is never resent on its own;
  - never two sends at once, so never a 200/201 and a 503 for one key, and no same-key retry after an answer: A3's
    `submit` checks `verify.isPending`, and the render after the last digit already shows Verify loading (`submit`
    sets state as it sends); A4's Create has the tap latch and `loading`;
  - a refused sign-up (409, 422) keeps the token and the key, and the corrected body is judged afresh;
  - the app never counts a 503 as a wrong try (tries left come only from INVALID_CODE's `triesLeft`).
- **The auth mocks** (d9a957a; F33's follow-up C9): a same-key repeat while the first runs is 503 `INTERNAL` +
  `Retry-After` at once (before, it waited and replayed, or ran again: a wrong code sent twice counted twice and
  locked the number); a repeat after a 2xx mints a fresh session (the held one revoked: its access and refresh answer
  401, with no reuse alarm) or a new sign-up token (the first voided), within 2 minutes (verify) or 15 (sign-up),
  otherwise 400 CODE_EXPIRED or SIGNUP_TOKEN_INVALID; every verify is one of the number's checks, a 503 too, never a
  wrong try, and the 7th in 10 minutes is 429 RATE_LIMITED with `Retry-After`. The rules sit in the auth area
  (`ctx.repeats`), so `serve()`'s other writes are unchanged.
- **Not modelled by the mock:** another key's check of the same number, or another key's sign-up with the same token,
  while one runs (the handlers never yield between reading a body and answering); "a new code voids the last one's
  replay"; the same phone with another code within 2 minutes counted as a wrong try (the mock answers 422 only);
  session families (it revokes only the session it handed out); a scenario's 503 isn't counted as a check.

| test | what was broken |
|---|---|
| mock › verify: a same-key repeat while the first runs (503 at once) | red before the fix: [200, 200] |
| mock › verify: the same key after SIGNED_IN (a fresh session, the held one revoked) | red before: the same session replayed |
| mock › verify: the same key after PROFILE_REQUIRED (a new token, the first void) | red before: the same token replayed |
| mock › verify: a replay that may no longer mint (400 CODE_EXPIRED) | red before: 200 replayed |
| mock › verify: a 503'd verify is one of the 6 checks, never a wrong try | red before: the repeat ran again and locked the number (429 OTP_LOCKED) |
| mock › sign-up: a same-key repeat while the first runs | red before: [201, 201] |
| mock › sign-up: the same key after 201 (a fresh session; past 15 minutes 400) | red before: the same session replayed |
| mock › sign-up: refused 409 or 422 keeps the token | a 409 that used the token up |
| mock › sign-up: a token another key used (400) | the token kept after a sign-up |
| A3 › a busy 503, whatever its detail: the same key after the wait | `retry: false` |
| A3 › a gateway's 503: no resend on its own | retry on any error |
| A3 › the last digit and a tap on Verify at once: one send | `submit`'s pending guard and Verify's `loading` both off (3 sends) |
| A4 › a busy 503: the same key and body after the wait | `retry: false` |
| A4 › a double tap on Create: one send | the tap latch off (3 sends) |
| A4 › refused 409, then a free name: the same token and key | HANDLE_TAKEN sent back to A2 |

Runs (29 Nov): `pnpm check` PASS (30 tasks, none cached; miniapp 1,750 tests, `packages/api` 1,678); `pnpm build:mock`
then `playwright test --project=static e2e/auth.spec.ts` PASS, 38. Not run: the full `pnpm verify` and the
real-backend smoke (a mock and tests-only fix; no app code changed).
After merging main (F36's fresh demo account at sign-up, kept beside these rules; 52d8613): `pnpm check` PASS (30 tasks;
`packages/api` 1,677, miniapp 1,767); `pnpm build:mock` then `playwright test --project=static e2e/auth.spec.ts
e2e/acceptance.spec.ts` PASS, 44.
