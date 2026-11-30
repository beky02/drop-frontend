# F12f report: the second combined re-review

## Review brief
- **What:** a read-only pass on main 7e10cb4's code (review commit a7494d2: main + this task's plan and brief) over BACKLOG §1's
  rows after F40: F12a, F12c, F12d, F30e, F41, F39, F42 (F12e's when it merges). Each row's original BLOCKERs and
  MAJORs and the fixes after its panel, by the reviewers its "Re-review:" names (plan, Design).
- **Also:** F12a's a5c83f5 SEC1 (`safeNext`) to security, F30e's 3b61ce6 (the phone-account sample) to contract (plan D1).
- **Verdicts:** still fixed / regressed → fixed / moot / code gone, with file:line on a7494d2 and the guarding test.
- **Fixes:** only a new BLOCKER or MAJOR's, in its row's files, proven red then green. F12e's files are read-only.
- **Risk:** money (resend keys, free and G5 lines), live (the room's resync through four later edits), security (CSP).

## Every row (AC 1; verdicts on a7494d2 = main 7e10cb4 + docs; app paths under `apps/miniapp/src/`)
| row | finding | verdict | file:line | guarding test | reviewer |
|---|---|---|---|---|---|
| F12a | L1 MAJOR (bea1e1f): the room asks again at once, then after 1, 2, 4 s with the drop re-read, then Try again | still fixed (the ladder untouched since d97534f, through F40's, F12d's and F41's edits) | `features/live/room-screen.tsx:125`, `:151-173`, `:197`, `:688-694` | `room.test.tsx` "the socket keeps answering with the lobby…(F12a L1)", "a live join just landed…" | live-clock |
| F12a | L1′ (d97534f): no Try again in the render that sends the last ask | still fixed | `room-screen.tsx:158`, `:161-162` | `room.test.tsx` "the lobby every time while REST says joined…" | live-clock |
| F12a | Q1 MAJOR (5737da2): ConfigGate reads its write back before reloading | still fixed | `config/config-gate.tsx:62-63` | `config/use-config.test.tsx` "a tab whose write is dropped silently never reloads (no loop)" | quality |
| F12a | M1 MAJOR (deferred): "ETB 0" for a free entry | closed by F12c's row (below) | — | — | money |
| F12a | S1 MAJOR: 17 MAJORs without a verdict | moot (docs: F12a's "Verdicts, the rest") | — | — | spec |
| F12a | SEC1 (a5c83f5): `safeNext` refuses `/.//`, `/%2e//` | still fixed | `lib/session-gate.tsx:53` (in `:42-55`) | `lib/session-gate.test.tsx:193-210` | security |
| F12a | SEC2, C1 (a5c83f5), 58e5614 (auth e2e waits for A3) | test-only, still green | — | `session.test.ts`; `e2e/auth.spec.ts` | spec |
| F12c | M1 MAJOR (db8af82): the result never prints "ETB 0" for a free entry | still fixed | `result/result-screen.tsx:458-469`, `:498-501`; `result/components/share-card.tsx:113-125` | `result.test.tsx` "lost (en)", "lost (am)", "won (%s)" | money |
| F12c | M4 (fixtures paid, free per test), M5 (the free live join's key and sheet) | still fixed | `join/join-sheet.tsx:132-138`; `drop/drop-detail.tsx:240-242`, `:282` | `drop-detail.test.tsx` "a free live join (%s)" (one POST, a UUID v4 key) | money |
| F12c | free only at the server's exact 0; the 12 free lines match the approved ones | still fixed / still match (by script, en and am) | `join/entry-label.ts:5` and every caller | `entry-label.test.ts` "is free only at exactly 0 santim" | money |
| F12d | the silent-socket "ended" latch (32d384f) | still fixed | `live/room-state.ts:171-177`; `my-drops/use-overdue.ts:40-42` | `room-state.test.ts` "the connection lost: off before anything else"; `my-drops.test.tsx` "…Bid back stays" | live-clock |
| F12d | L1 (439bb59): a deadline a live socket saw pass stays passed | still fixed | `use-overdue.ts:43-50`, `:68` | `my-drops.test.tsx` "the live clock reached 0:00, then the socket goes silent…" | live-clock |
| F12d | L2: Try again busy while the drop is read again | still fixed in code; no test asserts busy (follow-up) | `room-screen.tsx:199-200`, `:688-691` | — | live-clock |
| F12d | Q4/L3: one more read, then Try again | still fixed | `room-screen.tsx:199-200` | `room.test.tsx` "the lobby, and the drop's read fails for good…" | live-clock |
| F12d | 2e562a8 + 439bb59 Q1/Q2: the room's parts fail alone; the wallet chip's boundary keeps Back | still fixed | `live/room-screen.tsx:460-512`; `live/components/room-bar.tsx:63-72` | `room.test.tsx` "a prize price the kit refuses…", "a balance the kit refuses…" | quality |
| F12d | 89f4c57 Q3: DropLookupError on Detail and You're in | still fixed in code; You're in's half untested (follow-up) | `components/drop-lookup-error.tsx:9-15`; `drop/drop-detail.tsx:83`; `join/joined-screen.tsx:71` | `drop-detail.test.tsx` "opened by a code the server refuses…" | quality |
| F12d | Q6: `fairness-view.ts` deleted | code gone (its test in `lib/addis-date.test.ts`) | — | `lib/addis-date.test.ts` | spec |
| F30e | Q1 MAJOR: the rename's "allowed now" on the server's clock | still fixed | `me/components/handle-sheet.tsx:39-52`, `:64-77` | `handle-sheet.test.tsx` "…a phone 3 hours behind sees no block" | quality |
| F30e | Q5: the exact line after a lost rename | still fixed | `handle-sheet.test.tsx:364-366` | the same test | quality |
| F30e | S1 MAJOR: AC 3's smoke | moot (process: run, 19 passed) | — | — | spec |
| F30e | Me's four fields; `phoneMaskedOwn`'s pattern; `pendingClaim` derived (Q2 ranking, Q3 the window's start); Q4 no stored `pendingClaim`; C3 the sync's pins; the preferences order | still fixed | `packages/api/src/mocks/areas/me/{handlers.ts:22-115,store.ts:219-248,fixtures.ts:21-68}`; `scripts/sync-contracts.test.mjs:651-657` | `me/handlers.test.ts:409-514`; `mocks/contract.test.ts:347`, `:1221`; `sync-contracts.test.mjs` "today's contracts" | contract |
| F30e | C1 via F42's `ctx.before`: body and consent before the key | still fixed | `packages/api/src/mocks/respond.ts:23-26`, `:270-276` | `me/handlers.test.ts:490` | contract |
| F30e | C4 (3b61ce6): the sample user a phone account, the claim nameless and typed | still fixed | `me/fixtures.ts:32-34`, `:62`; `awards/fixtures.ts:12-17`; `awards/requests.ts` | `awards/handlers.test.ts:48`, `:56`, `:88` | contract |
| F30e | SEC1, S2 (the smoke's checks, 7c20ef4) | F12e's row (its file) | `e2e/live-backend.smoke.ts` | — | — |
| F41 | L1/Q1 MAJOR: every exit by the page's own code | still fixed | `lib/use-drop-id.ts:26`, `:79`; `room-screen.tsx:181-182`; `wait/wait-screen.tsx:181-204`; `join/joined-screen.tsx:136-147`; `bid-log/bid-log-screen.tsx:136-139`; `claim/claim-route.tsx:176-179` | `use-drop-id.test.ts:137`, `:173`, `:222`; `room.test.tsx` "…closed → still the result, by the page's code (F41 L1)"; `joined-screen.test.tsx` "…never Home (F41 Q1)" | live-clock |
| F41 | L2: a LIVE start goes to the room at once; L3: the exit regexes accept `code=` only | still fixed | `wait-screen.tsx:182-184`, `wait/leave-for.ts:28-30` | `wait-room.test.tsx` "the socket says LIVE before the drop's read answers…"; the tests' regexes | live-clock |
| F41 | the result's links | moot (rendered only with a successful drop read) | `result/result-screen.tsx:74-90` | — | live-clock |
| F41 | SEC1 (`//host` reads nothing), Q7 (one replace per target), SEC2 (`cardHref` through `dropHref`) | still fixed | `lib/use-drop-id.ts:102-123`; `drops/drop-card-action.ts:19-25`; `lib/links.ts:16-28` | `use-drop-id.test.ts:64-92`; `links.test.ts:37`, `:44`, `:94`; `e2e/old-links.spec.ts:9-16` | security |
| F41 | the `resendKeyedWrite` callers resend once with the same key; M4 Call me again's busy test | still fixed | `packages/api/src/retry.ts:87-103`; `join/use-join.ts:243-245`, `:295`; `claim/use-claim-writes.ts:30-31`, `:85-101`; `help/use-report.ts:33-46`; `me/components/handle-sheet-save.ts:55-79` | `retry.test.ts:152`, `:163`; `use-join.test.tsx:311`; `claim.test.tsx:252`, `:500`; `help.test.tsx:498`; `handle-sheet.test.tsx:463` | money |
| F41 | C3/Q2 (grep test), 1316b62 (`urlFor` `?code=`) | test-only, still green | — | `links.test.ts:94`; `e2e/routes.ts` | spec |
| F39 | D1 MAJOR: G4 on its board | still fixed (56 px, start-aligned, text-2, Top-up and Balance rows, indigo Change amount) | `packages/ui/src/states/States.tsx:299-349`; `topup/topup-sheet.tsx:259-265` | `topup-failed-{en,am}` | design-match |
| F39 | D2 MAJOR: G5 unscreened | moot (no routed screen draws it: V1's unrouted Detail only) | `drop/detail-screen.tsx:503-504`; `app/drop/page.tsx:2` | — | design-match |
| F39 | D3 (the kit's Skeleton card is G1's), D4 (G6's ring, 12 px) | still fixed | `packages/ui/src/kit/skeleton/Skeleton.tsx:15-25`; `States.tsx:402`, `:454` | `home-loading`, `home-slow`, `limits-on-break`, `limits-excluded` (en, am) | design-match |
| F39 | Q1 MAJOR: the two-line limit proven | still fixed | `e2e/check-screen.ts:366-382` | `check-screen.spec.ts` "three lines", "two lines" | quality |
| F39 | Q2 (`centred()`: inline axis, grid, radio chips), Q3 (the text-align row) | still fixed; the grid branch now tested (this pass) | `check-screen.ts:355-365` | `check-screen.spec.ts` column flex, radio chip, "a grid-centred button" (new), "a row button (block)" | quality |
| F39 | SEC1 (wildcards only in image hosts, two labels), SEC2 (`form-action 'none'`), SEC4 (no mock build) | still fixed | `deploy/nginx/render.mjs:24-43`, `:134-139`; `miniapp.conf.template:33`, `:44`, `:55`, `:65` | `scripts/nginx-conf.test.mjs:113-117`, `:192`, `:198` | security |
| F39 | Q5–Q10 (`live-build.spec.ts`, `nginx-conf.test.mjs`, `render.mjs`) | still fixed (by file) | as above | `nginx-conf.test.mjs` (30); `e2e/live-build.spec.ts` | security |
| F42 | M1: G5's body only when vouched | still fixed (neither caller passes it; the routed Detail never draws G5) | `States.tsx:65`, `:351`, `:358` | `States.test.tsx` "G5 without the caller's word…" | money |
| F42 | M3/S5: My drops' singular | still fixed (messages = money-copy.md's rows) | `my-drops/my-drops-screen.tsx:407-417`; `myDrops/{en,am}.json` | `my-drops.test.tsx` the singular tests | money |
| F42 | SEC1: `render.mjs` refuses a styled page; `style-src 'self'; style-src-attr 'none'` on all four blocks | still fixed | `render.mjs:93-99`, `:140-145`; `miniapp.conf.template:33`, `:44`, `:55`, `:65` | `nginx-conf.test.mjs:213`, `:183`; `e2e/live-build.spec.ts:178-197` | security |
| F42 | Q1 (Tailwind's separate transforms), Q2 (scroller in an escaping box), Q3, Q4 (innermost first) | still fixed; rotate/scale/backdrop-filter and the innermost naming now tested (this pass) | `check-screen.ts:272-329` | `check-screen.spec.ts` the cut-off cases (new: rotate, scale, backdrop filter, "the inner one named") | quality |
| F42 | Q5/S4: the busy tests at a 3 s Retry-After | still fixed (real sleeps: follow-up) | `home-checklist.test.tsx:91-97`; `locale.test.tsx:211-217`; `join.test.tsx:833-842` | those tests | quality |
| F42 | Q6 (`replayed`), Q9 (`closedRow`), Q10 (H2's noon once) | test-only, still green | — | `me/handlers.test.ts:490`; `States.test.tsx`; `e2e/wallet.spec.ts` | spec |
| F40 | Q1 MAJOR: the sign-in pages counted as back targets | still fixed (the set matches today's sign-in routes; F41's old-link redirect is a replace, keeping the place) | `lib/back.tsx:41`, `:92-98`; `lib/use-drop-id.ts:121` | `back.test.tsx:111`; `e2e/back.spec.ts:196` | quality |
| F40 | SEC1: a place counted before the push | still fixed for a throw; **incomplete for a silent drop followed by a replace → fixed** (this pass, N1: the place moves only when the browser holds the stamped entry) | `lib/back.tsx:59-67` | `back.test.tsx` "a push the browser refused…" (the drop-then-replace case, red without) | security |
| F40 | SEC2: the sheet removal writes `url.href` (never a `//` path) | still fixed (with F41's `?code=`: only `sheet` removed) | `lib/back.tsx:168-174`; `drop/drop-detail.tsx:236` | `back.test.tsx:185-205`; `e2e/back.spec.ts` the join cases | security |
| F40 | Q2 (an unstamped entry restarts the count), Q3 (installed in a layout effect), Q4/S3 (the join and live-join e2e), Q5 (`restart()`, foreign entries, ctrl-click) | still fixed | `back.tsx:84-89`, `:122-127`; `app/layout.tsx:27-28` | `back.test.tsx:100`, `:133-158`; `e2e/back.spec.ts:74`, `:94`, `:142`, `:167` | quality |
| F40 | S1 (README row), S2 (report sections) | moot (docs; the PM keeps the table) | — | — | quality |
| F30e | Q6: an unknown claim status degrades to the claim's line; Q7: a claim waiting on DROP outranks Bid back | still fixed | `me/components/smart-button-link.tsx:125-127`; `me/smart-button.ts:75-84` | `me.test.tsx:223`; `smart-button.test.ts:142` | quality |

| F12e | Q1 MAJOR: the page budgets check they landed on Home or Detail | still fixed (Home's check also passes signed out: follow-up) | `e2e/pages.lowend.ts:90-108`, `:139` | the budgets run | quality |
| F12e | Q2 MAJOR (+ live-clock L1, contract C3): the smoke refreshes the token before and after the long waits | still fixed | `e2e/live-backend.smoke.ts:86-110`, `:1365`, `:1404`, `:1587`, `:1602` | the smoke | quality |
| F12e | Q3 MAJOR: Lighthouse mobile's DevTools throttling figures | still fixed | `e2e/lowend.ts:17-24` | `e2e/lowend.test.ts:8-14` | quality |
| F12e | Q4, Q7–Q11, Q14; L2–L6 | still fixed (Q9 holds as decided) | `package.json:25`; `scripts/nginx-syntax.mjs:45-53`; `e2e/lowend.ts:50-51`; `e2e/tti.ts:38`, `:53`; `e2e/room.lowend.ts:25-120`; `e2e/live-backend.smoke.ts:1596-1597` | `scripts/nginx-syntax.test.mjs:87-93`; `e2e/tti.test.ts:67-73` | quality |
| F12e | Q5 (`--require` refuses the test origins), Q6 (no temp dir after a failed render) | code still fixed; **their tests needed Docker → fixed** (this pass, N1: the render and origins check before the Docker check) | `scripts/nginx-syntax.mjs:122-145` | `scripts/nginx-syntax.test.mjs` the CLI cases (red without Docker before, green with and without after) | quality |
| F12e | Q13: the page budgets re-implement the smoke's session helpers | still open, as decided (follow-up) | `e2e/pages.lowend.ts:26-74` | — | quality |
| F12e | M1 (exact Join and entry rows, anchored refunds), M2 (the bid back against the ladder, the balance after, spent), M3 (the live join's title; the room beyond its URL), M4/C4 (one body for the bid and its replay) | still fixed | `e2e/live-backend.smoke.ts:600-605`, `:815`, `:860-946`, `:1098-1120`, `:1462-1476` | the smoke | money |
| F12e | C1 (`GET /admin/drops` without the query), C5 (a nameless claim is 422 NAME_REQUIRED and changes nothing) | still fixed (C5's "changes nothing" check is loose: follow-up) | `e2e/live-backend.smoke.ts:1367`, `:1610-1619` | the smoke | money (contract) |
| F12e | SEC1 (headers in a failed call's log), SEC2 (predeploy `--release` fails on the local base), SEC3 (random numbers signed up only on this machine), Q5–Q7, the render through `render.mjs` | SEC1, SEC2 (the exact default only: follow-up), Q5–Q7, the render still fixed; **SEC3 held in the smoke only → fixed** (this pass, SEC1-N2: the page budgets lacked the guard its report claimed) | `e2e/local-backend.ts`; `e2e/live-backend.smoke.ts:118`; `e2e/pages.lowend.ts:79`; `scripts/api-mode.mjs:239-244`; `scripts/nginx-syntax.mjs:41-128` | `e2e/local-backend.test.ts` (red before: neither spec used the guard); `scripts/api-mode.test.mjs:376-384`; `scripts/nginx-syntax.test.mjs` | security |

F12e merged on main 4f3bb7b (after this pass began); its row was reviewed on 01d7300 (main merged), as the PM asked
(AC 3: covered). F30e's smoke fixes (SEC1, S2) hold there too (the smoke's full-number check and the wallet step).

## Findings (new, from this pass)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MAJOR | F40's row was never re-reviewed (F12c's spec left it out; §1's note said "through F40") | fixed: F40's row in this pass (quality, security; above); the PM corrected §1's note (main 8ce21cf) |
| L1 | live-clock | MINOR | the resync counter isn't reset when a lobby spell ends: a later spell skips "at once" or goes straight to Try again | fixed (the PM's call), 863154e: the ladder restarts when a spell ends; `room.test.tsx` "a second lobby spell…" red then green |
| N1 | security (F40) | MINOR | a silently dropped push still advanced the place; a later replace stamped the first page as if one were behind it (Back out of the app) | fixed (F40's own SEC1, incomplete), bd867f4: the place moves only when the browser holds the entry; the SEC1 test's new case red then green |
| Q2, Q3, Q5 | quality | MINOR | `centred()`'s grid branch, rotate/scale/backdrop-filter, the innermost clip's naming: untested | fixed, 863154e: a self-test each (red with its rule removed; the grid case needs `text-align:start`, as a button is text-centred by the browser) |
| Q4 | quality | MINOR | the recursion in `clippedBy` never changes a result | fixed (comment: a second guard, `judged` asks every positioned ancestor) |
| S2–S7 | spec | MINOR | coverage: F30e's smart-button change, the awards mock, test-only fixes, D3's list, the commit's name, "five later edits" | fixed (plan D5, the table's rows) |
| L2 | live-clock | MINOR | F12d L2's busy Try again has no test | follow-up |
| Q1 | quality | MINOR | You're in's refused-lookup branch untested | follow-up |
| Q6, Q7 | quality | MINOR | the busy tests sleep for real; the rename's busy tests use a 1 s Retry-After (TanStack's default) | follow-up |
| Q8 | quality | MINOR | the wallet chip's boundary never resets (no key) | follow-up |
| Q1 (F40) | quality | MINOR | the sign-in set kept twice (`back.tsx`, `session-gate.tsx`) | follow-up |
| N2 | security | MINOR | bid-log's `inApp()` would accept `//host` (only `dropHref` output today) | follow-up |
| SEC-N1 | security | MINOR | image-host wildcards accept two-label public suffixes (`*.com.et`) | follow-up |
| N1–N3 | design | MINOR | G4's cross in `red` not `red-text`; 20 px corners vs the board's 14; the waiting room's am title wraps | follow-up |
| C1 | contract | MINOR | the phone-account sample keeps `kycLevel: 1` (drop-backend: 0) | follow-up |
| M1, M2 | money | MINOR | a test title says "Join drop · Free"; the free won result's other rows unpinned | follow-up |
| S8 | spec | MINOR | the README row's status | the PM's (lane mode) |
| N1 (F12e) | quality | MAJOR | `nginx-syntax test` skipped before its render: Q5's and Q6's tests passed empty or failed without Docker (`pnpm check` red there) | fixed, 9c4105cb: the render and origins check before the Docker check, the dir removed on the skip; the CLI tests red without Docker before, green with and without after |
| SEC1-N2 (F12e) | security | MINOR | F12e's SEC3 (sign up only on this machine) was missing from the page budgets, though its report said fixed | fixed, 90adf077: one shared guard (`e2e/local-backend.ts`) in both specs; `local-backend.test.ts` red before |
| SEC1-N1 (F12e) | security | MINOR | predeploy's `--release` matches only the exact default base; `--require` takes local origins | follow-up |
| N2–N4 (F12e) | quality | MINOR | the admin tokens can expire during the cancel wait; the ticket wait set up after the URL check; Home's budget check passes signed out | follow-up |
| N1–N3 (F12e) | money | MINOR | C5's "changes nothing" check loose; a stale comment; H1's balance matched by any text ending in it | follow-up |

Notes: every verdict ran on a7494d2 (main 7e10cb4 + docs); F40's on the same. The fixes (L1, N1, the self-tests) were
not re-reviewed (one pass), each proven red then green.

## Tests proven
| test | what was broken |
|---|---|
| room.test "a second lobby spell after the room opened asks again at once, then after 1 s, and opens (F12f L1)" | written red first: 5 subs (the old spell's leftover 4 s step) before the fix; green after |
| back.test "a push the browser refused…" (the drop-then-replace case) | written red first: `canGoBack()` true after the replace; green with the stamp check |
| check-screen.spec "fixed under Tailwind's separate rotate / scale", "fixed under a backdrop filter" | each property's check removed: red |
| check-screen.spec "a grid-centred button" | the grid branch removed: red (with `text-align:start`; without it the browser's own centring hid it) |
| check-screen.spec "nested clips: the inner one named" | `.reverse()` removed: red |
| back.test (the drop-then-replace case: F40 N1) | see above |
| e2e/local-backend.test.ts "… checks the backend before it signs anyone up" (both specs) | written red first: neither spec used the guard; green with it in both |
| scripts/nginx-syntax.test.mjs the CLI cases, run without Docker (`PATH` without it) | red before (Q5's and Q6's cases); green after, with and without Docker |

## Automated gate
| check | result |
|---|---|
| `pnpm check` (after the fixes) | PASS (the root vitest includes `scripts/nginx-conf.test.mjs` and `scripts/nginx-syntax.test.mjs`, re-run on the merged main as the PM asked) |
| the nginx tests with and without Docker | PASS: 38 with it; 6 passed + 2 skipped (the Docker-only `nginx -t` cases) without it |
| e2e on the fixes before the final verify | PASS: `back.spec`, `live-room.spec` (84); `check-screen.spec` (51) |
| **final `pnpm verify`** (main 8657fb54 merged: F12e in, under the lock; 27 GB free) | **PASS** at 5d711d31: check, build, size, live 67, static 919, dev 2; no flake |
| size-limit vs F42's verify | every route under 290 kB; +0.01–0.04 kB; the largest `/drop/live` 284.55 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | "Every row": each §1 row after F40 (F12a, F12c, F12d, F30e, F41, F39, F42), F40's own (never re-reviewed before: plan D5) and F12e's, with verdict, file:line, guarding test and reviewer |
| 2 | MET | no BLOCKER or MAJOR open: the spec's S1 (F40's row) covered; F12e's N1 fixed; the final verify green |
| 3 | MET | F12e merged during the pass; its row reviewed on 01d7300 (main merged first) |

## What changed
- Every fix nobody had re-reviewed since F40 has had its second look; F40's own row, missed by F12c's scope, too.
- Two earlier fixes were incomplete and are now whole: F40's SEC1 (a silently dropped push no longer lets Back leave
  the app) and F12e's SEC3 (the page budgets sign up random numbers only on this machine, as the smoke does).
- The room's resync ladder starts again with each lobby spell (the PM's call on live-clock L1).
- F12e's nginx syntax tests prove their rules without Docker, so `pnpm check` holds on any machine.
- `checkScreen()`'s self-tests now pin the grid branch, Tailwind's rotate/scale/backdrop-filter and the innermost clip.

## Deviations from the design
None (no screen changed).

## Contract requests
None.

## Follow-ups (for the backlog)
- live-clock: L2 (a test for the stuck room's busy Try again).
- quality: You're in's refused-lookup test; the busy tests on fake timers; the rename's busy tests at a 3 s Retry-After;
  the wallet chip's boundary keyed by the balance; one sign-in set for `back.tsx` and `session-gate.tsx`.
- security: bid-log's `inApp()` via `isInAppPath`; image wildcards over two-label public suffixes (`*.com.et`); predeploy
  `--release` on any loopback base and `--require` on https/wss only (F12e SEC1-N1); a redacting request helper in the
  smoke (F12e SEC1).
- design: G4's cross in `red-text`; the 14 px corners; the waiting room's am title on one line.
- contract: the phone-account sample at `kycLevel: 0`.
- money: a test title ("Join drop · Free"); the free won result's other rows; the smoke's C5 "changes nothing" check;
  a stale smoke comment; H1's balance by its row.
- F12e: the admin tokens' expiry across the cancel wait; the ticket wait set up before the Pay tap; Home's budget check
  signed in; Q13's shared session helpers.
