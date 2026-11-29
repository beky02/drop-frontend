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
- **Contract 0.13.22** (the PM, 29 Nov 2026): synced here (`contracts: sync 0.13.22`); the busy key's 503 on
  `PUT /me/limits` and `POST /me/break` is sent again with the same key after `Retry-After`.
- **Not done:** I5 Help (F34c); V1's `how` messages (F36); limits restyle (P5).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS (after main's merge: F31b, contract 0.13.21): miniapp 1,512, api 1,640, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 183. The first run stopped on the i18n ETB rule (the approved "(ETB):"), narrowed to amounts | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/how-it-works` 263.69 kB, `/fairness` 260.64 kB, `/me/limits` 265.64 kB, `/me/wallet` 265.66 kB, `/me/transactions` 266.13 kB; the largest route 282.25 kB | `pnpm size` |
| e2e | PASS 254 (info, settings at `/me/limits`, routes, messages, wallet, me × en, am) | `pnpm build:mock && playwright test --project=static e2e/{info,settings,routes,messages,wallet,me}.spec.ts` |
| after the review fixes | `pnpm check` PASS (miniapp 1,518, api 1,646, ui 785, live 237, i18n 36); e2e PASS 201 (info, settings, wallet, routes, messages) | the same |
| real-backend smoke | 16 passed, 1 failed. F34b's new test passes: I1's entry, every bid and the max from drop-backend's `/config` (entry 1000, 10 bids, max 16800 santim), I2's 28 Nov root as the server publishes it. F34a's steps pass (they now find the "Demo money" row). The failure is F32b's claim test: 429 RATE_LIMITED on the seed winner's SMS code (known, not F34b's) | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm run build && npx playwright test -c playwright.smoke.config.ts` |
| **final `pnpm verify`** (main d5e1934 merged: the live-join fix 7921d52) | PASS at 680ddf0: miniapp 1,519, api 1,646, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 183; live build 31; static e2e 806 (15.9 min); dev 2. The first run (e5847db) failed `live-build.spec.ts › /me/limits boots without the mocks`: the live and static-export loops over every route still expected "My limits", but phase 1 sends it to Me. Fixed in 680ddf0 (both loops follow `redirectFor`; the exported HTML never claims the screen) | `pnpm verify` under the lock |
| final size | PASS: `/how-it-works` 264.37 kB, `/fairness` 261.39 kB, `/me/limits` 266.42 kB, `/me/wallet` 266.35 kB, `/me/transactions` 266.81 kB; the largest `/drop/live` 282.99 kB | `pnpm size` (in verify) |
| final smoke | 16 passed, 1 failed: F34b's and F34a's steps pass; the failure is F32b's claim, 429 RATE_LIMITED on the seed winner's SMS code (known). A first try ran Playwright without `DROP_PORT_BASE` (CORS refused its origin) | `make seed-drop`, then `DROP_PORT_BASE=4173 pnpm smoke` |

## Self-review
- **Server is right:** nothing optimistic; I1's figures and I2's code are the server's; I3 waits for `/config`.
- **Money:** santim through `formatEtb` at the edge; every bid's total through core-ts `cumulativeSpend`; the max is
  `/config`'s `maxSpendSantim` as sent (a test gives it a value unlike the sum); no fee literal in `features/how/`:
  `grep -nE "ETB 10|ETB 158|ETB 168|\b158\b|\b168\b|1000\b|15800|16800"` over `how-screen.tsx` and
  `use-default-drop.ts` (the test file holds the expected amounts) finds only `phase.resetS * 1000` (seconds to ms); the chips are the formatter's amounts without "ETB " (their line ends "(ETB):").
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

After review (`proofs-f34b-fix.json`, `proofs-f34b-fix2.json`, `proofs-f34b-busy.json`):

| test | what was broken |
|---|---|
| how "the default drop's numbers …" | the red bar by place (the last only) |
| how "no /config answer … Try again brings them" | Try again doing nothing |
| how "in am the chips and the cost box …" | the chips keeping the currency |
| fairness "not out yet (404) … failed …" | not out yet naming no day |
| fairness "not out yet (404) … failed …" | Try again doing nothing (the code must come) |
| fairness "in am the day is the Ethiopian month and day" (scoped to the day's line) | am in the Gregorian date |
| limits-route "no /config answer: the offline state, not a redirect …" | a network failure redirecting |
| smart-button "isDemoLow … never with real money …" | low with real money |
| i18n "no message writes an amount in ETB itself …" | the narrow rule (missing "ETB: {fee}") |
| limits "PUT /me/limits answered 503 INTERNAL + Retry-After …" | the busy 503 not sent again |
| limits "POST /me/break answered 503 INTERNAL + Retry-After …" | the busy 503 not sent again |

## Screens
`e2e/info.spec.ts`, `checkScreen()` at 360×800, en and am: how default, loading, error; fairness found (opened),
pending, failed. `e2e/wallet.spec.ts`: wallet demolow. `e2e/settings.spec.ts`: the limits states at `/me/limits/`.
`/settings/{how,fairness,help,limits}/` are the not-found page.

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper (verdicts on 7df2c96). Fixes in
85b508e (review), 1faa2e1 (the busy key, with the 0.13.22 sync 9bb465c); not re-reviewed.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match (MAJOR); spec S1 | MAJOR | I1's red bar was picked by place, so FINAL (0:30) was grey | fixed: FINAL and LAST red by kind; tested |
| D2 | design-match | MAJOR | I2 wasn't the board's: no paper page, no white cards, a green pledge card, bare step numbers | fixed: paper page, three white cards, the icon tile, numbered circles, "For experts" in the log card |
| D3 | design-match | MINOR | pending and failed named no day | fixed: the day's title in every state; tested |
| D4–D6 | design-match | MINOR | bar and divider colours, chip radius, body colour | fixed: line-strong bars, line divider, 8 px chips, text-3 |
| D7 | design-match | MINOR | I1's skeleton wasn't the page's shape | fixed: rows and a cost-box block |
| D8 | design-match | MINOR | how-error showed the offline state | fixed: named how-offline |
| D9 | design-match | MINOR | "For experts" as heavy as a title | fixed: 13 px text-3 (48 px target kept) |
| D10 | design-match | MINOR | wallet-demolow showed a telebirr top-up | fixed: the e2e turns it into a demo credit |
| D11 | design-match | MINOR | the empty history over ETB 85; am's last chip at the edge | balance fixed in the e2e (0); the chip row's end padding is the kit's: follow-up |
| Q1 | quality | MINOR | the am date test scanned the whole page (the hex could hold "27") | fixed: the day's line only, the button by its am name |
| Q2 | quality | MINOR | a failed refetch replaced I1's numbers with the error | fixed: terms already read stay (no test: TanStack's refetch error with data is hard to stage) |
| Q3 / M1 | quality, money | MINOR | the chips cut "ETB " from the formatter's output | fixed: "ETB" and any space after it, with an am test; an amount-only formatter in core-ts is a follow-up |
| Q4 | quality | MINOR | `/me/limits` redirected on a network failure | fixed: the offline state with Try again; tested |
| Q5 | quality | MINOR | Try again on I1 untested | fixed: tested (the generic-error branch has no coded `/config` scenario) |
| Q6 | quality | MINOR | Me and H1 each spell out "both lists loaded"; the demo line reads the fallback config while loading | follow-up: one hook in `features/drops/` for both (H1 matches Me today, as the owner asked) |
| Q7 | quality | MINOR | `fairness-view.ts`'s per-drop helpers have no caller | rejected: F34's spec keeps `fairness-view.ts` (F34c/F36 decide) |
| M2 | money | MINOR | a free default drop would read "Pay ETB 0" | follow-up: needs an approved free line |
| M3 | money | MINOR | the ETB rule missed "ETB: {fee}" | fixed: wider rule, self-tested |
| S2 | spec | MINOR | H1's line vs Me's priorities 1–2; no demo-off test | fixed: plan D12 says why; `isDemoLow` unit test |
| S3 | spec | MINOR | the report's grep counted the test file | fixed (above) |
| S4 | spec | MINOR | README's F34b row | the PM's (lane mode) |
| S5 | spec | MINOR | AC 5 named F10d; the parent's note | fixed: F10d goes with F34c; the parent notes the split |
| S6 | spec | MINOR | `/me/limits` row's task | fixed: plan D13 says why it stays `F34` |
| C1 | contract | MINOR | a 404 before the first drop would read "published after midnight" | accepted: yesterday is after the first drop on a running deployment |
| C2 | contract | MINOR | 429 and 422 read as the generic failure | accepted (422 can't happen; 429 gets Try again) |

Notes: I2 picks yesterday from the phone's clock (no server offset): near Addis midnight a skewed phone may ask for
today and read "not out yet". `howItWorks.costBids` am "{maxBids}ሩም ቢዶች" (money-copy §12, existing) reads right for
10; another ladder length is for the native review. `SettingsRow.stories.tsx` still links `/settings/*` (Storybook is
out of the gate, F38 removes it).

## Deviations from the design
- **I1's resets:** one bar per `/config` phase (5 today, "Last call" 0:10 included); the board draws 4.
- **I2's "Every bid is on record"** links to Winners (F34's spec) with V1's "See recent drops"; the board's three sample
  rows ("won by …", "cancelled · all refunded") aren't drawn: they need data and money copy no source has.
- **I2's code** is the latest published day, named (the owner, 29 Nov 2026); the board says "today's".
- **I2's "For experts"** is 48 px tall (the board's 40): the touch target (rule 10).

## Gaps
- **Not re-reviewed:** the fixes in 85b508e and 1faa2e1, the 0.13.22 sync (9bb465c), and the e2e loops' redirect (680ddf0).
- **Q2** (terms kept through a failed refetch) has no test.
- **"Try a practice drop"** is tested with a stubbed `practiceReady`; the real link waits for F35.

## Follow-ups
- An amount-only formatter next to `formatEtb` for I1's chips (Q3/M1).
- One "cheapest open fee, both lists loaded" hook for Me and H1, and the demo line only from the server's `/config` (Q6).
- A free default drop's step-1 line and cost box (M2: needs the owner's copy).
- The kit's FilterChips end padding at 360 px in am (D11).
