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

## Automated gate
| check | result |
|---|---|
| `pnpm check` (after the review fixes) | PASS |
| lean gate before review | PASS: live build, size, the full static run 919 |
| **final `pnpm verify`** (main 90267e0 merged, under the lock) | **PASS** at 08ce1b2: check, build, size, live 67, static 915 + 4 flaky, dev 2 |
| the 4 flaky (all `e2e/wait-room.spec.ts`, en and am, at the same moment) | the machine's disk filled for a moment: `ENOSPC: no space left on device` writing their screenshots and traces; each passed on retry (the disk is at 99%, 4.9 GB free) |
| size-limit vs F39's verify | every route under 290 kB; the largest `/drop/live` 284.51 kB; most routes +0.3 kB (the shared state frame, `plain`, the plurals, and F41's merge in between); `/practice/live` 275.18 → 277.42 kB: F42 changes no practice code; F41 (merged after F39's figures) changed the room, `links.ts` and `use-drop-id.ts`; main alone not measured |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | live-build.spec: no inline style in any page of the fresh `out/`; every route under `style-src-attr 'none'` with no violation; the served-attribute control reports one; `render.mjs` refuses a styled page (nginx-conf.test, 30) |
| 2 | MET | a busy-503 test per caller at a 3 s Retry-After (one PATCH at 2 s, the same key after), each red with the old retry and again without `retryDelay` |
| 3 | MET | `claim-unreachable`, `topup-failed`, `home-error`, `live-stuck` through `checkScreen()` en + am (design-match PASS); `states.closedBody` pinned to its money-copy.md row, shown only when vouched for |
| 4 | MET | wallet.spec "transactions-open" passes with the page clock pinned (red at 00:30 Addis); each other test fix seen failing first (Tests proven) |
| 5 | MET | the owner approved the singular lines (30 Nov 2026, via the PM) before 5a089e0; the final verify green (the 4 flaky were the disk, not the code); no BLOCKER or MAJOR from six reviewers |

## Screens
`e2e/screenshots/<name>-{en,am}.png`, 360 × 800, from the final verify:

| frame | state | screenshot | matches |
|---|---|---|---|
| States G7 | unreachable, centred in H6 | `claim-unreachable` | yes (design-match) |
| States G4 | payment failed, indigo Change amount | `topup-failed` | yes |
| generic error | read refused, on the shared frame | `home-error` | yes (unchanged look) |
| the room | stuck: Try again | `live-stuck` | the error's look; not centred (D2, older: follow-up) |
| F3HowItWorks, A3, story | the grids as classes | `how-default`, the A3 code states, `story-*` | as before |
| V2MyDrops | finished, the singular | `my-drops-finished` | "you made 1 bid", "Won with 2 bids", "Entry and 1 bid came back" |

## Gaps
- The disk is at 99% (4.9 GB free): the final verify's four `ENOSPC` failures passed on retry; the next verify (either
  lane) may fail the same way. Not cleaned here: the machine's other worktrees and caches aren't this task's.
- `/practice/live`'s +2.24 kB since F39's figures isn't attributed by measurement (main alone not built).
- The Amharic singular lines go to the native review (TODO(am-review) kept).

## What changed
- The static site's CSP refuses every inline style (`style-src-attr 'none'`); no page carries one, and the deploy's
  render refuses a build that would.
- Home's Don't show, the language change and SMS reminders resend a busy 503 with the same key after its Retry-After.
- G4's and G7's second actions are indigo; G7 sits centred in H6; the generic error and every G-state share one frame;
  G5 says "nothing was charged" only when its caller vouches for it.
- My drops says "1 bid" (the owner's singular); every date line keeps its time and AM/PM together.
- Tests no longer depend on the clock (H2) or on copied helpers; `checkScreen()`'s cut-off rule follows the containing
  block; the room's Try again has a screen state; the mock checks a write's body and consent before its key.

## Deviations from the design
- G5's body is shown only when the caller vouches that nothing was charged (the board always shows it): a money rule
  (CLAUDE.md 2, 5; the PM: no new line).

## Contract requests
None.

## Follow-ups (for the backlog)
- The stuck room's error centred like G7 (design D2); the waiting room's am title on one line at 360 px (design D3).
- The mock: a same-key repeat in flight answered 503 at once, as 0.13.22 says, on the routes that don't wait (contract
  C1); a non-JSON preferences body keeps its own detail (C2).
- `use-mark-read` and `use-photo-consent` still resend only a 429 (quality's note): the busy 503 too, if wanted.
- V1's G5 still offers "Watch live" (rule 11): with F04g's removal of V1 Detail.
- Free disk space on the build machine before the next verify (99% full).
