# F107b — Report

## Review brief
- **What:** from 1024 px a pay join of an upcoming drop shows the boards' "You're in!" step as a pop-up over the drop page
  (`/drop?code=…&sheet=joined`, D1) instead of the phone page: check, title, "<name> · <when>", today's SMS line when it
  applies (Answered 2, D5), the chip "Paid ETB X · balance ETB Y" (D6), Go to the waiting room, Back to drops (Answered 1).
  `features/join/desktop/joined-popup.tsx` (+ lazy wrapper, CSS module), mounted closed by `features/drop/drop-detail.tsx`
  (goOn's desktop branch; the page behind draws the drop registered from the server's 201, D3). Live joins unchanged (D8).
- **Money:** the phone page's rules moved into `features/join/joined-facts.ts` (`useJoinedFacts`), used by both: the
  join's answer, a fresh wallet read after a possibly replayed answer, `GET /drops/{id}/me` + `GET /wallet` after a reload;
  a pending read is a skeleton, a failed one Try again. `joined-screen.tsx` now uses the hook.
- **`/drop/joined` on desktop** (Answered 4, D2): replaces to `/drop?code=…&sheet=joined` once the width is known (the
  desktop skeleton meanwhile); `shell/desktop-pages.ts` lists it.
- **Clock** (Answered 5, D10): the waiting room's big clock (desktop) and start boxes (phone) say "Connecting…" until
  the first pong, never device time (`wait/desktop/desktop-wait.tsx`, `wait/components/start-boxes.tsx`, `wait.connecting`).
- **Outside the original owns:** `lib/page-messages.ts`, `e2e/desktop-detail.spec.ts` (AC8's URL), sign-in-dialog imported.
- **Risk:** money shown in the chip (server numbers only), the URL/history of the new sheet, `/` near 300 kB.
  **Decisions:** auto-approved plan D1–D10 on the PM's Answered 1–5. **Not done:** the board's "10 minutes" reminder
  (Answered 2), money-copy.md lines (PM's file).

## Self-review
- Server is right: "You're in!" only after the 201 (or the reads after a reload); the page behind draws registered only
  from the 201; nothing deducted locally; the wallet takes `balanceAfterSantim` (useJoin, unchanged).
- Money: santim end to end, `useFormatEtb` at render; no `/ 100`, `toFixed`, `parseFloat` in the diff.
- Clock: the SMS line and the start boxes use the pong offset (`serverNowMs`, `useToStart`); no device-time fallback;
  no new `setInterval`.
- Idempotency: unchanged (the join sheet's key per tap); e2e asserts one POST key per Pay.
- New values: the chip's paid = `joined.entryPaidSantim` (answer or `/me`), balance = answer or a newer wallet read;
  grep'd both are used only in the chip.
- Async tests: each waits for the answer/reads it asserts on (findBy / waitFor on the request log).
- Static export: query params only, `useSearchParams` in Suspense (Detail's), no new route.
- Boundaries and privacy: no phone numbers; no practice imports.
- Copy: every string via `packages/i18n` (join.desk.*, wait.connecting), am + en; no banned words.
- Screens: boards × 1440/1280/1024 × en/am, and the states at 1440; Connecting… desktop and phone in en/am.
- Docs: plan's Files and AC table match the code (the money hook is tested through its two users, not its own file).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), on `763f8b52`; `main` is still
`b9cfeadf`, this branch's base (nothing to merge yet; F109 is waiting to merge, its `desktop-pages.ts` line will meet ours).
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed --concurrency=2` |
| the touched Vitest files | PASS 1226/1227, then the one red fixed (links.test F41: my `?id=` fallback, `/drop/joined` without a code now stays the phone page) and re-run 40/40 with joined-screen | `pnpm vitest run src/features/join src/features/wait src/features/drop src/shell/desktop-pages.test.ts src/lib` (in apps/miniapp) |
| miniapp typecheck after the fix | PASS | `npx tsc --noEmit -p apps/miniapp` |
| i18n key check | PASS (48 namespaces; the one TODO(am) is admin's, on main) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS (after `79fa2e60`) | `npx prettier --check …` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 113/113: desktop-join (16), desktop-wait, wait-room, desktop-detail | `pnpm exec playwright test e2e/desktop-join.spec.ts e2e/desktop-wait.spec.ts e2e/wait-room.spec.ts e2e/desktop-detail.spec.ts --project=static --workers=2 --retries=0` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

**Final run after the review fixes** (`89ab3581` + the desktop-off-phone visit; `main` still `b9cfeadf`, nothing to merge):
check-changed PASS (0 errors, the same 9 warnings outside the diff); Vitest join + wait + drop 633/633; miniapp
typecheck PASS; Prettier PASS; live build PASS; size PASS, unchanged (`/` 297.61, `/drops` 295.93, `/drop/live` 295.34,
`/drop` 295.22, `/drop/wait` 293.88, `/me` 293.79, `/drop/result` 291.23, `/drop/joined` 290.08, the rest ≤ 288.01); mock
build PASS; e2e desktop-join, desktop-wait, wait-room, desktop-detail, detail, back, connection-screens,
desktop-off-phone: 238/240, then the two reds handled: desktop-off-phone's "every desktop page is opened here" (mine:
`/drop/joined` is a desktop page now; a visit added, the file 18/18) and desktop-detail's `desktop-join-sheet-360-en`
(the sheet's bottom at 799 px, not 800, under load: 3/3 alone with `--repeat-each=3`; flaky, see Gaps).

Size-limit (kB gzipped; F108's on main in brackets): `/` 297.61 (297.57) · `/drops` 295.92 (295.88) · `/drop/live` 295.33
(295.29) · `/drop` 295.22 (295.80) · `/drop/wait` 293.88 (293.71) · `/me` 293.79 (293.75) · `/drop/result` 291.23 ·
**`/drop/joined` 290.08 (286.12 at F107)** · `/me/drops` 288.01 · `/winner` 287.67 · `/practice/live` 287.05 · `/drop/bids`
285.28 · `/me/wallet` 284.96 · `/me/transactions` 284.30 · `/winners` 283.95 · `/legal/terms` 282.96 · `/claim/status`
281.56 · `/claim` 281.46 · `/how-it-works` 280.64 · `/legal/privacy` 280.31 · `/help` 280.23 · `/me/notifications` 279.03 ·
`/claim/called` 278.75 · `/me/limits` 277.42 · `/fairness` 277.34 · `/practice` 276.34 · `/practice/quiz` 276.32 ·
`/practice/done` 276.01 · `/story` 274.30 · `/welcome` 273.55 · `/drop/joining` 270.72 · `/login/code` 267.96 · `/login`
267.94 · `/signup` 267.94.
- `/drop/joined` +4: the drop page's desktop skeleton is in its first load (the hand-off draws it by CSS while the width
  is unknown, D2): its HTML 6.47 → 7.28 kB gz, the skeleton's CSS module and code, the desktop-width hooks. The pop-up
  itself is a lazy chunk (nothing of it in `/drop`'s first load: `/drop` −0.6, Turbopack regrouping). `perf-budget` is
  on the panel (> 3 kB growth, now over 290).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Both boards at 1440/1280/1024, en + am; `checkScreen()` | PASS | `e2e/desktop-join.spec.ts` `desktop-joined-{1440,1280,1024}-{en,am}` and `desktop-joined-kit-…` (12/12); deviations below |
| 2 Money: the answer's paid and balance; replay → balance read again; nothing before the 201 | PASS | joined-popup.test "Pay → … the 201's numbers, no read", "an answer that may be the server's stored one…", "a reload (no answer): nothing before GET /drops/{id}/me…", "a balance read that fails offers Try again…"; e2e `desktop-joined-balance-failed-1440-en` |
| 3 One key per tap; Esc and ✕ close to the drop page in its joined state | PASS | e2e "one key per Pay; Escape and ✕ close onto the drop page, which shows the joined state (AC3)"; joined-popup.test "✕ closes…", "Escape closes it the same way"; desktop-detail.spec AC8 (one key, `?sheet=joined`) |
| 4 Below 1024 px the sheet and `/drop/joined` unchanged | PASS | joined-popup.test "below 1024 px ?sheet=joined draws nothing", "below 1024 px Pay still lands on /drop/joined (AC4)"; joined-screen.test (all existing green); desktop-detail.spec's 360 sheet test; wait-room.spec green |
| 5 Every route < 300 kB | PASS | `pnpm size` above |
| 6 `/drop/joined?code=` at ≥ 1024 px → `/drop?code=…&sheet=joined`; after a reload the chip from `/me` + a fresh wallet read; no phone page first | PASS | joined-screen.test "From 1024 px…: replaces itself with /drop?code=…&sheet=joined: no phone page, no reads…"; joined-popup.test "a reload…"; e2e `desktop-joined-reload-1440-en` (a MutationObserver on `/drop/joined` sees no phone title) |
| 7 Connecting… before the first pong, digits after | PASS | wait-room.test and desktop-wait.test "before the first pong: a quiet Connecting…"; e2e `wait-connecting-{en,am}`, `desk-wait-connecting-1440-{en,am}` |

## Screens
| Frame | State | am | en | Matches? |
|---|---|---|---|---|
| Desktop · Join · you're in | done, 1440/1280/1024 | desktop-joined-{w}-am | desktop-joined-{w}-en | yes; deviations D5 (no "10 minutes"), centred vertically, ✕ 48 px hit area |
| Desktop · Join · you're in (kit) | done, 1440/1280/1024 | desktop-joined-kit-{w}-am | desktop-joined-kit-{w}-en | yes; "Back to drops" for every drop (Answered 1; the kit board says See my drops) |
| (no board) | free entry | — | desktop-joined-free-1440-en | today's "Entry · Free" in the chip |
| (no board) | balance read failed | — | desktop-joined-balance-failed-1440-en | Try again in the chip |
| (no board) | after a reload (`/drop/joined` hand-off) | — | desktop-joined-reload-1440-en | chip from `/me` + wallet |
| DeskWaiting | Connecting… (no pong) | desk-wait-connecting-1440-am | desk-wait-connecting-1440-en | quiet line in the clock box (Answered 5) |
| C1 waiting room (phone) | Connecting… (no pong) | wait-connecting-am | wait-connecting-en | in the boxes' row |

## Tests proven
Each test went green, then the behaviour it guards was broken once and the test failed, then restored.
| Test | What was broken |
|---|---|
| wait-room.test "before the first pong: a quiet Connecting… in the boxes' place, then the digits…" | `useToStart` given `serverOffsetMs ?? 0` (device time before the pong) |
| desktop-wait.test "before the first pong: a quiet Connecting… in the clock's line…" | the same device-time fallback in the board's clock |
| joined-popup.test "Pay → the join sheet's entry becomes ?sheet=joined: You're in!, the 201's numbers, no read…" | goOn's desktop branch disabled (the phone hand-off ran) |
| joined-popup.test "✕ closes onto the drop page, which shows the joined state…" | the `inByServer` memo forced false (the page drew Join again) |
| joined-popup.test "an answer that may be the server's stored one (review M1)…" | `mayBeReplay` ignored (the answer's balance shown) |
| joined-popup.test "a reload (no answer): nothing before GET /drops/{id}/me…" | `shown` ignoring `joined` (You're in before the reads) |
| joined-popup.test "the server doesn't list the user: it closes onto the drop page…" | the `!isRegistered` way returning null |
| joined-popup.test "a free entry reads Entry · Free" | `isFreeEntry` forced false |
| joined-popup.test "the SMS line only with drop alerts on and more than 15 minutes to the start" | `Reminder` returning null |
| joined-popup.test "a balance read that fails offers Try again, never a guessed number" | Try again's onClick a no-op |
| joined-screen.test "From 1024 px…: replaces itself with /drop?code=…&sheet=joined: no phone page, no reads…" | the desktop `ToDropPage` line removed |
| *After the review (89ab3581):* | |
| joined-popup.test "the drop starts while it is open: the socket's start replaces it with the room, once" (L1, Q5) | the RUNNING way returning null |
| joined-popup.test "the drop is cancelled while it is open: it closes onto the drop page" (L1, Q5) | the final `"close"` way returning null |
| joined-popup.test "alerts on but 15 minutes or less to the start: no SMS line" (L1) | the reminder ignoring `remindsBeforeStart` |
| joined-popup.test "before the first pong no SMS line…, then the line…" (L1) | the same |
| joined-popup.test "a live drop's join is unchanged (Answered 3)…" (S4) | goOn's `drop.status !== "LIVE"` guard removed |
| joined-popup.test "a reload offline…: the phone page's offline state with Try again" (Q2) | the NETWORK branch never taken (GenericError) |
| joined-popup.test "Pay → …" Back to drops `data-replace` (Q3) | `replace` removed from the link |
| joined-popup.test "a balance read that fails…" `chip` has no balance (Q7, N1) | the balance drawn while failed |
| wait-room.test "before the first pong…" exact digits on a −90 s offset (L3) | `useToStart` given offset 0 after the pong |
| joined-popup.test "narrowed below 1024 px after the 201: the page stays joined…" (Q1, M1, L2) | **not proven**: stays green with `desktop &&` back in the memo. After the switch the phone layout already draws joined from its own re-read (I couldn't isolate it within the time box), so the fix is kept as defence and the test as a behaviour guard. |

## Review findings
Panel of six, all on `9d78dd4a`: spec-verifier PASS, quality-reviewer PASS, design-match PASS, money-reviewer PASS,
perf-budget PASS, live-clock-reviewer FAIL on one MAJOR (missing tests only; it traced the code as right). Fixes in
`89ab3581`; **the fixes were not re-reviewed** (the owner's rule: one review pass).
| ID | Sev | Finding | Outcome |
|---|---|---|---|
| L1 / Q5 | MAJOR / MINOR | no test for the drop starting or ending while the pop-up is open, the SMS line at ≤ 15 min, or before the first pong | fixed: four tests (proven above) |
| Q1 / M1 / L2 | MINOR | the joined state from the 201 held only at desktop width: a window narrowed after the join could offer Join again | fixed: `desktop &&` dropped from the memo (test not proven red, above) |
| Q2 | MINOR | a network failure on the reload read showed the generic error, not the phone's offline state | fixed: `States state="offline"`; test |
| Q3 | MINOR | Back to drops pushed, so Back from /drops reopened You're in | fixed: replaces, like the waiting room link; test |
| S4 | MINOR | no desktop test for Answered 3 (live joins unchanged) | fixed: test (a replace on the sheet's entry, F58, plus the toast) |
| L3 | MINOR | the phone's digits after the pong checked by pattern, not exact | fixed: exact on a −90 s offset |
| Q7 / N1, Q8 | MINOR, NIT | weak assertions in the failed-balance and phone-width tests | fixed |
| D1, D2, D6, D8 | MINOR, NIT | padding 34/24 vs the board's 40/32; raw hex; chip gap; a screenshot name in the plan | fixed: `.body` 22/12/12, `--c-indigo`/`--c-white`, gap 4 px, plan |
| P4, P5 | NIT | the reminder and date line re-rendered every second | fixed: `useNowSelect` |
| S2 | MINOR | AC4's phone e2e specs not in the gate run | fixed: detail, back, connection-screens and desktop-off-phone added to the final run |
| S3, D3, D5 | MINOR, NIT | money copy (`join.desk.paid`/`balance`) not in money-copy.md; "Try again" alone in the chip; "Entry · Free · balance" double dot | for the PM (copy calls), below |
| D4 | MINOR | the phone's locked button still says "Starts in –:––" before the pong | follow-up (Answered 5 named the clock and boxes only) |
| S1, S5 | MINOR, NIT | README row; `desktop-pages.test.ts` not named outside owns | README is the PM's (lane mode); S5 recorded below |
| Q4, Q6, Q9 | MINOR, NIT | the ways-on rules copied from the phone page; SignInDialog borrowed from auth; HandOverLink twice | follow-ups (refactors outside this task's need) |
| P1, P2, P3, P6, P7 | MINOR, NIT | phones carry the desktop skeleton on /drop/joined (~1.5–2 kB); the hand-off waits for the code lookup; Detail's 1 Hz render re-renders the open pop-up; the pop-up chunk loads for guests; `/drop` sends all `join.joined` keys | accepted / follow-ups (inside the gate; the owner's "no trims just to fit") |
| L4–L7 | NIT | date line on device time before the pong (as the phone page and Detail); the SMS line drops at T−15 while open (as the phone); goOn decides on the tap-time status; an unparseable startAt stays Connecting… | accepted (match the phone page; the contract guarantees a date) |

## Gaps
- The phone waiting room's locked bottom button still reads "Starts in –:––" before the first pong (Answered 5 named the
  big clock and the start boxes only); not device time. A follow-up if the PM wants it to say Connecting… too.
- F12f's refused-lookup backlog row (lead's scope) left: not specific enough to act on here.
- Flaky under load: `e2e/desktop-detail.spec.ts` "desktop-join-sheet-360-en" read the sheet's bottom at 799 px (first
  error: `Expected: 800, Received: 799` at line 608) in a 240-test run; 3/3 alone. The sheet's slide-in measured a frame
  early; not in this diff.
- Not run: the full `pnpm verify` and the smoke (the PM's on main before a push).

## What changed
- From 1024 px a pay join of an upcoming drop shows "You're in!" as the pop-up's last step over the drop page
  (`?sheet=joined`), with the board's chip, Go to the waiting room and Back to drops; the page behind is joined.
- `/drop/joined` at desktop width hands over to it; without a code (V1 `?id=` only) it stays the phone page, centred.
- The phone and desktop You're in share one money hook (`useJoinedFacts`).
- The waiting room says "Connecting…" until the first pong (desktop clock, phone start boxes).

## Deviations
- Pop-up centred vertically (the board pins it at 96 px from the top; F95's join step is centred).
- Today's SMS line, only when it applies, instead of the board's "10 minutes before" (Answered 2); no line otherwise.
- "Go to the waiting room" / "Back to drops" on the kit board too (Answered 1; the kit board says See my drops).
- ✕: a 40 px circle inside a 48 px hit area; Amharic line-heights raised to ≥ 1.5; radius 24 and the overlay token (the
  dialog's), not the board's 28 / 0.55.
- Primary button keeps the kit's type (the board's 17/800 is a little heavier), as every other primary.

## Contract requests
None.

## Follow-ups (for the PM's backlog)
- The phone waiting room's locked button: "Connecting…" instead of "Starts in –:––" before the first pong (D4).
- Share the ways-on rules between the phone page and the pop-up (`joinedWayOn` in joined-facts.ts, Q4); move
  `SignInDialog` to `src/components/` as a shared desktop dialog (Q6); one `HandOverLink` (Q9).
- Phones carry the desktop skeleton on `/drop/joined` (~1.5–2 kB, P1); the hand-off could replace from the URL's code
  without waiting for the lookup (P2); mount the pop-up chunk only when signed in (P6); `/drop` could send only the three
  `join.joined` keys the pop-up reads (P7).

## For the PM
- money-copy.md: record `join.desk.paid` ("Paid {entry}" / "{entry} ተከፍሏል") and `join.desk.balance` ("balance {balance}"
  / "ሂሳብ {balance}") as the board's lines ("Desktop · Join · you're in", copied by script), S3.
- Copy calls (yours): the failed balance reads "Paid ETB 10 · Try again" (design D3 suggests "balance · Try again"); a
  free entry reads "Entry · Free · balance ETB 85" (two dots; D5 suggests "Free entry · balance ETB 85").
- Native review: `wait.connecting` am "በመገናኘት ላይ…".
- README: the F107b row (lane mode: I didn't edit it).
- Files outside the original owns: `lib/page-messages.ts`, `shell/desktop-pages.test.ts`, `e2e/desktop-detail.spec.ts`
  (in the plan), and `e2e/desktop-off-phone.spec.ts` (one visit: `/drop/joined` is a desktop page; F109 adds claim visits
  to the same list, so expect a conflict there too: keep both); `features/auth/components/sign-in-dialog.tsx` imported,
  not changed.
- Expect one-line conflicts with F109 in `shell/desktop-pages.ts` (+ test) and `e2e/desktop-off-phone.spec.ts`: keep both sides.
- F12f's refused-lookup backlog row left (not specific enough here).
