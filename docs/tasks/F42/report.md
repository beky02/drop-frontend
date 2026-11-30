# F42 report: release polish

## Review brief
- **Style CSP (security):** the four grids are classes (`how-screen`, `otp-input`, `story-screen`: `grid-flow-col
  auto-cols-fr`); `deploy/nginx/miniapp.conf.template` sends `style-src 'self'; style-src-attr 'none'`;
  `e2e/live-build.spec.ts` scans the fresh `out/` for any inline style and proves a served `style` attribute is reported.
- **Busy resends (api, money-adjacent):** `home-data.ts` (outside owns: Home's "Don't show" lives there),
  `use-change-locale.ts`, `use-sms-reminders.ts` → `resendAfterWait` + `keyedWriteResendDelayMs`, as Me (plan D1).
- **States (ui):** kit `Button` `plain` (indigo text), the sheet's `secondary.variant`; G4 and G7 use it; `StateFrame`
  exported from `@drop/ui`, GenericError on it; G7 centred in H6; `states.closedBody` = money-copy.md:130 (by script).
- **Tests:** H2 pins the page clock at noon Addis; `codeOf` from `e2e/codes.ts`; `checkScreen()`'s cut-off rule follows
  the containing block, judges scrollers by their box, reports once; the room's Try again state (`live-stuck`).
- **Mock (contract):** `ctx.before` runs a write's body and consent checks before its key (`respond.ts`; preferences).
- **Small:** the date line's no-break in `useDateLine`; `my-drops-tabs.tsx`'s comment; `lib/public-links.ts` removed.
- **Singular (money copy):** My drops' four lines with ICU plurals (en) and am's count, approved by the owner (30 Nov
  2026, via the PM) before 5a089e0 shipped them; money-copy.md's rows updated by script.
- **Risk:** the strict CSP blanking a page; the mock's key order shifting other answers; `StateFrame` and bundle size.

## Tests proven
| test | what was broken |
|---|---|
| live-build.spec "no page of the build carries a style attribute or a <style>" and "/login/code boots with no CSP violation" | the OTP grid's `style` prop put back and rebuilt: both red (`login/code/index.html`; `style-src-attr inline …/login/code`) |
| live-build.spec "the check catches a style attribute" | written as the negative control: Home served with `<body style>` must report `style-src-attr` |
| home-checklist.test "a busy 503 goes again once after its Retry-After…" | the old 429-only retry: red |
| locale.test "a busy 503 is sent again once with the same key…" | the old 429-only retry: red |
| join.test "a busy 503 on the SMS switch goes again once…" | the old 429-only retry: red |
| home-checklist.test "a busy 503 too long to wait through: … Try again keeps the key" | green before and after (the key was already kept for an unknown outcome): it pins the simplified predicate |
| Button.test "plain" and States.test "G4's Change amount and G7's Change phone number are indigo" | G4 and G7 back on `text`: red |
| States.test "G5's body is money-copy.md's approved line" | written with the copy; the old line fails it |
| wallet.spec "transactions-open" (en, am) | the page clock pinned to 00:30 Addis instead of noon: red (the #1–4 fold is two days) |
| check-screen.spec "cut-off text" new cases | the old `escapes()`: "fixed under a transform" red; without the once-only set: "nested clips: once" red; scrollers exempt: "a scroller wider than its clip" red; absolute always clipped: "absolute, held outside the clip" red |
| me/handlers.test "a reused key is checked after the body and the consent" | without `ctx.before`'s check: red (the stored 200 replayed) |
| date-line.test "the time never leaves its AM/PM…" | without the no-break: red |
