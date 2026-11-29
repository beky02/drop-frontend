# F12a — report (the combined re-review, BLOCKER fixes first)

## Review brief
- **What it was:** one read-only pass, on main 3da1317's current code, over the fixes nobody re-reviewed in BACKLOG §1:
  the BLOCKER fixes of F25, F26a, F27b, F29b, F32a, F33, F34a, F34c and main's live-join fix 8335a9b, with F27a, F26b,
  F25b's Help half and the 0.13.25 auth-retry fix folded in. Panel: money, live-clock, quality, security, contract
  (each on its rows' files), plus an Explore triage of every other row.
- **Outcome:** every original BLOCKER and MAJOR of those rows is still fixed, and none regressed. The panel found two new
  MAJORs (both fixed here, red then green) and one MAJOR that is the owner's open question (free entry, below).
- **Fixes (not re-reviewed: the owner's rule):** `features/live/room-screen.tsx` (L1: the room asks the socket again
  until it answers, then Try again), `config/config-gate.tsx` (Q1: no reload loop when a write is dropped), and three
  MINORs: `lib/session-gate.tsx` (SEC1), `features/auth/code-screen.test.tsx` (SEC2), `features/help/help.test.tsx`
  (C1).
- **Not done:** F12c's 28 rows; F12b's devices; the MINORs listed under Follow-ups.

## Every §1 row (AC 1)
| row | decision | proof / verdict |
|---|---|---|
| F25 | in | all fixed (money, quality); new Q1 MAJOR fixed |
| F26a | in | all fixed (money, live-clock, contract) |
| F26b | in (fold) | all fixed (money, quality, live-clock) |
| F27a | in (fold) | all fixed (money, quality, live-clock) |
| F27b | in | all fixed (money, live-clock); D1's scripted phases still drive the detail states (e2e/detail.ts:177-209) |
| F29b | in | all fixed (money, live-clock, quality) |
| F32a | in | all fixed (contract; quality on the app half 298e81a) |
| F33 | in | all fixed (contract, live-clock, security) |
| F34a | in | all fixed (money) |
| F34c | in | all fixed (quality, contract); C1's guard didn't work — fixed |
| F25b, Help half | in (fold) | fixed (quality) |
| main's live-join fix 8335a9b | in | the bounce fixed; the recovery incomplete — new L1 MAJOR fixed |
| fix auth-retry 0.13.25 | in (fold) | conforms for what it models (contract) |
| F06d | closed: code gone | 4ec3937, a840992 → `live-room-screen`, `bid-sheet`, `bid-prompts` deleted (7760db2), `am.json` gone |
| F08a | closed: code gone | 9f3f6dd → `result-screen.tsx` rewritten by F29a cf60d5d; no `Refund(`, `<Confetti`, `celebrate`; `Confetti.tsx` deleted (b69cd27) |
| F10b | closed: code gone | c895e08's majors were in `fairness/drop-log.tsx`, deleted (7410d2e); how/fairness rewritten by F34b (its own row) |
| F13 | closed: code gone | 2aa87bc's Q1/L2 lived in `live-room-screen` (gone); the rest comments or layout F26a rewrote |
| F20b | closed: tests-docs | a7f6a30 → `tokens.test.ts` only; 10f4286 docs |
| F20d | closed: tests-docs | 42e6b56 → `use-join.test.tsx`, `kept-order.test.tsx`, plan |
| F22a | closed: tests-docs | 67fd7b6 → `areas.test.ts`; the others comments only |
| F22b | closed: tests-docs | 8357fad → `queries/areas.test.ts`, plan; the rest comments |
| F22c | closed: tests-docs (tooling) | ca92bb1 → `scripts/sync-contracts.mjs` + test, a fixture, plan; no runtime code |
| F21b | closed: tests-docs (tooling) | 175405a → `scripts/check-i18n.mjs` + tests, docs; no runtime code |
| F04d, F04e, F05d, F05e, F05f, F05g, 0.10.0 sync, F06a, F06b, F06c, F06e, F06h, F07a, F07b, F10a, F20a, F21a, F20c, F21d, F23b, F27c, F28a, F31b, F34b, F35, F25b (sim half), F30d, F36 | F12c | their fixed code still runs (V2 reuses `use-room-user`, `use-bid`, `join-key`, `use-topup`, `session.ts`, `packages/live`); reviewer areas and globs in "F12c's rows" below |

Two V1 files are tracked but unrouted (`features/drop/detail-screen.tsx`, `features/join/join-sheets.tsx`, imported only
by `src/test/detail.tsx`; F36's D10, F04g deletes them): not counted as live.

## Verdicts (AC 2; file:line on 3da1317)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F25 | M1 BLOCKER: `useConfig()` handed out `defaultDrop` | still fixed | `config/use-config.ts:12-27`, `config/fallback.ts:18-42` | `use-config.test.tsx:65` |
| F25 | Q1 BLOCKER: a failed code lookup suspended pages | still fixed | `lib/use-drop-id.ts:58-62`, `:93-97` | `use-drop-id.test.ts:214` |
| F25 | S1=Q3: no tab store, a reload every load | still fixed (a dropped write still looped: new Q1) | `config/config-gate.tsx:56-65` | `use-config.test.tsx:158`, `:169` |
| F25 | Q2: offline read as unavailable | still fixed | `lib/use-drop-id.ts:67-71` | `use-drop-id.test.ts:111` |
| F25 | L1: a focus refetch could reload the room | still fixed | `config/config-gate.tsx:47-52` | `use-config.test.tsx:176`, `:191` |
| F26a | C1 BLOCKER: the winners mock invented bids, spend, mask | still fixed | `mocks/areas/winners/handlers.ts:19-29`, `:55-56` | `winners/handlers.test.ts:28`, `:43`; `contract.test.ts:1188`, `:1197` |
| F26a | M1, M2: "Join · ETB 0"; no exact CTA test | still fixed | `features/drops/drop-card.tsx:91-99` | `home-screen.test.tsx:170`, `:182` |
| F26a | L1–L3: linger, a frozen value, upcoming offsets | still fixed | `drops/live-slots.tsx:100-104`, `:115-121`; `drops/live-clock.tsx:44-60`; `ui/kit/clock-panel/ClockPanel.tsx:63-68` | `live-cards.test.tsx:133`, `:144-150`, `:173`; `ClockPanel.test.tsx:81` |
| F26b | M1: "Pay ETB 0 to join" | still fixed | `drops/drops-screen.tsx:127-135` | `drops-screen.test.tsx:93` |
| F26b | L1: core-ts `serverNowMs`, no tick → nothing today | still fixed | `drops/drops-screen.tsx:99`, `:114-115`; `drops-filter.ts:50`, `:59` | `drops-screen.test.tsx:144` |
| F26b | Q1: chip checks measured the buttons | still fixed | `ui/kit/filter-chips/FilterChips.tsx:42` | `e2e/drops.spec.ts:140-188` |
| F27a | M1: a 422 said "nothing charged" | still fixed | `join/join-view.ts:116-118` | `join-errors.test.ts:65` |
| F27a | M2: the tick didn't travel with a kept key | still fixed | `join/use-join.ts:190`, `:312-318` | `use-join.test.tsx:431`, `:446`, `:461` |
| F27a | M3: other screens' open sends; busy 503 | still fixed | `join/use-join.ts:236-245`; `join-view.ts:113-115` | `use-join.test.tsx:476`; `join-errors.test.ts:58` |
| F27a | Q1=M4: `join()` round the Retry-After hold | still fixed | `join/use-join.ts:296-298` | `use-join.test.tsx:414` |
| F27a | L1: a resend window ends on either clock | still fixed | `lib/answer-by.ts:15-23`; `live/use-bid.ts:258`, `:274` | `answer-by.test.ts:103`; `room-bid.test.tsx:423` |
| F27b | M1 BLOCKER: a negative before → after | still fixed | `join/join-sheet.tsx:72`, `:80-91` | `drop-detail.test.tsx:362` |
| F27b | M2: "Plenty left" whatever was left | still fixed (only the hidden side tested: MINOR M2) | `join/join-sheet.tsx:169-174` | `drop-detail.test.tsx:371` |
| F27b | L1 BLOCKER: clock maths inline | still fixed | `drop/detail-stage.tsx:10`, `:35-38`; `drop-detail.tsx:149-152` | `drop-detail.test.tsx:423` |
| F27b | S1, L2, L3, L4, D2 | still fixed (L3's test can't tell 250 ms from 1 s: MINOR L3) | `drop/join-closed.ts:48-58`; `drop-detail.tsx:174-183`; `detail-stage.tsx:33`, `:54-59` | `drop-detail.test.tsx:412`, `:434`, `:423`, `:469` |
| F29b | S1=M2 BLOCKER: max spend missing (rule 7) | still fixed | `wait/components/get-ready.tsx:171-175`; `wait-screen.tsx:489`, `:533` | `wait-room.test.tsx:193` (exact "· ETB 168") |
| F29b | M1 BLOCKER: "Prize worth ETB 0" | still fixed | `wait/wait-screen.tsx:577-583` | `wait-room.test.tsx:255` |
| F29b | L1 BLOCKER: a stale move beat the snapshot | still fixed | `wait/wait-screen.tsx:530`; `packages/live/src/drop-state.ts:327-334` | `wait-room.test.tsx:684` |
| F29b | Q1, Q2 | still fixed (Q2's move half untested: MINOR Q7) | `wait/wait-screen.tsx:596-608`, `:191-198` | `wait-room.test.tsx:642`, `:606` |
| F32a | C1–C3 BLOCKERs, C4 MAJOR: sample notices | still fixed | `mocks/areas/notifications/fixtures.ts:35-42`, `:70-80`, `:89-106` | `notifications/handlers.test.ts:45`, `:83` |
| F33 | C1 BLOCKER: `X-Server-Time` as a date | still fixed | `auth/login-state.ts:73-77`; `api/src/queries/me.ts:68-69`; `mocks/respond.ts:349-356` | `login-state.test.ts:13`, `:21` |
| F33 | C2, C3 | still fixed | `api/src/problem.ts:188-200`; `retry.ts:66-70`; `auth/handlers.ts:313-316` | `code-screen.test.tsx:285`; `signup-screen.test.tsx:150` |
| F33 | security: `next`, tokens, phone, sign-out | still fixed (a `//`-only path slipped: SEC1, fixed) | `lib/session-gate.tsx:42-81`; `lib/session.ts:287-291`, `:538-546` | `session-gate.test.tsx` "a next= that is %s is ignored"; `session.test.ts` |
| F34a | M1 BLOCKER: signed out, "ETB 0" | still fixed | `wallet/wallet-screen.tsx:50`, `:68`, `:86-88` | `wallet.test.tsx:165` |
| F34a | S2=M2, M3: the refund fold | still fixed | `transactions/ledger-groups.ts:99` | `ledger-groups.test.ts:99`, `:115`; `transactions.test.tsx:232` |
| F34c | C1 BLOCKER: receipts with fields the contract lacks | still fixed; its guard didn't work (fixed here) | `help/help.test.tsx:84-104` | the typed receipt (below) |
| F34c | Q1, Q2: Help before sign-in; a failed read dropped the drop | still fixed | `help/help-screen.tsx:190-191`, `:218-224`; `use-report-drop.ts:30`, `:36` | `help.test.tsx:211`, `:332` |
| F25b | Help showed the default drop's figures | still fixed | `help/help-screen.tsx:291-297`, `:310-311` | `help.test.tsx:351`, `:362`, `:375`, `:387` |
| 8335a9b | a live join bounced to the sheet | the bounce fixed; stuck on a second lobby (L1, fixed) | `live/room-screen.tsx:132-142`, `:165` | `room.test.tsx:473` + the two L1 tests |
| auth 0.13.25 | the mocks' replay rules | conforms, for what it models | `mocks/respond.ts:241-291`; `auth/handlers.ts:114-176` | `auth/handlers.test.ts` |
| F12 notes | SEC-E2 (an old identity's language PATCH) | still fixed (in `use-change-locale.ts:60`, `:75`, not `locale-sync.tsx`) | `locale/use-change-locale.ts` | `lib/acting-as.test.tsx` "language: …" |
| F12 notes | F02e: focus after a hand-over remount | still open (a refused refresh on Home/Drops/Winners leaves focus on body) | `lib/session-gate.tsx:140` | none → F12b |

## Verdicts, the rest (the spec review's S1; a quality reviewer's pass over the 17 MAJORs outside the panel's lanes)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F26a | Q2: "You're leading" from REST only | still fixed | `home/your-drops.tsx:38-44`, `:111` | `your-drops.test.tsx:132` |
| F26a | Q3: failed-read tests asserted before the error | still fixed | `home/your-drops.test.tsx:248-251`; `winners-strip.test.tsx:117-118` | those tests (`:242`, `:111`) |
| F26a | D1: no screenshot of the lower half | still fixed | `e2e/home.spec.ts:22-23`, `:156-163` | e2e `home-returning-soon`, `home-returning-winners` |
| F26a | D2: first visit showed joined drops | still fixed (fixture only; nothing asserts Your drops absent) | `e2e/home.spec.ts:102-106` | e2e `home-first`; F36's `acceptance-home-first` |
| F26a | D3: slow note below the fold | still fixed | `home/home-screen.tsx:90-93` | `home-screen.test.tsx:193` |
| F26a | D4: the winner's mask cut | still fixed in code; the look not re-judged (design-match out) | `home/winner-card.tsx:58-79` | e2e `home-returning-winners` (screenshot) |
| F26a | D5: "ETB" / "10" split | still fixed in code (no-break); not re-judged | `home/your-drops.tsx:93` | e2e `home-returning` (screenshot); `your-drops.test.tsx:182` doesn't guard it |
| F26b | D1: the empty filter's copy twice | still fixed | `drops/drops-screen.tsx:227` | `drops-screen.test.tsx:121`, `:135`; e2e `drops-empty-filter` |
| F26b | D2: the kit CTA on two lines in am | still fixed | `ui/src/kit/drop-card/DropCard.tsx:172` | `e2e/drops.spec.ts:192` |
| F27b | S2: `closedBody` untested | still fixed | `drop/drop-detail.tsx:185-190`, `:380` | `drop-detail.test.tsx:382`, `:392` |
| F27b | D4: not found, no way back | still fixed | `drop/drop-detail.tsx:106`, `:433`, `:457-473` | `drop-detail.test.tsx:477`; e2e `detail-notfound` |
| F29b | D1: the am title cut beside a 4-digit balance | still fixed in code (the h1 wraps); not re-judged | `wait/wait-screen.tsx:291-307` | e2e `wait-*` (no 4-digit balance shot) |
| F29b | D2: Try again edge to edge | still fixed; not re-judged | `wait/wait-screen.tsx:312-315` | e2e `wait-error`, `wait-offline`, `wait-replaced` |
| F32a | S1: AC 4's "Coming soon" check never ran | moot ("Coming soon" left with F31b) | `notifications/notifications-screen.tsx:7-8` | — |
| F33 | S1: `91234` never showed the red line | still fixed | `auth/login-screen.tsx:70`, `:97`, `:122` | `login-screen.test.tsx:81`; e2e `login-error` |
| F33 | Q1: consenting on A3/A4 lost `next` | still fixed | `lib/session-gate.tsx:66` | `session-gate.test.tsx:212` |
| F33 | Q2: no test that two codes get two keys | still fixed | `auth/code-screen.tsx:189` | `code-screen.test.tsx:112` |
| F33 | D1: an expired code kept, Verify enabled | still fixed | `auth/code-screen.tsx:118`, `:186`, `:197-201`, `:220`, `:262` | `code-screen.test.tsx:268`; e2e `code-expired` |
| F34a | S1: "Verified by SMS" without `Me.verification` | still fixed | `wallet/wallet-screen.tsx:80` | `wallet.test.tsx:150` |
| F34a | S3: three draft lines | still resolved (the owner's approval, 723363a) | `transactions/am.json:18-20`; `docs/v2/money-copy.md` | the i18n key check |

Weak guards (MINOR, F12c): F26a D5's unit test turns the no-break back into a space; F26a D2's "first" state never
asserts Your drops is absent; no wait screenshot has a four-digit balance (F29b D1); nothing asserts F27b D4's "See
upcoming drops" goes to `/drops/`.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | main's live-join fix asked the socket again once: a second lobby answer left the room loading for good | fixed (bea1e1f): asks at once, then after 1, 2, 4 s with the drop re-read; then the generic error with Try again |
| Q1 | quality | MAJOR | ConfigGate reloaded forever when a WebView dropped the write silently | fixed (5737da2): the write is read back before the reload |
| M1 | money | MAJOR (raised) | Detail, the join sheet, its toast and the waiting room read "ETB 0" for a free entry, where the cards say "Join · Free" | **open, deferred to the owner** (copy about money, both languages): F27b M5 and F29b M3 left "ETB 0 until a Free line is approved" as their reviewers' word, MINOR then; PRD S2 says "Free". Not fixed here; asked below. The PM decides whether it holds the merge |
| SEC1 | security | MINOR | `/.//` or `/%2e//` passed `safeNext` as Home but resolved to `//`: the router throws after sign-in | fixed (a5c83f5) |
| SEC2 | security | MINOR | nothing tested that SIGNED_IN on A3 drops an older sign-up token | fixed (a5c83f5): a test |
| C1 | contract | MINOR (the original BLOCKER's only guard) | `satisfies` on the outer object didn't check receipts built in `.map()` | fixed (a5c83f5): the callback typed `MyBidReceipt` |
| Q2 | quality | MINOR | `useDropId`'s error drops the code: an offline lookup shows the generic error, not G3 | follow-up (F12c) |
| Q3 | quality | MINOR | `useV1DropId` serves only the unrouted V1 Detail | follow-up (F04g deletes it) |
| Q4 | quality | MINOR | the `NOT_AVAILABLE_YET` branch lost its test | follow-up |
| Q5 | quality | MINOR | `useAnsweredHere` reads `dataUpdateCount` during render with no subscription of its own | follow-up |
| Q6 | quality | MINOR | a visitor's failed by-code read on Help shows no error or Try again | follow-up |
| Q7 | quality | MINOR | F29b Q2's move half untested | follow-up |
| M2 | money | MINOR | "Plenty left" only tested hidden | follow-up |
| M3 | money | MINOR | ladder sums by hand in the winners mock and the waiting room | follow-up |
| L2 | live-clock | MINOR | a REST drop read that fails for good leaves the room loading (before 8335a9b too) | follow-up (F12c) |
| L3 | live-clock | MINOR | F27b L3's test can't tell the 250 ms ticker from 1 s | follow-up |
| L4 | live-clock | MINOR (F27b L6) | Detail's offset is 0 before the first pong; the drop read's `X-Server-Time` could stand in | follow-up |
| C2 | contract | MINOR | the mock answers 401 to an expired or revoked token on `security: []` operations (`/config`, `/winners`…) | follow-up |
| C3 | contract | MINOR | `POST /support/cases` answers 201 to any body | follow-up |
| C4 | contract | MINOR | the winners mock's count-from-log has no 1–10 clamp | follow-up |
| S1 | spec | MAJOR | AC 2: 17 MAJORs of the in-rows' own tables had no verdict (design and spec ones outside the panel's lanes, and F26a Q2/Q3, F33 Q1/Q2) | fixed in the report: a verdict pass over the 17 (below, "Verdicts, the rest") |
| S2 | spec | MINOR | F22c and F21b changed tooling scripts, not only tests or docs; F10b's c895e08 TIME_ZONE line in `fairness-view.ts` is live | kept closed as tooling (no runtime code; asked below); the TIME_ZONE line is F23b's row in F12c |
| S3 | spec | MINOR | RoomStuck is a new visible room state with no `checkScreen()` state | gap on record: it is the generic error (G-state, screenshot-checked in both languages elsewhere) in RoomShell; staging it needs a fake-server script answering the lobby to a joined user. Follow-up |
| S4 | spec | MINOR | no README rows for F12a–F12c | the PM's (lane mode) |
| L1′ | spec (live-clock note) | MINOR | Try again showed in the render that sent the last ask | fixed (d97534f): the last step only waits for that answer |

Notes:
- The waiting room's D5 resync has the same one-ask latch (`wait-screen.tsx:202-209`), but a LIVE drop goes to the room,
  where L1 is fixed; listed for F12c.
- Help's "today" (`help-screen.tsx:240-243`) and the inbox's first-frame "now" (`notifications-screen.tsx:144`) use the
  phone's clock (quality's notes for live-clock); `serverOffsetMs` takes one answer, not the lowest round trip
  (contract's note, `openapi.yaml:127`). For F12c.
- money: `wallet-screen.tsx:86` draws cached wallet data while disabled; sign-out clears the cache by identity (F02b's
  `ForgetPreviousUser`), to confirm in F12c.

## Tests proven
| test | what was broken |
|---|---|
| room › the socket keeps answering with the lobby…: asks again (1, 2, 4 s) and opens | red before the fix: 2 subs only, never the room |
| room › the lobby every time…: no endless spinner — Try again | red before: 2 subs, loading for good |
| room › the lobby every time…: no error right after the last ask (L1′) | red before d97534f: Try again in the render that sent the last ask |
| ConfigGate › a tab whose write is dropped silently never reloads | red before: reload called once |
| session gate › a next= that is only slashes once its dots resolve (`/.//`, `/%2e//?x=1`) | red before: `safeNext` kept "//" |
| A3 › signed in: an older sign-up's token is dropped | `signupTokenHolder.set(null)` removed on SIGNED_IN |
| help › the typed receipt (`MyBidReceipt`) | re-adding `deadlineAt`: a type error with the fix, none without |

## Automated gate (lean, after the fixes; HEAD a5c83f5)
| check | result |
|---|---|
| `pnpm check` | PASS (30 tasks; miniapp 1,773 tests) |
| `pnpm build` | PASS |
| `pnpm size` | PASS: largest route 283.2 kB (limit 290) |
| area e2e (`build:mock`; live-room, live-socket, session, auth, welcome, acceptance, info, wait-room) | PASS, 183; 1 flaky: auth "a new number: A2, A3, A4" (first error: A3's h1 "Enter the 6-digit code" after 5 s). Cause: the test typed the code into the only textbox before A3 opened, i.e. A2's number field under load. Fixed in the test (it waits for A3's URL first, as its sibling does); 5/5 with `--repeat-each=5` |

## Final verify (under the lock, 29 Nov 20:51, HEAD d97534f with main 260fa96 merged)
`pnpm verify`: PASS (exit 0): unit tests miniapp 1,773, `packages/api` 1,677, core-ts 179 (golden), live, ui, i18n,
practice, config, telebirr; e2e live 31, static 880, dev 2, no flaky; largest route 283.21 kB (limit 290). The commits
after d97534f change only report.md. An earlier run (at 2f047f5) was stopped to take the L1′ fix.

## What changed
- The room's live-join recovery: it asks the socket again until it answers the room, then offers Try again (L1, L1′).
- ConfigGate never reloads in a loop when a WebView drops its write (Q1).
- `safeNext` refuses a path that resolves to `//` (SEC1); A3's token drop and F34c's receipt fixture are guarded (SEC2, C1).
- The auth e2e waits for A3 before typing the code (a flake under load).
- F12 split into F12a, F12b and F12c; every §1 row triaged.

## Deviations from the design
None: RoomStuck is the existing generic error state (G-state) in the room's shell; no new copy.

## Contract requests
None.

## F12c's rows (from the triage)
- money, security: F04d (`features/join/{join-key,join-view}.ts`, `features/topup/use-topup.ts`, `lib/owner.ts`); F04e
  (`features/join/{join-key,use-join}.ts`).
- security, live-clock: F05d, F05e, F05f (`lib/session.ts`, `lib/live.tsx`, `packages/live/src/client.ts`).
- live-clock: F05g, F07a, 0.10.0 sync (`packages/live/src/drop-state.ts`, `client.ts`; contract on `api/mocks/**`).
- live-clock, money: F06a (`live/{use-room-user,user-state,room-state}.ts`, `room-boundary.tsx`); F06b
  (`live/{use-bid,bid-answer}.ts`, `ui/src/states/States.tsx`); F28a (`features/live/**`, `lib/live-demo/sim.ts`);
  F30d (`features/my-drops/**`, `home/your-drops.tsx`).
- money, a11y: F06c (`features/topup/topup-sheet.tsx`, `live/room-state.ts`); F07b (`features/topup/**`,
  `ui/src/sheet/Sheet.tsx`); F10a with F34b (`features/limits/**`).
- live-clock, quality: F06e, F06h, F25b's sim half (`lib/live-demo/**`, `api/mocks/store.ts`); F35
  (`packages/practice/**`, `features/practice/**`); F31b (`live/use-bid.ts`; design on `features/notifications/**`).
- quality, a11y, design: F20c (`e2e/check-screen.ts`, `e2e/fixtures.ts`); F21d (`src/test/*.tsx`,
  `i18n/src/with-messages.tsx`); F21a (`ui/{styles,tokens}.css`); F34b (`features/{how,fairness}/**`); F36
  (`packages/ui/**`, `check-i18n.mjs`, the room's landmark, `use-outbid-away.ts`, nginx); F23b
  (`fairness/fairness-view.ts`, `normalizeDropCode`, mocks); F27c (`join/joined-screen.tsx`); F20a (tooling,
  `next.config.ts`, `scripts/api-mode.mjs`; MINORs only, may close as tooling).

## Gaps
- The fixes are proven by their tests, not re-reviewed (the owner's rule): bea1e1f, d97534f, 5737da2, a5c83f5 and the
  e2e fix in 58e5614, for a new §1 row.
- RoomStuck reuses the generic error state (no new copy); no screenshot state added (it needs a socket answering the
  lobby to a joined user, which the fake live server's e2e scripts don't stage).

## Follow-ups
- F12c: the 28 rows above, the MINORs Q2, Q4–Q7, M2, M3, L2–L4, C2–C4, the waiting room's D5 latch and the notes.
- F12b: F02e's focus after a hand-over remount (still open).
- F04g: Q3 (`useV1DropId` and the unrouted V1 Detail).

## Asks for the PM and the owner
- **Free entry (money M1):** the cards, Bid log and My drops say "Join · Free" (`detail.ctaFree` "Join drop · Free" is
  approved for V1), but Detail, the join sheet, its toast and the waiting room say "ETB 0". Ship as is ("ETB 0 until a
  Free line is approved", F27b M5 / F29b M3), or approve the Free lines for those four places (copy about money)?
- Closing the 10 rows above on their proof instead of a reviewer (the PM edits §1), and whether F12c must finish before
  telebirr UAT.
- §1 drift: F32a's row says "mock-sample only" but 298e81a changed app files; F29b's fix is 51f2c6d (01690dd is the report
  commit); F33's fixes are 01c9908..6f4f609, F34c's ef859df..fe28d2e.
