# F12g report: the third combined re-review

## Review brief
- **What:** a read-only pass on main 7798206's code (review commit 9d51035f: main + this task's plan and brief) over
  BACKLOG §1's rows after F12f's note: F12f's own four fixes, F43, F43b, F43c, F44, F45, F46, F47, F47b, F48, F48b, F49,
  F50, F51, F52. Each row's original BLOCKERs and MAJORs and the fixes after its panel, by the reviewers its
  "Re-review:" names (plan, Design).
- **Also (plan D7, the lead):** five commits no "Re-review:" line covers: F12f 90adf077 (security) and 9c4105cb
  (quality); F50 5ebbbe42 (the smoke's H6 and Delivered steps: security, quality); F51 bc39a691 (the smoke's receipts
  step and F34c's replay: money, contract, quality); F46 2aca23b5 (the merged `useCardClock`: live-clock).
- **Verdicts:** still fixed / regressed → fixed / moot / code gone, with file:line on 9d51035f and the guarding test.
- **Fixes:** only a new BLOCKER or MAJOR's (or a MINOR under ~5 minutes), in its row's files, proven red then green.
- **Risk:** live (the merged card clock, the room's `EndWatch` after the ladder), security (the dev CA's scope, H6's
  consent on the real-backend path, the SMS budget), money (the receipts' spend, the smoke's room bids).

## Every row (AC 1; verdicts on 9d51035f = main 7798206 + docs; app paths under `apps/miniapp/src/`, "smoke" = `e2e/live-backend.smoke.ts`, smoke lines before this pass's move)
| row | finding | verdict | file:line | guarding test | reviewer |
|---|---|---|---|---|---|
| F12f | 863154e L1: the room's resync ladder restarts when a lobby spell ends | still fixed (no hunk of F43's addb05b8 inside the gate's ladder) | `features/live/room-screen.tsx:158-182` | `room.test.tsx:572` "a second lobby spell…asks again at once, then after 1 s, and opens (F12f L1)"; `:545`, `:602` | live-clock |
| F12f | 863154e's other half: `checkScreen()` self-tests for F42 Q2–Q5 | still fixed; each can fail (the exact failure list asserted; the grid case at `text-align:start`) | `e2e/check-screen.ts:272-282`, `:362-363` | `check-screen.spec.ts:192-220`, `:290-307` | quality A |
| F12f | bd867f4 (F40 SEC1 whole): a silently dropped push never moves the place | still fixed | `lib/back.tsx:59-69` (`:64`), `:95-101` | `back.test.tsx:79` "a push the browser refused…" (the drop-then-replace case) | security |
| F12f | 90adf077 (F12e SEC3): random numbers signed up only against this machine's backend | still fixed for the specs' own calls (new SEC1: the served build's base unchecked, follow-up) | `e2e/local-backend.ts:3-12`; smoke `:446`, `:135-138`; `e2e/pages.lowend.ts:79` | `e2e/local-backend.test.ts` | security |
| F12f | 9c4105cb (F12e N1 MAJOR): the render and origins check before the Docker check | still fixed (its temp-dir test now in its own TMPDIR: QA5) | `scripts/nginx-syntax.mjs:131-149` | `scripts/nginx-syntax.test.mjs` "the CLI" (red with the old order) | quality A |
| F12f | S1 MAJOR: F40's row never re-reviewed | moot (process: F12f covered it) | — | — | spec |
| F43 | L1 MAJOR: a reconnect moving the deadline after 0:00 while cut off committed one "ended" | still fixed (new L1: the reverse, one render without "ended" when the new deadline is also past, MINOR follow-up) | `room-screen.tsx:247-261`, `:340`, `:352-353`, `:450` | `e2e/connection-room.spec.ts:312` room 4e (DOM observer); `:218` room 4a | live-clock |
| F43 | S1 MAJOR: dimmed and counting while cut off (the PM, 30 Nov) | still fixed | `room-screen.tsx:118-120`, `:237-240` | `connection-room.spec.ts:61` room 1 (`:85-89`), 4a, 4e | live-clock, quality A |
| F43 | S2 MAJOR: scenario 1's newest rows and the full log | still fixed (its "rows from before gone" loop can't fail: QA1, follow-up) | `connection-room.spec.ts:96-106` | room 1 | quality A |
| F43 | Q1 MAJOR: 8c waits for A3 before the code (never made red) | still fixed; the break that shows it working named: hold `/login/code`'s chunk ~2 s after the 200 (A2's field re-enables) | `connection-room.spec.ts:607-609`; `features/auth/login-screen.tsx:91-98`, `:131` | room 8c | quality A |
| F43 | Q7/L8: 4409's Try again reloads once back online | still fixed (moved to `lib/` by F43c, same body) | `lib/use-retry-when-online.ts:13-40`; `room-screen.tsx:720`, `:730` | `room.test.tsx:639`, `:673`, `:706` | live-clock |
| F43 | d6127803 M1, M2, D1; L3, L4, L6 (e2e only) | still present | `connection-room.spec.ts` rooms 2, 5a, 5b, 6a | those rooms | live-clock |
| F43b | S1 MAJOR: Home's offline banner over loaded cards | still fixed (Drops too now, closing its S6) | `e2e/connection-screens.spec.ts:357-364`, `:397-427` | `conn-home-offline-{en,am}`, `conn-drops-offline-{en,am}` | quality A, live-clock |
| F43b | f4611aa4: a card's clock ticks only while the socket is live, else holds, stale | still fixed | `features/drops/live-clock.tsx:49-51`, `:60-61`; `packages/live/src/client.ts:315-321`, `:491-507` | `live-cards.test.tsx:155` | live-clock |
| F43b | Detail's lobby clock held while silent; PAUSED keeps the pause figure; L2 the fresh lobby's moved deadline | still fixed | `features/drop/detail-stage.tsx:44-58`, `:85` | `drop-detail.test.tsx:496`, `:520`; `connection-screens.spec.ts:207` | live-clock |
| F43b | 46839684 L5: Detail's phase held with the clock | still fixed in code; no test (new L2, follow-up) | `detail-stage.tsx:46`, `:52`, `:59`, `:86` | — | live-clock |
| F43b | the waiting room re-reads REST on a moved start no `postponed` carried | still fixed, no loop (once per pair) | `features/wait/wait-screen.tsx:221-227` | `connection-screens.spec.ts:137` conn-wait-moved | live-clock |
| F43b | Q1–Q5: outages held until the test ends them, starts inside, one `holdRequests`, "never" watched over time | still fixed (`allFresh` passes on an empty list: QA2, follow-up) | `connection-screens.spec.ts:36-43`, `:53-97` | the scenario tests | quality A |
| F43c | the offline classification (MINORs only): only "no answer", only with `navigator.onLine === false` | still fixed; a refusal always has a status; no loop (retry by tap) | `lib/session.ts:194-195`, `:308-342`, `:388-394`; `packages/api/src/problem.ts:250-259` | `session.test.ts:263` "with no answer while the device is offline" (`:295`–`:374`) | security |
| F43c | `useRetryWhenOnline`: offline → waiting, one `onBack` on `online` or the 1 s check; 6389e9f4 Q1 | still fixed | `lib/use-retry-when-online.ts:13-40`; `room-screen.tsx:720`, `:730`; `wait-screen.tsx:375` | `use-retry-when-online.test.tsx` (six); `session.test.ts:322` | quality A |
| F44 | Q1/SEC1 MAJOR: the dev CA reached the page budgets | still fixed | `e2e/smoke-dev-ca.setup.ts:68-73`; `playwright.smoke.config.ts:16`; `playwright.budgets.config.ts:2` | `dev-ca-scope.test.ts:114` | security |
| F44 | SEC4: only a CA limited to loopback by critical name constraints | **incomplete → fixed**: openssl read the file's first certificate only, Node trusts them all (SEC2) | `smoke-dev-ca.setup.ts:39-61` | `e2e/smoke-dev-ca.setup.test.ts` (new; the bundle case red before) | security |
| F44 | SEC3, SEC5, SEC2/Q2/Q3/S1: the room context's certificates from the gated gateway only; the probe trusts the dev CA alone; the grep guard | still fixed | smoke `:146-170`, `:1406-1419` | `dev-ca-scope.test.ts:118`, `:124` | security |
| F44 | M1/M2/M4: every room bid against the ladder, the 201's balance, `/wallet` and the app's body | still fixed | smoke `:284-340`, `:1937-1945`, `:2220-2246` | the F44 and F12e room steps (red with fee + 1 ETB, F44's report) | money |
| F44 | M3: chip and spend line unchanged while held, the server's after | still fixed (the "after" spend check is a substring: new M1, follow-up) | smoke `:322-329`, `:346-347` | the F44 room step | money |
| F45 | C1/Q1, L1/C4/Q6, L4, Q2, M1/Q8, Q5 (MINORs only) | still fixed | smoke `:3237-3244`, `:1341-1373`, `:523-530`, `:2393-2394`, `:396` | the F12e win, F29b, F32b, F34a steps | quality B |
| F46 | 6208c1f8, 5acb1247 C2, Q3: `cardPhase` null for a null or missing kind | still fixed | `features/drops/live-clock.tsx:22-32` | `live-cards.test.tsx:237`, `:250`; `drop-detail.test.tsx:141`, `:147` | live-clock |
| F46 | `phaseKindOf`: the kind only, never the index; D1 the lone clause's capital | still fixed | `features/live/components/phase-line.tsx:24-31` | `phase-line.test.tsx:35`, `:58`, `:70`; `room-feedback.test.tsx:65`, `:75` | live-clock |
| F46 | 2aca23b5 (never reviewed): the merged `useCardClock` | correct: F43b's live gate and F46's no-recall phase both kept; a card that loses its socket holds its last live tick's phase, never an older word | `live-clock.tsx:46-62` | reverting the gate fails `live-cards.test.tsx:155`; `?? recalled?.phase` fails `:250` | live-clock |
| F47 | feb7d78f: hidden only on a 200 with `homeChecklistHidden === true` | still fixed | `features/home/home-data.ts:69-88` | `home-checklist.test.tsx:171` | security |
| F47 | SEC1: the checklist needs consent either way; CONSENT_REQUIRED → A1 | still fixed | `packages/api/src/mocks/areas/me/handlers.ts:25`, `:46-50`, `:64-75`; `lib/query-client.ts:15-28` | `me/handlers.test.ts:542`; `home-checklist.test.tsx:157` | security, contract |
| F47 | C1, C2, Q5 (the tiles' states, `dropJoined` from stats, the join count) | still fixed (C3, Q3 fixed by F47b) | `features/me/me.test.tsx:279-293`; `me/store.ts:91-94`; `join/handlers.ts:47-49`, `:150`, `:178` | `me.test.tsx:279`, `:290`; `handlers.test.ts:146`; `join.test.ts:202-228` | contract |
| F47b | Q1 MAJOR: step B waits for the page's own GET /me before the card's absence | still fixed | smoke `:1289-1299` | "F47b: after its join (0.13.29)…" | quality B |
| F47b | Q2 MAJOR: monthWins by the Addis month | still fixed | `me/fixtures.ts:24`, `:32-35`, `:76-78` | `me/handlers.test.ts:109-129` | contract |
| F47b | C3, SEC1, the sink's window (`arrivedSince`), Q4, Q5, Q8 | still fixed | `me/handlers.ts:101`; smoke `:459-507`, `:1096-1098`, `:1280`, `:3299-3326` | `handlers.test.ts:96`; every sign-up step | contract, quality B |
| F47b | Q6: step C last, so its failure skips no live step | **regressed → fixed** (F50's and F52's steps came after it; QB1) | smoke: the step is last again | `e2e/smoke-order.test.ts` (new, red before) | quality B |
| F48 | Q1 MAJOR (rejected: the 503 voids the last code) | moot: the rejection's source holds on 0.13.31 (`contracts/openapi.yaml:447-452`, unchanged since 5e42d03) | — | — | spec, security |
| F48 | 1b794e47, 9966a1e2: a 503's wait, never sent again by itself; Send code off while waiting | still fixed (no mutation retry; A3 hides Send SMS again while limited) | `features/auth/login-screen.tsx:58-60`, `:93-101`, `:152-160`; `code-screen.tsx:75-78`, `:166-179`, `:221`, `:280-295` | `login-screen.test.tsx:180`, `:200`, `:230`, `:244`; `code-screen.test.tsx:179`, `:297` | security |
| F48b | `signInWait` on whole seconds; Q1/Q3 one hook; S1 the lock's last minute; no gap at 0, negative or no Retry-After | still fixed | `features/auth/login-state.ts:92-95`, `:101-110`; `code-screen.tsx:115-117`, `:209`; `packages/api/src/problem.ts:162-163` | `login-state.test.ts` "signInWait"; `code-screen.test.tsx:206`; `login-screen.test.tsx:244` | quality A, security |
| F48b | Q5: the 90 s test independent of the ticker's phase | fixed, without a timer margin → fixed (QA3: reads until its fourth line) | `login-screen.test.tsx:213-227` | "a 90 s wait…" (still red with the boundary at `> 60`) | quality A |
| F49 | Q1/L3 MAJOR (§1 says "MINORs only"): the 4409 loop's cap | still fixed ("fixed differently"): up to 20 extras, each seen OPEN, the room's close read from the gateway and asserted 4409, a miss names its counts | smoke `:1414-1426`, `:1986-2019` | "F49: 4409 on drop-backend…" | quality B, live-clock |
| F49 | L2, L1/S1/Q3, Q5, L4, Q4 | still fixed | smoke `:1789-1814`, `:1494`, `:3043-3069` | the F49 steps, the F12e win | quality B |
| F50 | ab9676db, 83336a34: consent to turn the photo on, never off; KeyBusy resent once with the same key; CONSENT_REQUIRED → A1 | still fixed | `features/claim/use-photo-consent.ts:36-47`; `claim/status-screen.tsx:150-153`; `mocks/areas/awards/handlers.ts:35-44` | `claim.test.tsx:531`, `:561`, `:574`, `:585`; `awards/handlers.test.ts:139-151` | security |
| F50 | 5ebbbe42 (never reviewed): `photoSwitchOnServer`, the Delivered step | no security defect (tokens only in headers, no numbers logged; the off path never gated); waits hold their data; QB2, QB3 follow-ups | smoke `:2860-2906`, `:3336-3396` | the F32b, F12e win and F50 steps | security, quality B |
| F50 | 7dc6c107, e6a870d4 (catch-up merges) | no combined hunks | — | — | quality A, spec |
| F51 | C1/M1, C3/M3, M4: unique receipt ids; a cancelled drop not registered; the stubs' spend | still fixed | `mocks/areas/join/store.ts:15-18`, `:59-73`; `bids/handlers.ts:66`; `help.test.tsx:91`; `bid-log.test.tsx:165-167` | `bids.test.ts:101`, `:123`, `:149`; `help.test.tsx:325` | money, contract |
| F51 | C2/M2: the fill below the log window | still fixed; **two of hers on adjacent seqs → fixed** (contract C1: every other seq, as 409 ALREADY_LEADING requires) | `join/store.ts:31-43` | `bids.test.ts:131` (the spacing check new, red before) | contract |
| F51 | the readers: "(you)" exactly the receipts' seqs; the report's ids, FREE_TOKEN too; `/me` after the room's 201 | still fixed | `features/bid-log/bid-log-screen.tsx:135`, `:188`; `features/help/use-report-drop.ts:38-44`; `features/live/use-bid.ts:312-315` | `bid-log.test.tsx:183`, `:192`, `:200`; `help.test.tsx:292`, `:325`, `:355`; `room-bid.test.tsx:207` | money |
| F51 | bc39a691 (never reviewed): the smoke's receipts step, F34c's replay with the receipts' `bidIds` | sound and as the contract defines them; MINORs M2, M3 (= QB6) follow-ups | smoke `:2462-2530`, `:2569-2607` | "F51: the account's receipts…", "F34c: I5 Help…" | money, contract, quality B |
| F52 | Q1 MAJOR: phase 1's absence checks after the app's own `/config` | still fixed for Welcome, Me, Transactions (My limits by a plain `goto`: QB5, follow-up) | smoke `:971-999` | "F52: phase 1 on drop-backend…" | quality B |
| F52 | L1/L2/L5, L3/L7, L9: the pause's held digits and the resume's deadline; Detail's lobby by the stage clock; F44's clock offset | still fixed | smoke `:2752-2769`, `:1555-1580`, `:215-216`, `:1889-1903` | the cancel step, "F52: Detail of a live drop…", F44's room step | live-clock |
| F52 | Q8/S4, Q9/S5, M3/Q4, Q6, Q12 | still fixed (F32b's `/awards` and `/me` reads unchecked: QB4) | smoke `:3420-3443`, `:2913-2932`, `:724-727`, `:3039`, `:2778` | the Finished, F32b, NO_WINNER, cancel and win steps | quality B |

For the PM's §1 edit: F49's row has a MAJOR (Q1/L3, "fixed differently" in 88656b8c), not "MINORs only" (spec review S1).

## Findings (new, from this pass)
Panel: live-clock, security, quality A (app and mock-build e2e), quality B (the smoke), money, contract-keeper, spec: all
PASS except spec (FAIL on S1, a coverage gap with no code). No new BLOCKER or MAJOR. The fixes below are MINORs under ~5
minutes in a row's files, each proven red then green, not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MAJOR | F49's MAJOR Q1/L3 (§1 says "MINORs only") had no named reviewer | fixed (no code): quality B and live-clock gave it a verdict (above); plan D10; the PM's §1 edit noted |
| S2 | spec | MINOR | 863154e's `checkScreen()` half had no lane | fixed: quality A's verdict (above) |
| S3 | spec | MINOR | D9 (more than two MAJORs → F12h) contradicted AC 2 | fixed in 58093820: D9 stops for the PM; nothing deferred quietly |
| S4 | spec | MINOR | plan D1's anchor, the Delivered step under security, e6a870d4 unnamed; README's row | fixed in 58093820 (plan); README's row is the PM's |
| SEC2 | security | MINOR | F44 SEC4's check read only a PEM's first certificate; Node trusts every one, so a bundle with an unconstrained CA passed; `untrustable()` untested | fixed in 101be689: a file with more than one certificate is refused; `smoke-dev-ca.setup.test.ts` with openssl-made CAs (loopback → trusted; none, non-critical, another host, a bundle, no file → refused); the bundle case red before; drop-backend's real CA still trusted; the scope guard allows the setup's own test |
| C1 | contract | MINOR | F51's mock filled her missing receipts on adjacent seqs (298, 299, 300), which 409 ALREADY_LEADING rules out | fixed in e71f24ed: every other seq, ending two below the log; the spacing check red before (299, 300); help.test's stub the same |
| QA3 | quality A | MINOR | F48b's 90 s test needed exactly 32 steps to reach "0:58" (no margin if the ticker lags the answer) | fixed in 2cf9c8d9: reads until its fourth line, at most 40 s; still red with the boundary at `> 60` |
| QA4 | quality A | MINOR | `useCountdown`'s `text` (m:ss) dead since F48b Q1, a path back to Q1's bug | fixed in 2cf9c8d9: returns `ms` only; the typecheck holds no reader |
| QA5 | quality A | MINOR | the nginx temp-dir test counted dirs in the shared OS tmpdir (another lane's run could move the count) | fixed in 2cf9c8d9: the CLI gets its own TMPDIR; red with the cleanup removed |
| QB1 | quality B | MINOR (a regressed fix) | F47b Q6 regressed: F50's Delivered and F52's Finished steps came after step C, so its failure skipped the win's proofs | fixed in 7b771501: step C last again; `e2e/smoke-order.test.ts` red before; the full smoke on drop-backend (below) |
| L1 | live-clock | MINOR | `EndWatch`'s per-deadline check: a reconnect whose new deadline is also past gets one render without "ended" (no bid goes: `atZero()` checks the clock) | follow-up: decide "over" in the render off the shared ticker |
| L2 | live-clock | MINOR | 46839684's held phase on Detail (and a card's on a lost socket) has no test | follow-up |
| SEC1 | security | MINOR | the smoke's in-app sign-up uses the build's inlined API base, which the local-backend guard doesn't check | follow-up: check the base `out/` carries in the smoke's `beforeAll` |
| QA1 | quality A | MINOR | F43's room 1 "rows from before gone" loop can't fail (the feed shows the 3 newest) | follow-up: the feed's rows exactly, in order |
| QA2 | quality A | MINOR | F43b's `allFresh` passes on an empty card list | follow-up: a non-empty count |
| QB2–QB8 | quality B | MINOR | the smoke: F50's 409 skip on any code (FLAG_OFF only); `served` unchecked and a dead pre-0.13.30 branch; F32b's `/me` and `/awards` reads unchecked, a page count off by one; My limits by a plain `goto` and absence right after the response; the "(you)" poll's expected side read once, never non-empty (= money M3); the win step's poll timeout past the test's; the cards step's bare timeout with no live drop | follow-ups (each needs a broken live build to prove) |
| M1, M2 | money | MINOR | the smoke's room spend "after" check is a substring ("ETB 2" matches "ETB 20"); the receipts step never asserts every receipt BALANCE and uses `entryPaidSantim` | follow-ups (same reason) |
| C2, C3 | contract | MINOR | the "first visit" test seeds keep wins and registrations with `dropsJoined: 0`; the mock's monthWins computed once at start, not per answer | follow-ups (C3 overlaps F47b's C1) |

Notes: every verdict ran on 9d51035f (main 7798206 + the plan). F48's rejected Q1 still holds on 0.13.31; spec notes its
"perhaps sent" branch leaves a new code live, so the long lock rests on drop-backend's budget 503 being "surely not
sent". Two older follow-ups are done on main: F43 Q8 (the hook in `lib/`, F43c) and F43b S6 (Drops' cards, scenario 11b).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `e2e/smoke-dev-ca.setup.test.ts` "refused: a bundle whose first CA is limited and a second isn't" | the check before (first certificate only) | red (trusted) |
| `bids.test.ts` "a fixture's bids below its log window…" (the spacing check) | the mock's fill before (consecutive seqs) | red: 299, 300 |
| `scripts/nginx-syntax.test.mjs` "a render that fails leaves no temp dir behind" (own TMPDIR) | the render's cleanup removed | red |
| `login-screen.test.tsx` "a 90 s wait…" (reads until its fourth line) | `signInWait`'s boundary at `> 60` | red |
| `e2e/smoke-order.test.ts` "F47b's Don't show step is the last one…" | the smoke's order before | red (F52's Finished last) |

## Automated gate
| check | result |
|---|---|
| single tests on each fix | PASS: `smoke-dev-ca.setup.test.ts` + `dev-ca-scope.test.ts` (9); the mock areas bids, join, me + `contract.test.ts` (1,290); help, bid-log, room-bid (142); auth (97); `nginx-syntax.test.mjs` (8, with Docker); `smoke-order.test.ts` (1) |
| `pnpm check` (HEAD 7b771501) | PASS: turbo, root tests, i18n, generated types, format, static export (warnings only, none new) |
| the full smoke on drop-backend (`DEV_TLS=1`, `make seed-drop`, `DROP_PORT_BASE=4173`, no `--grep-invert`) | first run cut by the network outage (F12e's win step timed out waiting for the close, 34 passed); **re-run PASS: 37 passed, 2 skipped** (the admin-token steps: the cancel, F50's delivery); F47b's Don't show ran last, after F52's Finished tab. On battery, kept awake with `caffeinate -i` (the PM's note) |
| lean build, size, area e2e | inside the final verify (main unchanged since 7798206, so nothing to merge first) |

## Final verify (HEAD 7b771501 + docs; main 7798206 already in, under the lock; 19 GB free)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test, kept awake with `caffeinate -i` on battery; the turbo cache had been cleared by the PM (a cold rebuild) |
| `pnpm check` | turbo (api 1,710, miniapp 1,908, ui 485, live 237, core-ts 179, practice 137), root 258, i18n, generated types, format, static export |
| size-limit | PASS: every route under 290 kB; the largest 284.70 kB gzipped (unchanged from F51's `/drop/live`) |
| Playwright | live 67, static 967, dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: one report row per §1 row: verdict, file:line on the review commit, guarding test, reviewer | MET | "Every row": all fifteen rows (F12f's own, F43–F52) and the five commits no "Re-review:" line covered (plan D7), with F49's unlisted MAJOR (D10) |
| 2: no BLOCKER or MAJOR open; `pnpm verify` green; a full smoke run green if a fix touches the smoke | MET | the panel: no new BLOCKER or MAJOR (spec's S1 fixed without code); QB1 touched the smoke → the full smoke green; the final verify green (above) |

## What changed
- Every fix merged without a second look since F12f has had its re-review: fifteen §1 rows plus five commits their lines missed (F12f's local-backend guard and nginx fix, F50's and F51's smoke steps, F46's merged card clock). Every original BLOCKER and MAJOR still holds; F49's row had a MAJOR §1 didn't list.
- Two earlier fixes were incomplete or had regressed, and are whole again: F44's SEC4 (a dev CA bundle slipped past the one-certificate check) and F47b's Q6 (the smoke's Don't show step is last again).
- The mock's filled receipts no longer put two of the player's bids in a row (the server's ALREADY_LEADING rule).
- Small test hardening: the 90 s wait test's margin, the nginx temp-dir test in its own TMPDIR, `useCountdown` without its dead m:ss.

## Deviations from the design
None (no screen changed).

## Contract requests
None (contract-keeper: none needed; F47's optional C4 wording request stays optional).

## Follow-ups (for the backlog)
- live-clock: L1 (decide the room's "over" in the render off the shared ticker: no render without "ended" after a reconnect to a passed deadline); L2 (a test for Detail's and a card's held phase).
- security: SEC1 (the smoke checks the API base the served build carries before an in-app sign-up).
- quality: QA1 (F43 room 1's feed rows exactly); QA2 (F43b's `allFresh` on a non-empty list); the smoke's QB2 (F50's skip on FLAG_OFF only), QB3 (`served` status-checked, the pre-0.13.30 branch gone), QB4 (F32b's `/me` and `/awards` reads checked, the page count), QB5 (My limits through `open()`, absence after the answer applies), QB6 = money M3 (the "(you)" poll's expected side inside the poll, non-empty), QB7 (the win step's poll timeout from the deadline), QB8 (the cards step skips with the seed-drop reason).
- money: M1 (the room spend line's "after" check anchored), M2 (every receipt BALANCE; spend from the drop's entry fee).
- contract: C2 (one consistent first-visit seed: 0/0/0, no registrations, no won claim), C3 (the mock's monthWins and wins per answer from the results; overlaps F47b's C1).
- §1: F49's row lists its MAJOR Q1/L3 ("fixed differently" in 88656b8c); this pass's own fixes (101be689, e71f24ed, 2cf9c8d9, 7b771501) are not re-reviewed.
