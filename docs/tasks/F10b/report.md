# F10b — report

## Review brief
- **What:** F3 How it works (`/settings/how`, static copy, no amounts) and F4 Fairness (`/settings/fairness`): the
  pledge, how the winner is decided, how the log is kept, the recent drops; with `?id=` one drop's bid log, final
  hash, day hash (membership check), links to the log CSV / drop terms / day root, and the verifier commands with
  `--final`. D1–D4 get "See the bid log". Help (F6) moved to F10d at the gate.
- **Files:** `apps/miniapp/src/features/fairness/*` (screen, drop log, view), `features/how/*`, `lib/public-links.ts`,
  `lib/drop-id.ts`, `lib/api.ts` (`API_BASE_URL`), `components/back-header.tsx`, `features/result/result-screen.tsx`;
  `packages/api/src/queries.ts` (`bidLogQuery`, `dailyRootQuery`, keys, `DailyRoot`); mock fixtures/handler (D10);
  i18n `how.*`, `fairness.*`, `result.bidLog`, a `time` date format; `e2e/fairness.ts`, `e2e/screens.spec.ts`.
- **Risk:** hrefs built from data (D5: API base + contract path + UUID/date checked, from API answers only); rule 9
  in the bid rows (`shownMask` or "number hidden"); the D3 fixture change touches F08a's D3 (closedAt now null).
- **User's decisions (gate):** split to F10d; no hash recompute on the phone (membership only, D3); the English copy
  as drafted; contract request 017 for receipts and a cancelled drop's end.
- **Not done on purpose:** F6/Report a problem (F10d), SHA-256 on the phone, winners with delivery photos (request
  011), a public home for the verifier scripts (B11 follow-up 9), a cancelled drop's day hash (request 017).

## Automated gate
| Check | Commit | Result |
| --- | --- | --- |
| `pnpm check` | b9f8f2d | PASS: typecheck, lint (0 errors, 4 old warnings), unit, golden, i18n key check, contract types, Prettier, static export (source) |
| `pnpm verify` #1 | b9f8f2d | PASS, no retries: unit 3,330 (api 1,246, core-ts 164, ui 499, miniapp 990, live 222, others 209), live build 14, static 370 (e2e + axe), dev 2, stories 260 |

Size-limit, live build, gzipped first load (budget 300 kB; compare F10a's run #2): `/drop/live` 274.68 (F10a 271.22),
`/drop` 273.64, `/drop/wait` 265.71, `/drop/result` 265.7, `/` 265.37, `/claim` 265.32, `/settings/fairness` 264.75,
`/settings/limits` 264.29, `/settings` 263.61, `/settings/how` 258.12, `/welcome` 256.14, `/settings/help` 252.14,
`/practice` 252.12, `/wallet` 252.1. Every route +~3.4 kB: the new strings (both locales on every route, F10a P1).

| `pnpm verify` #2 (after the review fixes) | 7684c80 | PASS: unit 3,339 (miniapp 999), live 14, static 401 (e2e + axe over every F3/F4 state), dev 2, stories 260. **1 flaky:** "Fairness listOffline has no axe violations in en" passed on retry; its first error was `ENOSPC: no space left on device` writing a Playwright trace (the disk is at 100 %, 1.4 GB free), not an axe violation |

Size-limit after the fixes (run #2): `/drop/live` 274.81, `/drop` 273.76, `/drop/result` 265.83, `/drop/wait` 265.83,
`/` 265.5, `/claim` 265.44, `/settings/fairness` 265.37, `/settings/limits` 264.41, `/settings` 263.73,
`/settings/how` 258.26, `/welcome` 256.27, `/settings/help` 252.27, `/practice` 252.25, `/wallet` 252.23.

Panel: spec-verifier, quality-reviewer, security-reviewer, design-match, a11y-i18n, perf-budget, contract-keeper.
Not run: money-reviewer (no amount added or changed: the result screen gains a link only, F3/F4 show none, a test
asserts it) and live-clock-reviewer (no live, clock or bid code touched).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | Moved to F10d | Gate Q1 (plan D1); `docs/tasks/F10d/spec.md`; receipts in request 017 |
| 2 | Met | `fairness.test.tsx` › "links the log CSV, the terms and the day hash to the API with the result's dropId and its Addis day (AC 2)", "an id that isn't a UUID reads nothing and links nothing", "the links carry the drop id the API answered with, not the page's", "the day's hash not published yet …" (no day link); `public-links.test.ts`; `fairness-view.test.ts` (Addis day boundary): all PASS |
| 3 | Met for F3/F4 | `how.test.tsx`, `fairness.test.tsx` (23), `result.test.tsx` (bid-log link); every Screens row in am and en (below); axe over every F3/F4 state in `e2e/a11y.spec.ts`; design-match PASS |

## Screens
No exported frames: compared with design-spec §4 F3/F4 and the plan's Copy. All in `e2e/screenshots/`, 360 × 800.
| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| F3 | default, more (scrolled) | `how-{default,more}-am` | `how-{default,more}-en` | yes |
| F4 | general, recent, listOffline, listEmpty | `fairness-…-am` | `fairness-…-en` | yes |
| F4 | drop, dropLog, dayPending, dayUnknown, noBids | `fairness-…-am` | `fairness-…-en` | yes |
| F4 | notOver, upcoming, neverStarted, notFound, offline | `fairness-…-am` | `fairness-…-en` | yes |
| D1–D4 | "See the bid log" | `result-*-am` | `result-*-en` | yes (text button under the primary) |

## Review findings
One pass on `b9f8f2d`. Verdicts: design-match PASS, security PASS, perf-budget PASS, contract-keeper PASS,
spec-verifier FAIL (S1), quality FAIL (Q1, Q2), a11y-i18n FAIL (A1). Fixes in `c895e08`, each proven by a test that
fails without it (Tests proven, below); **not re-reviewed** (no re-review for fixes, the user's standing rule).
| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| S1 | spec | MAJOR | F3 said the entry fee comes back only if cancelled; TDD §0 and the contract refund it when postponed too | fixed in c895e08 after the user's yes ("cancelled or postponed") |
| Q1 | quality | MAJOR | a failed background re-read of the result replaced the cached page with G3 | fixed in c895e08 (data first) |
| Q2 | quality (S3 spec) | MAJOR | no test for day hash failing, Show more failing, the result's generic error, "not in that day's hash"; plan and e2e comments claimed one | fixed in c895e08 (4 component tests; comments corrected) |
| A1 | a11y | MAJOR | focus fell to `<body>` when the last Show more removed the button | fixed in c895e08 (focus to the first new row) |
| SEC1 | security | MINOR | an unchecked `finalHash` went into a shell command | fixed in c895e08 (64-hex only) |
| C2 | contract (D4 design) | MINOR | `--final` filled from the result even when no published root anchors it; the day's link shown before the day is published | fixed in c895e08 (commands and day link only when the published day lists the drop; `--final` from that line) |
| P1 | perf (Q3 quality) | MINOR | the bid log re-read every page on each focus | fixed in c895e08 (ended: read once; running: 30 s) |
| Q4 | quality | MINOR | no result and a failed drop read showed "hasn't ended" | fixed in c895e08 (G3 / generic) |
| S4 | spec | MINOR | "10 bids" though ladders are 1–10 | fixed in c895e08 after the user's yes ("up to 10") |
| A4 | a11y (D6 design) | MINOR | the bid list had no heading of its own | fixed in c895e08 ("Bids", user approved) |
| D5 | design (A8 a11y) | MINOR | not-available link read "Fairness", as the h1 | fixed in c895e08 ("See recent drops", user approved) |
| D3 | design | MINOR | "run the verifiers:" with no command after it | fixed in c895e08 ("The commands appear once …", user approved) |
| D1 | design | MINOR | the underline ran through Ethiopic glyphs | fixed in c895e08 (`underline-offset-4`) |
| A3 | a11y | MINOR | a second Show more failure wasn't announced | fixed in c895e08 (`key={errorUpdateCount}`) |
| A5 | a11y | MINOR | lists without `role="list"` (VoiceOver drops it) | fixed in c895e08 |
| A6 | a11y | MINOR | `--final`/`OK` read as Amharic | fixed in c895e08 (`<code lang="en">`) |
| A7 | a11y | MINOR | axe ran only on first paint | fixed in c895e08 (axe over every F3/F4 state) |
| Q6 | quality | MINOR | a second hard-coded time zone | fixed in c895e08 (`TIME_ZONE`) |
| Q7 | quality | MINOR | a magic id shared by two components | fixed in c895e08 (`useId`, the list's own heading) |
| Q9 | quality | MINOR | loose assertions (final hash, running drop rows) | fixed in c895e08 |
| S2 | spec | MINOR | the AC 2 test couldn't tell the API's id from the page's | fixed in c895e08 (a test with a different body id) |
| D2/S5 | design, spec | MINOR | copy differed from or was added to the approved Copy | recorded in plan Copy; "these files" approved |
| S6 | spec | MINOR | plan Files list wrong; backlog rows not ticked | plan corrected; backlog at finish |
| SEC2 | security | MINOR | `http:` base accepted in a live build | follow-up (already backlog F12: require https, F01d Q8/SEC4) |
| Q5 | quality | MINOR | `publicLinks` throws in render on a misconfigured base | follow-up (with SEC2, F12) |
| Q8 | quality | MINOR | limits screen keeps its own copy of BackHeader | follow-up |
| P2 | perf | MINOR | the bid log waits for the result (one 3G round trip) | follow-up |
| P3 | perf | MINOR | rows not memoised; DOM grows with each page | follow-up |
| P4 | perf | MINOR | both locales on every route (+3.29 kB) | follow-up (already backlog F10a P1) |
| C1 | contract | MINOR | the mock puts a cancelled-after-start drop in no day's root | follow-up (mock; with request 017) |
| C3 | contract | MINOR | the mock's log.csv has no genesis for a live drop with no bids | follow-up (mock) |
| A2 | a11y | MINOR | no announcement of the rows Show more adds | covered by A1's focus move |

Notes: the WebView leaves the app on a file link (plan D11; reviewers asked to check telebirr's Back) · a CLOSED drop's
result is 409 so F4 says "hasn't ended" briefly · the bid times show no date if a drop crosses midnight · a live drop's
log grows only on re-read · Amharic notes from a11y-i18n for the copywriter (Follow-ups) · "Wi-Fi" breaks at the hyphen
in G3 (backlog F08a D5).

## Gaps
- "This drop isn't in that day's hash" has no screenshot: the mock's root is built from the same results (component
  test only).
- The file links aren't followed in mock builds (MSW doesn't answer navigations) and nobody has tried them in telebirr's
  WebView (download or raw text, and Back).
- No hash is recomputed on the phone (gate Q2): the page shows what the server published; the verifiers are the check.
- A cancelled drop's day hash can't be shown until request 017 (`endedAt`).

## Self-review
- Server is right: no writes in F10b; every value shown is an API answer (result, root, log), nothing patched.
- Money: no amount anywhere on F3/F4 (a test asserts no "ETB" on F3); no santim maths, no literals.
- Clock: no countdown; bid times are absolute (`useFormatDate(…, "time")`, Addis); no timers, no `Date.now()`.
- Idempotency: none (no writes).
- New values: the links use `result.dropId` (or the running drop's `drop.id`) and `addisDay(result.closedAt)`; grep:
  the page's `?id=` reaches only the reads (`dropQuery`, `resultQuery`, `bidLogQuery`), never `publicLinks`.
- Async tests: each fairness test waits for its state's text (found / pending / unknown / rows) before asserting.
- Static export: `useSearchParams` inside `<Suspense>` (fallback = h1 + G1); no dynamic segments; `pnpm check`'s
  static-export source check passes.
- Boundaries and privacy: no new package imports; other bidders' numbers only as `shownMask(phoneMask)`, else
  "Verified telebirr user · number hidden"; a test asserts no full number in the rows.
- Copy: every string through `packages/i18n` (am + en); no banned word (grep); the shell commands are code, marked
  `lang="en" translate="no"`, not copy.
- Screens: every row of the plan's table in am and en (`pnpm screens --grep "how-|fairness-|result-"`, 58 passed).
- Docs: plan Files and AC → tests updated to the code (the `time` format, `DailyRoot`, the `recent`/`upcoming` rows;
  the uppercase-id test dropped: the mock can't serve a mismatched id).

## Tests proven
Each test below failed against the break named, then passed once restored.
| Test | What was broken |
| --- | --- |
| `store.test.ts` › "D1/D2's log has its total bids, ends with its winner and its final hash", "D3 … chain", "log.csv: the genesis row …" | run before the fixture change (no logs for ended drops, D3 per 0.11 fixture): 6 failed |
| `queries.test.ts` › "bidLogQuery pages … from the last seq (exclusive)", "a full last page asks once more" | next page param `seq + 1` |
| `queries.test.ts` › "dailyRootQuery … a day not published yet is null" | 404 no longer mapped to `null` |
| `public-links.test.ts` › "refuses an id or a date the contract wouldn't take" | the UUID check removed; then the day check removed |
| `fairness-view.test.ts` › "20:59:59.999Z is still that day; 21:00:00.000Z is the next" | `timeZone: "UTC"` |
| `fairness-view.test.ts` › "found only for the same dropId with the same final hash" | compare the hash only |
| `how.test.tsx` › "names no amount" | "ETB 168" added to the intro |
| `fairness.test.tsx` › "links the log CSV, the terms and the day hash … its Addis day (AC 2)" | the day from the phone's clock (`new Date()`) instead of `closedAt` |
| `fairness.test.tsx` › "an id that isn't a UUID reads nothing and links nothing" | `isDropId` check removed from `DropLog` |
| `fairness.test.tsx` › "phone numbers: the API's mask … else number hidden" | the mask dropped (always "number hidden") |
| `fairness.test.tsx` › "the bid log pages on from the last seq" | Show more never rendered |
| `result.test.tsx` › "D1–D4: See the bid log …" | run before the link existed: 4 failed |
| `result.test.tsx` › "a drop that never started has no chain, so no bid log link" | the `finalHash` condition removed |
| `fairness.test.tsx` › "a failed re-read keeps what the page already showed" (Q1) | `isError` checked before the data |
| `fairness.test.tsx` › "no result yet and the drop can't be read: G3" (Q4) | the drop's failure ignored |
| `fairness.test.tsx` › "the bid log pages on …" focus assertions (A1) | no focus move after Show more |
| `fairness.test.tsx` › "a final hash that isn't 64 hex characters is never put in a command" (SEC1) | the hex check removed |
| `fairness.test.tsx` › "the day's hash not published yet …" (D4) | the day's link shown before publication |
| `fairness.test.tsx` › pending, failed and missing day tests (C2) | the commands shown with an unanchored hash |
| `fairness.test.tsx` › "an ended drop's log is read once" (P1) | `staleTime: 0` for an ended drop |
| `fairness.test.tsx` › "the day's hash can't be read …" (Q2) | a failed day read shown as loading |
| `fairness.test.tsx` › "Show more fails …" (Q2) | the failure alert never rendered |
| `fairness.test.tsx` › "the links carry the drop id the API answered with" (S2) | the links built from the page's `?id=` |

## What changed
- `/settings/how` (F3): the rules in plain words, no amounts; "refunded if cancelled or postponed", "up to 10 bids".
- `/settings/fairness` (F4): pledge, winner, log, recent drops; with `?id=` the drop's final hash, its day hash
  (membership check), the bid log 100 rows a page, the CSV/terms/day files and the verifier commands with `--final`
  only when that day is published and lists the drop.
- `bidLogQuery`, `dailyRootQuery` (public, no token); `publicLinks` from the API base and API values only.
- D1–D4: "See the bid log"; mock: logs for the ended drops, D3 per 0.12.0.
- Help (F6) split to F10d; contract request 017 written.

## Deviations from the design
- No frames exist for F3/F4: the layout follows design-spec §4 and the card pattern of F2/F5 (design-match PASS).
- F4 "winners" without delivery photos: the recent drops' winner handles (plan D8, request 011).
- No link to the verifier scripts: no public address yet (plan D7, B11 follow-up 9).
- A cancelled drop shows no day hash (plan D6, request 017).
- The approved F3 copy changed at review with the user's yes (S1 postponed, S4 "up to 10"), and three F4 strings were
  added (plan Copy).

## Contract requests
- [017 — the caller's bid receipts, and when a drop ended](../../contract-requests/017-my-bid-receipts-and-ended-at.md)
  (proposed): `MyDropState.bids` for F10d's receipts, `DropResult.endedAt` for a cancelled drop's day hash. Needs a
  drop-backend task; then `pnpm contract:sync` as its own PR.

## Follow-ups
Copied to `docs/tasks/BACKLOG.md` ("From F10b", F12, §1, §2): P2/P3 (the bid log's first read and long lists), Q8
(limits header), C1/C3 (mocks), SEC2/Q5 (an https base, links built at start), the WebView's handling of the file
links, CLOSED/midnight/live-log notes, the Amharic copywriter notes, request 017, the verifiers' public address, and
§1's row for the fixes nobody re-reviewed. **Free disk space:** the machine has 1.4 GB left; the next `pnpm verify`
may fail on writing traces or builds.
