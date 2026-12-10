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
