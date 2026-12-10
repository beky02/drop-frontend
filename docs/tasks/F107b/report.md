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

## Gaps
- The phone waiting room's locked bottom button still reads "Starts in –:––" before the first pong (Answered 5 named the
  big clock and the start boxes only); not device time. A follow-up if the PM wants it to say Connecting… too.
- F12f's refused-lookup backlog row (lead's scope) left: not specific enough to act on here.
