# F31a — report (the bid log, G5; Winners, G3)

## Review brief
- **The contract sync** (db9bc20, F31's first commit, pre-approved): 0.13.16 → 0.13.18 from drop-backend main; the
  tests' fallout (Me's required `entryFeeAcknowledged`, the marks' examples, the join's live body, a before-B21 paused
  cast); request 005 set to synced. Contract-keeper reviewed the delta: clean; its follow-ups are in F31a/F31b's specs.
- **G5** (`features/bid-log/`): `/drop/bids?code=` via `useDropId()`; `bidPagesQuery` (packages/api `queries/bids.ts`:
  `order=desc`, 50 a page, `beforeSeq`; the session's while signed in, its own key root, signed-in answers user-scoped);
  the header card, the rows (ladder fee by `bidNumber`, the API's mask, Addis time to the second, "(you)" from
  `MyDropState.bids`), the winner's green card with the yellow tag and the end note (`end-note.ts`, core-ts phase
  reset), Load earlier bids; the live gate on 401 / 403 NOT_REGISTERED (the drop's own Join price), FORBIDDEN's paused
  line, not found, offline.
- **G3** (`features/winners/`): `winnersPagesQuery` (`q` trimmed, cursor; its own root); the hero (https-only delivery
  photo, "Won for" `winnerSpentSantim` + "Won with · N bids", the mask only from `winnerPhoneMask`), earlier rows to
  their results, the debounced search, Show more; empty, no results, offline.
- **V1 goes**: `fairness/drop-log.tsx` and `/settings/fairness?id=`; the ascending `bidLogQuery`. Mocks: winners paged
  by 20; `log.csv` 409 while running (C3); MyDropState sends the user's receipts (B23b).
- **Where the risk is**: the session-keyed live log (a player's answer must not outlive a sign-out), masks and the
  delivery photo, prices from the ladder, the end note's phase (no pause data).
- **Not done**: the share sheet and the join tick (F31b); per-drop verification links (F34); delivery pills and stats
  strips (no data in the contract).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS (miniapp 1,438; api 1,605) |
| `pnpm build` + static export | PASS (in `pnpm smoke`) |
| `pnpm size` | PASS: `/drop/bids` **269.32 kB**, `/winners` **268.57 kB**, `/settings/fairness` 268.12 kB |
| `pnpm build:mock`, `playwright --project=static` bid-log, winners, fairness, routes, result, home | PASS: 172/175, then the three Amharic states green once the drafts landed (4/4 rerun) |
| `pnpm smoke` (drop-backend :8000, `make seed-drop`, `DROP_PORT_BASE=4173`) | PASS 13/13: a won drop's log (desc by 50, the winner's card) and Winners (the hero, a search by its code), signed out; again 13/13 after the review fixes (the search now by an earlier winner's code, Q8) |
| **final `pnpm verify`** (310742c: main merged at 7caa8f3, under the lock) | **PASS**: check; build; size `/drop/bids` **270.3 kB**, `/winners` **268.65 kB**, `/settings/fairness` **263.54 kB** (−4.6: the unused bundles gone); Playwright live **36**, static **782**, dev **2**; no flaky |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `bid-log.test.tsx` › "newest first by 50 …", "the end note …", "(you)", "no winner …", "the end of the log" |
| 2 | PASS | `bid-log.test.tsx` › 401, 403 NOT_REGISTERED, a player (session), FORBIDDEN, a finished drop signed out |
| 3 | PASS | `e2e/bid-log.spec.ts` 10 states × en, am |
| 4 | PASS | `winners.test.tsx` (7) and `queries/winners.test.ts` |
| 5 | PASS | `e2e/winners.spec.ts` 8 states × en, am (`more` added at review, D1) |
| 6 | PASS | `fairness.test.tsx` › "`?id=` shows the general page and reads no bid log"; `drop-log.tsx` deleted |
| 7 | PASS | the final `pnpm verify` above |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| queries › bidPagesQuery pages newest first by 50 | `order: "asc"` → 1 failed; the next page from the newest row → 1 failed |
| queries › signed in sends the token | always a spectator's read → 1 failed |
| bid-log › newest first … the winner on winningBid.seq; ladder prices | two winner cards → 1 failed; the fee off by one → 1 failed |
| bid-log › 403 NOT_REGISTERED | NOT_REGISTERED as a generic error → 1 failed |
| bid-log › 403 FORBIDDEN | FORBIDDEN as a generic error → 1 failed |
| bid-log › (you) | no marker → 1 failed (rewritten without paging after a load timeout) |
| bid-log › the end note | no note → 1 failed |
| winners › the hero … Won for from the API | the prize's worth in its place → 1 failed |
| winners › a mask only from winnerPhoneMask | the mask dropped → 1 failed |
| winners › the photo | `http:` and `data:` allowed → 1 failed |
| winners › search: q only after the debounce | no debounce → 1 failed (rewritten: the first version checked before any fetch could start and stayed green) |
| winners › paging by cursor | no next page → 1 failed |
| mocks › log.csv 409 before the end | no 409 → 1 failed |
| mocks › winners pages of 20 | one page → 1 failed |
| bid-log › the drop's read fails after the log came (Q1) | the drop's error ignored once the log came → 1 failed |
| bid-log › the log waits for its result (Q2) | the result not waited for → 1 failed |
| bid-log › a finished drop's result fails (Q2) | the result's error ignored → 1 failed |
| bid-log › the total is the newest seq while it runs (L3) | total from the rows → 1 failed |
| end-note › five literal cases; bid-log › no end note when it closed sooner (L1, L2) | no silence guard → 2 failed; elapsed from the epoch → 4 failed (removing the clamp stays green: core-ts reads a negative elapsed as the first phase) |
| bid-log › joining closed: no priced join (M2) | `joinOpen` ignored → 1 failed |
| bid-log › a free drop says Join · Free (M3) | the free branch dropped → 1 failed |
| bid-log › 401: the live join and the live warning (M7) | no warning → 1 failed |
| winners › the delivery photo only over https, on the screen (S1) | the URL passed through (http too) → 1 failed; the photo ignored → 1 failed |
| winners › the hero's and the row's money as written (M1) | Prize worth showing the spend → 1 failed; the row's spend without its amount → 1 failed |
| winners › no Prize worth without a reference price (M1) | the row's null guard inverted → 1 failed |
| winners › a phone number is never sent (SEC1) | the phone check off → 1 failed |
| queries › isPhoneLikeSearch (SEC1) | any 5 digits as a phone → 1 failed |
| winners › Show more that fails says so (Q5) | no line → 1 failed |
| queries › winnersSearchText: code points (C3) | cut by UTF-16 units → 1 failed |
| mocks › the code exactly; blank or control-character q 422; ties by dropId; the photo never for a forfeit (C5, S1) | substring codes → 1 failed; no tie-break → 1 failed; q checked untrimmed → 1 failed; a forfeited photo → 1 failed |

## Self-review
- Server is right: every row, price, mask and amount from the API; nothing patched.
- Money: santim; `formatEtb` at render; fees from the drop's ladder; the join gate's price is the drop's own fee.
- Clock: the end note's reset from core-ts; times in Addis (`formatDate`); no countdown here.
- Privacy: masks only through MaskedPhone from the API; the delivery photo https only; the live log keyed by session.
- Static export: `useDropId()` in `<Suspense>`; two new routes built.
- Copy: `bidLog`/`winners` from the handoff by script; reused existing lines; three new state lines approved (en),
  their Amharic drafted here (TODO(am-review)).

## Screens
`e2e/screenshots/bid-log-<state>-<en|am>.png` (ended, page-2, no-winner, live-gate, empty, end, loading, error,
offline, not-found) and `winners-<state>-<en|am>.png` (list, more, search, no-results, empty, loading, error, offline); page-2, end and more
scrolled to the parts under the fold (review D1).

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer, contract-keeper,
security-reviewer (spec, quality, design, money: FAIL on one MAJOR each; live-clock, contract, security: PASS). Fixes in
the commit after 46dc653 (`F31a: review fixes`), each proven by a break (Tests proven, below the first table).

| id | reviewer | sev | summary | decision |
|---|---|---|---|---|
| Q1 | quality (C note) | MAJOR | the drop's read failing after the log came left the skeleton for ever | fixed: any of the three reads failing with no data shows its state, each retried |
| Q2 | quality, live-clock L3, contract C2 | MAJOR | a live drop read "Last 50 of 50"; an ended drop showed its log before (or without) its result | fixed: total = result's, else the newest seq (`seq` 1…N, the last is `totalBids`); the result is waited for, its failure shown |
| Q3 | quality, live-clock L2 | MAJOR | the end-note test derived its seconds with the function under test | fixed: the literal sentence ("30 seconds"); `end-note.test.ts` (phases, boundary, before the start, null cases) |
| S1 | spec | MAJOR | the https-only delivery photo was proven only on its helper (the mock was always null) | fixed: the winners mock serves a consented photo (`db.deliveryPhotos`, never for FORFEITED); a screen test (https shown, http → the product's) |
| M1 | money | MAJOR | "Prize worth", its null rule and the row's spend line had no assertion | fixed: exact strings (ETB 150,000; "Prize worth ETB 33,000"; "Won for ETB 15 · Won with · 2 bids"); a null-price test |
| D1 | design | MAJOR | screenshots stop at 800 px: Load earlier, the log's end, earlier rows, Show more never seen | fixed: page-2 and end scrolled; a new Winners state `more` (25 winners, scrolled to Show more) |
| SEC1 | security, contract C4 | MINOR | a phone-shaped search went to the server (URL, logs); the contract says don't send one | fixed (plan D9, a conflict with F31 AC 6 **for the PM to confirm**): answered on the screen, never sent |
| SEC2 | security | MINOR | the header's product image had no scheme check | fixed: `safePhoto` |
| L1 | live-clock | MINOR | the end note could state a silence that didn't happen (a pause or a late start) | fixed: shown only when `closedAt − acceptedAt` ≥ the reset; the caveat names the late start |
| M2 | money | MINOR | the gate offered a priced join while joining was closed (`joinOpen` false) | fixed: no priced button then |
| M3 | money | MINOR | no test for a free drop's gate | fixed: "Join · Free", no ETB 0 |
| M7 | money | MINOR | the gate used Home's "Join · {fee}"; money-copy's live line is `joinLive` with `liveWarn` | fixed: `dropDetail.joinLive` "Join live · ETB 10" + `liveWarn` under it, as Detail's bar (existing lines) |
| M5 | money | MINOR | expected amounts derived, not written | fixed: literals on the winner's fee (ETB 2) and the gate (ETB 10) |
| S8 | spec | MINOR | the 403 test didn't check the join | fixed |
| Q4 | quality | MINOR | two tests asserted on reads they didn't wait for | fixed: `findByRole` for the total, `waitFor` for "(you)" |
| Q5 | quality | MINOR | a failed Show more said nothing | fixed: the existing `common.errorTitle` as a status line (`fairness.moreFailed` names "the log") |
| Q6 | quality | MINOR | each settled search blanked the list | fixed: `keepPreviousData`, dimmed and `aria-busy` |
| Q7 | quality | MINOR | the empty and no-results e2e states could shoot the skeleton | fixed: they wait for their line |
| Q8 | quality | MINOR | the smoke's search proved only that a request went out | fixed: searches an earlier winner's code, asserts the hero changes and no row is left; the `console.log` gone |
| Q9, S5 | quality, spec | MINOR | V1 leftovers: `fairness-view.ts`, `public-links.ts`, ~14 fairness keys; `PAGE_MESSAGES.fairness` shipped `detail`/`live`/`result`; `bidLog.verified` unused | fixed: the bundles dropped, `bidLog.verified` removed; the two modules marked "kept for F34" (its verification links); the keys kept for F34 (follow-up) |
| C3 | contract | MINOR | `q` cut by UTF-16 units (a lone surrogate throws); control characters gave a 422 | fixed: `winnersSearchText` (code points, control characters out) |
| C5 | contract | MINOR | the mock matched codes as substrings, took a blank `q`, no tie-break | fixed: the code exactly (any case, with or without DR-), 422 on blank / control characters, ties by dropId desc |
| C7 | contract | MINOR | no Contract requests section for the delivery pills | fixed: below (022) |
| S2, C1 | spec, contract | MINOR | the spec's scope says "401 → sign in"; the code shows the join | rejected: AC 2 and F31 AC 2 say the join; recorded in plan D3 (a 401 reader is signed out; the join sheet signs in first) |
| S3, S6 | spec | MINOR | plan D2's "not a spectator root"; the plan named component files not built | fixed: the plan reworded |
| S4, M6 | spec, money | MINOR | the row reads "Won for … · Won with · N bids", not D8's "· N bids" | rejected: the owner's answer (28 Nov) is "Won with · {bids} bids" plus `result.wonFor`; D8 reworded. The Amharic repeat stays in Gaps |
| D5, D6, D7, D8, D10, D11, D12 | design | MINOR | code chip icon/radius, Won-for colour, the column's top gap, empty-state icons, skeleton shapes, header thumb token/radius, list title padding | fixed: tag icon + `rounded-sm`; `text-link`; `pt-s-3`; kit icons on every empty state; `Skeleton` card/row; `bg-stage` + `rounded-md`; `py-s-2` |
| M4 | money | MINOR | the row's fee inline, not core-ts `feeFor` | rejected: `feeFor` throws on a bad ladder inside render with no boundary; the inline lookup is the same index and shows "—" |
| S7 | spec | MINOR | "(you)" would pass with a handle compare (the mock builds receipts by handle) | follow-up: the join mock needs a receipts override to tell them apart |
| D2 | design | MINOR | "Won with" in Amharic repeats "Won for"'s words | native review (Gaps) |
| D3 | design | MINOR | "Ended Yesterday" capitalised inside the line in en | follow-up: needs a lower-case day line (new copy) |
| D4 | design | MINOR | a 7-digit prize at 22 px could reach the divider | follow-up: the board splits the currency from the number; no parts formatter yet |
| D9 | design | MINOR | a search's single match shows as "Latest winner" | for the PM: boards §5.2 #7 leaves it open |
| C6 | contract | MINOR | drop-backend is at 0.13.19 (B22a, the inbox only) | for the PM: its own sync; nothing in F31a changes |

Notes: the live gate's FORBIDDEN line reuses `states.excludedBody` (C8, as planned). The end note's own clamp is
core-ts's too: removing ours stays green (core-ts reads a negative elapsed as the first phase).

## Contract requests
- [022 winner delivery status](../../contract-requests/022-winner-delivery-status.md): the board's Delivered / Delivery
  booked pills on Winners (left out for lack of data).

## Gaps
- **"Won with" in Amharic**: the handoff's `winners.wonWith` am ("ለማሸነፍ የወጣ") is the same words as `result.wonFor`'s,
  so the hero reads them twice ("ለማሸነፍ የወጣ" · "ለማሸነፍ የወጣ · 6 ቢዶች"): native review.
- The mock's winning bid shows "#1" though the result says 6 bids (the mock's log and result disagree; F29a noted it).
- The end note's phase is worked from the scheduled start: a pause before the winning bid could put it in a later phase
  (plan D5's caveat; DropDetail has no pause data).
- The per-drop CSV, terms and day-hash links are gone with `drop-log.tsx` until F34.

## Owner answers recorded (28 Nov 2026)
- `winners.search` "Search by prize or code" — am "በሽልማት ወይም በኮድ ይፈልጉ", built by script from the handoff's line
  without its phone part (TODO(am-review)).
- Winners: "Won with · {bids} bids" and the existing `result.wonFor` · `winnerSpentSantim`; no new money line.

- The three state lines (the owner, 28 Nov 2026), English as written: `bidLog.liveGate`, `winners.noResults`,
  `winners.empty`; their Amharic drafted here (below), TODO(am-review).

## Amharic lines derived or drafted (for the native review, TODO(am-review))
Drafted here (the PM writes no Amharic; built from words the app's Amharic already uses):
- `bidLog.liveGate` "ጨረታው በቀጥታ እያለ ቢዶቹን ማየት የሚችሉት ተሳታፊዎች ብቻ ናቸው።"
- `winners.noResults` "ከ"{q}" ጋር የሚዛመድ አሸናፊ የለም።"
- `winners.empty` "እስካሁን አሸናፊ የለም። የመጀመሪያው እዚህ ይታያል።"

Derived by script:
`winners.search` (above); `bidLog.ended` "{code} · {date} ተጠናቋል", `bidLog.listTitle` "ከ{total} ቢዶች የመጨረሻዎቹ {shown}",
`bidLog.endNote` (the handoff's line with `{seconds}` and `{handle}` in place of its samples) — placeholders by script,
the words the handoff's.

## Files outside F31's first owns
In F31a's spec and plan: the fairness screen, test and messages; `lib/page-messages.ts`; `queries.test.ts`;
`mocks/areas/public/**`; `e2e/live-backend.smoke.ts`; plus `packages/api/src/mocks/store.test.ts` (log.csv's 409),
`packages/api/src/mocks/areas/join/store.ts` (MyDropState's receipts), `apps/miniapp/src/lib/live-demo/align.test.ts`
(allows those receipts), `e2e/fairness.ts` (the per-drop states removed); at review, `apps/miniapp/src/lib/public-links.ts` (a comment: kept
for F34).
