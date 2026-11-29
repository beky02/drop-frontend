# F34c report: I5 Help & support with Report a problem

## Review brief
- **I5 `/help`** (`features/help/`, F6Help): search over the FAQ (`faq.ts`), the amber Report a problem row, Chat with us
  (`support-links.ts`: `https:` only) and Call us (`tel:`, `+` and digits, only once `/config` answers), Common
  questions (the board's five, word for word, the first answer's amounts from `defaultDrop` via `formatEtb`, plus
  "Lost your phone?" and, with the server's demo money only, "How do I get more demo money?"). `app/help/page.tsx`,
  the `/help` row's heading, `PAGE_MESSAGES.help`.
- **The report** (`report-sheet.tsx`, `use-report.ts`, `use-report-drop.ts`, `report-error.ts`): `?code=` →
  `dropByCodeQuery` → `dropMeQuery` → `bids[].bidId` when sent (B23b, unbuilt: today the drop goes alone);
  `POST /support/cases` (`packages/api/src/queries/support.ts`) with one key per report, kept while the outcome is
  unknown (no answer, 429, the busy 503: resent once on its own after `Retry-After`, matched on status and code), new
  for a changed report; each answer its line (403 FORBIDDEN, 422, 429 with its wait, busy, no answer; CONSENT_REQUIRED
  → A1 by the app-wide rule); "Sent" with the server's `caseId`, the message never echoed.
- **Outside `owns`:** `features/drop/drop-detail.tsx` and `features/result/result-screen.tsx` pass `?code=` to Help
  (D9; result.test's href); `lib/addis-date.ts` takes F34b's `useAddisDate` out of `fairness-screen.tsx` (D10).
- **Risk:** keys (tested in `mock.log`), the chat scheme (URL parse), the FAQ's money lines (amounts from `/config`;
  the refund and late-bid answers are the board's).
- **Contract 0.13.23** (the PM's addition, plan D12): synced; the mock's limits and break writes answer 409 `FLAG_OFF`
  while safer play is off; nothing in the app shows spend against a limit or holds a join or bid on an old break.
- **Owner's:** every line approved (29 Nov 2026, money-copy.md main e5cfeab), plan D13. Not done: Me's lost-phone note
  (F33, lane A's row), a support-team side.

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,558, api 1,648, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15 | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/help` 266.08 kB; `/drop` 281.26, `/drop/result` 274.86, `/fairness` 260.95; the largest `/drop/live` 282.54 kB | `pnpm size` |
| live build | PASS 31 (`/help` boots without the mocks) | `playwright test --project=live e2e/live-build.spec.ts` |
| e2e | PASS 214 (info with I5's 8, routes, messages, smoke × en, am) | `pnpm build:mock && playwright test --project=static e2e/{info,routes,messages,smoke}.spec.ts` |
| after the copy answers, 0.13.23 and the review fixes | PASS: `pnpm check` (miniapp 1,575, api 1,652, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15); build; size `/help` 266.54 kB, `/me/limits` 265.97, the largest `/drop/live` 282.54; live build 31; e2e 244 (info with I5's 10, routes, messages, smoke, settings with the mock's safer play on) | the same, plus `e2e/settings.spec.ts` |
| **final `pnpm verify`** (main 3000639 merged: F33's login and session) | PASS at b2067cd: miniapp 1,694, api 1,655, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 183; live build 31; static e2e 854 (no retries); dev 2. An earlier final verify (380b956, before F33) passed too: static 816 | `pnpm verify` under the lock |
| final size | PASS: `/help` 268.78 kB; the largest `/drop/live` 284.48 kB (F33's session code on every route) | `pnpm size` (in verify) |
| real-backend smoke | 17 passed, 1 failed. F34c's new step passes: Help from the live drop's code, the report's 201 and its case on Sent, the app's key replayed with the expected body (the drop's id) giving the stored case, and `PUT /me/limits` 409 `FLAG_OFF` with safer play off (0.13.23). The failure is F32b's claim: 429 RATE_LIMITED on the seed winner's SMS code (known) | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` |
| fee literals | none: `grep -nE "ETB 10\|ETB 168\|\b168\b\|\b1000\b\|16800\|\b10\b"` over `features/help/*.ts*` (not the tests) finds only `size-10`, the contract's 10 receipts and seconds to ms | grep |

## Self-review
- **Server is right:** "Sent" only after the 201; the form keeps its text on every error; the sheet can't close while
  the report is on its way.
- **Money:** the only amounts are FAQ 1's `{entry}` and `{max}`, `defaultDrop`'s santim through `formatEtb`; the
  answer waits for them (skeleton) and is left out when `/config` can't be read.
- **Clock:** no countdown; 429's wait is written once with core-ts `formatCountdown`; "today" uses the shared `useNow`.
- **Idempotency:** the key is made at the Send tap, kept for the automatic resend and Try again of the same report, new
  for a changed one or after "Sent"; tests read the keys in `mock.log`.
- **New values:** the drop line is the server's product and code; the day is the drop's `startAt` in Addis.
- **Async tests:** each waits for the request or the line it asserts on (`waitFor`, `findBy`).
- **Static export:** `useSearchParams` inside `<Suspense>` (the fallback is the page without a drop, so the exported
  HTML has the heading, search, report row and questions).
- **Boundaries and privacy:** no phone number is shown (the support line is only in the `tel:` href); bid ids only
  from the server's receipts; `?code=` only through `normalizeDropCode`.
- **Copy:** every string in `help` (en, am); none of the banned words; Amharic from the board by script, drafts
  marked in `copy.md`.
- **Screens:** the four states in en and am (below).
- **Docs:** the plan's files and AC rows match the code.

## Tests proven
Each behaviour broken once, its test red, then restored (`proofs-f34c.json`, `proofs-f34c-2.json`):

| test | what was broken |
|---|---|
| "from ?code= the report names the drop; served receipts go with it and are said" | the receipts' ids not sent |
| "receipts not served (today's server) …" | "your bids attached" said without receipts |
| "receipts not served (today's server) …" | the drop not sent |
| "429 with a long wait … Try again keeps the key" | a new key on every send |
| "no answer: resent once … a changed report gets a new key" | a changed report keeping the old key |
| "503 INTERNAL + Retry-After (the busy key, 0.13.22) …" | the busy 503 not resent |
| "still busy after the resend: its line …" | still busy read as no answer |
| "support:FORBIDDEN: its own line, and the next send is a new key" | FORBIDDEN read as the generic error |
| "support:FORBIDDEN / VALIDATION: … the next send is a new key" | a coded answer keeping the key |
| "429 with a long wait: its line with Retry-After's time …" | the wait ignored |
| "a chat link that isn't https: …" and `support-links.test` | chat accepting `http:` |
| `support-links.test` tel: rows | `tel:` keeping other characters |
| "the first answer's amounts are /config's defaultDrop …" | the entry as a literal |
| "the search keeps the questions that match …" and `faq.test` | a question shown for any word (the first version stayed green: rewritten with words in different questions) |
| "Send waits for a category and a message that isn't only spaces" | Send with only spaces |
| "Lost your phone? opens the report with My account chosen" | the link without My account |
| "signed out: the row asks to log in and goes to A1; no form" | a visitor given the form |
| "Sent shows the server's case id …" | "Sent" without the server's id |
| `support.test` "sends its key and the body …" | another body sent |
| result.test "Problem with this drop? … opens /help with it (F34c)" | the result's row without the code |

Not proven by a break: Call us waiting for `/config` (`fromServer`) — the fallback's empty number hides it as well, so
removing either guard alone leaves the test green; both are there.

After the owner's answers, the 0.13.23 sync and the review (`proofs-f34c-3.json`, `proofs-f34c-sync.json`,
`proofs-f34c-fix.json`):

| test | what was broken |
|---|---|
| "phase 1's demo money has its own question" | the demo question never shown |
| "with real money (`money.demo` false) there is no demo-money question" | the demo question shown with real money |
| me mock "answer 409 FLAG_OFF and change nothing …" | the limits write with safer play off; the break with it off |
| me mock "a key's answer stored while it was on still replays …" | the break with safer play off |
| room-state "safer play off: spend counted above both limits … holds nothing" | the limit check without safer play |
| "before the session settles the row decides nothing …" (Q1) | the row decided before the session settled |
| "the drop's read failed: the row says so …" (Q2) | a failed read as no drop |
| "Call us waits for /config's answer …" (Q7) | the demo question from the fallback |
| "a free default entry has no entry-fee question" (M1) | the fee question kept |
| "in am the first answer reads the board's line …" (M3) | the am line without its entry |
| "Sent shows the server's case id …" (D1) | the id allowed to break |
| "a drop starting today reads today" / "the row names the drop's day: a past day …" (S2) | the day always dated / always today |
| "a short 429 (Retry-After 1 s) is resent once …" (S4) | the short 429 not resent |
| "the case stored, its answer lost …" (Q3) | no answer not resent |
| links.test "helpHref …" (Q8) | the code not normalised |
| report-error.test "CONSENT_REQUIRED says nothing here …" (D3) | consent given a line |
| support-links.test tel: extension rows (SEC1) | the extension joined onto the line |

C1 (the typed receipts) is proven by the type check: an extra field fails `satisfies Schemas["MyDropState"]`.

## Screens
| frame | state | en | am | matches the frame? |
|---|---|---|---|---|
| F6Help | default (no drop; the first answer open; the 7th, demo money, last) | `help-default-en.png` | `help-default-am.png` | yes; Call us alone takes the row (the mock has no chat link) |
| F6Help | Chat with us and Call us (an `https:` chat link) | `help-chat-en.png` | `help-chat-am.png` | yes: the board's two-up row |
| F6Help | report filled (Galaxy A17, 1 bid attached from the mock's receipts) | `help-filled-en.png` | `help-filled-am.png` | the form is the kit's sheet (not on the board, D8) |
| F6Help | sent | `help-sent-en.png` | `help-sent-am.png` | kit's sheet; the case id whole on its line |
| F6Help | error (busy after the resend) | `help-error-en.png` | `help-error-am.png` | kit's sheet; the line above Try again |

After the final verify's first run (380b956): drop-backend's dev `/config` serves a placeholder support number
(`+2519XXXXXXXX`), which SEC1's fix would have dialled as `+2519`: a number with anything but phone characters now hides
Call us (`support-links.test`, proven). F33 merged on main (3000639): a visitor's row goes to A1 with `next` back to
Help and its drop (two tests, proven).

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper, security-reviewer (verdicts on
349bab7–9d9f02f: spec PASS, quality FAIL, design PASS, money PASS, contract FAIL, security PASS). Fixes in ef859df and
a55251a, each with a test proven red then green (above); not re-reviewed (the BLOCKER's fix is a typed fixture: an extra
field now fails the type check).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract (quality Q5) | BLOCKER | the staged receipts had `deadlineAt` and `balanceAfterSantim`, which `MyBidReceipt` doesn't allow | fixed: removed, the body typed `satisfies Schemas["MyDropState"]` |
| Q1 | quality | MAJOR | before the session settled, a user being signed in got the visitor's link to A1 | fixed: the row waits (busy) for the session; tested with the sign-in held |
| Q2 | quality | MAJOR | a failed drop read turned into a report without the drop | fixed: the row says so, the sheet holds Send with Try again; tested |
| C2 | contract | MINOR | the copy was at 0.13.22 while drop-backend had 0.13.23 | fixed: synced here (cfbced7, the PM's addition) |
| Q3 | quality | MINOR | no test of a stored case whose answer is lost | fixed: `support:LOST` gives one case and its id |
| Q4 | quality | MINOR | the busy and latch tests wait in real time | follow-up: fake timers there (each 1–4 s now, within the 4 s timeout) |
| Q6 / S7 | quality, spec | MINOR | Help imported other features' helpers; `useDefaultDrop`'s comment said I1 only | fixed: `addisDay` to `lib/addis-date.ts`, the hook to `config/`, its comment names I1 and I5 |
| Q7 | quality | MINOR | the demo question read the fallback before `/config` answered | fixed: the server's answer only; tested |
| Q8 / S3 | quality, spec | MINOR | Detail's link fell back to the drop id; no test of Detail's href | fixed: one `helpHref` in `lib/links.ts` (tested) at both rows |
| D1 | design | MINOR | the case id broke mid-group | fixed: the id in one nowrap span (`<id>` markup in the line); tested |
| D2, D3 | design | MINOR | row title 14 px; gaps 12 px | fixed: 15 px; 10 px |
| D4 | design | MINOR | the two-up Chat · Call row not shot | fixed: `help-chat-{en,am}` |
| D5 | design | MINOR | screens before the 7th question | fixed: re-shot at the final commit |
| M1 | money | MINOR | a free default entry would read "The ETB 0 entry fee" | fixed: no entry-fee question; tested |
| M2 | money | MINOR | from `?code=`, the first answer's max is the default drop's, not that drop's | the owner's approved line reads `defaultDrop` (D2, D13): asked again in the hand-over |
| M3 | money | MINOR | no am test of the amounts line | fixed: exact am line |
| S1, S6 | spec | MINOR | the plan and brief missed the 7th question; no Gaps or Deviations | fixed |
| S2 | spec | MINOR | the row's day untested | fixed: a past day and today |
| S4 | spec | MINOR | the short 429 resend and CONSENT_REQUIRED untested | fixed: the short 429; `reportLine` returns nothing for consent |
| S5 | spec | MINOR | README's row | the PM's (lane mode) |
| SEC1 | security | MINOR | an extension in the support line would be dialled onto it | fixed: only the leading number; tested |

Notes: the demo answer says choose “My balance” while the chip reads "My balance or a payment" (the owner approved it
as written; design and spec raised it). "today" on the report row reads the phone's clock (no server offset on this page).
Five copies of the busy-503 delay now exist (join, bid, limits, rename, help): one in `packages/api` is a follow-up.

## Deviations from the design
- **The report form, "Sent" and the errors** are the kit's sheet: the board draws I5's page only (plan D8).
- **The kit's BackBar and SearchField** (white 56 px bar, 22 px title; 16 px field radius) differ from the board's
  52 px paper bar and 14 px field; cards round to the 16 px token (the board's 18).
- **Call us alone takes the row** while `/config` has no chat link (today's).

## Gaps
- **Not re-reviewed:** the review fixes (ef859df, a55251a), the 0.13.23 sync (cfbced7) and its mock change (7b60c21),
  the placeholder number and the smoke step (cbc02d5), the visitor's `next` (b2067cd).
- **Lane A's file:** `lib/session.test.ts` got one line (the mock's safer play on for its sample `PUT /me/limits`);
  it merged cleanly with F33.
- **Receipts:** "1 bid attached" in `help-filled` comes from the mock's B23b receipts; today's server sends none, so
  nothing is attached and the line isn't shown (tested).
- **Q2's dropMe failure** shares the drop's failed state (receipts aren't served yet, so it can't happen today).

## Follow-ups
- One busy-503 delay in `packages/api` for join, bid, limits, rename and help.
- Fake timers in help's busy and latch tests (Q4).
- M2: the first answer's max from the `?code=` drop's own terms, if the owner wants it (else the approved line stands).

## Contract requests
None (B23b's receipts are in the contract, unbuilt).
