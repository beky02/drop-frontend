# F34c report: I5 Help & support with Report a problem

## Review brief
- **I5 `/help`** (`features/help/`, F6Help): search over the FAQ (`faq.ts`), the amber Report a problem row, Chat with us
  (`support-links.ts`: `https:` only) and Call us (`tel:`, `+` and digits, only once `/config` answers), Common
  questions (the board's five, word for word, the first answer's amounts from `defaultDrop` via `formatEtb`, plus
  "Lost your phone?"). `app/help/page.tsx`, the `/help` row's heading, `PAGE_MESSAGES.help`.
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
- **Owner's:** all copy beyond the board's lines and FAQ is a draft (four questions with the PM, 29 Nov 2026); AC 3
  holds the merge for the answers. Not done: Me's lost-phone note (lane A's row), a support-team side.

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,558, api 1,648, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15 | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/help` 266.08 kB; `/drop` 281.26, `/drop/result` 274.86, `/fairness` 260.95; the largest `/drop/live` 282.54 kB | `pnpm size` |
| live build | PASS 31 (`/help` boots without the mocks) | `playwright test --project=live e2e/live-build.spec.ts` |
| e2e | PASS 214 (info with I5's 8, routes, messages, smoke × en, am) | `pnpm build:mock && playwright test --project=static e2e/{info,routes,messages,smoke}.spec.ts` |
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

## Screens
| frame | state | en | am | matches the frame? |
|---|---|---|---|---|
| F6Help | default (no drop; the first answer open) | `help-default-en.png` | `help-default-am.png` | yes; Call us alone takes the row (the mock has no chat link) |
| F6Help | report filled (Galaxy A17, 1 bid attached from the mock's receipts) | `help-filled-en.png` | `help-filled-am.png` | the form is the kit's sheet (not on the board, D8) |
| F6Help | sent | `help-sent-en.png` | `help-sent-am.png` | kit's sheet |
| F6Help | error (busy after the resend) | `help-error-en.png` | `help-error-am.png` | kit's sheet; the line above Try again |

## Contract requests
None (B23b's receipts are in the contract, unbuilt).
