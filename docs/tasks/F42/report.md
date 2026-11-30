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
| States.test "G5 without the caller's word on the charge says nothing about it" (money M1) | `nothingCharged` defaulting to true (the old always-on body): red |
| nginx-conf.test "a page with an inline style … is refused" (security SEC1) | the render without the scan: a styled page rendered, red |
| home-checklist, locale and join "busy 503" tests at a 3 s Retry-After (quality Q5, spec S4) | each caller without `retryDelay` (TanStack's own 1 s): red at the 2 s check |
| check-screen.spec "fixed under Tailwind's separate translate", "a scroller in a fixed panel" (quality Q1, Q2) | the `translate` check removed; the first scroller returned: each red |
| check-screen.spec "absolute in an absolute box held outside the clip" (quality Q3) | the recursion cut: still green, as `judged` checks every positioned ancestor on its way up (the recursion is a second guard) |
| my-drops.test "won and forfeited rows say 1 bid; in Amharic 2 bids and a cancelled row…" (spec S5, money M3) | the old en lines: red; the old am cancelled noun: red |
| me/handlers.test "a reused key …" now asserts the last answer was a replay (quality Q6) | — (a stronger assertion on the same run) |

## Self-review
- Server is right: no screen shows anything before the server says so; G5 no longer claims "nothing was charged"
  unless its caller vouches for it (V2 Detail's own guard; V1's unrouted Detail doesn't, so it shows no body).
- Money: only the approved lines; amounts from santim through `formatEtb`; no amount computed.
- Clock: none touched in the app; H2's e2e pins the page clock (Date only, timers run).
- Idempotency: each preference write resends its own key once, after its Retry-After; asserted in the mock's log.
- Static export: nothing server-side; the CSP is nginx's; `render.mjs` refuses a styled page.
- Privacy: no number shown anywhere new; the mock's key order only refuses more.
- Copy: the four singular lines approved by the owner first; Amharic copied by script; `closedBody` its row's line.
- Screens: G4, G7, the error and the stuck room through `checkScreen()` en and am; the final verify retakes My drops'.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | MINOR | G5 always said "nothing was charged", even for a caller that can't vouch for it (V1's unrouted Detail) | fixed: `nothingCharged`; without it G5 has no body (the PM: no new line); red with the old default |
| SEC1 | security | MINOR | the no-inline-style rule was only in the e2e, not in the deploy's render | fixed: `render.mjs` refuses a page with a style attribute or `<style>` (test) |
| Q1 | quality | MINOR | `holdsFixed` missed `translate`/`rotate`/`scale`/`backdrop-filter` (Tailwind v4's) | fixed (test red without) |
| Q2 | quality | MINOR | a scroller inside an escaping fixed/absolute box was judged against the clip | fixed (test red without) |
| Q3 | quality | MINOR | no case for a holder above the clip or the recursion | fixed: two passing cases |
| Q4 | quality | MINOR | a nested-clip text was named with the outermost clip | fixed: innermost first |
| Q5, S4 | quality, spec | MINOR | the busy tests didn't prove the Retry-After wait (1 s = TanStack's default; two had no timing) | fixed: 3 s Retry-After, one PATCH at 2 s, the second after; red without `retryDelay` |
| Q6 | quality | MINOR | "replays the stored answer" only asserted 200 | fixed: the log's `replayed: true` |
| Q7 | quality | MINOR | a stale comment above the locale's retry | fixed |
| Q8 | quality | MINOR | the negative control's rewrite on every response | rejected: the route hands every non-document request back (`resourceType() !== "document"` → `fallback()`) before any rewrite |
| Q9 | quality | MINOR | `closedRow()` failed unclearly | fixed: it names the missing row (`import.meta.url` isn't a file URL under jsdom, so the package folder stays the base) |
| Q10 | quality | MINOR | H2's noon computed twice | fixed: once |
| S1 | spec | MINOR | no dated line under money-copy.md's Approvals | fixed |
| S2 | spec | MINOR | no Self-review | fixed (above) |
| S3 | spec | MINOR | two files outside owns not listed | fixed (plan) |
| S5, M3 | spec, money | MINOR | the singular untested on the won and forfeited rows; am at 2 and on a cancelled row | fixed (test red with the old lines and noun) |
| M2 | money | MINOR | D1 overstated Home's old key bug | fixed (plan D1: simplified, behaviour unchanged) |
| D1 | design | MINOR | My drops' screenshots predate the singular lines | the final verify retakes them |
| D2 | design | MINOR | the stuck room's error isn't centred (older) | follow-up |
| D3 | design | MINOR | the waiting room's am title wraps to two lines behind G4 (older) | follow-up |
| C1 | contract | MINOR | a same-key repeat in flight waits and replays where 0.13.22 answers 503 at once (older) | follow-up |
| C2 | contract | MINOR | a non-JSON preferences body now says "Send one or more preferences" (same 422) | follow-up (no screen reads `detail`) |

Notes: no fix was re-reviewed (one pass). Every verdict ran on 5a089e0 (the panel's commit); the fixes come after it.
The other keyed writes that still resend only a 429 (`use-mark-read`, `use-photo-consent`) are outside this scope.
