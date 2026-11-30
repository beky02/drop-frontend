# F42 plan: release polish

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Run `/task F42 auto`"; the singular lines go to the
owner through the PM before the commit that ships them: drafted and sent at the plan, 30 Nov). Branch
`task/F42-release-polish` from local main 8d65198. Lane A runs F12e (the smoke, `scripts/api-mode.mjs`, Lighthouse, a
new nginx syntax script); lane B owns `deploy/nginx/**`.

## Understanding
The last release tasks left small follow-ups in mini-app code. This closes them so the release candidate has a strict
style CSP (no inline `style` attribute anywhere, `style-src-attr 'none'`), one busy-resend rule for every preference
write, the States board's last gaps (G7 centred, an indigo text action, GenericError on a shared frame, the approved
`states.closedBody`), tests that don't depend on the clock or on copied helpers, the mock's key check in the server's
order, and My drops' singular lines once the owner approves them.

## Doc conflicts and decisions
- **D1 The resend (spec vs code, the lead):** the spec says "through `resendKeyedWrite`, like Me's preferences"; Me
  uses `resendAfterWait` + `keyedWriteResendDelayMs` (`retry.ts`: a preference's lost answer is the user's to resend).
  The three callers follow Me. Home's error path keeps the key for any unknown outcome: its old second clause (the
  429-only predicate) was redundant with `isOutcomeUnknown`, so it is simplified, behaviour unchanged (money review M2).
- **D2 The red case for the style CSP (the lead):** React writes styles after load through the CSSOM, which
  `style-src-attr` doesn't govern; only an attribute in the exported HTML is blocked. So the proof is (a) no ` style=`
  in any page of the fresh live `out/`, and (b) a page served with a `style` attribute put into its HTML reports a
  `style-src-attr` violation under the rendered CSP.
- **D3 `states.closedBody`:** money-copy.md:130's approved line (the States board's), en and am, copied into the
  messages by a one-off script reading the row (not committed: `scripts/**` isn't in owns). Only V1's unrouted G5
  reads it (F39 D8).
- **D4 The wallet's midnight flake:** the fixture's times are relative to now (`at(offsetMs)`), so the e2e pins the
  page's clock to noon Addis for the transactions states (test-only; no fixture change). Proven by pinning it to 00:30
  Addis instead: red.
- **D5 The text tone:** a new kit `Button` variant `plain` (indigo text, transparent), for a state's or a sheet's second
  action (G4's Change amount, G7's Change phone number); the sheet's `secondary` takes an optional variant. `text`
  (link green) stays for links (G2's practice link, G6's My limits). Contrast: indigo on white passes 4.5:1.
- **D6 The shared frame:** `StateLayout` exported from `@drop/ui` as `StateFrame`; GenericError renders through it
  (the amber warning tone), so the board's look lives in one place.
- **D7 Scope (the lead's lean cut):** the room's Try again state, the date line's no-break space and `escapes()` stay
  in (the PM's spec names them). Any of them whose ripple reaches far outside owns goes to the report as a follow-up.
- **D8 Frames:** the OTP boxes are A3's (`features/auth/code-screen.tsx`), not E1; the story screen has no board
  change (layout identical: equal columns).

## Design
- **Style CSP:** the four grids (`how-screen.tsx` ×2, `otp-input.tsx`, `story-screen.tsx`) become `grid grid-flow-col
  auto-cols-fr` (one row of equal `minmax(0, 1fr)` columns, whatever the count); the template's CSP drops
  `'unsafe-inline'` from `style-src` and sets `style-src-attr 'none'`.
- **Resends:** `home-data.ts`, `use-change-locale.ts`, `use-sms-reminders.ts`: `retry: resendAfterWait`, `retryDelay:
  keyedWriteResendDelayMs`; Home's key kept while `isOutcomeUnknown` or the busy answer says so.
- **States:** `Button` `variant="plain"`; `Sheet` `secondary.variant`; G4 and G7 use it; `StateFrame` exported;
  GenericError on it; H6's G7 wrapper centres it (`justify-center`).
- **Tests:** `e2e/share.ts` and `e2e/bid-log.ts` take `codeOf` from `e2e/codes.ts`; `escapes()` follows the containing
  block (absolute: the nearest positioned ancestor; fixed: a transformed/filtered/contained one), a scroller that itself
  overflows the clip is cut, a text is reported once; a `stuck` room state (the lobby answered to a joined user, the
  drop read refused) through `checkScreen()`.
- **Mock:** a write's area can register its body-and-consent checks to run before the key's replay (`respond.ts`), as
  the server orders them; `PATCH /me/preferences` registers its 422 and 403.
- **Small:** the date line's time keeps a no-break space before AM/PM; `my-drops-tabs.tsx`'s comment; `lib/public-links.ts`
  and its test removed (no importer since F31a).
- **Singular:** `myDrops.{won,lost,cancelled,forfeit}Line` with ICU plurals (en) and the plural placeholder (am), after
  the owner's yes; the rows into money-copy.md.

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| States G7 | H6 `/claim/status` | unreachable, centred | `e2e/claim.ts` `unreachable` | `claim-unreachable-{en,am}` |
| States G4 | top-up sheet | payment failed, indigo Change amount | `e2e/topup.ts` `failed` | `topup-failed-{en,am}` |
| (generic error) | Home | error | `drops:FORBIDDEN` | `home-error-{en,am}` |
| F3HowItWorks | `/how-it-works` | default | `e2e/info.spec.ts` | `how-default-{en,am}` |
| A3 | `/login/code` | the code boxes | `e2e/auth.spec.ts` | the A3 states |
| story | `/story` | default | `e2e/practice.spec.ts` | its states |
| the room | `/drop/live` | stuck (Try again) | `e2e/live-room.ts` `stuck` (new) | `live-stuck-{en,am}` |
| V2MyDrops | `/me/drops?tab=finished` | the singular lines | `e2e/my-drops.spec.ts` | `my-drops-finished-{en,am}` |

## Files
- `apps/miniapp/src/features/{how/how-screen,auth/components/otp-input,story/story-screen}.tsx`: classes, not styles.
- `deploy/nginx/{miniapp.conf.template,README.md}`, `scripts/nginx-conf.test.mjs`, `e2e/live-build.spec.ts`: the strict
  style CSP and its proofs.
- `apps/miniapp/src/features/{locale/use-change-locale,join/use-sms-reminders}.ts` and their tests; Me's for reference.
- `packages/ui/src/{button/Button,sheet/Sheet,states/States,index}.tsx` and tests: `plain`, `StateFrame`.
- `apps/miniapp/src/components/generic-error.tsx`; `apps/miniapp/src/features/claim/status-screen.tsx`.
- `packages/i18n/src/messages/{states,myDrops}/{en,am}.json`; `docs/v2/money-copy.md` (the singular rows).
- `e2e/{share,bid-log,check-screen}.ts`, `e2e/check-screen.spec.ts`, `e2e/wallet.spec.ts`.
- `packages/api/src/mocks/respond.ts` (+ the preferences handler's registration and its tests).
- `packages/i18n/src/format.ts`; `apps/miniapp/src/features/my-drops/**`; `apps/miniapp/src/lib/public-links.ts`.
- **Outside the spec's `owns`:** `apps/miniapp/src/features/home/home-data.ts` and `home-checklist.test.tsx` (Home's
  "Don't show" lives there, not in `get-started.tsx`); `apps/miniapp/src/features/locale/locale.test.tsx` and the
  SMS-reminders test (each caller's busy test); `apps/miniapp/src/lib/public-links.test.ts` (removed with it);
  `packages/api/src/mocks/areas/me/handlers.ts` and its test (registers the preferences checks);
  `packages/api/src/mocks/index.ts` and `areas/areas.test.ts` (the context's new `before` map: spec review S3);
  `packages/i18n/src/date-line.test.tsx` (the no-break's expectations); `e2e/live-room.ts`
  (the stuck state); `packages/i18n` tests and feature tests whose date text gains the no-break (if any).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/live-build.spec.ts`: no ` style=` in any page of the fresh `out/`; every route under the rendered CSP with `style-src-attr 'none'`, no violation; a page served with a `style` attribute reports `style-src-attr`; `scripts/nginx-conf.test.mjs` (the directives) |
| 2 | `home-checklist.test.tsx`, `locale.test.tsx`, the SMS-reminders test: "a busy 503 … goes again once after its Retry-After, with the same key" (each red with the old 429-only retry); Home: Try again after a busy 503 keeps the key |
| 3 | `States.test.tsx` / `Button.test.tsx` (the `plain` tone; G4 and G7 use it); GenericError through `StateFrame`; `claim-unreachable`, `topup-failed`, `home-error` through `checkScreen()` en + am; `states.closedBody` equals money-copy.md:130 (a test reading the row) |
| 4 | `wallet.spec.ts` "transactions-open" with the page clock at noon (red pinned at 00:30); `e2e/share.ts`/`bid-log.ts` on `codes.ts`; `check-screen.spec.ts` `escapes()` cases (red with the old rule); `live-stuck-{en,am}`; `respond`/handler tests for the key order (red first) |
| 5 | the owner's yes through the PM before the singular commit; the final `pnpm verify`; the panel |

## Risks
- **Security:** the strict style CSP blanks a page that still has an inline attribute (the static scan and every route
  under the CSP cover it).
- **Money:** the preference resends keep one key per tap (rule 5; the key asserted in each test); the singular lines are
  copy about money (the owner's yes first).
- **Mock:** moving the key check could shift other areas' answers: only routes that register checks move.
- **a11y/i18n:** `plain`'s contrast (axe in `checkScreen()`); Amharic pasted by script, never retyped.
- **Bundle:** `StateFrame` may move code between chunks (size-limit; largest 284.22 of 290 kB).
- **Lane A:** F12e's nginx syntax script reads the template: whichever merges second re-runs the other's test.

## Out of scope
F04g's V1 Detail and `useV1DropId`; Detail's clock before the first pong; BACKLOG §4's bundle rows; F12e's files;
`apps/admin`; `packages/core-ts`; contract syncs; `myDrops.used`'s count (a drop's max is never 1 bid).

## Sub-tasks
None (the speed-up: one task under ~4 h).
