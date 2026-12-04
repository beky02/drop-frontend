# F12h report: the fourth combined re-review

## Review brief
- **What:** BACKLOG §1's rows from F12g's own through F66b, plus F70b, re-reviewed on main's code (c85ef115). Five
  reviewers ran in parallel (F12g's method):
  - money: F57, F57c and F66a's BLOCKERs first, then F57b, F58, F54;
  - live-clock: F57, F57c, F66a, F57b, F59, F54, F55, F66b;
  - security: F56, F58, F63, F64, F68, F61, F70, F70b, with the session's refresh, sign-in, logout channel and
    `safeLinkHref` as one system;
  - contract-keeper: F59, F64, F68, F66b;
  - quality: every row's guarding tests.
- **Method:** per original BLOCKER/MAJOR, a verdict (still holds / no longer applies / regressed), the file:line on
  today's code, and the guarding test.
- **Machine** (the PM, 4 Dec): reviewers read-only and light; no `pnpm verify` until the PM's smoke is done or the Mac is
  on AC.
- **BACKLOG §1:** the PM applies the closes and reopens listed below (lane mode).

## Every row (AC 1; verdicts on c85ef115; app paths under `apps/miniapp/src/`)

### live-clock (PASS: none regressed, nothing new above MINOR)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F57 | M1 (money BLOCKER): the 201 marks stale; its order with the `you` | still holds (amounts: money's) | `features/live/use-bid.ts:322-330`; `lib/live.tsx:147-154`, `:276` | `room-bid.test.tsx:289`; `lib/live.test.tsx:493` |
| F57 | L1: a close from a resync's snapshot marks the lists once | still fixed | `lib/live.tsx:137-143`, `:213`, `:225-229` | `lib/live.test.tsx:462` |
| F57 | snapshot and `you` ordering | correct: each `sub` clears the held `you`; a `you` before its snapshot counts, else 1 s | `packages/live/src/client.ts:357-361`; `lib/live.tsx:217` | `lib/live.test.tsx:162`, `:176` |
| F57c | L1 (MAJOR): the waiting room's 1 s from the fresh snapshot, not the re-`sub` | still fixed; survived F66a, F66b, F70 | `features/wait/wait-screen.tsx:167-194` (`:180`, `:191`) | `wait-room.test.tsx:1132` |
| F57c | L2, L3, Q3 | still fixed | `wait-screen.tsx:158` | `wait-room.test.tsx:1156`, `:1166` |
| F66a | the tap latch (400 ms from Pay) | still holds (one-shot, cleared on unmount; m2 below) | `features/join/pay-tap.ts:7-19`; `features/join/joined-screen.tsx:79-87` | `detail-sheet-back.test.tsx:289`; `joined-screen.test.tsx` (480caf89) |
| F66a | L1 (follow-up): dim on a quiet socket | done by F66b | `wait-screen.tsx:651-654` | `wait-room.test.tsx:722` |
| F66a | L2, L3 | still fixed | — | `wait-room.test.tsx:738`; `detail-sheet-back.test.tsx:167` |
| F57b | L1 (MAJOR): a retry paused while hidden went on after a short return | still fixed (F66b's edits there only added `markDropsShownOtherwise`) | `lib/query-client.ts:21`, `:121-138`, `:145-151` | `query-client.test.ts:116` |
| F59 | L1 (MAJOR): an older server's gate postpone in the room | still fixed (`drop-state.ts` untouched since 862da23b) | `packages/live/src/drop-state.ts:333-341`, `:360-365`; `client.ts:451-469`; `lib/live.tsx:208-209`; `features/live/room-access.ts:19-26` | `client.test.ts:1906`; `drop-state.test.ts:233-236` |
| F54 | report's BLOCKER C1/L1/Q1 and MAJOR L2 (the smoke's postpone and cancel drops; §1 said "MINORs only") | still fixed (smoke only) | `e2e/live-backend.smoke.ts:1700-1760` | the smoke step at `:1706` (real backend; 43/43 on main, 4 Dec) |
| F54 | the `postponed` readers | nothing above MINOR | `wait-screen.tsx:661-662`; `drop-state.ts:333-342` | `client.test.ts:1906` |
| F55 | L1/Q2, L2, L3 | still fixed | `features/live/room-screen.tsx:279-295`, `:387-391` | `room.test.tsx:1162`, `:1169` |
| F55 | L4 (follow-up): "over" not held per deadline | still open, MINOR | `room-screen.tsx:291-295`, `:387` | none |
| F66b | Q1 (quality MAJOR): the sign-in tests' clock jump | still fixed (quality's caveat in its section) | `features/auth/login-screen.test.tsx:32-50`, `:218`, `:244`; `code-screen.test.tsx:50`, `:367` | those three tests |
| F66b | S1 (spec MAJOR): the claim screens' evidence | recorded (`docs/tasks/F66b/report.md:86`); not re-run (battery) | — | — |
| F66b | L1: `tightenTimers` | still fixed (m1 below) | `client.ts:343-355`, `:777-785`, `:821-834` | `client-hidden.test.ts:140`, `:116` |
| F66b | the hidden-page client (slow cadence, close after 30 s, no retries hidden) | still holds | `client.ts:757-760`, `:808-820`, `:568-569` | `client-hidden.test.ts:56`, `:72`, `:91` |
| F66b | C1/L6: `onLifecycle` on pause/resume, a repeat, while a sub waits | still fixed | `client.ts:446-449` | `client.test.ts:977`, `:1018` |
| F66b | the drop's lifetime and lifecycle marks | still holds | `packages/api/src/queries/drops.ts:74-77`; `lib/live.tsx:224`, `:321-327`; `lib/query-client.ts:92-107` | `lib/live.test.tsx:348`, `:365`; `query-client.test.ts:199-242` |

### quality (PASS: every guarding test still in place and still asserting the fix)
| row | finding | verdict | fix file:line | guarding test file:line |
|---|---|---|---|---|
| F12g | SEC2: a CA file with several certificates refused | still holds | `e2e/smoke-dev-ca.setup.ts:43-47` | `e2e/smoke-dev-ca.setup.test.ts:69` |
| F12g | C1: mock receipts spaced | still holds | `packages/api/src/mocks/areas/join/store.ts:36-43` | `packages/api/src/mocks/areas/bids/bids.test.ts:147-148` |
| F12g | QB1: F47b's Don't show step runs last | still holds (43 steps; F47b last at `:3759`) | `e2e/live-backend.smoke.ts:3759` | `e2e/smoke-order.test.ts:13-19` (Q4 below) |
| F55 | MINORs only | still holds | the room's "over"; `lib/use-read-here` | `room.test.tsx` (never one render of ended); `use-now.test.tsx` |
| F56 | MINORs only | still holds in tests; unproven until the first Vercel deploy | `deploy/vercel/render-vercel.mjs` | `scripts/vercel-config.test.mjs` |
| F54 | MINORs only (see live-clock's row: the report's smoke BLOCKER/MAJOR) | nothing above MINOR to guard in app code | — | `features/drop/drop-detail.test.tsx`, `e2e/detail.spec.ts` |
| F58 | Q1 MAJOR: a double close went back twice | still holds (Q2 below) | `features/drop/drop-detail.tsx:281`, `:322`, `:330` | `detail-sheet-back.test.tsx:129`, `:144` |
| F58 | money: a may-have-charged answer after Back | still holds | `drop-detail.tsx:275-290` | `detail-sheet-back.test.tsx:240` |
| F57 | **BLOCKER M1**: a 201 marks `/me` and the wallet stale at once | still holds; fails with the fix reverted (Q5 below) | `features/live/use-bid.ts:322-330` | `room-bid.test.tsx:289-327` |
| F57 | L1 | still holds | `lib/live.tsx:296-312` | `lib/live.test.tsx:462` |
| F59 | L1 MAJOR | still holds | `packages/live` drop-state gap branch | `drop-state.test.ts:235`; `client.test.ts:1906` |
| F57b | L1 MAJOR | still holds | `lib/query-client.ts:21`, `:122-148` | `lib/query-client.test.ts:106-` |
| F57b | C1 MAJOR: `onboarding.checklistHidden` with the preferences | still holds | `packages/api/src/queries/me.ts:125-150` | `packages/api/src/queries/me.test.ts:25`, `:37`, `:45` |
| F57b | M1 MAJOR: the bell's count re-reads the wallet | still holds | `shell/use-shell-data.ts:28-36` | `notifications/me-refetch.test.tsx:102` |
| F57b | S1 | no longer applies here (moved to F57d) | — | — |
| F63 | Q1/C1 MAJOR: a full or null localStorage counted as kept | still holds | `lib/session.ts:440`, `:499` | `lib/session.test.ts:1794-1829` |
| F63 | Q2 MAJOR: the smoke seeds the tab's copy and kept token together | still holds; guarded by a real-backend run (Q3 below) | `e2e/live-backend.smoke.ts:98-118` | the smoke's F12e rival step |
| F64 | C1 MAJOR: My drops' empty row | still holds | `features/my-drops/my-drops-screen.tsx:121-124` | `my-drops.test.tsx:234` |
| F64 | S1 MAJOR: the bid log's result read token-less | still holds | `features/bid-log/bid-log-screen.tsx:135` | `bid-log.test.tsx:288` |
| F64 | L1 MAJOR: Detail re-reads past the shared copy's age | still holds | `features/drop/drop-detail.tsx:105`, `:232` | `drop-detail.test.tsx:624` |
| F57c | **BLOCKER M1**: a replayed join answer never writes an old balance | still holds (higher and lower) | `features/join/use-join.ts:273`, `:319-321`; `joined-screen.tsx:204` | `use-join.test.tsx:179-197`, `:199`; `joined-screen.test.tsx:197` |
| F57c | L1 MAJOR | still holds | wait-screen | `wait-room.test.tsx:1132` |
| F66a | **BLOCKER M1**: the held join sheet redrew the balance | still holds; fails with the fix reverted (F57c's write puts 7500 in) | `drop-detail.tsx:262`, `:530-531` | `detail-sheet-back.test.tsx:289-308`, `:311` |
| F66a | the tap latch | still holds, with a control | features/join `markPayTap` | `joined-screen.test.tsx:280` (`:296`) |
| F68 | Q1 MAJOR: the online wait, a logout mid-retry | still holds | `lib/session.ts:156`, `:325`, `:699-710` | `session.test.ts:2060`, `:2078`, `:2095`, `:2109` |
| F68 | S1 MAJOR: Retry-After vs the fallback | still holds (3 s: none at 2,999, one at 3,000) | same | `session.test.ts:1971-1997` |
| F61 | Q1 MAJOR: a failed sign-in covered the legal pages | still holds | `lib/session-gate.tsx:47`, `:162` | `session-gate.test.tsx:387-398`; `:84-92` |
| F70 | Q1 MAJOR: which token was revoked | still holds | `lib/session.ts:969-971` | `session.test.ts:2483-2513`; SEC1 `lib/safe-link.test.ts:25-27` |
| F70b | MINORs only | still holds | `LegalLine` `linksOnly` | `legal-line.test.tsx:40`; `signup-screen.test.tsx:147` |
| F66b | Q1 MAJOR: a clock jump moved pending timers | still holds for the app's own timers (Q1 below: TanStack's skipped too broadly) | test-only | `login-screen.test.tsx:32-50`, `:218`, `:244`; `code-screen.test.tsx:50`, `:367` |
| F66b | S1 MAJOR (spec): 10/10 evidence | no code to regress; recorded | — | — |

### security (PASS: none regressed; the session's refresh, sign-in, logout channel and `safeLinkHref` compose)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F63 | Q1/C1 MAJOR: a full or null localStorage counted as kept | still holds | `lib/session.ts:440-454`, `:496-501`, `:344` | `session.test.ts:1794` (full and null) |
| F63 | Q2 MAJOR: the smoke's kept shape | still holds | `e2e/live-backend.smoke.ts:96-110` | the smoke's F12e rival step |
| F63 | SEC2: no Web Locks → nothing kept | still holds | `session.ts:344`, `:355`; `lib/api.ts:59-63` | `session.test.ts:1832` |
| F63 | SEC3 (partly): `signIn` raced a refresh's answer | the `signIn` half fixed by F70 (under the lock); `clear()`'s removal outside the lock by design, the channel covers it | `session.ts:965-973`, `:509`, `:983`, `:867-872` | `session.test.ts:2483`, `:2516` |
| F63 | SEC1: a telebirr sign-in never kept | still holds | `session.ts:589`, `:344` | `session.test.ts:1848`, `:1906` |
| F63 | the superseded token's revoke; C6 (the lock wait at start) | still holds | `session.ts:745-747`, `:766-768`, `:894` | `session.test.ts:1744`, `:2516` |
| F64 | S1 MAJOR: the bid log's result read with the token | still holds | `features/bid-log/bid-log-screen.tsx:135`; `packages/api/src/queries/drops.ts:171`; `packages/api/src/client.ts:38-43`; `session.ts:923` | `bid-log.test.tsx:288` |
| F68 | Q1 MAJOR: the online wait, a logout mid-retry | still holds | `session.ts:316-327`, `:706-723`, `:755` | `session.test.ts:2060`, `:2078`, `:2095`, `:2109` |
| F68 | S1 MAJOR: Retry-After vs the fallback | still holds | `session.ts:713-720`; `packages/api/src/retry.ts:54-70` | `session.test.ts:1971`; `:1998` |
| F68 | SEC1, SEC2, SEC4 | still holds (SEC1 covered by the stop tests only) | `session.ts:708`, `:711`, `:718`; `:823`, `:830-834`; `:154-156` | `:2196`; `:2134`; `:2095`, `:2109` |
| F61 | Q1 MAJOR: a failed sign-in covered the legal pages | still holds | `lib/session-gate.tsx:162` | `session-gate.test.tsx:387` |
| F61 | SEC1/SEC2: exactly `/legal/terms` and `/legal/privacy` | still holds (`index.html`, `//`, `%2f`, case → consent) | `session-gate.tsx:46-47`, `:144`, `:20` | `session-gate.test.tsx:71`, `:86` |
| F70 | Q1 MAJOR: which token was revoked | still holds | `session.ts:969-971` | `session.test.ts:2513` |
| F70 | SEC1: dot segments past the same-origin check | still holds | `lib/safe-link.ts:13-14`; `legal-line.tsx:19-25`; `me-screen.tsx:99-106` | `safe-link.test.ts:25-27` |
| F70 | SEC2: a launch behind a sign-in | still holds | `session.ts:812` | `session.test.ts:2516` |
| F70 | SEC3: a tab mid-launch re-keeping a logged-out login | still holds for a launch that is out (SEC-N2 below for one still waiting) | `session.ts:816-829`, `:870` | `session.test.ts:2341` |
| F70 | SEC4: a spent replaced token | still holds | `session.ts:969` | `session.test.ts:2562` |
| F58 | Q1=D1=SEC1 MAJOR: a double close went back twice | still holds | `features/drop/drop-detail.tsx:281`, `:322`, `:330`; `lib/back.tsx:193-219` | `detail-sheet-back.test.tsx:129`, `:144` |
| F56 | MINORs only (SEC4 a follow-up) | still holds; unproven until the first Vercel deploy | `deploy/vercel/render-vercel.mjs:69-77`, `:124`, `:130` | `scripts/vercel-config.test.mjs:183`, `:232`, `:250`; `scripts/nginx-conf.test.mjs:85` |
| F70b | none | `linksOnly` still goes through `safeLinkHref` | `legal-line.tsx:14-25` | — |

Composition (security): every send of a kept token is under the lock after the slot is emptied; the slot only gets a new
token or the same one after a "not used" answer, never after a logout; the 30 s retry stops on a logout or sign-in; a
tab mid-refresh receiving the logout signs out and revokes what it gets; sign-in under the lock revokes what it
replaces.

### contract (PASS: F64's MAJOR C1 holds; the mocks conform)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F59 | C3: `END_STATUS.postponed` unreachable | still holds (no `END_STATUS` left) | — | the typecheck |
| F59 | C5 (rejected): `postponed`'s "Refetch /drops/{id}/me" | the rejection still holds at 0.13.37 | `contracts/ws-events.schema.json` `$defs/postponed` | — |
| F59 | the sync marks | still holds (moved to 0.13.37 by F68) | `scripts/sync-contracts.test.mjs` | "on today's contracts/…" |
| F64 | **MAJOR C1**: My drops' empty row from the token-less live list | still holds | `features/my-drops/my-drops-screen.tsx:118-124`, `:480-485` | `my-drops.test.tsx:234` (+ `:242` control) |
| F64 | B31 token-less public reads | still holds | `packages/api/src/queries/drops.ts:113`, `:149`, `:171`, `:220`; `client.ts:38-43`; the screens' merges | `packages/api/src/queries.test.ts:52`, `:106`, `:166`, `:186`; `bid-log.test.tsx:288` |
| F64 | C3: `/me/drops` one page of 20 | still holds | `features/drops/use-joined.ts:44-61` | F64's test |
| F64 | MSW for these reads | conforms | `packages/api/src/mocks/areas/drops/handlers.ts:62`, `:114`, `:124-132`, `:162` | `queries.test.ts:166` |
| F64 | request 025 | in-contract upstream (0.13.38, B31a); F71 syncs | `docs/contract-requests/025-…md:2` | — |
| F68 | C3: `maxDurationS` null | still holds | `packages/api/src/mocks/areas/drops/fixtures.ts:101`, `:127` | the mock's contract tests |
| F68 | 429 RATE_LIMITED / 503 INTERNAL + Retry-After = not used | still holds | `session.ts:278-282`, `:683`; `packages/api/src/problem.ts:191-201` | `session.test.ts:625`, `:1876`, `:1897`, `:2417` |
| F68 | lost = no answer, dropped connection, gateway 5xx, API 500 INTERNAL | still holds | `session.ts:288-298`, `:685-693` | `session.test.ts:625`, `:2024`, `:2154`, `:2141` |
| F68 | one retry, back online, same token, under the lock; S1 | still holds | `session.ts:706-723` | `session.test.ts:1971`, `:2000`, `:1947`, `:1958`, `:2060-2109` |
| F68 | the mock's retry window (B16g) | conforms | `packages/api/src/mocks/areas/auth/handlers.ts:27-28`, `:102-109`, `:236-267` | `auth/handlers.test.ts:311`, `:322`, `:329`, `:341` |
| F66b | C1: `paused`/`resumed` lifecycle | still holds | `packages/live/src/client.ts:31-34` | `client.test.ts:1018` |
| F66b | C2: CLOSED reserved, POSTPONED final; `dropStaleTime` | still holds | `packages/api/src/queries/drops.ts:60-77`, `:144` | `queries.test.ts:79-96` |
| F66b | C3: test (e) answered a registered user with a lobby | still holds for (e); its sibling (j) missed (C1 below) | `e2e/api-calls.spec.ts:378-385` | the e2e |

### money (PASS: the three money BLOCKER fixes hold; none regressed)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F57 | **BLOCKER M1**: a 201 marks the drop's `/me` and `/wallet` stale at once | still holds, unchanged by F57c, F64, F66a, F66b, F70 | `features/live/use-bid.ts:322-330`; `lib/live.tsx:146-154`, `:276-278`, `:302-306`; `shell/app-shell.tsx:56` | `room-bid.test.tsx:289`; `lib/live.test.tsx:493` |
| F57c | **BLOCKER M1**: a replayed 200/201 never writes its old `balanceAfterSantim` (fix `3aa64e46`, not §1's `509dddb4`) | still holds | `features/join/use-join.ts:273`, `:233-237`, `:382`, `:318-321`, `:119-126`; `joined-screen.tsx:202-209`, `:221-226` | `use-join.test.tsx:179`, `:199`, `:212`; `joined-screen.test.tsx:193` |
| F66a | **BLOCKER M1**: the held join sheet redrew from the re-read | still holds (it matters on every fresh 201 since F57c writes the wallet) | `features/drop/drop-detail.tsx:261-262`, `:385`, `:531` | `detail-sheet-back.test.tsx:311` (MN2 below) |
| F66a | the tap latch: a double-tapped Pay is one tap | still holds (four guards; no second registration) | `use-join.ts:209`, `:355`; `drop-detail.tsx:383-384`, `:507-508`, `:536`; `features/join/pay-tap.ts:7-19`; `joined-screen.tsx:80-83` | `detail-sheet-back.test.tsx:289`, `:167`; `use-join.test.tsx:422`; `joined-screen.test.tsx:280`, `:296` |
| F57b | MAJOR M1: refunds and credits via the bell's count | the code holds; since F64 (B31) the bell no longer polls, so the wallet re-reads on a return or the user's own action (MN1) | `shell/use-shell-data.ts:33-40`; `packages/api/src/queries/me.ts:47-51` | `features/notifications/me-refetch.test.tsx:102` |
| F58 | money M1: a may-have-charged answer after Back | still holds | `drop-detail.tsx:330-335`, `:404` | `detail-sheet-back.test.tsx:240` |
| F58 | Q1=D1=SEC1 MAJOR (the double close), money side | still holds; an unmount mid-join writes nothing and reads the wallet | `drop-detail.tsx:317-327`, `:330`; `use-join.ts:211-217`, `:318-321` | `detail-sheet-back.test.tsx:129` |
| F54 | money M1, M2 (MINORs) | still holds; nothing above MINOR | `features/drop/drop-detail.test.tsx:850-857`; `e2e/live-backend.smoke.ts:1757-1758`, `:1848` | that test; the smoke's F54 step |

Money's worked checks: the default ladder sums to ETB 158, max spend ETB 168 (16 800 santim); F57's test after bid 5
is 2 800 + 1 000 = 3 800 spent with the next fee 1 500 (the golden rows); F66a's guard (1 500 − 1 000 = 500 < 1 000
would read "used up" without the fix; with it "ETB 15 → ETB 5"); F57c's replay (7 500 stored vs 17 500 / 5 000 now:
nothing written, the wallet read). A grep for `/ 100`, `toFixed`, `parseFloat` on money paths found none.

## Findings (new, from this pass)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| m1 | live-clock | MINOR | `tightenTimers` re-arms the stale and replace timers from now: a slow-cadence stale timer due sooner is pushed out by up to ~3 s (`packages/live/src/client.ts:348-355`); Bid stays on ≤ 3 s longer after a return (6 s before F66b); the server refuses a stale tap | follow-up (§4; ties in with F62's frozen-WebView guard) |
| m2 | live-clock | MINOR | the tap latch's `doubleTapLeft()` uses the wall clock uncapped: a clock jump back keeps "Go to waiting room" off for the jump (`features/join/pay-tap.ts:18`) | follow-up (§4: `Math.min(DOUBLE_TAP_MS, …)` or `performance.now()`) |
| Q1 | quality | MINOR | `longTimers()` skips every `@tanstack/query-core` timer, a mutation retry's sleep included, not only the cache collection (`login-screen.test.tsx:46`, `code-screen.test.tsx`): an uncapped retry would be jumped past unseen (today's helpers cap at 10 s) | follow-up (§4: skip only `gcTime`/removable.js timers) |
| Q2 | quality | MINOR | `drop-detail.tsx:322`'s `if (closing) return;` isn't guarded alone: the test's second click hits an unmounted ✕ | follow-up (§4: a second close while the sheet is mounted, or drop the line) |
| Q3 | quality | MINOR | the smoke (`e2e/live-backend.smoke.ts:108-110`) and `e2e/auth-stay.spec.ts:14` hard-code `"drop.session"`/`"drop.refresh"` | follow-up (§4: import the constants or pin them) |
| Q4 | quality | MINOR | `e2e/smoke-order.test.ts:10` matches `/^test\("/`: a backtick or indented step is invisible | follow-up (§4: `/^\s*test\(\s*[`"']/`) |
| Q5 | quality | MINOR | F57's BLOCKER test waits a hard-coded 800 ms, not from `YOU_WAIT_MS` (`room-bid.test.tsx:318-321`) | follow-up (§4: derive from `YOU_WAIT_MS`) |
| SEC-N1 | security | MINOR | a sign-in replacing a kept login revokes its family but doesn't post on the channel: that login's other tabs show the previous user until their next refresh or 401 (`session.ts:969-971`) | follow-up (§4: post `{type:"logout", login}` for the replaced login) |
| SEC-N2 | security | MINOR | a tab still waiting for the lock in `launchRefresh` has `launching === null` and ignores a logout; a third tab re-keeping the rotated token first could let it launch with the logged-out login (fails closed at the next refresh) (`session.ts:870`, `:812-817`) | follow-up (§4: remember logged-out logins for the page's life) |
| C1 | contract | MINOR | e2e (j) (F64, `e2e/api-calls.spec.ts:477-480`) answers the registered mock user's `sub` with a lobby the server never sends: its request count never runs the room path | follow-up (§4: snapshot + you, as (e)) |
| C2 | contract | MINOR | after a lost answer, a 503 on the retry is waited out and resent up to twice: the sends can land past the server's 30 s window (harmless: a 401, sign in again); SEC4's test title overclaims (`session.ts:165`, `:713-720`; `session.test.ts:2134`) | follow-up (§4: one wait for a 503, or bound the waits; or reword the test) |
| C3 | contract | MINOR (older: F05d) | a first-send 429/503 isn't resent after Retry-After (the next 401 refreshes): the contract met lazily | no change needed |
| C4 | contract | MINOR | `contracts/` is 0.13.37; drop-backend is at 0.13.38 (request 025's text) | F71 (todo) syncs it |
| MN1 | money | MINOR | `packages/api/src/queries/wallet.ts:18-23`'s comment says a credit shows "within the bell's 60 s"; since F64 (B31) no interval: a credit for an unfollowed drop shows on a return, the user's action or a tab mount past 5 min (errs low; money also goes by SMS) | follow-up (§4: reword; a shorter bound is the owner's call) |
| MN2 | money | MINOR | F66a M1's guard covers only "used up"; nothing asserts a held sheet with enough balance still reads "ETB 85 → ETB 75" after the 201's write (`detail-sheet-back.test.tsx:311`) | follow-up (§4: one exact-string assertion) |
| MN3 | money | MINOR | BACKLOG §1's F57c row names `509dddb4` (the live-clock L1/C2 fix); the money M1 fix is `3aa64e46` | for the PM (below) |

## Automated gate
No code changed (docs only): no `pnpm verify` is needed (AC 3). The reviewers ran single tests where reading couldn't
settle a verdict: contract (session lost-answer group 16 passed; My drops 2; the API's auth/queries 23), the rest by
reading. The PM's full smoke on main (4 Dec): 43/43.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | the verdict tables above: every row from F12g's own through F66b, plus F70b, with reviewer, verdict, file:line and guarding test |
| 2 | PASS | no open BLOCKER or MAJOR; none regressed; no new one; 15 MINORs to §4 |
| 3 | PASS (n/a) | no code changed |

## For BACKLOG §1 (the PM applies)
- **Close on proof** (verdicts above): F12g's own, F55, F56, F54, F58, F57, F59, F57b, F63, F64, F57c, F66a, F68, F61,
  F70, F70b, F66b. Every original BLOCKER and MAJOR still holds or no longer applies (F57b S1 moved to F57d; F66a L1 done
  by F66b; F63 SEC3's sign-in half done by F70).
- **Move the "still not re-reviewed" line** past F66b and F70b (nothing re-reviewed after them).
- **Corrections:** F57c's money BLOCKER fix is `3aa64e46` (`509dddb4` is its live-clock L1/C2 fix; MN3). F54's row says
  "MINORs only" but its report lists a smoke BLOCKER (C1/L1/Q1) and MAJORs (L2, D1/Q2), fixed in `a6151725` (live-clock).
  F56's SEC4 sits inside F12f's line (`BACKLOG.md:938`); it may want its own (security).

## Follow-ups (for the backlog)
The 15 MINORs in the findings table: m1, m2 (live-clock), Q1–Q5 (quality), SEC-N1, SEC-N2 (security), C1, C2, C4
(contract; C3 no change; C4 is F71), MN1, MN2 (money), MN3 (the §1 correction above). Still open from before: F55's L4.

## What changed
Nothing in code: a re-review. BACKLOG §1's rows from F12g's own through F66b (and F70b) are proven on main's code.

## Deviations from the design
None.

## Contract requests
None (025 is in-contract upstream; F71 syncs 0.13.38).
