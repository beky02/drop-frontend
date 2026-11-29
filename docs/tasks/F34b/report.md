# F34b report: How it works, Fairness and limits (I5 Help → F34c)

## Review brief
- **I1 `/how-it-works`** (`features/how/how-screen.tsx`, `use-default-drop.ts`): the 4 steps, the ladder's fees as
  chips, one bar per phase with its reset, the cost box (entry, every bid together through core-ts, `maxSpendSantim` as
  sent) and money-copy §12's refund line, all from `/config`'s `defaultDrop`, read by its own hook (`useConfig()` keeps
  hiding it, F25 M1). No answer: offline or error state, no numbers. "Try a practice drop" waits for `/practice` (F35).
- **I2 `/fairness`** (`features/fairness/fairness-screen.tsx`): the pledge, the board's three winner steps, every bid on
  record → `/winners`, and "For experts": yesterday's (Addis) daily root, read once opened, named "The hash of {date}"
  (en date / Ethiopian in am); 404 → not out yet; error → its line and Try again. The `fairness` namespace is rewritten
  for V2 and keeps G5's and G3's keys.
- **I3 `/me/limits`** (`features/limits/limits-route.tsx`): today's limits screen only with `flags.saferPlay`; otherwise
  `replace("/me/")`, after `/config` answers.
- **The owner's F34a answers:** "Demo money" on every `TEST_CREDIT` row; phase 1's empty history `emptyBodyDemo`; H1's
  `money.demoLow` on Me's rule, now `isDemoLow()` in `features/me/smart-button.ts`, used by both.
- **Deleted:** `/settings/{how,fairness,help,limits}`; their links (drop detail, live room, bid bar) go to `/me/limits/`.
- **Outside `owns`:** `features/me/smart-button.ts` (`isDemoLow`), `packages/ui/src/v1-files.txt`,
  `features/{live/room,join/join}.test.tsx` (the link), `e2e/{routes.ts,routes.spec.ts,messages.spec.ts}` (the phase-1
  redirect), `e2e/settings.ts` (limits at `/me/limits` with safer play on), `packages/i18n/src/messages.test.tsx` (the
  ETB rule: an amount next to the currency, not the bare unit in the approved "(ETB):").
- **The owner's answers (29 Nov 2026):** `s2b` with `{maxBids}`, I2's day wording and its third step, F34a's 3–5.
- **Not done:** I5 Help (F34c); V1's `how` messages (F36); limits restyle (P5).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS (after main's merge: F31b, contract 0.13.21): miniapp 1,512, api 1,640, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 183. The first run stopped on the i18n ETB rule (the approved "(ETB):"), narrowed to amounts | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/how-it-works` 263.69 kB, `/fairness` 260.64 kB, `/me/limits` 265.64 kB, `/me/wallet` 265.66 kB, `/me/transactions` 266.13 kB; the largest route 282.25 kB | `pnpm size` |
| e2e | PASS 254 (info, settings at `/me/limits`, routes, messages, wallet, me × en, am) | `pnpm build:mock && playwright test --project=static e2e/{info,settings,routes,messages,wallet,me}.spec.ts` |

## Self-review
- **Server is right:** nothing optimistic; I1's figures and I2's code are the server's; I3 waits for `/config`.
- **Money:** santim through `formatEtb` at the edge; every bid's total through core-ts `cumulativeSpend`; the max is
  `/config`'s `maxSpendSantim` as sent (a test gives it a value unlike the sum); no fee literal in `features/how/`:
  `grep -nE "ETB 10|ETB 158|ETB 168|\b158\b|\b168\b|1000\b|15800|16800" features/how/*.ts*` finds only
  `phase.resetS * 1000` (seconds to ms); the chips are the formatter's amounts without "ETB " (their line ends "(ETB):").
- **Clock:** I1's resets go through core-ts `formatCountdown`; I2's day from the shared ticker (`useNow(60_000)`), cut
  in Addis time by `addisDay`.
- **Idempotency:** no writes.
- **Async tests:** fake timers; I2's found root is awaited with `vi.waitFor` (the mock hashes it with WebCrypto, on real
  time).
- **Static export:** no dynamic segment; each page renders its client screen; the headings are in the export.
- **Copy:** every line approved or existing, copied by script (`docs/tasks/F34b/copy.md`, checked against the messages
  by machine); the two Amharic drafts keep TODO(am-review).
- **Screens:** I1 3 states, I2 3 states, wallet's demo-low, × en, am.

## Tests proven
Each test failed against the break, then passed restored (`proofs-f34b.json`):

| test | what was broken |
|---|---|
| how "another default drop, other numbers" | the entry written in ("ETB 10") |
| how "the default drop's numbers …" | every bid counted with the entry |
| how "another default drop, other numbers" | the max worked out, not `/config`'s |
| how "the default drop's numbers …" | the resets read from the phase starts |
| how "Try a practice drop waits for /practice" | practice always shown |
| how "no /config answer: no numbers, the offline state" | no config read as a generic error |
| fairness "the code is read only once opened …" | the code read before it opens |
| fairness "the code is read only once opened …" | today's code asked for |
| fairness "in am the day is the Ethiopian month and day" | am in the Gregorian date |
| fairness "not out yet (404) … failed: its line and Try again" | a 404 read as a failure |
| fairness "not out yet (404) … failed: its line and Try again" | Try again doing nothing |
| limits-route "safer play off (phase 1): it sends to Me" | no redirect |
| limits-route "safer play on: today's limits screen" | the screen never drawn |
| wallet "demo balance used up (money.demoLow) …" | the line never drawn |
| wallet "no demo-low line … with top-ups on, or with a list unknown" | demo-low with top-ups on |
| wallet "no demo-low line … with top-ups on, or with a list unknown" | a fee made up while the lists are unknown |
| history "every demo-money credit reads Demo money …" | a later demo credit called the sign-up's |
| history "empty: … in phase 1 its line leaves out top-ups …" | top-ups named in phase 1 |

## Screens
`e2e/info.spec.ts`, `checkScreen()` at 360×800, en and am: how default, loading, error; fairness found (opened),
pending, failed. `e2e/wallet.spec.ts`: wallet demolow. `e2e/settings.spec.ts`: the limits states at `/me/limits/`.
`/settings/{how,fairness,help,limits}/` are the not-found page.

## Deviations from the design
- **I1's resets:** one bar per `/config` phase (5 today, "Last call" 0:10 included); the board draws 4.
- **I2's "Every bid is on record"** links to Winners (F34's spec) with V1's "See recent drops"; the board's three sample
  rows ("won by …", "cancelled · all refunded") aren't drawn: they need data and money copy no source has.
- **I2's code** is the latest published day, named (the owner, 29 Nov 2026); the board says "today's".
- **I2's page** is white with a green-tint pledge card, as the board; the cost box on I1 is `bg-paper` on white.

## Gaps
- **Not reviewed yet.**
- **"Try a practice drop"** is tested with a stubbed `practiceReady`; the real link waits for F35.
