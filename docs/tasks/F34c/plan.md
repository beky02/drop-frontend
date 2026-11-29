# F34c plan: I5 Help & support with Report a problem

> **auto-approved** (chain and lane mode, lane B, the PM, 29 Nov 2026). One task, no split (the owner: lean tasks).
> The copy waited for the owner (four questions through the PM); **all approved, 29 Nov 2026** (money-copy.md, main
> e5cfeab), with a 7th question for phase 1 only. **Added by the PM:** contract 0.13.23 (D12).

## Understanding
I5 (`/help`, F6Help) replaces today's placeholder. A player searches the common questions, opens an answer, reaches
the team by chat (only an `https:` chat link from `/config`) or by phone (`tel:` from `/config`), and reports a
problem. From a drop (`?code=`) the report knows the drop, its day and, once the server sends bid receipts (B23b),
the player's bids. The report is `POST /support/cases`: one Idempotency-Key per send, kept for a resend of the same
report while its outcome is unknown (no answer, 429, the busy 503), and the server's `caseId` on "Sent". Every error
answer has its own line; nothing is shown as sent before the 201.

## Doc conflicts and decisions
- **D1 Copy.** Only the board's title, search, report, reportSub, chat, call and faqTitle and its five FAQ pairs have a
  source (F6Help, en and am). Everything else is a draft until the owner answers (the PM has the four questions:
  FAQ, form, errors, Me's lost-phone note). AC 3 holds the merge until then. New Amharic is drafted and marked
  `TODO(am-review)`; the board's Amharic is copied by script.
- **D2 Amounts in the FAQ (lead's spec fix 3).** The board's "ETB 10" and "ETB 168" are read from `/config`'s
  `defaultDrop` (`entryFeeSantim`, `maxSpendSantim`, as sent) through `formatEtb`, as on I1 (F34b's `useDefaultDrop`).
  The first answer shows only once `defaultDrop` is known (a skeleton line meanwhile; the question is left out when
  `/config` can't be read: no answer without its numbers, and no new copy).
- **D3 403 has two codes (lead's spec fix 1).** CONSENT_REQUIRED goes to A1 by the app-wide QueryClient rule
  (design-spec §6, `lib/query-client.ts`), as every request; the form keeps the text. The spec's "its own line" would
  contradict §6 (asked in Q3; built as §6). FORBIDDEN (suspended or closed) gets its own line.
- **D4 The busy key (lead's spec fix 2; contract 0.13.22, the PM).** A 503 `INTERNAL` with `Retry-After` (matched on
  the status and the code, never `detail`) and a short 429 are resent once on their own with the same key after the
  wait, as F34b's limits and F30c's rename; a still-busy answer shows its line, and Try again reuses the key. A changed
  report (category, message) gets a new key: the same key with another body is 422.
- **D5 The report's drop (lead's spec fix 4).** `?code=` → `normalizeDropCode` → `dropByCodeQuery` (the drop's id,
  product, code, `startAt`) → `dropMeQuery` (signed in only) → `bids[].bidId` when the server sends `bids` (B23b,
  `x-implemented: false`: absent today, so nothing is attached and "your bids attached" isn't said). At most 10 ids,
  as the contract allows (the latest 10). An unknown or unreadable code is a report without a drop (no error on the
  page: the drop is optional in the contract).
- **D6 Call us (lead's spec fix 5).** Shown only once `/config` answers (`fromServer`) with a phone; the `tel:` URI keeps
  `+` and digits only. Chat with us only for a `chatUrl` whose protocol is `https:`; with one button alone it takes the
  row.
- **D7 The board's first answer starts open** (`open: 0`): built the same, one open at a time.
- **D8 The form is a sheet** (the kit's Sheet): the board shows I5's page only. The report row opens it; the drop line,
  the category choices, the message, the note and Send; "Sent" replaces the form in the same sheet. A signed-out
  visitor's row reads "Log in to report a problem." and goes to A1 (`/welcome/`, F33's entry).
- **D9 `?code=` reaches Help.** The drop's and the result's "Problem with this drop?" rows open `/help/` today; they
  pass `helpHref` `/help/?code=<code>` (the kit's `internalPath` keeps it internal).
- **D10 The day.** "today" when the drop's Addis day is today, else the day as H2 and I2 write it (en "Nov 28", am the
  Ethiopian month and day). F34b's `useAddisDate` moves from `fairness-screen.tsx` to `lib/addis-date.ts` so both read
  one hook.
- **D11 `/help`'s routes.ts row** keeps task `F34` (routes.md's), as F34b's D13.
- **D12 Contract 0.13.23** (the PM, 29 Nov 2026; B20c part 1, safer play off; descriptions only): synced here. The mock's
  `PUT /me/limits` and `POST /me/break` answer 409 `FLAG_OFF` and change nothing while `flags.saferPlay` is false (a
  stored answer replays first). Checked, nothing else to build: the limits screen, Me's limits row, the join sheet's
  spend line and the live room's today line and limit check are all behind `saferPlay`; the client shows the break
  screen only after a server `ON_BREAK`/`EXCLUDED`, never from `Me.breakUntil` or the live `you`, so an old break never
  holds a join or a bid. Tests that write limits or breaks turn the mock's flag on.
- **D13 The owner's answers (29 Nov 2026):** every line as drafted (the board's five word for word); a 7th, "How do I
  get more demo money?", only with `/config`'s demo money (from the server, never the fallback); CONSENT_REQUIRED → A1
  with no line; Me's lost-phone note comes back in F33 (lane A's row).
- **Assumptions:** search matches the question and the answer text of the current language, case-insensitive, on
  trimmed input; a search hides questions, never the report or contact rows. The message trims nothing on send (the
  server checks "not only spaces"); Send is disabled while it is only spaces.

## Design
- **Contract → api:** `postSupportCase(api, { key, body, middleware })` in `packages/api/src/queries/support.ts`
  (`POST /support/cases`, `idempotencyHeader(key)`), with `support.test.ts`. No read, no query key.
- **Mock:** `mocks/areas/support/**` already serves the 201 and declares 401, 403, 422, 429 and the 503; scenarios
  `support:FORBIDDEN`, `support:VALIDATION`, `support:RATE_LIMITED`, `support:INTERNAL` (Retry-After) and
  `support:NETWORK` come from the declared errors. Receipts: the test overrides `GET /drops/{dropId}/me` with a body
  that has `bids` (the contract's shape), since `mocks/areas/join/**` isn't F34c's.
- **Feature `features/help/`:**
  - `help-screen.tsx`: `HelpScreen({ api, session })`, `?code=` by `useSearchParams` (the page's Suspense); BackBar
    "Help & support" (back to Me), SearchField, the report row (amber), chat and call, Common questions.
  - `faq.ts`: the questions' keys and `matchesQuery(query, text)`.
  - `support-links.ts`: `chatHref(url)` (https: only) and `telHref(phone)` (`+` and digits).
  - `use-report-drop.ts`: the drop and its receipts from `?code=` (D5).
  - `use-report.ts`: the send (`useMutation`; the key per report, kept while the outcome is unknown; D4).
  - `report-sheet.tsx`: the form and "Sent"; `report-error.ts`: an error → its line.
- **Errors → lines:** FORBIDDEN `help.eForbidden`; VALIDATION `help.eInvalid`; RATE_LIMITED `help.eRate` ({time} from
  `Retry-After`, `formatCountdown`); 503 busy `help.eBusy`; NETWORK `help.eNoAnswer`; anything else `common.errorTitle`;
  CONSENT_REQUIRED → A1 (D3); UNAUTHENTICATED → the session's rule (signed out → the visitor's row).
- **Keys:** made at the Send tap; the same on the automatic resend and on Try again for the same report; new for a
  changed report or after "Sent".
- **ETB amounts:** FAQ 1's `{entry}` (`defaultDrop.entryFeeSantim`) and `{max}` (`defaultDrop.maxSpendSantim`), both
  `formatEtb`. No other amount.
- **i18n:** `help` (en, am): `title search report reportSub reportSubBids reportNone reportVisitor chat call faqTitle
  noMatch q.0–6 a.0–6 lostLink today formTitle formDrop formBids about cat.{BID,PAYMENT,PRIZE,ACCOUNT,OTHER}
  message messageHelp note send sentTitle sentBody sentRef sentDone eForbidden eInvalid eRate eBusy eNoAnswer`.
- **Route:** `app/help/page.tsx` → `<WithMessages add={PAGE_MESSAGES.help}>` + Suspense; `routes.ts` `/help` gets its
  `headingKey`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| F6Help | `/help/` | default (no drop; the first answer open) | the mock's default | `help-default-{en,am}` |
| F6Help | `/help/?code=` | report filled (the drop, a category, a message) | `?code=` of the sample drop, the sheet filled | `help-filled-{en,am}` |
| F6Help | `/help/?code=` | sent | the 201 | `help-sent-{en,am}` |
| F6Help | `/help/` | error (busy after the resend) | `support:INTERNAL` twice | `help-error-{en,am}` |
| F6Help | `/help/` | search with no match, the signed-out row | unit tests | — |

## Files
- `apps/miniapp/app/help/page.tsx`: the screen in place of the placeholder.
- `apps/miniapp/src/features/help/{help-screen.tsx,faq.ts,support-links.ts,use-report-drop.ts,use-report.ts,report-sheet.tsx,report-error.ts,help.test.tsx,support-links.test.ts}`.
- `packages/i18n/src/messages/help/{en,am}.json`: I5's copy.
- `packages/api/src/queries/support.ts` and `support.test.ts`: the send.
- `e2e/info.spec.ts`: I5's four states.
- `apps/miniapp/src/routes.ts` (`/help` row), `apps/miniapp/src/lib/page-messages.ts` (its entry).
- `docs/tasks/F34c/{plan,report,copy}.md`, the spec (the lead's fixes).
- **Outside `owns`** (listed for the PM):
  - `apps/miniapp/src/features/drop/drop-detail.tsx`, `apps/miniapp/src/features/result/result-screen.tsx` and
    `result.test.tsx`: Help's link with `?code=` through `lib/links.ts`'s new `helpHref` (D9, review Q8; `links.test.ts`);
  - `apps/miniapp/src/lib/addis-date.ts` (new): `useAddisDate` and `addisDay` from `fairness-screen.tsx` and
    `fairness-view.ts` (D10, review Q6; `fairness-view` still exports `addisDay`);
  - `apps/miniapp/src/config/use-default-drop.ts`: moved from `features/how/` (review Q6), `how-screen.tsx`'s import;
  - the 0.13.23 sync (D12): `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`,
    `packages/live/src/ws-types.ts`; the mock's `areas/me/handlers.ts` and its `handlers.test.ts`, `contract.test.ts`,
    `store.test.ts`; `features/limits/limits.test.tsx`, `features/live/room-state.test.ts`, `e2e/settings.ts`;
  - **`apps/miniapp/src/lib/session.test.ts` (lane A's `lib/session*`)**: one line turning the mock's safer play on
    in the parallel-401 test, whose sample write is `PUT /me/limits` (D12).

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 | `help.test.tsx` "from ?code= the report names the drop and its day; receipts served → their ids sent" | the request body's `dropId` and `bidIds` |
| 1 | `help.test.tsx` "receipts absent: no bids attached, no 'your bids attached'" | `bidIds` absent, the sub without the clause |
| 1 | `help.test.tsx` "one key per send; no answer → Try again sends the same key; a changed message a new key" | `mock.log` keys |
| 1 | `help.test.tsx` "503 INTERNAL + Retry-After is resent once with the same key and lands" | two posts, one key, Sent |
| 1 | `help.test.tsx` "each error answer shows its line" (FORBIDDEN, VALIDATION, RATE_LIMITED with its wait, busy twice) | the line text |
| 1 | `support-links.test.ts` "only https: chat; tel: from config" + `help.test.tsx` "Chat hidden for null/http/javascript; Call only once /config answers" | hrefs |
| 1 | `help.test.tsx` "Sent shows the server's caseId" | the 201's id on screen |
| 1 | `help.test.tsx` "search filters the questions; no match says so" | rows shown |
| 1 | `help.test.tsx` "FAQ 1's amounts from defaultDrop" | another `defaultDrop` → its amounts |
| 1 | `support.test.ts` "postSupportCase sends the key and the body" | the request |
| 2 | `e2e/info.spec.ts` help default, filled, sent, error × en, am with `checkScreen()` | screenshots |
| 3 | `copy.md` (generated) and the owner's answers recorded there | — |
| 4 | the lean gate, the panel, the final verify; `grep` for fee literals in `features/help` | report.md |

## Risks
- **Money:** the FAQ's amounts from `/config` only (D2, grep); the refund and late-bid answers are the board's, sent to
  the owner (money copy, Q1).
- **Keys:** a Try again after editing must not reuse the key (tested); the resend keeps it (tested).
- **Security:** chat `https:` only (URL parse, protocol compare); `tel:` from `+` and digits; the message is never
  echoed back (Sent shows the id only); `bidIds` only from the server's receipts; `?code=` only through
  `normalizeDropCode`.
- **Privacy:** no phone number but the support line from `/config`.
- **a11y:** the accordion's `aria-expanded`, the form's labels and error `role="alert"`, 48 px targets
  (`checkScreen()`).
- **Bundle:** one screen and a small hook set; `/help` measured in the gate.

## Out of scope
The support team's side (admin), a live chat, links to Help from fairness or the result beyond `?code=`, Me's
lost-phone note (lane A's row, Q4), a suspended account's own screen (BACKLOG §2).

## Sub-tasks
None (the owner: lean tasks; the lead's L, ~3.5 h).
